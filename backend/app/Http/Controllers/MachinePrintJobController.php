<?php

namespace App\Http\Controllers;

use App\Models\Machine;
use App\Services\HpDfePrintService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Throwable;

class MachinePrintJobController extends Controller
{
    public function __construct(private readonly HpDfePrintService $printService)
    {
    }

    /** POST /api/machines/{machine}/print-jobs — send one PDF to Production Pro via JDF hot folder */
    public function store(Request $request, Machine $machine): JsonResponse
    {
        $validated = $request->validate([
            'pdf' => 'required|file|mimes:pdf|max:' . (2 * 1024 * 1024), // KB → ~2GB
            'job_name' => 'nullable|string|max:120',
            'copies' => 'nullable|integer|min:1|max:999999',
            'faces' => 'nullable|in:1,2',
            'colors' => 'nullable|string|max:40',
            'submit_mode' => 'nullable|in:queue,held',
        ]);

        if (! $machine->print_connection_enabled) {
            return response()->json([
                'success' => false,
                'message' => 'فعّل اتصال الطابعة على الماكينة أولاً (إعدادات الماكينة → اتصال HP DFE).',
            ], 422);
        }

        try {
            $pdf = $request->file('pdf');
            $result = $this->printService->submitPdf(
                $machine,
                $pdf,
                (string) ($validated['job_name'] ?? pathinfo($pdf->getClientOriginalName(), PATHINFO_FILENAME)),
                (int) ($validated['copies'] ?? 1),
                (string) ($validated['faces'] ?? '1'),
                (string) ($validated['colors'] ?? '1'),
                (string) ($validated['submit_mode'] ?? HpDfePrintService::MODE_QUEUE),
                $pdf->getClientOriginalName()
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
}
