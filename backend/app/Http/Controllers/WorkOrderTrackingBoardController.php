<?php

namespace App\Http\Controllers;

use App\Models\UserPermission;
use App\Models\WorkOrder;
use App\Services\WorkOrderTrackingBoardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class WorkOrderTrackingBoardController extends Controller
{
    public function __construct(private readonly WorkOrderTrackingBoardService $board)
    {
    }

    /** GET /api/work-orders/tracking-board */
    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->denyUnlessAllowed()) {
            return $denied;
        }

        $perPage = max(5, min(100, (int) $request->query('per_page', 30)));
        $query = WorkOrder::query()
            ->with(['client:id,name,company'])
            ->whereNotIn('status', ['draft', 'cancelled']);

        if ($request->boolean('hide_done')) {
            $query->where(function ($q) {
                $q->whereNull('execution_status')->orWhere('execution_status', '!=', 'completed');
            })->where('status', '!=', 'completed');
        }

        $status = (string) $request->query('status', '');
        if ($status === 'not_started') {
            $query->where(function ($q) {
                $q->whereNull('execution_status')->orWhere('execution_status', 'not_started');
            })->where('status', '!=', 'completed');
        } elseif ($status === 'in_progress') {
            $query->where('execution_status', 'in_progress');
        } elseif ($status === 'completed') {
            $query->where(function ($q) {
                $q->where('execution_status', 'completed')->orWhere('status', 'completed');
            });
        }

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search).'%';
            $query->where(function ($q) use ($like) {
                $q->where('invoice_number', 'LIKE', $like)
                    ->orWhere('barcode_value', 'LIKE', $like)
                    ->orWhereHas('client', fn ($c) => $c->where('name', 'LIKE', $like)->orWhere('company', 'LIKE', $like));
            });
        }

        // الأحدث أولاً، ثم الأقدم.
        $page = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        $orders = collect($page->items());
        $trees = $request->boolean('with_trees') ? $this->board->trees($orders) : null;
        $payload = [
            'items' => $trees ?? $this->board->summarize($orders),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ];
        if ($trees !== null) {
            $payload['trees'] = $trees;
        }

        return response()->json([
            'success' => true,
            'data' => $payload,
        ]);
    }

    /** GET /api/work-orders/{id}/tracking-board */
    public function show(int $id): JsonResponse
    {
        if ($denied = $this->denyUnlessAllowed()) {
            return $denied;
        }

        $order = WorkOrder::with(['client:id,name,company'])->find($id);
        if (! $order) {
            return response()->json(['success' => false, 'message' => 'أمر الشغل غير موجود'], 404);
        }

        return response()->json(['success' => true, 'data' => $this->board->tree($order)]);
    }

    /** POST /api/work-orders/tracking-board/trees — أشجار الأوامر المفتوحة فقط للتحديث المباشر. */
    public function trees(Request $request): JsonResponse
    {
        if ($denied = $this->denyUnlessAllowed()) {
            return $denied;
        }

        $ids = array_slice(array_values(array_filter(array_map('intval', (array) $request->input('ids', [])))), 0, 50);
        if ($ids === []) {
            return response()->json(['success' => true, 'data' => []]);
        }

        $orders = WorkOrder::with(['client:id,name,company'])->whereIn('id', $ids)->get();

        return response()->json([
            'success' => true,
            'data' => $this->board->trees($orders),
        ]);
    }

    private function denyUnlessAllowed(): ?JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json(['success' => false, 'message' => 'غير مصرح'], 401);
        }
        if (strtolower((string) $user->role) === 'admin') {
            return null;
        }
        $allowed = UserPermission::where('user_id', $user->id)
            ->where('permission', 'screens.work_orders_tracking')
            ->exists();

        return $allowed ? null : response()->json(['success' => false, 'message' => 'ليس لديك صلاحية لعرض هذه الشاشة'], 403);
    }
}
