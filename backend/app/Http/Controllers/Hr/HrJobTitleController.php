<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrJobTitle;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrJobTitleController extends Controller
{
    public function index(): JsonResponse
    {
        $titles = HrJobTitle::orderBy('title_name')->get();
        return response()->json(['data' => $titles]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title_name' => 'required|string|max:255',
            'grade_level' => 'nullable|string|max:100',
            'description' => 'nullable|string',
        ]);

        $title = HrJobTitle::create($data);
        return response()->json(['data' => $title, 'message' => 'تم إنشاء المسمى الوظيفي بنجاح'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $title = HrJobTitle::findOrFail($id);
        $data = $request->validate([
            'title_name' => 'sometimes|required|string|max:255',
            'grade_level' => 'nullable|string|max:100',
            'description' => 'nullable|string',
        ]);
        $title->update($data);
        return response()->json(['data' => $title, 'message' => 'تم تحديث المسمى الوظيفي بنجاح']);
    }

    public function destroy(int $id): JsonResponse
    {
        $title = HrJobTitle::findOrFail($id);
        if ($title->positions()->exists()) {
            return response()->json(['message' => 'لا يمكن حذف المسمى الوظيفي لأنه مرتبط بموظفين'], 422);
        }
        $title->delete();
        return response()->json(['message' => 'تم حذف المسمى الوظيفي بنجاح']);
    }
}
