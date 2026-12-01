<?php

namespace App\Http\Controllers;

use App\Models\ClientSegment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ClientSegmentController extends Controller
{
    public function index()
    {
        $segments = ClientSegment::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $segments,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'category' => 'required|string|in:طالب,شركة,افراد',
        ], [
            'category.in' => 'الفئة يجب أن تكون واحدة من: طالب، شركة، افراد',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $segment = ClientSegment::create([
            'name' => $request->name,
            'category' => $request->category,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Client segment created successfully',
            'data' => $segment,
        ], 201);
    }

    public function show($id)
    {
        $segment = ClientSegment::find($id);

        if (!$segment) {
            return response()->json([
                'success' => false,
                'message' => 'Client segment not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $segment,
        ]);
    }

    public function update(Request $request, $id)
    {
        $segment = ClientSegment::find($id);

        if (!$segment) {
            return response()->json([
                'success' => false,
                'message' => 'Client segment not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'category' => 'sometimes|required|string|in:طالب,شركة,افراد',
        ], [
            'category.in' => 'الفئة يجب أن تكون واحدة من: طالب، شركة، افراد',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $segment->update([
            'name' => $request->has('name') ? $request->name : $segment->name,
            'category' => $request->has('category') ? $request->category : $segment->category,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Client segment updated successfully',
            'data' => $segment,
        ]);
    }

    public function destroy($id)
    {
        $segment = ClientSegment::find($id);

        if (!$segment) {
            return response()->json([
                'success' => false,
                'message' => 'Client segment not found',
            ], 404);
        }

        $segment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Client segment deleted successfully',
        ]);
    }
}
