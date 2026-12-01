<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\Machine;
use App\Models\PrinterGroup;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use App\Services\PrinterGroupMachineResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class PrinterGroupController extends Controller
{
    public function index()
    {
        $printerGroups = PrinterGroup::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $printerGroups,
        ]);
    }

    /**
     * GET /api/printer-groups/machine-screens-catalog
     *
     * ماكينات مرتبطة بكل مجموعة طابعات — نفس منطق machineIdsForPrinterGroup المستخدم في مراحل الإنتاج
     * و«إدارة مجموعات الطابعات» (إعدادات ما قبل الإنتاج).
     */
    public function machineScreensCatalog(): JsonResponse
    {
        $groups = PrinterGroup::orderBy('name')->get();
        $seenMachineIds = [];

        $catalog = $groups->map(function (PrinterGroup $pg) use (&$seenMachineIds) {
            $ids = PrinterGroupMachineResolver::machineIdsForPrinterGroup($pg);

            $machines = $ids->isNotEmpty()
                ? Machine::where('is_active', true)
                    ->whereIn('id', $ids)
                    ->withCount([
                        'subInventorySlots',
                        'subInventorySlots as reserved_slots_count' => fn ($q) => $q->where('is_reserved', true),
                        'workOrderItems as active_items_count'      => fn ($q) => $q->whereIn('item_status', ['pending', 'in_progress']),
                    ])
                    ->get()
                : collect();

            $machinesPayload = $machines->map(function (Machine $m) use (&$seenMachineIds) {
                if (isset($seenMachineIds[$m->id])) {
                    return null;
                }
                $seenMachineIds[$m->id] = true;

                return $m;
            })->filter()->values();

            return [
                'printer_group' => [
                    'id'         => $pg->id,
                    'name'       => $pg->name,
                    'group_type' => $pg->group_type,
                    'price'      => $pg->price,
                ],
                'machines' => $machinesPayload,
            ];
        })->filter(fn (array $row) => $row['machines']->isNotEmpty())->values();

        // ماكينات نشطة لم تُربط بأي مجموعة (لا printer_group_id مطابق ولا تطابق اسم/كود)
        $assignedIds = array_keys($seenMachineIds);
        $unmatchedQuery = Machine::query()
            ->where('is_active', true)
            ->withCount([
                'subInventorySlots',
                'subInventorySlots as reserved_slots_count' => fn ($q) => $q->where('is_reserved', true),
                'workOrderItems as active_items_count'      => fn ($q) => $q->whereIn('item_status', ['pending', 'in_progress']),
            ])
            ->orderBy('name');
        if ($assignedIds !== []) {
            $unmatchedQuery->whereNotIn('id', $assignedIds);
        }
        $unmatched = $unmatchedQuery->get();

        if ($unmatched->isNotEmpty()) {
            $catalog->push([
                'printer_group' => [
                    'id'         => 0,
                    'name'       => 'ماكينات غير مربوطة بمجموعة طابعات',
                    'group_type' => 'أخرى',
                    'price'      => 0,
                ],
                'machines' => $unmatched->values(),
            ]);
        }

        return response()->json([
            'success' => true,
            'data'    => $catalog->values(),
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'group_type' => ['required', 'string', 'max:32', Rule::in(['طباعة', 'سلوفان', 'ريجة', 'تغليف', 'تجليد'])],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $printerGroup = PrinterGroup::create([
            'name' => $request->name,
            'group_type' => $request->group_type,
            'price' => $request->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Printer group created successfully',
            'data' => $printerGroup,
        ], 201);
    }

    public function show($id)
    {
        $printerGroup = PrinterGroup::find($id);

        if (!$printerGroup) {
            return response()->json([
                'success' => false,
                'message' => 'Printer group not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $printerGroup,
        ]);
    }

    public function update(Request $request, $id)
    {
        $printerGroup = PrinterGroup::find($id);

        if (!$printerGroup) {
            return response()->json([
                'success' => false,
                'message' => 'Printer group not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'price' => 'sometimes|numeric|min:0',
            'group_type' => ['sometimes', 'string', 'max:32', Rule::in(['طباعة', 'سلوفان', 'ريجة', 'تغليف', 'تجليد'])],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $printerGroup->update([
            'name' => $request->has('name') ? $request->name : $printerGroup->name,
            'group_type' => $request->has('group_type') ? $request->group_type : $printerGroup->group_type,
            'price' => $request->has('price') ? $request->price : $printerGroup->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Printer group updated successfully',
            'data' => $printerGroup,
        ]);
    }

    public function destroy($id)
    {
        $printerGroup = PrinterGroup::find($id);

        if (!$printerGroup) {
            return response()->json([
                'success' => false,
                'message' => 'Printer group not found',
            ], 404);
        }

        $printerGroup->delete();

        return response()->json([
            'success' => true,
            'message' => 'Printer group deleted successfully',
        ]);
    }

    /**
     * GET /api/printer-groups/{printerGroup}/production-work-orders
     *
     * يجمع أوامر الشغل من:
     * 1) عناصر لها printer_group_id يطابق هذه المجموعة (يُملأ عند حفظ أمر الشغل من «ماكينة الطباعة»)
     * 2) عناصر على machine_id مرتبط بالمجموعة (حقل machines.printer_group_id أو تطابق الاسم/الكود)
     */
    public function productionWorkOrders(PrinterGroup $printerGroup): JsonResponse
    {
        $machineIds = PrinterGroupMachineResolver::machineIdsForPrinterGroup($printerGroup);
        $standsAvailable = Schema::hasTable('inventory_stand_cells')
            && Schema::hasColumn('work_order_items', 'cell_id')
            && Schema::hasColumn('work_orders', 'main_stand_cell_id');

        $woByPrinterGroupColumn = WorkOrderItem::where('printer_group_id', $printerGroup->id)
            ->pluck('work_order_id')
            ->unique();

        $woByMachine = $machineIds->isNotEmpty()
            ? WorkOrderItem::whereIn('machine_id', $machineIds)->pluck('work_order_id')->unique()
            : collect();

        $workOrderIds = $woByPrinterGroupColumn->merge($woByMachine)->unique()->values();

        $machineIdsFromItems = WorkOrderItem::where('printer_group_id', $printerGroup->id)
            ->whereNotNull('machine_id')
            ->distinct()
            ->pluck('machine_id');

        $allMachineIds = $machineIds->merge($machineIdsFromItems)->unique()->values();

        $machines = $allMachineIds->isNotEmpty()
            ? Machine::whereIn('id', $allMachineIds)->get(['id', 'name', 'code', 'color'])
            : collect();

        $accentColor = $machines->first()->color ?? '#6366f1';

        $activeItemsCount = WorkOrderItem::query()
            ->whereIn('item_status', ['pending', 'in_progress'])
            ->where(function ($q) use ($printerGroup, $machineIds) {
                $q->where('printer_group_id', $printerGroup->id);
                if ($machineIds->isNotEmpty()) {
                    $q->orWhereIn('machine_id', $machineIds);
                }
            })
            ->when(
                Schema::hasColumn('work_order_items', 'is_collector'),
                fn ($q) => $q->where('is_collector', false)
            )
            ->count();

        if ($workOrderIds->isEmpty()) {
            return response()->json([
                'success' => true,
                'data'    => [
                    'printer_group'      => $printerGroup,
                    'machines'           => $machines,
                    'accent_color'       => $accentColor,
                    'active_items_count' => 0,
                    'work_orders'        => [],
                    'production_queue'   => [],
                ],
            ]);
        }

        $workOrders = WorkOrder::whereIn('id', $workOrderIds)
            ->with([
                'workOrderItems' => fn ($q) => $q
                    ->where(function ($q2) use ($printerGroup, $machineIds) {
                        $q2->where('printer_group_id', $printerGroup->id);
                        if ($machineIds->isNotEmpty()) {
                            $q2->orWhereIn('machine_id', $machineIds);
                        }
                    })
                    ->when(
                        Schema::hasColumn('work_order_items', 'is_collector'),
                        fn ($q) => $q->where('is_collector', false)
                    )
                    ->with(array_filter([
                        'machine:id,name,code,color',
                        $standsAvailable ? 'standCell:id,stand_id,row_label,col_label,status,reserved_for,work_order_item_ref,work_order_id' : null,
                        'workOrder:id,invoice_number,client_id,delivery_date,status,execution_status,main_stand_cell_id',
                        $standsAvailable ? 'workOrder.mainStandCell:id,stand_id,row_label,col_label,status,reserved_for,work_order_id' : null,
                        'workOrder.client:id,name',
                    ])),
            ])
            ->with(array_filter([
                $standsAvailable ? 'mainStandCell:id,stand_id,row_label,col_label,status,reserved_for,work_order_id' : null,
                'client:id,name',
            ]))
            ->select('id', 'invoice_number', 'client_id', 'delivery_date', 'status', 'execution_status', 'main_stand_cell_id')
            ->orderByRaw("CASE COALESCE(execution_status, 'not_started') WHEN 'in_progress' THEN 0 WHEN 'not_started' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END")
            ->orderByDesc('id')
            ->get()
            ->map(function ($wo) {
                $wo->client_name = $wo->client?->name ?? (Client::where('id', $wo->client_id)->value('name') ?? '—');
                return $wo;
            });

        /** @var \Illuminate\Support\Collection<int, array<string, mixed>> $productionQueue */
        $productionQueue = collect();
        foreach ($workOrders as $wo) {
            foreach ($wo->workOrderItems ?? [] as $item) {
                $productionQueue->push([
                    'id'               => $item->id,
                    'work_order_id'    => $wo->id,
                    'invoice_number'   => $wo->invoice_number,
                    'client_name'      => $wo->client_name,
                    'item_name'        => $item->item_name,
                    'quantity'         => $item->quantity,
                    'process_steps'    => $item->process_steps,
                    'item_status'      => $item->item_status,
                    'sort_order'       => $item->sort_order,
                    'machine_id'       => $item->machine_id,
                    'printer_group_id' => $item->printer_group_id,
                    'machine_slot_id'    => $item->machine_slot_id,
                    'machine_slot_label' => $item->machine_slot_label,
                    'stand_id' => $standsAvailable ? ($item->stand_id ?? null) : null,
                    'cell_id'  => $standsAvailable ? ($item->cell_id ?? null) : null,
                    'machine'          => $item->machine,
                    'stand_cell'       => $standsAvailable ? ($item->standCell ? [
                        'id' => $item->standCell->id,
                        'stand_id' => $item->standCell->stand_id,
                        'row_label' => $item->standCell->row_label,
                        'col_label' => $item->standCell->col_label,
                        'status' => $item->standCell->status,
                        'reserved_for' => $item->standCell->reserved_for,
                        'work_order_item_ref' => $item->standCell->work_order_item_ref,
                        'work_order_id' => $item->standCell->work_order_id,
                    ] : null) : null,
                    'work_order'       => [
                        'id' => $wo->id,
                        'invoice_number' => $wo->invoice_number,
                        'client_id' => $wo->client_id,
                        'client' => ['name' => $wo->client?->name ?? $wo->client_name],
                        'delivery_date' => $wo->delivery_date,
                        'status' => $wo->status,
                        'execution_status' => $wo->execution_status,
                        'main_stand_cell_id' => $wo->main_stand_cell_id ?? null,
                        'main_stand_cell' => $standsAvailable ? ($wo->mainStandCell ? [
                            'id' => $wo->mainStandCell->id,
                            'stand_id' => $wo->mainStandCell->stand_id,
                            'row_label' => $wo->mainStandCell->row_label,
                            'col_label' => $wo->mainStandCell->col_label,
                            'status' => $wo->mainStandCell->status,
                            'reserved_for' => $wo->mainStandCell->reserved_for,
                            'work_order_id' => $wo->mainStandCell->work_order_id,
                        ] : null) : null,
                    ],
                ]);
            }
        }

        $productionQueue = $productionQueue
            ->sortBy(function (array $row) {
                return match ($row['item_status'] ?? '') {
                    'in_progress' => 0,
                    'pending'     => 1,
                    default       => 2,
                };
            })
            ->values();

        return response()->json([
            'success' => true,
            'data'    => [
                'printer_group'      => $printerGroup,
                'machines'           => $machines,
                'accent_color'       => $accentColor,
                'active_items_count' => $activeItemsCount,
                'work_orders'        => $workOrders,
                'production_queue'   => $productionQueue,
            ],
        ]);
    }

    /**
     * POST /api/printer-groups/{printerGroup}/backfill-items
     *
     * يضبط printer_group_id على عناصر work_order_items القديمة (NULL) التي تنتمي لماكينة مرتبطة بهذه المجموعة.
     * مفيد لأوامر الشغل المُنشأة قبل إضافة عمود printer_group_id أو قبل ربط الماكينة.
     */
    public function backfillItems(PrinterGroup $printerGroup): JsonResponse
    {
        $machineIds = PrinterGroupMachineResolver::machineIdsForPrinterGroup($printerGroup);

        if ($machineIds->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'لم يتم العثور على ماكينات مرتبطة بهذه المجموعة. تأكد من ربط الماكينة عبر printer_group_id أو تطابق الاسم.',
                'updated' => 0,
            ]);
        }

        $updated = WorkOrderItem::whereIn('machine_id', $machineIds)
            ->where(function ($q) use ($printerGroup) {
                $q->whereNull('printer_group_id')
                  ->orWhere('printer_group_id', '!=', $printerGroup->id);
            })
            ->update(['printer_group_id' => $printerGroup->id]);

        return response()->json([
            'success' => true,
            'message' => "تم تحديث {$updated} بند(اً) وربطها بمجموعة {$printerGroup->name}.",
            'updated' => $updated,
        ]);
    }

}
