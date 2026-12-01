<?php

namespace App\Http\Controllers;

use App\Models\FinanceCashTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceCashTransactionController extends Controller
{
    public function index()
    {
        $transactions = FinanceCashTransaction::orderBy('date', 'desc')->get();
        
        return response()->json([
            'success' => true,
            'data' => $transactions,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'type' => 'required|in:in,out',
            'amount' => 'required|numeric|min:0',
            'date' => 'required|date',
            'category' => 'nullable|string|max:255',
            'description' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $transaction = FinanceCashTransaction::create([
            'type' => $request->type,
            'amount' => $request->amount,
            'date' => $request->date,
            'category' => $request->category,
            'description' => $request->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Cash transaction created successfully',
            'data' => $transaction,
        ], 201);
    }

    public function show($id)
    {
        $transaction = FinanceCashTransaction::find($id);

        if (!$transaction) {
            return response()->json([
                'success' => false,
                'message' => 'Cash transaction not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $transaction,
        ]);
    }

    public function update(Request $request, $id)
    {
        $transaction = FinanceCashTransaction::find($id);

        if (!$transaction) {
            return response()->json([
                'success' => false,
                'message' => 'Cash transaction not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|required|in:in,out',
            'amount' => 'sometimes|required|numeric|min:0',
            'date' => 'sometimes|required|date',
            'category' => 'nullable|string|max:255',
            'description' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $transaction->update([
            'type' => $request->has('type') ? $request->type : $transaction->type,
            'amount' => $request->has('amount') ? $request->amount : $transaction->amount,
            'date' => $request->has('date') ? $request->date : $transaction->date,
            'category' => $request->has('category') ? $request->category : $transaction->category,
            'description' => $request->has('description') ? $request->description : $transaction->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Cash transaction updated successfully',
            'data' => $transaction,
        ]);
    }

    public function destroy($id)
    {
        $transaction = FinanceCashTransaction::find($id);

        if (!$transaction) {
            return response()->json([
                'success' => false,
                'message' => 'Cash transaction not found',
            ], 404);
        }

        $transaction->delete();

        return response()->json([
            'success' => true,
            'message' => 'Cash transaction deleted successfully',
        ]);
    }
}

