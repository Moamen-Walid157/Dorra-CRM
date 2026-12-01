<?php

namespace App\Http\Controllers;

use App\Models\Operation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class OperationController extends Controller
{
    public function index()
    {
        $operations = Operation::with('responsible')->get();
        
        return response()->json([
            'success' => true,
            'data' => $operations->map(function ($operation) {
                return [
                    'id' => $operation->id,
                    'title' => $operation->title,
                    'description' => $operation->description,
                    'responsible' => $operation->responsible ? [
                        'id' => $operation->responsible->id,
                        'name' => $operation->responsible->full_name,
                    ] : null,
                    'due_date' => $operation->due_date?->format('Y-m-d'),
                    'priority' => $operation->priority,
                    'status' => $operation->status,
                    'created_at' => $operation->created_at->format('Y-m-d H:i:s'),
                    'updated_at' => $operation->updated_at->format('Y-m-d H:i:s'),
                ];
            }),
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'responsible' => 'nullable|exists:employees,id',
            'dueDate' => 'nullable|date',
            'priority' => 'required|in:low,medium,high',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $operation = Operation::create([
            'title' => $request->title,
            'description' => $request->description,
            'responsible_id' => $request->responsible,
            'due_date' => $request->dueDate,
            'priority' => $request->priority,
            'status' => 'pending',
        ]);

        $operation->load('responsible');

        return response()->json([
            'success' => true,
            'message' => 'Operation created successfully',
            'data' => [
                'id' => $operation->id,
                'title' => $operation->title,
                'description' => $operation->description,
                'responsible' => $operation->responsible ? [
                    'id' => $operation->responsible->id,
                    'name' => $operation->responsible->full_name,
                ] : null,
                'due_date' => $operation->due_date?->format('Y-m-d'),
                'priority' => $operation->priority,
                'status' => $operation->status,
            ],
        ], 201);
    }

    public function show($id)
    {
        $operation = Operation::with('responsible')->find($id);

        if (!$operation) {
            return response()->json([
                'success' => false,
                'message' => 'Operation not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $operation->id,
                'title' => $operation->title,
                'description' => $operation->description,
                'responsible' => $operation->responsible ? [
                    'id' => $operation->responsible->id,
                    'name' => $operation->responsible->full_name,
                ] : null,
                'due_date' => $operation->due_date?->format('Y-m-d'),
                'priority' => $operation->priority,
                'status' => $operation->status,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $operation = Operation::find($id);

        if (!$operation) {
            return response()->json([
                'success' => false,
                'message' => 'Operation not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'responsible' => 'nullable|exists:employees,id',
            'dueDate' => 'nullable|date',
            'priority' => 'sometimes|in:low,medium,high',
            'status' => 'sometimes|in:pending,in_progress,completed,cancelled',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $operation->update([
            'title' => $request->title ?? $operation->title,
            'description' => $request->description ?? $operation->description,
            'responsible_id' => $request->responsible ?? $operation->responsible_id,
            'due_date' => $request->dueDate ?? $operation->due_date,
            'priority' => $request->priority ?? $operation->priority,
            'status' => $request->status ?? $operation->status,
        ]);

        $operation->load('responsible');

        return response()->json([
            'success' => true,
            'message' => 'Operation updated successfully',
            'data' => [
                'id' => $operation->id,
                'title' => $operation->title,
                'description' => $operation->description,
                'responsible' => $operation->responsible ? [
                    'id' => $operation->responsible->id,
                    'name' => $operation->responsible->full_name,
                ] : null,
                'due_date' => $operation->due_date?->format('Y-m-d'),
                'priority' => $operation->priority,
                'status' => $operation->status,
            ],
        ]);
    }

    public function destroy($id)
    {
        $operation = Operation::find($id);

        if (!$operation) {
            return response()->json([
                'success' => false,
                'message' => 'Operation not found',
            ], 404);
        }

        $operation->delete();

        return response()->json([
            'success' => true,
            'message' => 'Operation deleted successfully',
        ]);
    }
}

