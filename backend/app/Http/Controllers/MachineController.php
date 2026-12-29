<?php
namespace App\Http\Controllers;

use App\Models\Machine;
use App\Models\MachineInventorySlot;
use App\Models\WorkOrderItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MachineController extends Controller
{
    /** Allowed machine step categories (must match MachinesManager STEP_TYPE_OPTIONS / API docs). */
    private const STEP_TYPES_RULE = 'nullable|string|in:طباعة,سلوفان,ريجة,تغليف,تجليد,تعليف,اخرى';

    /** GET /api/machines */
    public function index(): JsonResponse
    {
        $machines = Machine::where('is_active', true)
            ->withCount([
                'subInventorySlots',
                'subInventorySlots as reserved_slots_count' => fn ($q) => $q->where('is_reserved', true),
                'workOrderItems as active_items_count'      => fn ($q) => $q->whereIn('item_status', ['pending', 'in_progress']),
            ])
            ->get();

        return response()->json(['success' => true, 'data' => $machines]);
    }

    /** GET /api/machines/{code}/queue — Machine operator screen data */
    public function queue(string $code): JsonResponse
    {
        $machine = Machine::where('code', $code)->where('is_active', true)->firstOrFail();

        $activeItems = WorkOrderItem::query()
            ->forMachineScreen($machine)
            ->whereIn('item_status', ['pending', 'in_progress'])
            ->with([
                'workOrder:id,invoice_number,client_id,delivery_date,status',
                'machineSlot:id,slot_label,machine_id',
                'printerGroup:id,name',
            ])
            ->orderByDesc('work_order_id')
            ->orderByRaw("FIELD(item_status, 'in_progress', 'pending')")
            ->orderBy('sort_order')
            ->get();
        $activeItems = WorkOrderItem::withoutDuplicateSectionRows($activeItems);

        $completedToday = WorkOrderItem::query()
            ->forMachineScreen($machine)
            ->where('item_status', 'completed')
            ->whereDate('updated_at', today())
            ->with(['workOrder:id,invoice_number'])
            ->orderByDesc('updated_at')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => [
                'machine'         => $machine,
                'active_items'    => $activeItems,
                'completed_today' => $completedToday,
            ],
        ]);
    }

    /** POST /api/machines */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'        => 'required|string|max:100',
            'code'        => 'nullable|string|max:50',
            'color'       => 'nullable|string|max:7',
            'description' => 'nullable|string',
            'slot_count'  => 'nullable|integer|min:5|max:500',
            'step_type'   => self::STEP_TYPES_RULE,
            'price'       => 'nullable|numeric|min:0',
            'print_connection_enabled' => 'nullable|boolean',
            'dfe_host' => 'nullable|string|max:120',
            'share_host' => 'nullable|string|max:120',
            'jobs_share_name' => 'nullable|string|max:80',
            'asset_folder' => 'nullable|string|max:80',
            'jdf_folder' => 'nullable|string|max:80',
            'jmf_port' => 'nullable|integer|min:1|max:65535',
            'jobs_root' => 'nullable|string|max:260',
            'auto_send_to_press' => 'nullable|boolean',
            'press_device_id' => 'nullable|string|max:120',
            'press_queue' => 'nullable|string|max:80',
        ]);

        $code = $validated['code'] ?? Machine::makeCode($validated['name']);
        $base = $code;
        $n    = 1;
        while (Machine::where('code', $code)->exists()) {
            $code = $base . '_' . $n++;
        }

        $machine = Machine::create([
            'name'        => $validated['name'],
            'code'        => $code,
            'color'       => $validated['color'] ?? '#6366f1',
            'description' => $validated['description'] ?? null,
            'is_active'   => true,
            'step_type'   => $validated['step_type'] ?? null,
            'price'       => $validated['price'] ?? 0,
            'print_connection_enabled' => (bool) ($validated['print_connection_enabled'] ?? false),
            'dfe_host' => $validated['dfe_host'] ?? null,
            'share_host' => $validated['share_host'] ?? null,
            'jobs_share_name' => $validated['jobs_share_name'] ?? null,
            'asset_folder' => $validated['asset_folder'] ?? null,
            'jdf_folder' => $validated['jdf_folder'] ?? null,
            'jmf_port' => $validated['jmf_port'] ?? null,
            'jobs_root' => $validated['jobs_root'] ?? null,
            'auto_send_to_press' => (bool) ($validated['auto_send_to_press'] ?? true),
            'press_device_id' => $validated['press_device_id'] ?? null,
            'press_queue' => $validated['press_queue'] ?? null,
        ]);

        $slotCount = $validated['slot_count'] ?? 20;
        $prefix    = strtoupper($code);
        $slots     = [];
        for ($i = 1; $i <= $slotCount; $i++) {
            $slots[] = [
                'machine_id'  => $machine->id,
                'slot_label'  => $prefix . '-' . str_pad($i, 3, '0', STR_PAD_LEFT),
                'is_reserved' => false,
                'created_at'  => now(),
                'updated_at'  => now(),
            ];
        }
        MachineInventorySlot::insert($slots);

        return response()->json(['success' => true, 'data' => $machine], 201);
    }

    /** PUT /api/machines/{machine} */
    public function update(Request $request, Machine $machine): JsonResponse
    {
        $validated = $request->validate([
            'name'        => 'sometimes|string|max:100',
            'color'       => 'nullable|string|max:7',
            'description' => 'nullable|string',
            'is_active'   => 'sometimes|boolean',
            'step_type'   => self::STEP_TYPES_RULE,
            'price'       => 'nullable|numeric|min:0',
            'print_connection_enabled' => 'nullable|boolean',
            'dfe_host' => 'nullable|string|max:120',
            'share_host' => 'nullable|string|max:120',
            'jobs_share_name' => 'nullable|string|max:80',
            'asset_folder' => 'nullable|string|max:80',
            'jdf_folder' => 'nullable|string|max:80',
            'jmf_port' => 'nullable|integer|min:1|max:65535',
            'jobs_root' => 'nullable|string|max:260',
            'auto_send_to_press' => 'nullable|boolean',
            'press_device_id' => 'nullable|string|max:120',
            'press_queue' => 'nullable|string|max:80',
        ]);
        $machine->update($validated);
        return response()->json(['success' => true, 'data' => $machine]);
    }

    /** DELETE /api/machines/{machine} */
    public function destroy(Machine $machine): JsonResponse
    {
        if ($machine->subInventorySlots()->where('is_reserved', true)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن حذف الماكينة — توجد خانات محجوزة حالياً.',
            ], 422);
        }
        $machine->delete();
        return response()->json(['success' => true]);
    }

    /** GET /api/machines/{code}/slots — 5×5 inventory grid with reservation status */
    public function slotsWithStatus(string $code): JsonResponse
    {
        $machine = Machine::where('code', $code)->firstOrFail();

        $slots = MachineInventorySlot::where('machine_id', $machine->id)
            ->with([
                'workOrderItem:id,item_name,item_status,work_order_id,machine_slot_label',
                'workOrder:id,invoice_number',
            ])
            ->orderBy('slot_label')
            ->get()
            ->map(function ($slot) {
                return [
                    'id'             => $slot->id,
                    'label'          => $slot->label ?? $slot->slot_label,
                    'is_free'        => is_null($slot->work_order_id),
                    'work_order_id'  => $slot->work_order_id,
                    'invoice_number' => $slot->workOrder?->invoice_number,
                    'item_id'        => $slot->work_order_item_id,
                    'item_name'      => $slot->workOrderItem?->item_name,
                    'item_status'    => $slot->workOrderItem?->item_status,
                ];
            });

        return response()->json([
            'success' => true,
            'data'    => [
                'machine' => [
                    'id'               => $machine->id,
                    'name'             => $machine->name,
                    'code'             => $machine->code,
                    'color'            => $machine->color,
                    'printer_group_id' => $machine->printer_group_id,
                    'step_type'        => $machine->step_type ?? null,
                    'price'            => $machine->price,
                ],
                'slots' => $slots,
                'stats' => [
                    'total'       => $slots->count(),
                    'free'        => $slots->where('is_free', true)->count(),
                    'reserved'    => $slots->where('is_free', false)->count(),
                    'pending'     => $slots->where('item_status', 'pending')->count(),
                    'in_progress' => $slots->where('item_status', 'in_progress')->count(),
                    'completed'   => $slots->where('item_status', 'completed')->count(),
                ],
            ],
        ]);
    }

    /** GET /api/machines/{code}/machine-queue — flat queue list for the machine screens tab */
    public function machineQueue(string $code): JsonResponse
    {
        $machine = Machine::where('code', $code)->firstOrFail();

        $items = WorkOrderItem::query()
            ->forMachineScreen($machine)
            ->whereIn('item_status', ['pending', 'in_progress'])
            ->with([
                'workOrder:id,invoice_number,client_id,product_slot_reservations,execution_barcode_start,execution_barcode_done',
                'workOrder.client:id,name',
                'printerGroup:id,name',
            ])
            ->orderByDesc('work_order_id')
            ->orderByRaw("FIELD(item_status, 'in_progress', 'pending')")
            ->orderBy('sort_order')
            ->get();
        $items = WorkOrderItem::withoutDuplicateSectionRows($items)
            ->map(function ($item) {
                $mainSlotLabel = null;
                if ($item->workOrder && $item->workOrder->product_slot_reservations) {
                    $reservations = $item->workOrder->product_slot_reservations;
                    $mainSlotLabel = $reservations['main_slot']['slot_label'] ?? null;
                }

                return [
                    'id'                 => $item->id,
                    'item_name'          => $item->item_name,
                    'item_status'        => $item->item_status,
                    'quantity'           => $item->quantity,
                    'machine_slot_label' => $item->machine_slot_label,
                    'work_order_id'      => $item->work_order_id,
                    'invoice_number'     => $item->workOrder?->invoice_number,
                    'client_name'        => $item->workOrder?->client?->name,
                    'main_slot_label'    => $mainSlotLabel,
                    'barcode_start'      => $item->barcode_start,
                    'barcode_done'       => $item->barcode_done,
                    'work_order_execution_barcode_start' => $item->workOrder?->execution_barcode_start,
                    'work_order_execution_barcode_done'  => $item->workOrder?->execution_barcode_done,
                    'process_steps'      => is_string($item->process_steps)
                        ? json_decode($item->process_steps, true)
                        : $item->process_steps,
                    'sort_order'         => $item->sort_order,
                ];
            });

        return response()->json(['success' => true, 'data' => $items]);
    }

    /** GET /api/machines/{code}/work-orders — active work orders on this machine */
    public function workOrders(string $code): JsonResponse
    {
        $machine = Machine::where('code', $code)->where('is_active', true)->firstOrFail();

        $workOrderIds = \App\Models\WorkOrderItem::query()
            ->forMachineScreen($machine)
            ->whereIn('item_status', ['pending', 'in_progress'])
            ->pluck('work_order_id')
            ->unique()
            ->values();

        $workOrders = \App\Models\WorkOrder::whereIn('id', $workOrderIds)
            ->with([
                'workOrderItems' => fn ($q) => $q
                    ->forMachineScreen($machine)
                    ->with('machine:id,name,code,color'),
            ])
            ->select('id', 'invoice_number', 'client_id', 'delivery_date', 'status', 'execution_status')
            ->get()
            ->map(function ($wo) {
                $wo->client_name = \App\Models\Client::where('id', $wo->client_id)->value('name') ?? '—';
                return $wo;
            });

        return response()->json([
            'success' => true,
            'data'    => [
                'machine'     => $machine,
                'work_orders' => $workOrders,
            ],
        ]);
    }

    /**
     * GET /api/machines/{code}/poll
     * Polling fallback — يُعيد نفس هيكل بيانات الـ SSE كـ JSON عادي حتى لا تُحجب
     * عمليات PHP في الـ single-threaded dev server.
     */
    public function poll(Request $request, string $code): JsonResponse
    {
        $machine = Machine::where('code', $code)->firstOrFail();

        $items = WorkOrderItem::query()
            ->forMachineScreen($machine)
            ->with(['workOrder:id,invoice_number'])
            ->orderByDesc('work_order_id')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'item_name', 'item_status', 'machine_slot_label', 'work_order_id', 'updated_at', 'process_steps', 'stage_label', 'part_label', 'product_id']);
        $items = WorkOrderItem::withoutDuplicateSectionRows($items)
            ->map(fn ($i) => [
                'id'                 => $i->id,
                'item_name'          => $i->item_name,
                'item_status'        => $i->item_status,
                'machine_slot_label' => $i->machine_slot_label,
                'work_order_id'      => $i->work_order_id,
                'invoice_number'     => $i->workOrder?->invoice_number,
                'process_steps'      => $i->process_steps,
            ])->values()->all();

        $slots = MachineInventorySlot::where('machine_id', $machine->id)
            ->with([
                'workOrderItem:id,item_name,item_status',
                'workOrder:id,invoice_number',
            ])
            ->get(['id', 'slot_label', 'work_order_id', 'work_order_item_id'])
            ->map(fn ($s) => [
                'id'                 => $s->id,
                'label'              => $s->slot_label,
                'is_free'            => $s->work_order_id === null,
                'work_order_item_id' => $s->work_order_item_id,
                'work_order_id'      => $s->work_order_id,
                'invoice_number'     => $s->workOrder?->invoice_number,
                'item_name'          => $s->workOrderItem?->item_name,
                'item_status'        => $s->workOrderItem?->item_status,
            ])->values()->all();

        return response()->json([
            'type'  => 'update',
            'items' => $items,
            'slots' => $slots,
            'ts'    => now()->toIso8601String(),
        ]);
    }

    /**
     * GET /api/machines/{code}/events — SSE stream for machine grid + queue (admin token: header or ?token=).
     */
    public function eventStream(Request $request, string $code): StreamedResponse
    {
        $machine = Machine::where('code', $code)->firstOrFail();

        return response()->stream(function () use ($machine) {
            @ini_set('output_buffering', 'off');
            @ini_set('zlib.output_compression', '0');
            if (function_exists('apache_setenv')) {
                @apache_setenv('no-gzip', '1');
            }
            @set_time_limit(0);

            $watermark = now()->subSeconds(15);
            $iterations = 0;
            $maxIterations = 90; // 90 × 1s = 90 seconds, reconnects frequently for freshness

            while ($iterations < $maxIterations) {
                if (connection_aborted()) {
                    break;
                }

                $now = now();

                // ثانية واحدة تداخل مع العلامة السابقة لتفادي فوت تحديثات المسح بسبب دقة الوقت
                $since = $watermark->copy()->subSecond();

                $updatedItems = WorkOrderItem::query()
                    ->forMachineScreen($machine)
                    ->whereIn('item_status', ['pending', 'in_progress'])
                    ->where('updated_at', '>', $since)
                    ->with(['workOrder:id,invoice_number'])
                    ->orderBy('updated_at')
                    ->get([
                        'id', 'item_name', 'item_status', 'machine_slot_label',
                        'work_order_id', 'updated_at', 'process_steps',
                        'stage_label', 'part_label', 'product_id',
                    ]);
                $updatedItems = WorkOrderItem::withoutDuplicateSectionRows($updatedItems);

                $updatedSlots = MachineInventorySlot::query()
                    ->where('machine_id', $machine->id)
                    ->where('updated_at', '>', $since)
                    ->with(['workOrderItem:id,item_status'])
                    ->orderBy('updated_at')
                    ->get([
                        'id', 'slot_label', 'work_order_id', 'work_order_item_id', 'updated_at',
                    ]);

                $watermark = $now;

                if ($updatedItems->isNotEmpty() || $updatedSlots->isNotEmpty()) {
                    $payload = json_encode([
                        'type' => 'update',
                        'items' => $updatedItems->map(fn ($i) => [
                            'id' => $i->id,
                            'item_name' => $i->item_name,
                            'item_status' => $i->item_status,
                            'machine_slot_label' => $i->machine_slot_label,
                            'work_order_id' => $i->work_order_id,
                            'invoice_number' => $i->workOrder?->invoice_number,
                            'process_steps' => $i->process_steps,
                        ])->values()->all(),
                        'slots' => $updatedSlots->map(fn ($s) => [
                            'id' => $s->id,
                            'label' => $s->slot_label,
                            'is_free' => $s->work_order_id === null,
                            'work_order_item_id' => $s->work_order_item_id,
                            'work_order_id' => $s->work_order_id,
                            'item_status' => $s->workOrderItem?->item_status,
                        ])->values()->all(),
                        'ts' => $now->toIso8601String(),
                    ], JSON_UNESCAPED_UNICODE);
                    echo "data: {$payload}\n\n";
                } else {
                    echo ": heartbeat\n\n";
                }

                if (ob_get_level() > 0) {
                    ob_flush();
                }
                flush();

                $iterations++;
                sleep(1);
            }

            echo 'data: '.json_encode(['type' => 'close'], JSON_UNESCAPED_UNICODE)."\n\n";
            if (ob_get_level() > 0) {
                ob_flush();
            }
            flush();
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
