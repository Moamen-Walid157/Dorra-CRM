<?php

namespace App\Http\Controllers;

use App\Models\AttendanceSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class AttendanceSettingController extends Controller
{
    /**
     * Display a listing of attendance settings.
     */
    public function index(Request $request)
    {
        $query = AttendanceSetting::query();

        // Filter by setting type if provided
        if ($request->has('setting_type')) {
            $query->where('setting_type', $request->setting_type);
        }

        // Filter by active status if provided
        if ($request->has('is_active')) {
            $query->where('is_active', $request->is_active);
        }

        $settings = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $settings,
        ]);
    }

    /**
     * Store a newly created attendance setting.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'setting_type' => 'required|string|max:255',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'settings' => 'nullable|array',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $attendanceSetting = AttendanceSetting::create([
            'setting_type' => $request->setting_type,
            'name' => $request->name,
            'description' => $request->description,
            'settings' => $request->settings,
            'start_date' => $request->start_date,
            'end_date' => $request->end_date,
            'is_active' => $request->is_active ?? true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة الإعداد بنجاح',
            'data' => $attendanceSetting,
        ], 201);
    }

    /**
     * Update the specified attendance setting.
     */
    public function update(Request $request, $id)
    {
        $attendanceSetting = AttendanceSetting::find($id);

        if (!$attendanceSetting) {
            return response()->json([
                'success' => false,
                'message' => 'الإعداد غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'setting_type' => 'sometimes|required|string|max:255',
            'name' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'settings' => 'nullable|array',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $attendanceSetting->update($request->only(['setting_type', 'name', 'description', 'settings', 'start_date', 'end_date', 'is_active']));

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث الإعداد بنجاح',
            'data' => $attendanceSetting,
        ]);
    }

    /**
     * Display the specified attendance setting.
     */
    public function show($id)
    {
        $attendanceSetting = AttendanceSetting::find($id);

        if (!$attendanceSetting) {
            return response()->json([
                'success' => false,
                'message' => 'الإعداد غير موجود',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $attendanceSetting,
        ]);
    }

    /**
     * Remove the specified attendance setting.
     */
    public function destroy($id)
    {
        $attendanceSetting = AttendanceSetting::find($id);

        if (!$attendanceSetting) {
            return response()->json([
                'success' => false,
                'message' => 'الإعداد غير موجود',
            ], 404);
        }

        $attendanceSetting->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف الإعداد بنجاح',
        ]);
    }
}

