<?php
namespace App\Http\Controllers;

use App\Models\Machine;
use App\Models\WorkOrderItem;
use App\Services\WorkOrderInventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkOrderItemController extends Controller
{
    public function __construct(private WorkOrderInventoryService $inventoryService) {}

    /** GET /api/work-orders/{workOrderId}/items */
    public function index(int $workOrderId): JsonResponse
    {
        $items = WorkOrderItem::where('work_order_id', $workOrderId)
            ->with(['machine:id,name,code,color', 'machineSlot:id,slot_label,machine_id'])
            ->orderBy('sort_order')
            ->get();

        return response()->json(['success' => true, 'data' => $items]);
    }

    /** PATCH /api/work-order-items/{item}/steps/{stepId}/complete */
    public function completeStep(WorkOrderItem $item, string $stepId): JsonResponse
    {
        try {
            $updated = $this->inventoryService->completeItemStep($item, $stepId);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first() ?? 'خطأ في البيانات',
                'errors'  => $e->errors(),
            ], 422);
        }
        return response()->json(['success' => true, 'data' => $updated]);
    }

    /** GET /api/work-orders/{workOrderId}/items/by-machine/{machineId} */
    public function byMachine(int $workOrderId, int $machineId): JsonResponse
    {
        $machine = Machine::query()->findOrFail($machineId);
        $items = WorkOrderItem::where('work_order_id', $workOrderId)
            ->forMachineScreen($machine)
            ->with(['machine:id,name,code,color', 'machineSlot:id,slot_label', 'printerGroup:id,name'])
            ->orderBy('sort_order')
            ->get();
        $items = WorkOrderItem::withoutDuplicateSectionRows($items);

        return response()->json(['success' => true, 'data' => $items]);
    }

    /** PATCH /api/work-order-items/{item}/force-status (admin — manual override) */
    public function forceStatus(WorkOrderItem $item, Request $request): JsonResponse
    {
        $request->validate([
            'status' => 'required|in:waiting,pending,in_progress,completed',
        ]);

        $item->item_status = $request->string('status')->value();
        $item->save();

        return response()->json(['success' => true, 'item_status' => $item->item_status]);
    }
}
