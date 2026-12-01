<?php

namespace App\Http\Controllers;

use App\Models\WasteRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class WasteRecordController extends Controller
{
    /**
     * Display a listing of waste records.
     */
    public function index(Request $request)
    {
        $query = WasteRecord::with('employee');

        // Filter by employee if provided
        if ($request->has('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }

        $wasteRecords = $query->orderBy('date', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $wasteRecords->map(function ($record) {
                return [
                    'id' => $record->id,
                    'employee_id' => $record->employee_id,
                    'employee_name' => $record->employee->full_name,
                    'waste_type' => $record->waste_type,
                    'description' => $record->description,
                    'amount' => $record->amount,
                    'date' => $record->date->format('Y-m-d'),
                    'status' => $record->status,
                    'status_label' => $record->status_label,
                ];
            }),
        ]);
    }

    /**
     * Store a newly created waste record.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'employee_id' => 'required|exists:employees,id',
            'waste_type' => 'required|string|max:255',
            'description' => 'required|string',
            'amount' => 'nullable|numeric|min:0',
            'date' => 'required|date',
            'status' => 'sometimes|in:pending,approved,recorded',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $wasteRecord = WasteRecord::create([
            'employee_id' => $request->employee_id,
            'waste_type' => $request->waste_type,
            'description' => $request->description,
            'amount' => $request->amount,
            'date' => $request->date,
            'status' => $request->status ?? 'pending',
        ]);

        $wasteRecord->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة سجل الهدر بنجاح',
            'data' => [
                'id' => $wasteRecord->id,
                'employee_name' => $wasteRecord->employee->full_name,
                'waste_type' => $wasteRecord->waste_type,
                'status_label' => $wasteRecord->status_label,
            ],
        ], 201);
    }

    /**
     * Update the specified waste record.
     */
    public function update(Request $request, $id)
    {
        $wasteRecord = WasteRecord::find($id);

        if (!$wasteRecord) {
            return response()->json([
                'success' => false,
                'message' => 'سجل الهدر غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'employee_id' => 'sometimes|required|exists:employees,id',
            'waste_type' => 'sometimes|required|string|max:255',
            'description' => 'sometimes|required|string',
            'amount' => 'sometimes|nullable|numeric|min:0',
            'date' => 'sometimes|required|date',
            'status' => 'sometimes|in:pending,approved,recorded',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $wasteRecord->update($request->only(['employee_id', 'waste_type', 'description', 'amount', 'date', 'status']));

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث سجل الهدر بنجاح',
            'data' => $wasteRecord,
        ]);
    }

    /**
     * Remove the specified waste record.
     */
    public function destroy($id)
    {
        $wasteRecord = WasteRecord::find($id);

        if (!$wasteRecord) {
            return response()->json([
                'success' => false,
                'message' => 'سجل الهدر غير موجود',
            ], 404);
        }

        $wasteRecord->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف سجل الهدر بنجاح',
        ]);
    }
}

