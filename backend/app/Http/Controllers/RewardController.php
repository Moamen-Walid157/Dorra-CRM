<?php

namespace App\Http\Controllers;

use App\Models\Reward;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RewardController extends Controller
{
    /**
     * Display a listing of rewards.
     */
    public function index(Request $request)
    {
        $query = Reward::with('employee');

        // Filter by type if provided
        if ($request->has('type')) {
            $query->where('type', $request->type);
        }

        // Filter by employee if provided
        if ($request->has('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }

        $rewards = $query->orderBy('date', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $rewards->map(function ($reward) {
                return [
                    'id' => $reward->id,
                    'employee_id' => $reward->employee_id,
                    'employee_name' => $reward->employee->full_name,
                    'type' => $reward->type,
                    'reward_type' => $reward->reward_type,
                    'amount' => $reward->amount,
                    'reason' => $reward->reason,
                    'date' => $reward->date->format('Y-m-d'),
                    'status' => $reward->status,
                    'status_label' => $reward->status_label,
                ];
            }),
        ]);
    }

    /**
     * Store a newly created reward.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'employee_id' => 'required|exists:employees,id',
            'type' => 'required|string',
            'reward_type' => 'required|string|max:255',
            'amount' => 'nullable|numeric|min:0',
            'reason' => 'required|string',
            'date' => 'required|date',
            'status' => 'sometimes|in:pending,approved,paid',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $reward = Reward::create([
            'employee_id' => $request->employee_id,
            'type' => $request->type,
            'reward_type' => $request->reward_type,
            'amount' => $request->amount,
            'reason' => $request->reason,
            'date' => $request->date,
            'status' => $request->status ?? 'pending',
        ]);

        $reward->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة المكافأة بنجاح',
            'data' => [
                'id' => $reward->id,
                'employee_name' => $reward->employee->full_name,
                'reward_type' => $reward->reward_type,
                'status_label' => $reward->status_label,
            ],
        ], 201);
    }

    /**
     * Update the specified reward.
     */
    public function update(Request $request, $id)
    {
        $reward = Reward::find($id);

        if (!$reward) {
            return response()->json([
                'success' => false,
                'message' => 'المكافأة غير موجودة',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'employee_id' => 'sometimes|required|exists:employees,id',
            'type' => 'sometimes|required|string',
            'reward_type' => 'sometimes|required|string|max:255',
            'amount' => 'sometimes|nullable|numeric|min:0',
            'reason' => 'sometimes|required|string',
            'date' => 'sometimes|required|date',
            'status' => 'sometimes|in:pending,approved,paid',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $reward->update($request->only(['employee_id', 'type', 'reward_type', 'amount', 'reason', 'date', 'status']));

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث المكافأة بنجاح',
            'data' => $reward,
        ]);
    }

    /**
     * Remove the specified reward.
     */
    public function destroy($id)
    {
        $reward = Reward::find($id);

        if (!$reward) {
            return response()->json([
                'success' => false,
                'message' => 'المكافأة غير موجودة',
            ], 404);
        }

        $reward->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف المكافأة بنجاح',
        ]);
    }
}

