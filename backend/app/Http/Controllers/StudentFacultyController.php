<?php

namespace App\Http\Controllers;

use App\Models\StudentFaculty;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class StudentFacultyController extends Controller
{
    public function index()
    {
        $items = StudentFaculty::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item = StudentFaculty::create([
            'name' => $request->name,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Student faculty created successfully',
            'data' => $item,
        ], 201);
    }

    public function show($id)
    {
        $item = StudentFaculty::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = StudentFaculty::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item->update([
            'name' => $request->has('name') ? $request->name : $item->name,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Student faculty updated successfully',
            'data' => $item,
        ]);
    }

    public function destroy($id)
    {
        $item = StudentFaculty::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Student faculty deleted successfully',
        ]);
    }
}
