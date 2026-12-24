<?php

namespace App\Http\Controllers;

use App\Models\Machine;
use App\Models\MachinePrintJob;
use App\Models\WorkOrder;
use App\Services\HpDfePrintService;
use App\Services\PrintJobSpool;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class MachinePrintJobController extends Controller
{
    public function __construct(
        private readonly HpDfePrintService $printService,
    ) {
    }

    /** POST /api/machines/{machine}/print-jobs — send one PDF to Production Pro via JDF hot folder */
    public function store(Request $request, Machine $machine): JsonResponse
    {
        $useStoredPdf = $request->boolean('use_stored_pdf');
        $stagingToken = is_string($request->input('staging_token')) ? trim((string) $request->input('staging_token')) : '';
        $useStagedPdf = $stagingToken !== '';
        $validated = $request->validate([
            'pdf' => (($useStoredPdf || $useStagedPdf) ? 'nullable' : 'required').'|file|mimes:pdf|max:' . (2 * 1024 * 1024), // KB → ~2GB
            'job_name' => 'nullable|string|max:120',
            'copies' => 'nullable|integer|min:1|max:999999',
            'faces' => 'nullable|in:1,2',
            'colors' => 'nullable|string|max:40',
            'submit_mode' => 'nullable|in:queue,held',
            'work_order_id' => ($useStoredPdf ? 'required' : 'nullable').'|integer|exists:work_orders,id',
            'use_stored_pdf' => 'nullable|boolean',
            'staging_token' => 'nullable|string|size:32',
            'estimated_impressions' => 'nullable|integer|min:0|max:99999999',
            'pages' => 'nullable|integer|min:0|max:9999999',
        ]);

        if (! $machine->print_connection_enabled) {
            return response()->json([
                'success' => false,
                'message' => 'فعّل اتصال الطابعة على الماكينة أولاً (إعدادات الماكينة → اتصال HP DFE).',
            ], 422);
        }

        try {
            $originalFilename = 'job.pdf';
            $pdf = $request->file('pdf');
            if ($useStagedPdf) {
                $inbox = app(\App\Services\WorkOrderPdfInbox::class);
                $inboxError = $inbox->validateToken($stagingToken);
                if ($inboxError !== null) {
                    return response()->json([
                        'success' => false,
                        'message' => $inboxError,
                    ], 422);
                }
                $pdf = $inbox->pdfPath($stagingToken);
                $originalFilename = $inbox->originalName($stagingToken);
            } elseif ($useStoredPdf) {
                $workOrder = WorkOrder::query()->find((int) $validated['work_order_id']);
                $relativePath = is_string($workOrder?->pdf_file_path) ? $workOrder->pdf_file_path : '';
                if ($relativePath === '' || ! Storage::disk('local')->exists($relativePath)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'ملف أمر الشغل غير محفوظ على السيرفر.',
                    ], 422);
                }
                $pdf = Storage::disk('local')->path($relativePath);
                $originalFilename = basename($relativePath);
            } elseif ($pdf instanceof UploadedFile) {
                $originalFilename = $pdf->getClientOriginalName();
            }

            $copies = (int) ($validated['copies'] ?? 1);
            $faces = (string) ($validated['faces'] ?? '1');
            $jobName = (string) ($validated['job_name'] ?? pathinfo($originalFilename, PATHINFO_FILENAME));
            $colors = (string) ($validated['colors'] ?? '1');
            $submitMode = (string) ($validated['submit_mode'] ?? HpDfePrintService::MODE_QUEUE);

            // Copying a large PDF onto the DFE share must not hold php artisan serve.
            if (Schema::hasTable('machine_print_jobs')) {
                return $this->queuePrintSubmit(
                    $machine,
                    $pdf,
                    $originalFilename,
                    $jobName,
                    $copies,
                    $faces,
                    $colors,
                    $submitMode,
                    $validated
                );
            }

            $result = $this->printService->submitPdf(
                $machine,
                $pdf,
                $jobName,
                $copies,
                $faces,
                $colors,
                $submitMode,
                $originalFilename
            );

            $autoPress = ! empty($result['auto_send_to_press']);
            $message = $result['submit_mode'] === HpDfePrintService::MODE_HELD
                ? 'تم إرسال الملف محجوزاً في طابور Production Pro.'
                : ($autoPress
                    ? 'تم إرسال الملف وتوجيهه تلقائياً للمطبعة بعد RIP (بدون سحب وإفلات).'
                    : 'تم إرسال الملف إلى طابور Production Pro.');

            return response()->json([
                'success' => true,
                'message' => $message,
                'data' => $result,
            ], 201);
        } catch (RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'فشل إرسال مهمة الطباعة: ' . $e->getMessage(),
            ], 500);
        }
    }

    /** GET /api/machine-print-jobs/{machinePrintJob} */
    public function show(MachinePrintJob $machinePrintJob): JsonResponse
    {
        $data = $this->serializeJob($machinePrintJob);
        if ($machinePrintJob->status === MachinePrintJob::STATUS_FAILED) {
            $data['failure_message'] = app(PrintJobSpool::class)->error((int) $machinePrintJob->id);
        }

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function queuePrintSubmit(
        Machine $machine,
        UploadedFile|string|null $pdf,
        string $originalFilename,
        string $jobName,
        int $copies,
        string $faces,
        string $colors,
        string $submitMode,
        array $validated
    ): JsonResponse {
        $spool = app(PrintJobSpool::class);
        $pages = isset($validated['pages']) ? (int) $validated['pages'] : null;
        $estimated = isset($validated['estimated_impressions'])
            ? (int) $validated['estimated_impressions']
            : ($pages !== null
                ? $this->printService->estimateImpressions($colors, $pages, $copies)
                : null);

        $record = MachinePrintJob::query()->create([
            'work_order_id' => $validated['work_order_id'] ?? null,
            'machine_id' => $machine->id,
            'submitted_by' => auth()->id(),
            'dfe_job_id' => 'queued-'.Str::uuid()->toString(),
            'job_name' => $jobName,
            'original_filename' => $originalFilename,
            'copies' => max(1, $copies),
            'faces' => $faces === '2' ? '2' : '1',
            'colors' => $colors,
            'submit_mode' => $submitMode === HpDfePrintService::MODE_HELD ? HpDfePrintService::MODE_HELD : HpDfePrintService::MODE_QUEUE,
            'status' => MachinePrintJob::STATUS_QUEUED,
            'estimated_impressions' => $estimated,
            'machine_counter_before' => null,
        ]);

        $source = is_string($pdf) ? $pdf : null;
        $deleteSource = false;
        if ($pdf instanceof UploadedFile) {
            $target = $spool->uploadPath((int) $record->id);
            $pdf->move($spool->directory(), $record->id.'.pdf');
            $source = $target;
            $deleteSource = true;
        }

        if (! is_string($source) || $source === '' || ! is_file($source)) {
            $record->status = MachinePrintJob::STATUS_FAILED;
            $record->save();
            $spool->rememberError((int) $record->id, 'ملف PDF غير صالح.');

            return response()->json([
                'success' => false,
                'message' => 'ملف PDF غير صالح.',
            ], 422);
        }

        $spool->write((int) $record->id, [
            'source' => $source,
            'delete_source' => $deleteSource,
            'job_name' => $jobName,
            'copies' => $copies,
            'faces' => $faces,
            'colors' => $colors,
            'submit_mode' => $submitMode,
            'original_filename' => $originalFilename,
        ]);
        \App\Support\DetachedArtisan::run('print-submit', (int) $record->id);

        return response()->json([
            'success' => true,
            'message' => 'جاري نسخ الملف إلى الماكينة',
            'data' => [
                'ok' => true,
                'queued' => true,
                'status' => MachinePrintJob::STATUS_QUEUED,
                'print_job_id' => $record->id,
                'job_id' => $record->dfe_job_id,
                'job_name' => $record->job_name,
                'copies' => $record->copies,
                'faces' => $record->faces,
                'colors' => $record->colors,
                'submit_mode' => $record->submit_mode,
                'estimated_impressions' => $estimated,
            ],
        ], 202);
    }

    /** GET /api/work-orders/{workOrder}/print-jobs */
    public function forWorkOrder(WorkOrder $workOrder): JsonResponse
    {
        if (! Schema::hasTable('machine_print_jobs')) {
            return response()->json(['success' => true, 'data' => []]);
        }

        $rows = MachinePrintJob::query()
            ->with('machine:id,name')
            ->where('work_order_id', $workOrder->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn (MachinePrintJob $j) => $this->serializeJob($j))
            ->values();

        return response()->json([
            'success' => true,
            'data' => $rows,
            'totals' => [
                'impressions' => (int) $rows->sum(fn ($r) => (int) ($r['impressions'] ?? 0)),
                'estimated_impressions' => (int) $rows->sum(fn ($r) => (int) ($r['estimated_impressions'] ?? 0)),
            ],
        ]);
    }

    /** POST /api/work-orders/{workOrder}/sync-print-impressions */
    public function syncWorkOrder(WorkOrder $workOrder): JsonResponse
    {
        if (! Schema::hasTable('machine_print_jobs')) {
            return response()->json([
                'success' => false,
                'message' => 'جدول مهام الطباعة غير موجود — نفّذ php artisan migrate',
            ], 422);
        }

        \App\Support\DetachedArtisan::run('impressions-sync', (int) $workOrder->id);
        $result = ['checked' => 0, 'updated' => 0];
        $rows = MachinePrintJob::query()
            ->with('machine:id,name')
            ->where('work_order_id', $workOrder->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn (MachinePrintJob $j) => $this->serializeJob($j))
            ->values();

        $impressions = $rows->sum(fn ($r) => (int) ($r['impressions'] ?? 0));
        $estimated = $rows->sum(fn ($r) => (int) ($r['estimated_impressions'] ?? 0));
        $befores = $rows->pluck('machine_counter_before')->filter(fn ($v) => $v !== null);
        $afters = $rows->pluck('machine_counter_after')->filter(fn ($v) => $v !== null);

        return response()->json([
            'success' => true,
            'message' => $rows->isEmpty()
                ? 'لا توجد مهام طباعة مرتبطة بهذا الأمر'
                : 'جاري تحديث الكلكات من الماكينة',
            'data' => [
                'sync' => $result,
                'print_jobs' => $rows,
                'printer_impressions' => $impressions > 0 ? (int) $impressions : null,
                'printer_estimated_impressions' => $estimated > 0 ? (int) $estimated : null,
                'printer_counter_before' => $befores->isNotEmpty() ? (int) $befores->min() : null,
                'printer_counter_after' => $afters->isNotEmpty() ? (int) $afters->max() : null,
            ],
        ]);
    }

    /** POST /api/machines/{machine}/print-connection/test */
    public function test(Machine $machine): JsonResponse
    {
        $result = $this->printService->testConnection($machine);

        return response()->json([
            'success' => $result['ok'],
            'message' => $result['message'],
            'data' => $result,
        ], $result['ok'] ? 200 : 422);
    }

    /** @return array<string, mixed> */
    private function serializeJob(MachinePrintJob $j): array
    {
        return [
            'id' => $j->id,
            'work_order_id' => $j->work_order_id,
            'machine_id' => $j->machine_id,
            'machine' => $j->machine ? ['id' => $j->machine->id, 'name' => $j->machine->name] : null,
            'dfe_job_id' => $j->dfe_job_id,
            'job_name' => $j->job_name,
            'original_filename' => $j->original_filename,
            'copies' => $j->copies,
            'faces' => $j->faces,
            'colors' => $j->colors,
            'submit_mode' => $j->submit_mode,
            'status' => $j->status,
            'estimated_impressions' => $j->estimated_impressions,
            'impressions' => $j->impressions,
            'machine_counter_before' => $j->machine_counter_before,
            'machine_counter_after' => $j->machine_counter_after,
            'machine_counter_delta' => $j->meterDelta(),
            'sheets' => $j->sheets,
            'ink_impressions' => $j->ink_impressions,
            'printed_at' => $j->printed_at?->toISOString(),
            'completed_at' => $j->completed_at?->toISOString(),
            'created_at' => $j->created_at?->toISOString(),
        ];
    }
}
