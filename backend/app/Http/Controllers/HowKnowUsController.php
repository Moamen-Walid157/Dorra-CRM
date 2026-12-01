<?php

namespace App\Http\Controllers;

use App\Models\HowKnowUs;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class HowKnowUsController extends Controller
{
    public function index()
    {
        $items = HowKnowUs::orderBy('method')->get();

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'method' => 'required|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item = HowKnowUs::create([
            'method' => $request->method,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'How know us created successfully',
            'data' => $item,
        ], 201);
    }

    public function show($id)
    {
        $item = HowKnowUs::find($id);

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
        $item = HowKnowUs::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'method' => 'sometimes|required|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item->update([
            'method' => $request->has('method') ? $request->method : $item->method,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'How know us updated successfully',
            'data' => $item,
        ]);
    }

    public function destroy($id)
    {
        $item = HowKnowUs::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'How know us deleted successfully',
        ]);
    }
}
