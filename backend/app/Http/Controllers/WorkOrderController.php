<?php

namespace App\Http\Controllers;

use App\Models\ClientInventory;
use App\Models\PrinterGroup;
use App\Models\Machine;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use App\Models\WorkOrderProductionStep;
use App\Models\Client;
use App\Models\ClientBalanceLog;
use App\Models\UserPermission;
use App\Models\StoreContent;
use App\Models\ProductSize;
use App\Models\InventoryStand;
use App\Models\InventoryStandCell;
use App\Exceptions\InsufficientStockException;
use App\Services\ProductSlotReservationService;
use App\Services\WorkOrderExecutionService;
use App\Services\WorkOrderInventoryService;
use App\Services\ClientBalanceService;
use App\Services\ClientPricingService;
use App\Services\WorkOrderStatusService;
use App\Services\WorkOrderPdfInbox;
use App\Services\WorkOrderStockService;
use App\Models\OrderAction;
use App\Services\WorkOrderItemBarcodeService;
use App\Support\WorkOrderProductionSyncPlanner;
use App\Mail\WorkOrderStartedMail;
use App\Mail\WorkOrderSubmittedMail;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class WorkOrderController extends Controller
{
    /** Routable to ماكينة «اخرى» عند غياب `machine_id` في السطر (قص / بشر وأشكالها). */
    private const OTHER_TRACKED_STEP_TITLES = ['البشر', 'القص تعريش', 'القص', 'بشر', 'قص تعريش'];

    public function __construct(
        private readonly WorkOrderExecutionService $workOrderExecutionService,
        private readonly WorkOrderInventoryService $workOrderInventoryService,
        private readonly WorkOrderStockService $workOrderStockService,
        private readonly WorkOrderStatusService $workOrderStatusService,
        private readonly ClientBalanceService $clientBalanceService,
        private readonly ClientPricingService $clientPricingService,
    ) {
    }

    /**
     * List work orders (invoice history).
     */
    public function index(Request $request)
    {
        $hasExecutionColumns = $this->hasExecutionColumns();

        // List view: exclude heavy 'sections' JSON to speed up load
        $selectColumns = [
            'id', 'invoice_number', 'barcode_value', 'client_id', 'created_by', 'delivery_date',
            'delivery_after_minutes', 'notes', 'pdf_file_path', 'without_files', 'print_option', 'service_option',
            'total', 'status', 'created_at', 'updated_at',
        ];
        if (Schema::hasColumn('work_orders', 'page_count')) {
            $selectColumns[] = 'page_count';
        }
        if ($hasExecutionColumns) {
            $selectColumns[] = 'steps_progress';
            $selectColumns[] = 'execution_status';
            $selectColumns[] = 'execution_started_at';
        }

        $query = WorkOrder::select($selectColumns)
            ->with(['client:id,code,name,email,phone,mobile,company,address,commerce_type', 'creator:id,name,email', 'productionSteps']);

        if (Schema::hasTable('machine_print_jobs')) {
            $query->withSum('printJobs as printer_impressions', 'impressions')
                ->withSum('printJobs as printer_estimated_impressions', 'estimated_impressions');
        }

        if ($request->has('client_id') && $request->client_id) {
            $query->where('client_id', $request->client_id);
        }
        if ($request->has('status') && $request->status) {
            $query->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $needle = trim((string) $request->get('search'));
            if ($needle !== '') {
                $safe = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $needle);
                $like = '%' . $safe . '%';
                $query->where(function ($q) use ($like) {
                    $q->where('invoice_number', 'LIKE', $like)
                        ->orWhere('barcode_value', 'LIKE', $like)
                        ->orWhereHas('client', function ($cq) use ($like) {
                            $cq->where('name', 'LIKE', $like)
                                ->orWhere('code', 'LIKE', $like);
                        });
                });
            }
        }

        $orders = $query->orderBy('created_at', 'desc')->paginate((int) $request->get('per_page', 20));

        // Fast path only: fill missing estimates from WO page_count (no DFE HTTP here).
        if (Schema::hasTable('machine_print_jobs')) {
            try {
                $ids = collect($orders->items())->pluck('id')->filter()->all();
                if ($ids !== []) {
                    $pageCounts = WorkOrder::query()
                        ->whereIn('id', $ids)
                        ->pluck('page_count', 'id');
                    $jobs = \App\Models\MachinePrintJob::query()
                        ->whereIn('work_order_id', $ids)
                        ->where(function ($q) {
                            $q->whereNull('estimated_impressions')->orWhereNull('impressions');
                        })
                        ->get();
                    foreach ($jobs as $job) {
                        $changed = false;
                        if ($job->estimated_impressions === null) {
                            $pages = (int) ($pageCounts[$job->work_order_id] ?? 0);
                            if ($pages > 0) {
                                $factor = 1;
                                $c = strtolower(trim((string) ($job->colors ?? '1')));
                                if (ctype_digit($c)) {
                                    $factor = max(1, min(7, (int) $c));
                                }
                                $job->estimated_impressions = $factor * $pages * max(1, (int) $job->copies);
                                $changed = true;
                            }
                        }
                        if (
                            $job->impressions === null
                            && $job->estimated_impressions !== null
                            && $job->created_at
                            && $job->created_at->lt(now()->subMinutes(1))
                        ) {
                            $job->impressions = (int) $job->estimated_impressions;
                            if (in_array($job->status, [
                                \App\Models\MachinePrintJob::STATUS_SUBMITTED,
                                \App\Models\MachinePrintJob::STATUS_RIPPING,
                                \App\Models\MachinePrintJob::STATUS_PRINTING,
                            ], true)) {
                                $job->status = \App\Models\MachinePrintJob::STATUS_COMPLETED;
                            }
                            $job->completed_at = $job->completed_at ?? now();
                            $changed = true;
                        }
                        if ($changed) {
                            $job->save();
                        }
                    }
                    // Re-sum after local fill
                    $refreshed = WorkOrder::query()
                        ->select($selectColumns)
                        ->with(['client:id,code,name,email,phone,mobile,company,address,commerce_type', 'creator:id,name,email', 'productionSteps'])
                        ->withSum('printJobs as printer_impressions', 'impressions')
                        ->withSum('printJobs as printer_estimated_impressions', 'estimated_impressions')
                        ->whereIn('id', $ids)
                        ->get()
                        ->keyBy('id');
                    $orders->setCollection(
                        collect($orders->items())->map(fn ($wo) => $refreshed->get($wo->id, $wo))
                    );
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $user = auth()->user();
        $isAdmin = auth()->check() && $user && $user->role === 'admin';
        $showPricesInList = $isAdmin
            || $this->userHasPermission($user, 'work_orders.pending')
            || $this->userHasPermission($user, 'clients.contract_school_followup');
        $pageIds = collect($orders->items())->pluck('id')->all();
        $meterByWo = collect();
        if ($pageIds !== [] && Schema::hasTable('machine_print_jobs')) {
            $meterByWo = \App\Models\MachinePrintJob::query()
                ->whereIn('work_order_id', $pageIds)
                ->get(['work_order_id', 'machine_counter_before', 'machine_counter_after'])
                ->groupBy('work_order_id');
        }

        $items = collect($orders->items())->map(function (WorkOrder $wo) use ($showPricesInList, $meterByWo) {
            $wo->append('production_status');
            if (!$showPricesInList) {
                $wo->makeHidden(['total']);
            }
            // Expose click totals for the list column (actual first, else estimated).
            $impressions = $wo->printer_impressions !== null ? (int) $wo->printer_impressions : null;
            $estimated = $wo->printer_estimated_impressions !== null ? (int) $wo->printer_estimated_impressions : null;
            // Fallback: WO page_count when no print-job row was stored yet
            if ($impressions === null && $estimated === null && ! empty($wo->page_count)) {
                $estimated = (int) $wo->page_count;
            }
            $wo->setAttribute('printer_impressions', $impressions);
            $wo->setAttribute('printer_estimated_impressions', $estimated);

            $meterJobs = $meterByWo->get($wo->id, collect());
            $befores = $meterJobs->pluck('machine_counter_before')->filter(fn ($v) => $v !== null);
            $afters = $meterJobs->pluck('machine_counter_after')->filter(fn ($v) => $v !== null);
            $wo->setAttribute('printer_counter_before', $befores->isEmpty() ? null : (int) $befores->min());
            $wo->setAttribute('printer_counter_after', $afters->isEmpty() ? null : (int) $afters->max());

            return $wo;
        })->all();

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $items,
                'pagination' => [
                    'current_page' => $orders->currentPage(),
                    'last_page' => $orders->lastPage(),
                    'per_page' => $orders->perPage(),
                    'total' => $orders->total(),
                ],
            ],
        ]);
    }

    public function checkStock(Request $request)
    {
        $data = $request->validate([
            'client_id' => 'required|integer|exists:clients,id',
            'sections' => 'required|array',
            'sections.*' => 'array',
            'sections.*.parts' => 'nullable|array',
            'sections.*.parts.*' => 'array',
            'sections.*.parts.descriptionLines' => 'nullable|array',
            'inventory_source' => 'nullable|in:company,client',
        ]);

        try {
            $plan = $this->workOrderStockService->buildPlan($request->all(), (int) $data['client_id']);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first(),
                'errors' => $e->errors(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'data' => ['shortages' => $this->workOrderStockService->shortagesForPlan($plan)],
        ]);
    }

    /**
     * Store a new work order (add invoice).
     * Accepts either application/json or multipart/form-data with "data" (JSON string) and optional "pdf_file".
     * PDF is stored in storage under work_order_pdfs/{client_name}/.
     */
    public function store(Request $request)
    {
        $payload = $request->has('data')
            ? json_decode($request->input('data'), true)
            : $request->all();

        if (!is_array($payload)) {
            return response()->json([
                'success' => false,
                'message' => 'بيانات غير صالحة',
            ], 422);
        }

        $validator = Validator::make($payload, [
            'client_id' => 'required|integer|exists:clients,id',
            // Accept calendar date only (frontend sends Y-m-d). Broader ` date` can reject some clients.
            'delivery_date' => 'nullable|date_format:Y-m-d',
            'delivery_after_minutes' => 'nullable|integer|min:0',
            'notes' => 'nullable|string|max:5000',
            'without_files' => 'nullable|boolean',
            'print_option' => 'nullable|string|max:32',
            'service_option' => 'nullable|string|max:32',
            'sections' => 'required|array',
            'sections.*.sectionTitle' => 'required|string',
            'sections.*.parts' => 'required|array',
            'sections.*.parts.*.label' => 'required|string',
            'sections.*.parts.*.quantity' => 'required|numeric|min:0',
            'sections.*.parts.*.unitPrice' => 'required|numeric|min:0',
            'sections.*.parts.*.total' => 'required|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
            // Legacy single object; nested rules were prone to false 422 when only `inventory_deductions[]` is sent.
            'inventory_deduction' => 'nullable|array',
            'inventory_deductions' => 'nullable|array',
            'work_order_items' => 'nullable|array',
            'ready_product_ids'   => 'nullable|array',
            'ready_product_ids.*' => 'integer|exists:products,id',
            'ready_products' => 'nullable|array',
            'ready_products.*.product_id' => 'required_with:ready_products|integer|exists:products,id',
            'ready_products.*.quantity' => 'required_with:ready_products|integer|min:1',
            'ready_products.*.sheet_count' => 'nullable|integer|min:0',
            'ready_product_items' => 'nullable|array',
            'ready_product_items.*.product_id' => 'integer|exists:products,id',
            'ready_product_items.*.quantity' => 'integer|min:1',
            'ready_product_items.*.sheet_count' => 'nullable|integer|min:0',
            'payment_type'        => 'nullable|in:instant,from_balance',
            'inventory_source'    => 'nullable|in:company,client',
            'client_inventory_id' => 'nullable|integer|exists:client_inventory,id',
            'client_inventory_quantity' => 'nullable|integer|min:1',
            'client_inventory_unit' => 'nullable|string|max:50',
            'status' => 'nullable|in:draft,confirmed,pending',
            'pending_reason' => 'nullable|in:school_approval,needs_review,awaiting_files,awaiting_payment,insufficient_balance,other',
            'pending_note' => 'nullable|string|max:2000',
            'assigned_to' => 'nullable|integer|exists:users,id',
            'page_count' => 'nullable|integer|min:1|max:100000',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($request->hasFile('pdf_file')) {
            $pdfError = $this->validatePdfUpload($request->file('pdf_file'));
            if ($pdfError !== null) {
                return response()->json([
                    'success' => false,
                    'message' => $pdfError,
                ], 422);
            }
        }

        $localPdfToken = is_string($payload['local_pdf_token'] ?? null) ? $payload['local_pdf_token'] : '';
        if ($localPdfToken !== '') {
            $inboxError = app(WorkOrderPdfInbox::class)->validateToken($localPdfToken);
            if ($inboxError !== null) {
                return response()->json([
                    'success' => false,
                    'message' => $inboxError,
                ], 422);
            }
        }

        try {
            $plannedStock = $this->workOrderStockService->buildPlan($payload, (int) $payload['client_id']);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first(),
                'errors' => $e->errors(),
            ], 422);
        }

        $client = Client::findOrFail($payload['client_id']);
        $priced = $this->clientPricingService->priceSections($client, $payload['sections'] ?? []);
        $payload['sections'] = $priced['sections'];
        $total = $priced['total'];
        $priceProfile = $priced['price_profile'];

        if (\Illuminate\Support\Facades\Schema::hasColumn('clients', 'credit_limit') && $client->credit_limit !== null) {
            try {
                app(\App\Services\Finance\CreditLimitService::class)->assertCanExtend($client, (string) $total);
            } catch (\App\Exceptions\FinanceException $e) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage(),
                    'error_code' => $e->errorCode,
                ], $e->status);
            }
        }

        $workOrder = null;
        try {
        DB::transaction(function () use ($request, $payload, $total, $plannedStock, $client, $priceProfile, &$workOrder) {
            $requestedStatus = $payload['status'] ?? null;
            $pendingReason = $payload['pending_reason'] ?? null;
            if ($requestedStatus === 'draft') {
                $initialStatus = 'draft';
            } elseif ($requestedStatus === 'pending' || $pendingReason) {
                $initialStatus = 'pending';
            } else {
                $initialStatus = 'confirmed';
            }
            if ($initialStatus === 'pending' && ! $pendingReason) {
                $pendingReason = 'needs_review';
            }
            if ($initialStatus === 'confirmed') {
                $this->clientPricingService->assertBalanceAllowsCharge($client, $total);
            }
            $createPayload = [
                'invoice_number' => WorkOrder::generateInvoiceNumber(),
                'client_id' => $payload['client_id'],
                'created_by' => Auth::id(),
                'delivery_date' => $payload['delivery_date'] ?? null,
                'delivery_after_minutes' => isset($payload['delivery_after_minutes']) && $payload['delivery_after_minutes'] !== null ? (int) $payload['delivery_after_minutes'] : null,
                'notes' => $payload['notes'] ?? null,
                'pdf_file_path' => null,
                'without_files' => (bool) ($payload['without_files'] ?? false),
                'print_option' => $payload['print_option'] ?? null,
                'service_option' => $payload['service_option'] ?? null,
                'sections' => $payload['sections'],
                'inventory_deduction' => $plannedStock,
                'page_count' => isset($payload['page_count']) ? (int) $payload['page_count'] : null,
                'total' => $total,
                'price_profile' => $priceProfile,
                'status' => $initialStatus,
                'pending_reason' => $initialStatus === 'pending' ? $pendingReason : null,
                'pending_note' => $initialStatus === 'pending' ? ($payload['pending_note'] ?? null) : null,
                'assigned_to' => $initialStatus === 'pending' && ! empty($payload['assigned_to']) ? (int) $payload['assigned_to'] : null,
                'pending_since' => $initialStatus === 'pending' ? now() : null,
                'payment_type'     => $payload['payment_type'] ?? 'instant',
                'inventory_source' => $payload['inventory_source'] ?? 'company',
                'client_inventory_id' => isset($payload['client_inventory_id']) ? (int) $payload['client_inventory_id'] : null,
            ];

            if (! empty($payload['ready_product_items']) && is_array($payload['ready_product_items'])) {
                $createPayload['ready_product_items'] = $payload['ready_product_items'];
            }

            if ($this->hasExecutionColumns()) {
                $createPayload['steps_progress'] = null;
                $createPayload['execution_status'] = 'not_started';
                $createPayload['execution_started_at'] = null;
            }

            $workOrder = WorkOrder::create($createPayload);

            for ($attempt = 0; $attempt < 8; $attempt++) {
                try {
                    $workOrder->barcode_value = $this->allocateWorkOrderBarcode();
                    $workOrder->save();
                    break;
                } catch (QueryException $e) {
                    $sqlState = $e->errorInfo[0] ?? '';
                    if ($sqlState !== '23000' && $sqlState !== 'HY000') {
                        throw $e;
                    }
                    if ($attempt === 7) {
                        throw $e;
                    }
                }
            }

            // Client-type-aware side effects
            if ($initialStatus === 'confirmed') {
                $this->workOrderStockService->consume($workOrder, Auth::id());
                $this->clientBalanceService->chargeOnConfirm($workOrder->fresh(), Auth::id());
            }

            // Reserve machine / main warehouse slots for ready products (quantities via ready_products, or legacy ready_product_ids = 1 each)
            $readyInput = $payload['ready_products'] ?? $payload['ready_product_ids'] ?? [];
            if (! empty($readyInput) && is_array($readyInput)) {
                $readyInput = $this->mergeReadyProductSheetCounts($readyInput, $payload['ready_product_items'] ?? null);
                $reservationService = new ProductSlotReservationService();
                // Machine + main inventory slots are reserved on «بدأ التنفيذ», not on save.
                $reservationService->reserveForWorkOrder($workOrder, $readyInput, true);
            }
        });
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
            ], 422);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first(),
                'errors' => $e->errors(),
            ], 422);
        }

        // PDF bytes stay off the database transaction: rename the staged file, or move the upload.
        if ($workOrder && $localPdfToken !== '') {
            try {
                app(WorkOrderPdfInbox::class)->attachToWorkOrder($workOrder, $localPdfToken, (int) $payload['client_id']);
                $workOrder->refresh();
            } catch (\Throwable $e) {
                report($e);

                return response()->json([
                    'success' => false,
                    'message' => 'تم حفظ الفاتورة لكن تعذر حفظ ملف PDF: '.$e->getMessage(),
                ], 500);
            }
        } elseif ($workOrder && $request->hasFile('pdf_file')) {
            $this->storeWorkOrderPdf($workOrder, $request->file('pdf_file'), (int) $payload['client_id']);
            $workOrder->refresh();
        }

        $inventoryWarning = null;
        // Must use $payload: multipart/form-data sends JSON in "data" only — $request->work_order_items is empty.
        $itemsFromPayload = $payload['work_order_items'] ?? null;
        if (is_array($itemsFromPayload) && $itemsFromPayload !== []) {
            try {
                // Physical machine + main slots and stand cells are reserved when the user clicks "بدأ التنفيذ", not on save.
                $this->workOrderInventoryService->reserveAll($workOrder, $itemsFromPayload, true);
            } catch (ValidationException $e) {
                $inventoryWarning = 'تم حفظ الفاتورة لكن تعذّر إنشاء بنود الإنتاج: '.collect($e->errors())->flatten()->first();
            } catch (\Throwable $e) {
                report($e);
                $inventoryWarning = 'تم حفظ الفاتورة لكن تعذّر إنشاء بنود الإنتاج: '.$e->getMessage();
            }
        }

        // مراحل الانتاج: من أقسام الفاتورة تلقائياً (بدون زر يدوي)
        try {
            $this->syncProductionStagesFromSections($workOrder);
        } catch (\Throwable $e) {
            report($e);
        }

        $workOrder = $workOrder->fresh() ?? $workOrder;
        $workOrder->load(['client:id,code,name,email,phone,mobile,company,address,commerce_type,balance', 'creator:id,name,email']);

        $this->queueWorkOrderSubmittedClientEmail($workOrder);

        // Normal path: confirmed WOs start execution immediately (accountant pending is the exception).
        $executionWarning = null;
        if ($workOrder->status === 'confirmed') {
            try {
                $workOrder = $this->autoStartExecution($workOrder);
            } catch (\Throwable $e) {
                report($e);
                $reason = $e instanceof ValidationException
                    ? (collect($e->errors())->flatten()->first() ?: $e->getMessage())
                    : $e->getMessage();
                $executionWarning = 'تم حفظ الفاتورة لكن تعذّر بدء التنفيذ تلقائياً: '.$reason;
            }
        }

        $message = 'تم حفظ الفاتورة بنجاح';
        if ($workOrder->status === 'confirmed'
            && ($workOrder->execution_status ?? 'not_started') !== 'not_started'
        ) {
            $message = 'تم حفظ الفاتورة وبدء التنفيذ بنجاح';
        }
        if ($inventoryWarning !== null) {
            $message = $inventoryWarning;
        }
        if ($executionWarning !== null) {
            $message = $executionWarning;
        }

        try {
            $formatted = $this->formatWorkOrder($workOrder->fresh() ?? $workOrder);
        } catch (\Throwable $e) {
            report($e);
            $formatted = [
                'id' => $workOrder->id,
                'invoice_number' => $workOrder->invoice_number,
                'status' => $workOrder->status,
                'execution_status' => $workOrder->execution_status ?? 'not_started',
                'execution_barcode_start' => $workOrder->execution_barcode_start,
                'execution_barcode_done' => $workOrder->execution_barcode_done,
                'client_id' => $workOrder->client_id,
                'sections' => $workOrder->sections,
                'total' => $workOrder->total,
            ];
            $message = 'تم حفظ الفاتورة بنجاح';
        }

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $formatted,
        ], 201);
    }

    private function queueWorkOrderSubmittedClientEmail(WorkOrder $workOrder): void
    {
        \App\Support\DetachedArtisan::run('submitted-mail', (int) $workOrder->id);
    }

    /**
     * GET /api/work-orders/pending
     */
    public function pendingIndex(Request $request): JsonResponse
    {
        $days = max(0, (int) $request->query('stale_days', 2));
        $query = WorkOrder::query()
            ->with(['client:id,code,name,commerce_type', 'assignee:id,name,email'])
            ->where('status', 'pending')
            ->orderBy('pending_since')
            ->orderBy('id');
        if ($request->filled('pending_reason')) {
            $query->where('pending_reason', $request->pending_reason);
        }
        if ($request->filled('assigned_to')) {
            $query->where('assigned_to', (int) $request->assigned_to);
        }
        $rows = $query->get()->map(function (WorkOrder $wo) use ($days) {
            $since = $wo->pending_since ?? $wo->created_at;
            $ageDays = $since ? now()->diffInDays($since) : 0;
            return [
                'id' => $wo->id,
                'invoice_number' => $wo->invoice_number,
                'client_code' => $wo->client?->code,
                'client_name' => $wo->client?->name,
                'pending_reason' => $wo->pending_reason,
                'pending_note' => $wo->pending_note,
                'assigned_to' => $wo->assigned_to,
                'assignee_name' => $wo->assignee?->name,
                'pending_since' => optional($since)->toDateTimeString(),
                'age_days' => $ageDays,
                'stale' => $ageDays >= $days,
                'total' => $wo->total,
                'price_profile' => $wo->price_profile,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $rows,
            'count' => $rows->count(),
            'stale_days' => $days,
        ]);
    }

    public function pendingAssign(Request $request, int $id): JsonResponse
    {
        $wo = WorkOrder::find($id);
        if (! $wo || $wo->status !== 'pending') {
            return response()->json(['success' => false, 'message' => 'الأمر غير موجود أو ليس معلقاً'], 404);
        }
        $validator = Validator::make($request->all(), [
            'assigned_to' => 'nullable|exists:users,id',
            'note' => 'nullable|string|max:1000',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }
        $assignee = $request->input('assigned_to', Auth::id());
        $wo->assigned_to = $assignee;
        $wo->save();
        $this->workOrderStatusService->recordAction($wo->id, Auth::id(), 'assign', $request->input('note'), [
            'assigned_to' => $assignee,
        ]);

        return response()->json(['success' => true, 'message' => 'تم التعيين', 'data' => $this->formatWorkOrder($wo->fresh())]);
    }

    public function pendingApprove(Request $request, int $id): JsonResponse
    {
        $wo = WorkOrder::find($id);
        if (! $wo || $wo->status !== 'pending') {
            return response()->json(['success' => false, 'message' => 'الأمر غير موجود أو ليس معلقاً'], 404);
        }

        $validator = Validator::make($request->all(), [
            'allow_balance_override' => 'nullable|boolean',
            'override_note' => 'nullable|string|max:1000',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $allowOverride = (bool) $request->boolean('allow_balance_override');
        $overrideNote = trim((string) $request->input('override_note', ''));

        try {
            $wo = $this->workOrderStatusService->transition(
                $wo,
                'confirmed',
                Auth::user(),
                'اعتماد أمر معلق',
                [
                    'allow_balance_override' => $allowOverride,
                    'override_note' => $overrideNote !== ''
                        ? $overrideNote
                        : ($allowOverride ? 'تجاوز رصيد بواسطة المحاسب — مطلوب التحصيل فورًا' : ''),
                ]
            );
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
                'error_code' => 'insufficient_stock',
            ], 422);
        } catch (ValidationException $e) {
            $message = collect($e->errors())->flatten()->first();
            $isBalance = is_string($message) && (
                str_contains($message, 'الرصيد غير كاف')
                || str_contains($message, 'تجاوز حد الائتمان')
                || isset($e->errors()['balance'])
            );

            return response()->json([
                'success' => false,
                'message' => $message,
                'errors' => $e->errors(),
                'error_code' => $isBalance ? 'insufficient_balance' : 'validation_error',
                'can_override_balance' => $isBalance,
            ], 422);
        }

        $due = \App\Models\ClientCollectionDue::where('work_order_id', $wo->id)->where('status', 'open')->first();

        // After accountant approval, start production immediately (same as a normal save).
        $executionWarning = null;
        try {
            $wo = $this->autoStartExecution($wo->fresh());
        } catch (\Throwable $e) {
            report($e);
            $reason = $e instanceof ValidationException
                ? (collect($e->errors())->flatten()->first() ?: $e->getMessage())
                : $e->getMessage();
            $executionWarning = 'تم الاعتماد لكن تعذّر بدء التنفيذ تلقائياً: '.$reason;
        }

        $message = $due
            ? 'تم اعتماد أمر الشغل مع تسجيل مستحق تحصيل عاجل بقيمة '.number_format((float) $due->amount, 2, '.', '').' ج.م'
            : 'تم اعتماد أمر الشغل وبدء التنفيذ';
        if ($executionWarning !== null) {
            $message = ($due
                ? 'تم اعتماد أمر الشغل مع تسجيل مستحق تحصيل عاجل. '
                : 'تم اعتماد أمر الشغل. ').$executionWarning;
        }

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $this->formatWorkOrder($wo->fresh()),
            'collection_due' => $due ? [
                'id' => $due->id,
                'amount' => (float) $due->amount,
                'urgency' => $due->urgency,
                'status' => $due->status,
            ] : null,
        ]);
    }

    /**
     * POST /api/work-orders/{workOrder}/execute
     * Approve pending (school or any pending reason) → confirmed.
     */
    public function manualExecute(WorkOrder $workOrder): JsonResponse
    {
        if ($workOrder->status !== 'pending') {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن تنفيذ أمر شغل بهذه الحالة: ' . $workOrder->status,
            ], 422);
        }

        $allowOverride = (bool) request()->boolean('allow_balance_override');
        try {
            $workOrder = $this->workOrderStatusService->transition(
                $workOrder,
                'confirmed',
                Auth::user(),
                'تنفيذ أمر معلق',
                [
                    'allow_balance_override' => $allowOverride,
                    'override_note' => $allowOverride
                        ? trim((string) request()->input('override_note', 'تجاوز رصيد عند التنفيذ اليدوي'))
                        : '',
                ]
            );
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
                'error_code' => 'insufficient_stock',
            ], 422);
        } catch (ValidationException $e) {
            $message = collect($e->errors())->flatten()->first();
            $isBalance = is_string($message) && (
                str_contains($message, 'الرصيد غير كاف')
                || str_contains($message, 'تجاوز حد الائتمان')
                || isset($e->errors()['balance'])
            );

            return response()->json([
                'success' => false,
                'message' => $message,
                'errors' => $e->errors(),
                'error_code' => $isBalance ? 'insufficient_balance' : 'validation_error',
                'can_override_balance' => $isBalance,
            ], 422);
        }

        $executionWarning = null;
        try {
            $workOrder = $this->autoStartExecution($workOrder->fresh());
        } catch (\Throwable $e) {
            report($e);
            $reason = $e instanceof ValidationException
                ? (collect($e->errors())->flatten()->first() ?: $e->getMessage())
                : $e->getMessage();
            $executionWarning = 'تم التأكيد لكن تعذّر بدء التنفيذ تلقائياً: '.$reason;
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatWorkOrder($workOrder->fresh()),
            'message' => $executionWarning ?? 'تم تنفيذ أمر الشغل وبدء الإنتاج بنجاح',
        ]);
    }

    /**
     * Manager credit after production has started, or for a legacy order.
     */
    public function manualBalanceCredit(Request $request, int $id): JsonResponse
    {
        $user = Auth::user();
        if (! $user || $user->role !== 'admin') {
            return response()->json([
                'success' => false,
                'message' => 'إضافة الرصيد اليدوية مسموحة للمدير فقط.',
            ], 403);
        }

        $workOrder = WorkOrder::find($id);
        if (! $workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'reason' => 'required|string|max:500',
        ]);

        try {
            $log = $this->clientBalanceService->manualCredit(
                $workOrder,
                (float) $validated['amount'],
                (string) $validated['reason'],
                $user
            );
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first(),
                'errors' => $e->errors(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'تمت إضافة الرصيد',
            'data' => [
                'balance' => (float) Client::find($workOrder->client_id)?->balance,
                'log_id' => $log->id,
                'amount_delta' => (float) $log->amount_delta,
            ],
        ]);
    }

    private function validatePdfUpload(\Illuminate\Http\UploadedFile $file): ?string
    {
        if ($file->getSize() <= 0) {
            return 'ملف PDF فارغ';
        }
        if ($file->getSize() > 2 * 1024 * 1024 * 1024) {
            return 'حجم ملف PDF يجب أن يكون أقل من 2 جيجابايت';
        }
        $handle = fopen($file->getRealPath(), 'rb');
        $header = $handle ? (string) fread($handle, 5) : '';
        if (is_resource($handle)) {
            fclose($handle);
        }
        if (! str_starts_with($header, '%PDF')) {
            return 'يجب رفع ملف PDF صالح';
        }

        return null;
    }

    /**
     * Persist a PDF under work_order_pdfs/{client_slug}/ and update pdf_file_path (max 2GB).
     */
    private function storeWorkOrderPdf(WorkOrder $workOrder, \Illuminate\Http\UploadedFile $file, int $clientId): string
    {
        $clientForFolder = Client::find($clientId);
        $clientName = $clientForFolder && $clientForFolder->name
            ? preg_replace('/[^\p{L}\p{N}\s\-_]/u', '', $clientForFolder->name)
            : 'client';
        $clientName = trim((string) $clientName) ?: 'client';
        $clientName = Str::slug($clientName, '_');
        $dir = 'work_order_pdfs/'.$clientName;
        $filename = 'work_order_'.$workOrder->id.'_'.time().'_'.Str::slug($file->getClientOriginalName());
        if (! Str::endsWith(strtolower($filename), '.pdf')) {
            $filename .= '.pdf';
        }

        $oldPath = $workOrder->pdf_file_path;
        Storage::disk('local')->makeDirectory($dir);
        $absoluteDir = Storage::disk('local')->path($dir);
        $file->move($absoluteDir, $filename);
        $path = $dir.'/'.$filename;
        $workOrder->update(['pdf_file_path' => $path]);

        if ($oldPath && $oldPath !== $path && Storage::disk('local')->exists($oldPath)) {
            Storage::disk('local')->delete($oldPath);
        }

        return $path;
    }

    /**
     * Download or view PDF file attached to work order (stored in storage by client name).
     */
    public function downloadPdf(int $id)
    {
        try {
            $workOrder = WorkOrder::find($id);
            if (!$workOrder || !$workOrder->pdf_file_path) {
                return response()->json([
                    'success' => false,
                    'message' => 'الملف غير موجود',
                ], 404);
            }
            $path = $workOrder->pdf_file_path;
            if (!Storage::disk('local')->exists($path)) {
                return response()->json([
                    'success' => false,
                    'message' => 'الملف غير موجود على الخادم',
                ], 404);
            }
            $filename = basename($path);
            $safeName = str_replace(['"', "\r", "\n"], ['%22', '', ''], $filename);
            return response()->file(Storage::disk('local')->path($path), [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="' . $safeName . '"',
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في الخادم: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get a single work order with full details.
     */
    public function show(int $id)
    {
        $with = ['client', 'creator:id,name,email', 'productionSteps'];
        if (Schema::hasTable('machine_print_jobs')) {
            $with[] = 'printJobs.machine:id,name';
        }
        $workOrder = WorkOrder::with($with)->find($id);

        if (!$workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatWorkOrder($workOrder),
        ]);
    }

    /**
     * Public JSON for a work order (no auth) — barcode / QR landing page.
     */
    public function publicShow(int $id): JsonResponse
    {
        $workOrder = WorkOrder::with([
            'client:id,code,name,email,phone,mobile,company,address',
            'creator:id,name',
            'workOrderItems.printerGroup:id,name',
            'workOrderItems.machine:id,name',
            'productionSteps',
        ])->find($id);

        if (! $workOrder) {
            return response()->json(['message' => 'Work order not found'], 404);
        }

        return response()->json($this->publicWorkOrderPayload($workOrder));
    }

    /**
     * Public lookup by barcode WR##### (discover / scanner).
     */
    public function publicShowByBarcode(string $code): JsonResponse
    {
        $normalized = strtoupper(trim($code));
        if (! preg_match('/^WR\d{5}$/', $normalized)) {
            return response()->json(['message' => 'Invalid barcode'], 422);
        }

        $workOrder = WorkOrder::with([
            'client:id,code,name,email,phone,mobile,company,address',
            'creator:id,name',
            'workOrderItems.printerGroup:id,name',
            'workOrderItems.machine:id,name',
            'productionSteps',
        ])->where('barcode_value', $normalized)->first();

        if (! $workOrder) {
            return response()->json(['message' => 'Work order not found'], 404);
        }

        return response()->json($this->publicWorkOrderPayload($workOrder));
    }

    public function start(int $id)
    {
        try {
            $workOrder = WorkOrder::findOrFail($id);
            $workOrder = $this->autoStartExecution($workOrder, true);
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
                'error_code' => 'insufficient_stock',
                'shortages' => $e->shortages,
            ], 422);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first(),
                'errors' => $e->errors(),
            ], 422);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم بدء التنفيذ بنجاح',
            'data' => $this->formatWorkOrder($workOrder->fresh()),
        ]);
    }

    /**
     * Start production for a confirmed work order (reserve slots + init steps).
     * Idempotent when already started unless $failIfAlreadyStarted is true (manual /start API).
     */
    private function autoStartExecution(WorkOrder $workOrder, bool $failIfAlreadyStarted = false): WorkOrder
    {
        $workOrder = $workOrder->fresh() ?? $workOrder;
        if ($workOrder->status !== 'confirmed') {
            throw new \RuntimeException('لا يمكن بدء التنفيذ إلا بعد التأكيد');
        }

        $status = trim((string) ($workOrder->execution_status ?? ''));
        if ($status === '') {
            $status = 'not_started';
        }
        if ($status !== 'not_started') {
            if ($failIfAlreadyStarted) {
                throw new \RuntimeException('تم بدء التنفيذ بالفعل');
            }

            return $workOrder;
        }

        DB::transaction(function () use ($workOrder) {
            $locked = WorkOrder::lockForUpdate()->findOrFail($workOrder->id);
            $lockedStatus = trim((string) ($locked->execution_status ?? ''));
            if ($lockedStatus === '') {
                $lockedStatus = 'not_started';
            }
            if ($lockedStatus !== 'not_started') {
                return;
            }

            $this->workOrderInventoryService->dropDuplicateManualSectionItems($locked);
            $this->workOrderInventoryService->renameDoubledManualStageItems($locked);
            $this->workOrderInventoryService->collapseDuplicateManualFileItems($locked);
            $this->workOrderInventoryService->assignMachinesForPrinterGroupItems($locked);
        });

        $workOrder = $this->workOrderExecutionService->initializeWorkOrderSteps($workOrder->id);

        DB::transaction(function () use ($workOrder) {
            $locked = WorkOrder::lockForUpdate()->findOrFail($workOrder->id);
            $this->workOrderInventoryService->reservePhysicalSlotsForWorkOrder($locked);
            (new ProductSlotReservationService())->syncReservationMapFromItems($locked->fresh());
            $this->reserveInventoryStandCellsIfNeeded($locked);
        });
        \App\Support\DetachedArtisan::run('started-mail', (int) $workOrder->id);

        return $workOrder->fresh() ?? $workOrder;
    }

    /**
     * Reserve main + per-machine stand cells once, when execution starts (not on invoice save).
     */
    private function reserveInventoryStandCellsIfNeeded(WorkOrder $workOrder): void
    {
        if (! Schema::hasTable('inventory_stands') || ! Schema::hasTable('inventory_stand_cells')
            || ! Schema::hasColumn('work_orders', 'main_stand_cell_id')
            || ! Schema::hasColumn('work_order_items', 'cell_id')
            || ! Schema::hasColumn('work_order_items', 'stand_id')
        ) {
            return;
        }

        $wo = WorkOrder::with(['client:id,name', 'workOrderItems.printerGroup:id,name'])
            ->lockForUpdate()
            ->find($workOrder->id);
        if (! $wo) {
            throw new \RuntimeException('تعذر تحميل أمر الشغل');
        }

        if ($wo->main_stand_cell_id) {
            return;
        }

        InventoryStandCell::query()
            ->whereNull('work_order_id')
            ->where('status', '!=', 'free')
            ->update([
                'status' => 'free',
                'reserved_for' => null,
                'work_order_item_ref' => null,
                'client_name' => null,
                'reserved_at' => null,
            ]);

        $mainStand = InventoryStand::query()->main()->lockForUpdate()->first();
        if (! $mainStand) {
            Log::warning('work_order stand reservation skipped: no main inventory stand', [
                'work_order_id' => $wo->id,
                'hint' => 'Add a row in inventory_stands with type = main (see docs or admin UI).',
            ]);

            return;
        }

        $mainCell = InventoryStandCell::query()
            ->where('stand_id', $mainStand->id)
            ->where('status', 'free')
            ->orderBy('row_label')
            ->orderBy('col_label')
            ->lockForUpdate()
            ->first();

        if (! $mainCell) {
            Log::warning('work_order stand reservation skipped: main stand has no free cell', [
                'work_order_id' => $wo->id,
                'main_stand_id' => $mainStand->id,
            ]);

            return;
        }

        $mainCell->reserve($wo, 'final_product');
        $wo->main_stand_cell_id = $mainCell->id;
        $wo->save();

        /** @var \Illuminate\Database\Eloquent\Collection<int, WorkOrderItem> $items */
        $items = $wo->workOrderItems ?? collect();
        foreach ($items as $item) {
            if (! empty($item->cell_id)) {
                continue;
            }
            $machineName = $item->printerGroup?->name;
            if (! $machineName) {
                continue;
            }

            $stand = InventoryStand::query()->machine($machineName)->lockForUpdate()->first();
            if (! $stand) {
                continue;
            }

            $cell = InventoryStandCell::query()
                ->where('stand_id', $stand->id)
                ->where('status', 'free')
                ->orderBy('row_label')
                ->orderBy('col_label')
                ->lockForUpdate()
                ->first();

            if (! $cell) {
                Log::warning('work_order machine stand cell skipped: stand full', [
                    'work_order_id' => $wo->id,
                    'work_order_item_id' => $item->id,
                    'machine_name' => $machineName,
                ]);

                continue;
            }

            $cell->reserve($wo, 'item', (string) ($item->item_name ?? null));
            $item->stand_id = $stand->id;
            $item->cell_id = $cell->id;
            $item->save();
        }
    }

    public function completeExecutionStep(int $id, string $stepId, Request $request)
    {
        try {
            $workOrder = DB::transaction(function () use ($id, $stepId, $request) {
                $workOrder = $this->workOrderExecutionService->completeWorkOrderStep($id, $stepId);
                $workOrder->refresh();
                if ($workOrder->execution_status === 'completed' && in_array($workOrder->status, ['confirmed', 'in_production'], true)) {
                    $workOrder->status = 'completed';
                    $workOrder->save();
                }
                $waste = $request->input('waste', []);
                if (is_array($waste) && $waste !== [] && $workOrder->fresh()->status === 'completed') {
                    $this->workOrderStockService->waste($workOrder, $waste, Auth::id());
                }

                return $workOrder->fresh();
            });
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
            ], 422);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم إتمام الخطوة بنجاح',
            'data' => $this->formatWorkOrder($workOrder),
        ]);
    }

    /**
     * Update work order (full: client, delivery, notes, status, sections and parts).
     * Accepts JSON (PUT) or multipart/form-data (POST) with optional "data" JSON + "pdf_file" (max 2GB).
     */
    public function update(Request $request, int $id)
    {
        $workOrder = WorkOrder::find($id);

        if (!$workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        if ($request->has('data')) {
            $decoded = json_decode($request->input('data'), true);
            if (! is_array($decoded)) {
                return response()->json([
                    'success' => false,
                    'message' => 'بيانات غير صالحة',
                ], 422);
            }
            $request->merge($decoded);
        }

        $validator = Validator::make($request->all(), [
            'status' => 'sometimes|string|in:draft,pending,confirmed,in_production,completed,cancelled',
            'reason' => 'nullable|string|max:500',
            'cancel_reason' => 'nullable|string|max:500',
            'page_count' => 'nullable|integer|min:1|max:100000',
            'inventory_deduction' => 'nullable|array',
            'inventory_deductions' => 'nullable|array',
            'client_inventory_id' => 'nullable|integer|exists:client_inventory,id',
            'client_inventory_quantity' => 'nullable|integer|min:1',
            'client_inventory_unit' => 'nullable|string|max:50',
            'inventory_source' => 'nullable|in:company,client',
            'client_id' => 'sometimes|integer|exists:clients,id',
            'delivery_date' => 'nullable|date',
            'delivery_after_minutes' => 'nullable|integer|min:0',
            'notes' => 'nullable|string|max:5000',
            'without_files' => 'nullable|boolean',
            'print_option' => 'nullable|string|max:32',
            'service_option' => 'nullable|string|max:32',
            'sections' => 'sometimes|array',
            'sections.*.sectionTitle' => 'required_with:sections|string',
            'sections.*.parts' => 'required_with:sections|array',
            'sections.*.parts.*.label' => 'required_with:sections|string',
            'sections.*.parts.*.quantity' => 'required_with:sections|numeric|min:0',
            'sections.*.parts.*.unitPrice' => 'required_with:sections|numeric|min:0',
            'sections.*.parts.*.total' => 'required_with:sections|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $touchesStock = $request->has('inventory_deductions')
            || $request->has('inventory_deduction')
            || $request->has('client_inventory_quantity')
            || ($request->has('client_inventory_id') && $request->input('inventory_source', $workOrder->inventory_source) === 'client');

        $existingPlan = is_array($workOrder->inventory_deduction) ? $workOrder->inventory_deduction : [];
        $usesMaterialStock = collect($existingPlan)->contains(fn ($line) => is_array($line) && ($line['stock_type'] ?? '') === \App\Services\MaterialStockService::TYPE);
        $materialUpdate = null;
        if (! $touchesStock && $request->input('status') !== 'cancelled'
            && ($request->has('sections') || $request->has('client_id') || $request->has('inventory_source'))) {
            $nextSections = $request->has('sections') && is_array($request->sections)
                ? $request->sections
                : (array) $workOrder->sections;
            $nextHasMaterials = collect($nextSections)->contains(function ($section) {
                foreach (($section['parts'] ?? []) as $part) {
                    foreach (($part['descriptionLines'] ?? []) as $line) {
                        if (is_array($line) && in_array($line['label'] ?? '', ['stock_material_id', 'خامة - وزن'], true)) {
                            return true;
                        }
                    }
                }

                return false;
            });
            // A total-only adjustment replaces sections with a single price line; keep its stock plan.
            if ($usesMaterialStock && $nextHasMaterials) {
                $source = (string) $request->input('inventory_source', $workOrder->inventory_source ?? 'company');
                try {
                    $materialUpdate = $this->workOrderStockService->buildPlan([
                        'material_inventory' => true,
                        'sections' => $nextSections,
                        'inventory_source' => $source,
                    ], (int) $request->input('client_id', $workOrder->client_id));
                } catch (\Illuminate\Validation\ValidationException $e) {
                    return response()->json([
                        'success' => false,
                        'message' => collect($e->errors())->flatten()->first(),
                        'errors' => $e->errors(),
                    ], 422);
                }
                $signature = fn (array $plan) => collect($plan)->map(fn ($l) => [
                    (int) ($l['product_material_id'] ?? 0),
                    (int) ($l['product_size_id'] ?? 0),
                    (int) ($l['client_id'] ?? 0),
                    (int) ($l['quantity'] ?? 0),
                ])->sortBy(fn ($l) => implode(':', $l))->values()->all();
                if ($signature($materialUpdate) === $signature($existingPlan)) {
                    $materialUpdate = null;
                } else {
                    $touchesStock = true;
                }
            }
        }

        if ($touchesStock && $request->input('status') !== 'cancelled') {
            if ($workOrder->stock_consumed_legacy) {
                return response()->json([
                    'success' => false,
                    'message' => 'لا يمكن تعديل خامات أمر قديم بلا خطة مخزون موثوقة. استخدم تسوية يدوية بسبب.',
                ], 422);
            }
            if ($this->workOrderStockService->productionStarted($workOrder)) {
                return response()->json([
                    'success' => false,
                    'message' => 'لا يمكن تعديل الخامات بعد بدء الإنتاج. استخدم تسوية يدوية بسبب.',
                ], 422);
            }
            try {
                $plan = $materialUpdate ?? $this->workOrderStockService->buildPlan(
                    array_merge($workOrder->toArray(), $request->all()),
                    (int) ($request->input('client_id') ?? $workOrder->client_id)
                );
                $this->workOrderStockService->applyDifference($workOrder, $plan, Auth::id());
                $workOrder->refresh();
            } catch (InsufficientStockException $e) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage(),
                    'item' => $e->itemName,
                    'available' => $e->available,
                    'required' => $e->required,
                ], 422);
            } catch (ValidationException $e) {
                return response()->json([
                    'success' => false,
                    'message' => collect($e->errors())->flatten()->first(),
                    'errors' => $e->errors(),
                ], 422);
            }
        }

        if ($request->has('client_id')) {
            $workOrder->client_id = (int) $request->client_id;
        }
        if ($request->has('delivery_date')) {
            $workOrder->delivery_date = $request->delivery_date ? $request->delivery_date : null;
        }
        if ($request->has('delivery_after_minutes')) {
            $workOrder->delivery_after_minutes = $request->delivery_after_minutes ? (int) $request->delivery_after_minutes : null;
        }
        if ($request->has('notes')) {
            $workOrder->notes = $request->notes;
        }
        if ($request->has('without_files')) {
            $workOrder->without_files = (bool) $request->without_files;
        }
        if ($request->has('print_option')) {
            $workOrder->print_option = $request->print_option;
        }
        if ($request->has('service_option')) {
            $workOrder->service_option = $request->service_option;
        }
        if ($request->has('sections') && is_array($request->sections)) {
            $total = 0;
            foreach ($request->sections as $section) {
                foreach ($section['parts'] ?? [] as $part) {
                    $total += (float) ($part['total'] ?? 0);
                }
            }
            $total = round($total, 2);
            $oldTotal = round((float) $workOrder->total, 2);
            if ($request->input('status') !== 'cancelled' && abs($total - $oldTotal) >= 0.009) {
                if ($workOrder->stock_consumed_legacy) {
                    return response()->json([
                        'success' => false,
                        'message' => 'لا يمكن تعديل إجمالي أمر قديم تلقائياً. استخدم إضافة رصيد يدوية بسبب.',
                    ], 422);
                }
                if ($this->workOrderStockService->productionStarted($workOrder)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'لا يمكن تعديل الإجمالي بعد بدء الإنتاج.',
                    ], 422);
                }
                try {
                    $this->clientBalanceService->applyTotalDifference($workOrder, $oldTotal, $total, Auth::id());
                } catch (ValidationException $e) {
                    return response()->json([
                        'success' => false,
                        'message' => collect($e->errors())->flatten()->first(),
                        'errors' => $e->errors(),
                    ], 422);
                }
            }
            $workOrder->sections = $request->sections;
            $workOrder->total = $total;
        }
        if ($request->exists('page_count')) {
            $workOrder->page_count = $request->page_count !== null ? (int) $request->page_count : null;
        }

        if ($request->hasFile('pdf_file')) {
            $pdfError = $this->validatePdfUpload($request->file('pdf_file'));
            if ($pdfError !== null) {
                return response()->json([
                    'success' => false,
                    'message' => $pdfError,
                ], 422);
            }
        }

        $workOrder->save();

        if ($request->hasFile('pdf_file')) {
            $this->storeWorkOrderPdf(
                $workOrder,
                $request->file('pdf_file'),
                (int) ($request->input('client_id') ?? $workOrder->client_id)
            );
            $workOrder->refresh();
        }

        if ($request->has('status') && $request->status !== $workOrder->status) {
            try {
                $workOrder = $this->workOrderStatusService->transition(
                    $workOrder,
                    (string) $request->status,
                    Auth::user(),
                    $request->input('reason') ?? $request->input('cancel_reason')
                );
            } catch (InsufficientStockException $e) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage(),
                    'item' => $e->itemName,
                    'available' => $e->available,
                    'required' => $e->required,
                ], 422);
            } catch (ValidationException $e) {
                return response()->json([
                    'success' => false,
                    'message' => collect($e->errors())->flatten()->first(),
                    'errors' => $e->errors(),
                ], 422);
            }
        }

        if ($request->has('sections') && is_array($request->sections)) {
            $this->syncProductionStagesFromSections($workOrder, true);
        }

        $workOrder->load(['client', 'creator:id,name,email']);

        $message = 'تم التحديث بنجاح';
        if ($workOrder->stock_consumed_legacy && $request->input('status') === 'cancelled') {
            $message = 'تم الإلغاء دون إرجاع المخزون. سجّل تسوية يدوية بسبب.';
        }

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $this->formatWorkOrder($workOrder),
        ]);
    }

    /**
     * Delete work order.
     */
    public function destroy(int $id)
    {
        $workOrder = WorkOrder::find($id);

        if (!$workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        if ($workOrder->stock_consumed_legacy) {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن حذف أمر قديم بلا خطة مخزون موثوقة، ولن يُرجَع المخزون تلقائياً. ألغِ الأمر بسبب، ثم سجّل تسوية يدوية.',
            ], 422);
        }

        if ($this->workOrderStockService->productionStarted($workOrder)) {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن حذف أمر بدأ إنتاجه. استخدم تسوية يدوية بسبب.',
            ], 422);
        }

        DB::transaction(function () use ($workOrder) {
            $this->workOrderStockService->returnAll($workOrder, Auth::id(), 'حذف أمر الشغل');
            $this->clientBalanceService->reverseOpenCharge($workOrder, Auth::id());
        });

        $this->workOrderInventoryService->releaseAll($workOrder);

        // Release machine_inventory_slots reserved by this work order
        \App\Models\MachineInventorySlot::where('work_order_id', $workOrder->id)
            ->update([
                'work_order_id'      => null,
                'work_order_item_id' => null,
                'is_reserved'        => false,
                'reserved_at'        => null,
            ]);

        // Release main_inventory_slots reserved by this work order
        \App\Models\MainInventorySlot::where('work_order_id', $workOrder->id)
            ->update([
                'work_order_id' => null,
                'is_reserved'   => false,
                'reserved_at'   => null,
            ]);

        // Release stand reservations (main + item cells)
        try {
            if (Schema::hasTable('inventory_stand_cells') && Schema::hasColumn('work_orders', 'main_stand_cell_id')) {
                $workOrder->load(['mainStandCell', 'workOrderItems']);
                $workOrder->mainStandCell?->release();

                foreach (($workOrder->workOrderItems ?? []) as $item) {
                    if (!empty($item->cell_id)) {
                        $cell = InventoryStandCell::find($item->cell_id);
                        $cell?->release();
                    }
                }
            }
        } catch (\Throwable $e) {
            // best-effort release; continue deleting
        }

        $workOrder->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف أمر الشغل بنجاح',
        ]);
    }

    /**
     * List production steps for a work order. Creates default steps if none exist.
     */
    public function steps(int $id)
    {
        $workOrder = WorkOrder::find($id);

        if (!$workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        $steps = $workOrder->productionSteps()->get();

        if ($steps->isEmpty()) {
            $steps = $this->createDefaultSteps($workOrder);
        }

        return response()->json([
            'success' => true,
            'data' => $steps->map(fn (WorkOrderProductionStep $s) => [
                'id' => $s->id,
                'work_order_id' => $s->work_order_id,
                'step_name' => $s->step_name,
                'step_order' => $s->step_order,
                'status' => $s->status,
                'completed_at' => $s->completed_at?->format('Y-m-d H:i:s'),
                'created_at' => $s->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $s->updated_at->format('Y-m-d H:i:s'),
            ])->values()->all(),
        ]);
    }

    /**
     * Mark a production step as completed. Validates sequence on backend (step N-1 must be completed).
     * Uses lockForUpdate to prevent race conditions.
     */
    public function completeStep(int $id, int $stepId)
    {
        $workOrder = WorkOrder::find($id);

        if (!$workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        $result = DB::transaction(function () use ($workOrder, $stepId) {
            $step = WorkOrderProductionStep::where('work_order_id', $workOrder->id)
                ->where('id', $stepId)
                ->lockForUpdate()
                ->first();

            if (!$step) {
                return ['success' => false, 'message' => 'الخطوة غير موجودة', 'code' => 404];
            }

            if ($step->status === 'completed') {
                return ['success' => true, 'message' => 'الخطوة مكتملة مسبقاً', 'data' => $this->formatStep($step)];
            }

            if ($step->status !== 'active') {
                return ['success' => false, 'message' => 'لا يمكن إتمام خطوة غير مفعّلة. يجب إكمال الخطوات بالترتيب.', 'code' => 422];
            }

            $previous = WorkOrderProductionStep::where('work_order_id', $workOrder->id)
                ->where('step_order', $step->step_order - 1)
                ->first();

            if ($previous && $previous->status !== 'completed') {
                return ['success' => false, 'message' => 'يجب إكمال الخطوة السابقة أولاً.', 'code' => 422];
            }

            $step->status = 'completed';
            $step->completed_at = now();
            $step->save();

            $next = WorkOrderProductionStep::where('work_order_id', $workOrder->id)
                ->where('step_order', $step->step_order + 1)
                ->first();

            if ($next) {
                $next->status = 'active';
                $next->save();
            }

            $steps = $workOrder->productionSteps()->get();

            return [
                'success' => true,
                'message' => 'تم إتمام الخطوة بنجاح',
                'data' => $steps->map(fn (WorkOrderProductionStep $s) => $this->formatStep($s))->values()->all(),
            ];
        });

        if (!$result['success']) {
            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], $result['code'] ?? 422);
        }

        return response()->json([
            'success' => true,
            'message' => $result['message'],
            'data' => $result['data'],
        ]);
    }

    private function createDefaultSteps(WorkOrder $workOrder): \Illuminate\Database\Eloquent\Collection
    {
        $names = WorkOrderProductionStep::defaultStepNames();
        $order = 1;
        foreach ($names as $name) {
            WorkOrderProductionStep::create([
                'work_order_id' => $workOrder->id,
                'step_name' => $name,
                'step_order' => $order,
                'status' => $order === 1 ? 'active' : 'pending',
                'completed_at' => null,
            ]);
            $order++;
        }
        return $workOrder->productionSteps()->get();
    }

    private function formatStep(WorkOrderProductionStep $s): array
    {
        return [
            'id' => $s->id,
            'work_order_id' => $s->work_order_id,
            'step_name' => $s->step_name,
            'step_order' => $s->step_order,
            'status' => $s->status,
            'completed_at' => $s->completed_at?->format('Y-m-d H:i:s'),
            'created_at' => $s->created_at->format('Y-m-d H:i:s'),
            'updated_at' => $s->updated_at->format('Y-m-d H:i:s'),
        ];
    }

    private function formatWorkOrder(WorkOrder $workOrder): array
    {
        $user = auth()->user();
        $isAdmin = auth()->check() && $user && $user->role === 'admin';
        $showPrices = $isAdmin
            || $this->userHasPermission($user, 'work_orders.pending')
            || $this->userHasPermission($user, 'clients.contract_school_followup');
        $hasExecutionColumns = $this->hasExecutionColumns();

        $workOrder->loadMissing(['workOrderItems.printerGroup:id,name', 'workOrderItems.machine:id,name']);

        $sections = $workOrder->sections;
        if (!$showPrices && is_array($sections)) {
            $sections = array_map(function (array $section): array {
                $section['parts'] = array_map(function (array $part): array {
                    unset($part['unitPrice'], $part['total']);
                    return $part;
                }, (array) ($section['parts'] ?? []));
                return $section;
            }, $sections);
        }

        $result = [
            'id' => $workOrder->id,
            'invoice_number' => $workOrder->invoice_number,
            'barcode_value' => $workOrder->barcode_value,
            'client_id' => $workOrder->client_id,
            'client' => $workOrder->client ? [
                'id'          => $workOrder->client->id,
                'code'        => $workOrder->client->code,
                'name'        => $workOrder->client->name,
                'email'       => $workOrder->client->email,
                'phone'       => $workOrder->client->phone,
                'mobile'      => $workOrder->client->mobile,
                'company'     => $workOrder->client->company,
                'address'     => $workOrder->client->address,
                'commerce_type' => $workOrder->client->commerce_type ?? 'individual',
                'balance' => (float) ($workOrder->client->balance ?? 0),
            ] : null,
            'created_by' => $workOrder->created_by,
            'creator' => $workOrder->creator ? [
                'id' => $workOrder->creator->id,
                'name' => $workOrder->creator->name,
                'email' => $workOrder->creator->email,
            ] : null,
            'delivery_date' => $workOrder->delivery_date?->format('Y-m-d'),
            'delivery_after_minutes' => $workOrder->delivery_after_minutes,
            'notes' => $workOrder->notes,
            'pdf_file_path' => $workOrder->pdf_file_path,
            'without_files' => $workOrder->without_files,
            'print_option' => $workOrder->print_option,
            'service_option' => $workOrder->service_option,
            'sections' => $sections,
            'total' => $showPrices ? (float) $workOrder->total : null,
            'inventory_deduction' => $workOrder->inventory_deduction,
            'page_count' => $workOrder->page_count,
            'stock_lines' => Schema::hasTable('work_order_stock_lines')
                ? $workOrder->stockLines()->get(['id', 'stock_type', 'stock_id', 'quantity', 'returned_at'])
                : [],
            'print_jobs' => (static function () use ($workOrder) {
                if (! Schema::hasTable('machine_print_jobs')) {
                    return [];
                }
                $jobs = $workOrder->relationLoaded('printJobs')
                    ? $workOrder->printJobs
                    : $workOrder->printJobs()->with('machine:id,name')->get();

                return $jobs->map(fn ($j) => [
                    'id' => $j->id,
                    'machine_id' => $j->machine_id,
                    'machine' => $j->machine ? ['id' => $j->machine->id, 'name' => $j->machine->name] : null,
                    'dfe_job_id' => $j->dfe_job_id,
                    'job_name' => $j->job_name,
                    'original_filename' => $j->original_filename,
                    'copies' => $j->copies,
                    'faces' => $j->faces,
                    'colors' => $j->colors,
                    'status' => $j->status,
                    'estimated_impressions' => $j->estimated_impressions,
                    'impressions' => $j->impressions,
                    'machine_counter_before' => $j->machine_counter_before,
                    'machine_counter_after' => $j->machine_counter_after,
                    'machine_counter_delta' => method_exists($j, 'meterDelta') ? $j->meterDelta() : null,
                    'sheets' => $j->sheets,
                    'completed_at' => $j->completed_at?->toISOString(),
                    'created_at' => $j->created_at?->toISOString(),
                ])->values()->all();
            })(),
            'printer_impressions' => (static function () use ($workOrder) {
                if (! Schema::hasTable('machine_print_jobs')) {
                    return null;
                }
                $jobs = $workOrder->relationLoaded('printJobs')
                    ? $workOrder->printJobs
                    : $workOrder->printJobs()->get();
                if ($jobs->isEmpty() || ! $jobs->contains(fn ($j) => $j->impressions !== null)) {
                    return null;
                }

                return (int) $jobs->sum(fn ($j) => (int) ($j->impressions ?? 0));
            })(),
            'printer_estimated_impressions' => (static function () use ($workOrder) {
                if (! Schema::hasTable('machine_print_jobs')) {
                    return null;
                }
                $jobs = $workOrder->relationLoaded('printJobs')
                    ? $workOrder->printJobs
                    : $workOrder->printJobs()->get();
                if ($jobs->isEmpty()) {
                    return null;
                }

                return (int) $jobs->sum(fn ($j) => (int) ($j->estimated_impressions ?? 0));
            })(),
            'printer_counter_before' => (static function () use ($workOrder) {
                if (! Schema::hasTable('machine_print_jobs')) {
                    return null;
                }
                $jobs = $workOrder->relationLoaded('printJobs')
                    ? $workOrder->printJobs
                    : $workOrder->printJobs()->get();
                $vals = $jobs->pluck('machine_counter_before')->filter(fn ($v) => $v !== null);
                return $vals->isEmpty() ? null : (int) $vals->min();
            })(),
            'printer_counter_after' => (static function () use ($workOrder) {
                if (! Schema::hasTable('machine_print_jobs')) {
                    return null;
                }
                $jobs = $workOrder->relationLoaded('printJobs')
                    ? $workOrder->printJobs
                    : $workOrder->printJobs()->get();
                $vals = $jobs->pluck('machine_counter_after')->filter(fn ($v) => $v !== null);
                return $vals->isEmpty() ? null : (int) $vals->max();
            })(),
            'status' => $workOrder->status,
            'price_profile' => $workOrder->price_profile,
            'pending_reason' => $workOrder->pending_reason,
            'pending_note' => $workOrder->pending_note,
            'assigned_to' => $workOrder->assigned_to,
            'pending_since' => $workOrder->pending_since?->toDateTimeString(),
            'payment_type'     => $workOrder->payment_type ?? 'instant',
            'inventory_source' => $workOrder->inventory_source ?? 'company',
            'client_inventory_id'       => $workOrder->client_inventory_id,
            'client_inventory_deducted' => $workOrder->client_inventory_deducted,
            'steps_progress' => $hasExecutionColumns ? $workOrder->steps_progress : null,
            'execution_status' => $hasExecutionColumns ? ($workOrder->execution_status ?? 'not_started') : 'not_started',
            'execution_started_at' => $hasExecutionColumns ? $workOrder->execution_started_at?->toISOString() : null,
            'production_status' => $workOrder->getProductionStatusAttribute(),
            'ready_product_ids' => $workOrder->ready_product_ids,
            'ready_product_items' => $workOrder->ready_product_items,
            'product_slot_reservations' => $workOrder->product_slot_reservations,
            'items_initialized' => (bool) ($workOrder->items_initialized ?? false),
            'created_at' => $workOrder->created_at->format('Y-m-d H:i:s'),
            'updated_at' => $workOrder->updated_at->format('Y-m-d H:i:s'),
        ];

        if (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            if ($workOrder->execution_barcode_start) {
                $result['execution_barcode_start'] = $workOrder->execution_barcode_start;
            }
            if ($workOrder->execution_barcode_done) {
                $result['execution_barcode_done'] = $workOrder->execution_barcode_done;
            }
        }

        $itemBarcodes = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->whereNotNull('barcode_start')
            ->with(['workOrder:id,invoice_number', 'machine:id,name'])
            ->orderBy('sort_order')
            ->get(['id', 'item_name', 'item_status', 'barcode_start', 'barcode_done', 'machine_slot_label', 'work_order_id', 'machine_id'])
            ->map(fn ($i) => [
                'id'                 => $i->id,
                'item_name'          => $i->item_name,
                'item_status'        => $i->item_status,
                'invoice_number'     => $i->workOrder?->invoice_number,
                'machine_name'       => $i->machine?->name,
                'machine_slot_label' => $i->machine_slot_label,
                'barcode_start'      => $i->barcode_start,
                'barcode_done'       => $i->barcode_done,
            ])
            ->values()
            ->all();

        if ($itemBarcodes !== []) {
            $result['item_barcodes'] = $itemBarcodes;
        }

        $woItems = [];
        foreach ($workOrder->workOrderItems ?? [] as $item) {
            $row = [
                'id' => $item->id,
                'item_name' => $item->item_name,
                'quantity' => $item->quantity,
                'item_status' => $item->item_status,
                'sort_order' => $item->sort_order,
                'printer_group' => $item->printerGroup ? [
                    'id' => $item->printerGroup->id,
                    'name' => $item->printerGroup->name,
                ] : null,
                'machine' => $item->machine ? [
                    'id' => $item->machine->id,
                    'name' => $item->machine->name,
                ] : null,
                'process_steps' => $item->process_steps ?? [],
            ];
            if (Schema::hasColumn('work_order_items', 'is_collector')) {
                $row['is_collector'] = (bool) ($item->is_collector ?? false);
            }
            if ($item->barcode_start) {
                $row['barcode_start'] = $item->barcode_start;
            }
            if ($item->barcode_done) {
                $row['barcode_done'] = $item->barcode_done;
            }
            $woItems[] = $row;
        }
        if ($woItems !== []) {
            $result['work_order_items'] = $woItems;
        }

        if ($showPrices) {
            $result['total'] = (float) $workOrder->total;
        }

        return $result;
    }

    private function userHasPermission(?\App\Models\User $user, string $permission): bool
    {
        if (! $user) {
            return false;
        }

        return UserPermission::where('user_id', $user->id)
            ->where('permission', $permission)
            ->exists();
    }

    private function hasExecutionColumns(): bool
    {
        return Schema::hasColumns('work_orders', ['steps_progress', 'execution_status', 'execution_started_at']);
    }

    /**
     * Next unique barcode WR##### (5 digits) under transaction.
     */
    private function allocateWorkOrderBarcode(): string
    {
        $driver = DB::connection()->getDriverName();

        if ($driver === 'mysql' || $driver === 'mariadb') {
            $max = (int) WorkOrder::query()
                ->whereNotNull('barcode_value')
                ->whereRaw("barcode_value REGEXP '^WR[0-9]{5}$'")
                ->lockForUpdate()
                ->max(DB::raw('CAST(SUBSTRING(barcode_value, 3) AS UNSIGNED)'));
        } else {
            $max = (int) WorkOrder::query()
                ->whereNotNull('barcode_value')
                ->lockForUpdate()
                ->get(['barcode_value'])
                ->map(function ($w) {
                    return preg_match('/^WR(\d{5})$/', (string) $w->barcode_value, $m) ? (int) $m[1] : 0;
                })
                ->max();
        }

        $next = $max + 1;
        if ($next > 99999) {
            throw new \RuntimeException('تعذر إنشاء باركود أمر الشغل: استنفد التسلسل');
        }

        return 'WR'.str_pad((string) $next, 5, '0', STR_PAD_LEFT);
    }

    /**
     * Full public detail for a work order (QR / discover page).
     */
    private function publicWorkOrderPayload(WorkOrder $workOrder): array
    {
        $hasExecutionColumns = $this->hasExecutionColumns();

        $items = [];
        foreach ($workOrder->workOrderItems ?? [] as $item) {
            $items[] = [
                'id' => $item->id,
                'item_name' => $item->item_name,
                'quantity' => $item->quantity,
                'item_status' => $item->item_status,
                'sort_order' => $item->sort_order,
                'printer_group' => $item->printerGroup ? [
                    'id' => $item->printerGroup->id,
                    'name' => $item->printerGroup->name,
                ] : null,
                'machine' => $item->machine ? [
                    'id' => $item->machine->id,
                    'name' => $item->machine->name,
                ] : null,
                'process_steps' => $item->process_steps ?? [],
            ];
        }

        $productionSteps = [];
        foreach ($workOrder->productionSteps ?? [] as $s) {
            $productionSteps[] = [
                'id' => $s->id,
                'step_name' => $s->step_name,
                'step_order' => $s->step_order,
                'status' => $s->status,
                'completed_at' => $s->completed_at?->format('Y-m-d H:i:s'),
            ];
        }

        return [
            'id' => $workOrder->id,
            'invoice_number' => $workOrder->invoice_number,
            'barcode_value' => $workOrder->barcode_value,
            'client' => $workOrder->client ? [
                'id' => $workOrder->client->id,
                'code' => $workOrder->client->code,
                'name' => $workOrder->client->name,
                'email' => $workOrder->client->email,
                'phone' => $workOrder->client->phone,
                'mobile' => $workOrder->client->mobile,
                'company' => $workOrder->client->company,
                'address' => $workOrder->client->address,
            ] : null,
            'creator' => $workOrder->creator ? [
                'id' => $workOrder->creator->id,
                'name' => $workOrder->creator->name,
            ] : null,
            'delivery_date' => $workOrder->delivery_date?->format('Y-m-d'),
            'delivery_after_minutes' => $workOrder->delivery_after_minutes,
            'notes' => $workOrder->notes,
            'without_files' => (bool) $workOrder->without_files,
            'print_option' => $workOrder->print_option,
            'service_option' => $workOrder->service_option,
            'sections' => $workOrder->sections ?? [],
            'inventory_deduction' => $workOrder->inventory_deduction,
            'total' => (float) $workOrder->total,
            'status' => $workOrder->status,
            'production_status' => $workOrder->getProductionStatusAttribute(),
            'work_order_items' => $items,
            'production_steps' => $productionSteps,
            'steps_progress' => $hasExecutionColumns ? $workOrder->steps_progress : null,
            'execution_status' => $hasExecutionColumns ? ($workOrder->execution_status ?? 'not_started') : 'not_started',
            'execution_started_at' => $hasExecutionColumns ? $workOrder->execution_started_at?->toISOString() : null,
            'created_at' => $workOrder->created_at->format('Y-m-d H:i:s'),
            'updated_at' => $workOrder->updated_at->format('Y-m-d H:i:s'),
        ];
    }

    /**
     * Attach sheet_count from ready_product_items onto each ready product row for slot reservation.
     *
     * @param  array<int, mixed>  $readyInput
     * @param  array<int, mixed>|null  $itemsMeta
     * @return array<int, mixed>
     */
    private function mergeReadyProductSheetCounts(array $readyInput, ?array $itemsMeta): array
    {
        if ($itemsMeta === null || $itemsMeta === []) {
            return $readyInput;
        }
        $byPid = [];
        foreach ($itemsMeta as $row) {
            if (! is_array($row)) {
                continue;
            }
            $pid = (int) ($row['product_id'] ?? 0);
            if ($pid > 0) {
                $byPid[$pid] = $row;
            }
        }
        if ($byPid === []) {
            return $readyInput;
        }

        return array_map(function ($row) use ($byPid) {
            if (is_int($row) || (is_string($row) && ctype_digit($row))) {
                $pid = (int) $row;
                $m = $byPid[$pid] ?? null;
                if ($m && array_key_exists('sheet_count', $m) && $m['sheet_count'] !== null) {
                    return ['product_id' => $pid, 'quantity' => 1, 'sheet_count' => (int) $m['sheet_count']];
                }

                return $row;
            }
            if (! is_array($row)) {
                return $row;
            }
            $pid = (int) ($row['product_id'] ?? $row['productId'] ?? 0);
            if ($pid <= 0) {
                return $row;
            }
            $m = $byPid[$pid] ?? null;
            if ($m && array_key_exists('sheet_count', $m) && $m['sheet_count'] !== null) {
                $row['sheet_count'] = (int) $m['sheet_count'];
            }

            return $row;
        }, $readyInput);
    }

    /**
     * يملأ بنود مراحل الانتاج من أقسام أمر الشغل المخزّنة (تلقائياً عند الإنشاء/التحديث).
     * أقسام منتج (machine_id في descriptionLines) → بند لكل جزء/خطوة؛ الأقسام اليدوية القديمة → مطابقة مجموعة الطابعات.
     */
    private function syncProductionStagesFromSections(WorkOrder $workOrder, bool $isUpdate = false): void
    {
        if (
            ! Schema::hasTable('printer_groups')
            || ! Schema::hasTable('work_order_items')
            || ! Schema::hasColumn('work_order_items', 'printer_group_id')
        ) {
            return;
        }

        $groups = PrinterGroup::query()->get(['id', 'name'])->toArray();
        // Do NOT return early when printer_groups is empty:
        // product-type sections use machine_id directly and do not need printer groups.

        $workOrder->refresh();
        $sections = $workOrder->sections ?? [];
        if ($sections === []) {
            return;
        }

        if ($isUpdate) {
            WorkOrderItem::where('work_order_id', $workOrder->id)
                ->where('item_name', 'like', '% — %')
                ->delete();
        }

        $groupMap = collect($groups)->keyBy(fn ($g) => trim((string) ($g['name'] ?? '')));

        $otherStepsMachine = Machine::query()
            ->where('step_type', 'اخرى')
            ->where('is_active', true)
            ->first();

        $sortOrder = (int) (WorkOrderItem::where('work_order_id', $workOrder->id)->max('sort_order') ?? -1) + 1;

        foreach (WorkOrderProductionSyncPlanner::sectionSegments($sections) as $segment) {
            if ($segment['type'] === 'product') {
                $planned = WorkOrderProductionSyncPlanner::orderedProductRows($segment['sections'], $sortOrder);
                foreach ($planned['rows'] as $row) {
                    $this->createWorkOrderItemFromProductPart(
                        $workOrder,
                        $row['section'],
                        $row['part'],
                        (int) $row['sort_order'],
                        $otherStepsMachine
                    );
                }
                $sortOrder = $planned['next_sort_order'];
                continue;
            }

            $section = $segment['section'];
            if ($this->workOrderInventoryService->tryCreateLegacyPrinterItem($workOrder, $section, $sortOrder, $groupMap)) {
                $sortOrder++;

                continue;
            }
            if ($this->tryCreateOtherStepLegacySection($workOrder, $section, $sortOrder, $otherStepsMachine)) {
                $sortOrder++;
            }
        }

        try {
            $fresh = $workOrder->fresh() ?? $workOrder;
            $this->workOrderInventoryService->dropDuplicateManualSectionItems($fresh);
            $this->workOrderInventoryService->renameDoubledManualStageItems($fresh);
            $this->workOrderInventoryService->collapseDuplicateManualFileItems($fresh);
            WorkOrderItemBarcodeService::backfillMissingItemBarcodes($fresh->fresh());
        } catch (\Throwable $e) {
            Log::warning('syncProductionStagesFromSections barcode backfill failed', [
                'work_order_id' => $workOrder->id,
                'error'         => $e->getMessage(),
            ]);
        }

        try {
            app(\App\Services\WorkOrderItemIdentityService::class)->syncWorkOrder($workOrder->fresh());
        } catch (\Throwable $e) {
            Log::warning('syncProductionStagesFromSections identity sync failed', [
                'work_order_id' => $workOrder->id,
                'error'         => $e->getMessage(),
            ]);
        }
    }

    private function stepTitleIsOtherTracked(string $title): bool
    {
        $t = trim($title);

        return $t !== '' && in_array($t, self::OTHER_TRACKED_STEP_TITLES, true);
    }

    /** قص / بشر من أقسام يدوية بلا ماكينة مخزّنة في descriptionLines — بند واحد بالقسم. */
    private function tryCreateOtherStepLegacySection(
        WorkOrder $workOrder,
        array $section,
        int $sortOrder,
        ?Machine $otherStepsMachine,
    ): bool {
        if (WorkOrderInventoryService::isProductSelectorSection($section)) {
            return false;
        }

        $sectionTitle = trim((string) ($section['sectionTitle'] ?? ''));

        $matchesSection = $this->stepTitleIsOtherTracked($sectionTitle);
        $matchesPartLabel = false;
        foreach ($section['parts'] ?? [] as $partRow) {
            if (! is_array($partRow)) {
                continue;
            }
            if ($this->stepTitleIsOtherTracked(trim((string) ($partRow['label'] ?? '')))) {
                $matchesPartLabel = true;
                break;
            }
        }

        if (! $matchesSection && ! $matchesPartLabel) {
            return false;
        }

        $parts = $section['parts'] ?? [];
        if (! is_array($parts) || count($parts) === 0) {
            return false;
        }

        $displayName = $sectionTitle !== ''
            ? $sectionTitle
            : trim((string) ($parts[0]['label'] ?? 'قسم '.$sortOrder));

        $alreadyExists = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('item_name', $displayName)
            ->exists();

        if ($alreadyExists) {
            return false;
        }

        $qty = (int) (array_sum(array_column($parts, 'quantity')) ?: 1);

        $machineId = $otherStepsMachine?->id;
        $printerGroupId = ($otherStepsMachine !== null && $machineId !== null)
            ? $otherStepsMachine->printer_group_id
            : null;

        if ($printerGroupId !== null && ! PrinterGroup::where('id', $printerGroupId)->exists()) {
            $printerGroupId = null;
        }

        WorkOrderItem::create([
            'work_order_id'      => $workOrder->id,
            'machine_id'         => $machineId > 0 ? $machineId : null,
            'printer_group_id'   => ($printerGroupId !== null && (int) $printerGroupId > 0) ? (int) $printerGroupId : null,
            'item_name'          => $displayName,
            'quantity'           => max($qty, 1),
            'process_steps'      => [[
                'id'           => 'step_1',
                'name'         => $displayName,
                'order'        => 1,
                'status'       => 'pending',
                'completed_at' => null,
                'completed_by' => null,
            ]],
            'item_status'        => 'waiting',
            'machine_slot_id'    => null,
            'machine_slot_label' => null,
            'sort_order'         => $sortOrder,
        ]);

        return true;
    }

    /**
     * @param  array<string, mixed>  $section
     * @param  array<string, mixed>  $part
     */
    private function createWorkOrderItemFromProductPart(
        WorkOrder $workOrder,
        array $section,
        array $part,
        int $sortOrder,
        ?Machine $otherStepsMachine = null,
    ): void {
        $sectionTitle = $section['sectionTitle'] ?? ('قسم '.((string) ($sortOrder + 1)));
        $stepLabel = trim((string) ($part['label'] ?? ''));
        $st = trim((string) $sectionTitle);
        $pt = trim((string) $stepLabel);
        $displayName = \App\Services\WorkOrderInventoryService::manualFileDisplayName($st, $pt);
        $descriptionLines = $part['descriptionLines'] ?? [];
        $quantity = (int) ($part['quantity'] ?? 1);

        $existing = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('item_name', $displayName)
            ->exists();
        if ($existing) {
            return;
        }

        $machineId = null;
        $printerGroupId = null;

        foreach ($descriptionLines as $line) {
            if (($line['label'] ?? '') === 'machine_id' && ! empty($line['value'])) {
                $mid = (int) $line['value'];
                $machineId = $mid > 0 ? $mid : null;
            }
            if (($line['label'] ?? '') === 'printer_group_id' && ! empty($line['value'])) {
                $pg = (int) $line['value'];
                $printerGroupId = $pg > 0 ? $pg : null;
            }
        }

        // When printer_groups table is empty the frontend falls back to storing the machine id
        // in printer_group_id. Always validate FK: invalid ids must not reach MySQL (mixed manual +
        // product payloads may send both machine_id and a stale/non-PG id in printer_group_id).
        if ($printerGroupId !== null) {
            $pgExists = \App\Models\PrinterGroup::where('id', $printerGroupId)->exists();
            if (! $pgExists) {
                if ($machineId === null) {
                    $machineId = \App\Models\Machine::where('id', $printerGroupId)
                        ->where('is_active', true)
                        ->value('id');
                }
                $printerGroupId = null;
            }
        }

        // قص / بشر إلى ماكينة «اخرى» عند غياب machine_id في الوصف (يدوي + منتج)
        if ($machineId === null && ($this->stepTitleIsOtherTracked($pt) || $this->stepTitleIsOtherTracked($st))
            && $otherStepsMachine !== null) {
            $machineId = (int) $otherStepsMachine->id;
            if ($printerGroupId === null && $otherStepsMachine->printer_group_id !== null && (int) $otherStepsMachine->printer_group_id > 0) {
                $printerGroupId = (int) $otherStepsMachine->printer_group_id;
            }
        }

        $processStepName = $pt !== '' ? $pt : $st;
        $processSteps = [
            [
                'id'           => 'step_1',
                'name'         => $processStepName !== '' ? $processStepName : $displayName,
                'order'        => 1,
                'status'       => 'pending',
                'completed_at' => null,
                'completed_by' => null,
            ],
        ];

        $payload = [
            'work_order_id'      => $workOrder->id,
            'machine_id'         => $machineId,
            'printer_group_id'   => $printerGroupId,
            'item_name'          => $displayName,
            'quantity'           => $quantity,
            'process_steps'      => $processSteps,
            'item_status'        => 'waiting',
            'sort_order'         => $sortOrder,
            'machine_slot_id'    => null,
            'machine_slot_label' => null,
        ];

        if (\App\Services\WorkOrderItemIdentityService::columnsReady()) {
            $productId = null;
            $partIndex = null;
            $pipelineStage = null;
            $isAssembly = false;
            foreach ($descriptionLines as $line) {
                $label = trim((string) ($line['label'] ?? ''));
                $value = trim((string) ($line['value'] ?? ''));
                if ($label === 'product_id' && ctype_digit($value)) {
                    $productId = (int) $value;
                } elseif ($label === 'part_index' && ctype_digit($value)) {
                    $partIndex = (int) $value;
                } elseif ($label === 'pipeline_stage' && ctype_digit($value)) {
                    $pipelineStage = (int) $value;
                } elseif ($label === 'is_assembly' && ($value === '1' || strcasecmp($value, 'true') === 0)) {
                    $isAssembly = true;
                }
            }

            $titleSegments = preg_split('/\s*[—–-]\s*/u', $st) ?: [];
            $partLabel = count($titleSegments) >= 2 ? trim((string) end($titleSegments)) : $st;

            $payload['product_id'] = $productId;
            $payload['part_index'] = $isAssembly ? null : $partIndex;
            $fileName = \App\Services\WorkOrderInventoryService::extractManualFileName($pt)
                ?? \App\Services\WorkOrderInventoryService::extractManualFileName($partLabel);
            $payload['part_label'] = $isAssembly
                ? 'التجميع'
                : ($fileName ?? ($partLabel !== '' ? $partLabel : null));
            // مرحلة الملف هي اسم القسم (الطباعة)، واسم الملف مكانه part_label.
            $payload['stage_label'] = $fileName !== null
                ? ($st !== '' ? $st : null)
                : ($pt !== '' ? $pt : ($st !== '' ? $st : null));
            $payload['pipeline_stage'] = $pipelineStage;
            $payload['is_assembly'] = $isAssembly;
            $payload['is_section_header'] = false;
        }

        WorkOrderItem::create($payload);
    }

    /**
     * POST /api/work-orders/{workOrder}/register-production
     *
     * يُنشئ work_order_items لأمر الشغل من بياناته المخزّنة (sections) ليظهر في مراحل الانتاج.
     * مفيد للأوامر القديمة أو الأوامر التي لم يتم تعيين ماكينة لها عند الإنشاء.
     */
    public function registerProduction(WorkOrder $workOrder): \Illuminate\Http\JsonResponse
    {
        $printerGroups = PrinterGroup::all(['id', 'name'])->toArray();

        $created = $this->workOrderInventoryService->registerProductionItems($workOrder, $printerGroups);

        try {
            app(\App\Services\WorkOrderItemIdentityService::class)->syncWorkOrder($workOrder->fresh());
        } catch (\Throwable $e) {
            Log::warning('registerProduction identity sync failed', [
                'work_order_id' => $workOrder->id,
                'error'         => $e->getMessage(),
            ]);
        }

        if ($created === 0) {
            return response()->json([
                'success' => false,
                'message' => 'لم يتم إنشاء أي بند — تأكد من وجود أقسام «ماكينة الطباعة» أو «الطباعة» في الأمر، وأن اسم المجموعة مطابق تماماً.',
                'created' => 0,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => "تم تسجيل {$created} بند(اً) في مراحل الانتاج بنجاح.",
            'created' => $created,
        ]);
    }
}
