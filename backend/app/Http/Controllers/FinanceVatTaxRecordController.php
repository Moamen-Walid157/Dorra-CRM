<?php

namespace App\Http\Controllers;

use App\Models\FinanceVatTaxRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceVatTaxRecordController extends Controller
{
    public function index()
    {
        $records = FinanceVatTaxRecord::orderBy('date', 'desc')->get();
        
        return response()->json([
            'success' => true,
            'data' => $records,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'type' => 'required|string|max:255',
            'amount' => 'required|numeric|min:0',
            'date' => 'required|date',
            'description' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $record = FinanceVatTaxRecord::create([
            'type' => $request->type,
            'amount' => $request->amount,
            'date' => $request->date,
            'description' => $request->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'VAT tax record created successfully',
            'data' => $record,
        ], 201);
    }

    public function show($id)
    {
        $record = FinanceVatTaxRecord::find($id);

        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'VAT tax record not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $record,
        ]);
    }

    public function update(Request $request, $id)
    {
        $record = FinanceVatTaxRecord::find($id);

        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'VAT tax record not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|required|string|max:255',
            'amount' => 'sometimes|required|numeric|min:0',
            'date' => 'sometimes|required|date',
            'description' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $record->update([
            'type' => $request->has('type') ? $request->type : $record->type,
            'amount' => $request->has('amount') ? $request->amount : $record->amount,
            'date' => $request->has('date') ? $request->date : $record->date,
            'description' => $request->has('description') ? $request->description : $record->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'VAT tax record updated successfully',
            'data' => $record,
        ]);
    }

    public function destroy($id)
    {
        $record = FinanceVatTaxRecord::find($id);

        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'VAT tax record not found',
            ], 404);
        }

        $record->delete();

        return response()->json([
            'success' => true,
            'message' => 'VAT tax record deleted successfully',
        ]);
    }
}

