<?php

namespace App\Http\Controllers;

use App\Models\Sanction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class SanctionController extends Controller
{
    /**
     * Display a listing of sanctions.
     */
    public function index(Request $request)
    {
        $query = Sanction::with('employee');

        // Filter by type if provided
        if ($request->has('type')) {
            $query->where('type', $request->type);
        }

        // Filter by employee if provided
        if ($request->has('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }

        $sanctions = $query->orderBy('date', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $sanctions->map(function ($sanction) {
                return [
                    'id' => $sanction->id,
                    'employee_id' => $sanction->employee_id,
                    'employee_name' => $sanction->employee->full_name,
                    'type' => $sanction->type,
                    'sanction_type' => $sanction->sanction_type,
                    'amount' => $sanction->amount,
                    'reason' => $sanction->reason,
                    'date' => $sanction->date->format('Y-m-d'),
                    'status' => $sanction->status,
                    'status_label' => $sanction->status_label,
                ];
            }),
        ]);
    }

    /**
     * Store a newly created sanction.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'employee_id' => 'required|exists:employees,id',
            'type' => 'required|string',
            'sanction_type' => 'required|string|max:255',
            'amount' => 'nullable|numeric|min:0',
            'reason' => 'required|string',
            'date' => 'required|date',
            'status' => 'sometimes|in:pending,approved,applied',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $sanction = Sanction::create([
            'employee_id' => $request->employee_id,
            'type' => $request->type,
            'sanction_type' => $request->sanction_type,
            'amount' => $request->amount,
            'reason' => $request->reason,
            'date' => $request->date,
            'status' => $request->status ?? 'pending',
        ]);

        $sanction->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة الجزاء بنجاح',
            'data' => [
                'id' => $sanction->id,
                'employee_name' => $sanction->employee->full_name,
                'sanction_type' => $sanction->sanction_type,
                'status_label' => $sanction->status_label,
            ],
        ], 201);
    }

    /**
     * Update the specified sanction.
     */
    public function update(Request $request, $id)
    {
        $sanction = Sanction::find($id);

        if (!$sanction) {
            return response()->json([
                'success' => false,
                'message' => 'الجزاء غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'employee_id' => 'sometimes|required|exists:employees,id',
            'type' => 'sometimes|required|string',
            'sanction_type' => 'sometimes|required|string|max:255',
            'amount' => 'sometimes|nullable|numeric|min:0',
            'reason' => 'sometimes|required|string',
            'date' => 'sometimes|required|date',
            'status' => 'sometimes|in:pending,approved,applied',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $sanction->update($request->only(['employee_id', 'type', 'sanction_type', 'amount', 'reason', 'date', 'status']));

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث الجزاء بنجاح',
            'data' => $sanction,
        ]);
    }

    /**
     * Remove the specified sanction.
     */
    public function destroy($id)
    {
        $sanction = Sanction::find($id);

        if (!$sanction) {
            return response()->json([
                'success' => false,
                'message' => 'الجزاء غير موجود',
            ], 404);
        }

        $sanction->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف الجزاء بنجاح',
        ]);
    }
}

