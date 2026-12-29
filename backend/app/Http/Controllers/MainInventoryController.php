<?php
namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\MainInventorySlot;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use App\Services\WorkOrderExecutionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class MainInventoryController extends Controller
{
    /** GET /api/main-inventory — all slots (free + reserved) with progress data */
    public function index(): JsonResponse
    {
        $slots = MainInventorySlot::with(['workOrder:id,invoice_number,client_id,delivery_date,status'])
            ->orderBy('slot_label')
            ->get()
            ->map(function (MainInventorySlot $slot): array {
                $base = [
                    'id'               => $slot->id,
                    'slot_label'       => $slot->slot_label,
                    'is_reserved'      => $slot->is_reserved,
                    'work_order_id'    => $slot->work_order_id,
                    'work_order_number'=> $slot->work_order_number,
                    'reserved_at'      => $slot->reserved_at?->toISOString(),
                    'work_order'       => null,
                    'client_name'      => null,
                    'total_items'      => 0,
                    'completed_items'  => 0,
                    'machine_breakdown'=> [],
                ];

                if ($slot->work_order_id && $slot->workOrder) {
                    $wo    = $slot->workOrder;
                    $items = WorkOrderItem::where('work_order_id', $wo->id)
                        ->when(
                            \Illuminate\Support\Facades\Schema::hasColumn('work_order_items', 'is_collector'),
                            fn ($q) => $q->where(fn ($q2) => $q2->where('is_collector', false)->orWhereNull('is_collector'))
                        )
                        ->with('machine:id,name,code,color')
                        ->get();

                    $clientName = $wo->client_id
                        ? Client::where('id', $wo->client_id)->value('name')
                        : null;

                    $breakdown = $items->groupBy('machine_id')
                        ->map(function ($groupItems) {
                            $machine = $groupItems->first()->machine;
                            return [
                                'machine_id'    => $machine?->id,
                                'machine_name'  => $machine?->name ?? '—',
                                'machine_code'  => $machine?->code ?? '',
                                'machine_color' => $machine?->color ?? '#6B7280',
                                'total'         => $groupItems->count(),
                                'completed'     => $groupItems->where('item_status', 'completed')->count(),
                                'pending'       => $groupItems->whereIn('item_status', ['pending', 'in_progress', 'waiting'])->count(),
                            ];
                        })
                        ->values();

                    $base['work_order']        = [
                        'id'            => $wo->id,
                        'invoice_number'=> $wo->invoice_number,
                        'client_id'     => $wo->client_id,
                        'delivery_date' => $wo->delivery_date,
                        'status'        => $wo->status,
                    ];
                    $base['client_name']       = $clientName;
                    $base['total_items']       = $items->count();
                    $base['completed_items']   = $items->where('item_status', 'completed')->count();
                    $base['machine_breakdown'] = $breakdown;
                }

                return $base;
            });

        return response()->json([
            'success' => true,
            'data'    => [
                'slots'           => $slots,
                'available_count' => $slots->where('is_reserved', false)->count(),
                'total_count'     => $slots->count(),
            ],
        ]);
    }

    /** POST /api/main-inventory/{id}/release — free a slot after work order is picked up */
    public function release(int $id): JsonResponse
    {
        $slot = MainInventorySlot::findOrFail($id);

        if (! $slot->is_reserved) {
            return response()->json(['success' => false, 'message' => 'هذه الخانة فارغة بالفعل'], 422);
        }

        if ($slot->work_order_id) {
            $workOrder = WorkOrder::find($slot->work_order_id);
            if (! $workOrder) {
                return response()->json(['success' => false, 'message' => 'أمر الشغل غير موجود'], 422);
            }

            try {
                app(WorkOrderExecutionService::class)->confirmDeliveryHandoff($workOrder);
            } catch (\RuntimeException $e) {
                return response()->json(['success' => false, 'message' => $e->getMessage()], 422);
            }

            app(\App\Services\WorkOrderTelegramNotifier::class)->notifyDelivered($workOrder->fresh());

            return response()->json(['success' => true, 'message' => 'تم التسليم']);
        }

        DB::transaction(function () use ($slot) {
            $slot->update([
                'is_reserved'       => false,
                'work_order_id'     => null,
                'work_order_number' => null,
                'reserved_at'       => null,
                'released_at'       => now(),
            ]);
        });

        return response()->json(['success' => true, 'message' => 'تم تحرير الخانة']);
    }
}
