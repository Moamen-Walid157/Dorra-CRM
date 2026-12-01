<?php

namespace App\Http\Controllers;

use App\Models\ServiceSettingsHistory;
use Illuminate\Http\Request;

class ServiceSettingsHistoryController extends Controller
{
    public function index(Request $request)
    {
        $q = ServiceSettingsHistory::orderByDesc('created_at');
        if ($request->filled('entity_type')) {
            $q->where('entity_type', $request->entity_type);
        }
        if ($request->filled('action')) {
            $q->where('action', $request->action);
        }
        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $items = $q->paginate($perPage);
        $items->getCollection()->transform(function ($row) {
            return [
                'id' => $row->id,
                'entity_type' => $row->entity_type,
                'entity_id' => $row->entity_id,
                'action' => $row->action,
                'old_data' => $row->old_data,
                'new_data' => $row->new_data,
                'user_id' => $row->user_id,
                'created_at' => $row->created_at->toIso8601String(),
            ];
        });
        return response()->json([
            'success' => true,
            'data' => $items->items(),
            'meta' => [
                'current_page' => $items->currentPage(),
                'last_page' => $items->lastPage(),
                'per_page' => $items->perPage(),
                'total' => $items->total(),
            ],
        ]);
    }

    public function destroy($id)
    {
        $row = ServiceSettingsHistory::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'تم الحذف']);
    }
}
