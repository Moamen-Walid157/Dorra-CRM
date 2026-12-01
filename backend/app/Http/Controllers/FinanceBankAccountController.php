<?php

namespace App\Http\Controllers;

use App\Models\FinanceBankAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceBankAccountController extends Controller
{
    public function index()
    {
        $accounts = FinanceBankAccount::all();
        
        return response()->json([
            'success' => true,
            'data' => $accounts,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'bankName' => 'required|string|max:255',
            'accountNumber' => 'required|string|max:255',
            'accountType' => 'required|string|max:255',
            'balance' => 'required|numeric',
            'currency' => 'nullable|string|max:10',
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

        $account = FinanceBankAccount::create([
            'bank_name' => $request->bankName,
            'account_number' => $request->accountNumber,
            'account_type' => $request->accountType,
            'balance' => $request->balance,
            'currency' => $request->currency ?? 'SAR',
            'date' => $request->date,
            'description' => $request->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Bank account created successfully',
            'data' => $account,
        ], 201);
    }

    public function show($id)
    {
        $account = FinanceBankAccount::find($id);

        if (!$account) {
            return response()->json([
                'success' => false,
                'message' => 'Bank account not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $account,
        ]);
    }

    public function update(Request $request, $id)
    {
        $account = FinanceBankAccount::find($id);

        if (!$account) {
            return response()->json([
                'success' => false,
                'message' => 'Bank account not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'bankName' => 'sometimes|required|string|max:255',
            'accountNumber' => 'sometimes|required|string|max:255',
            'accountType' => 'sometimes|required|string|max:255',
            'balance' => 'sometimes|required|numeric',
            'currency' => 'nullable|string|max:10',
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

        $account->update([
            'bank_name' => $request->has('bankName') ? $request->bankName : $account->bank_name,
            'account_number' => $request->has('accountNumber') ? $request->accountNumber : $account->account_number,
            'account_type' => $request->has('accountType') ? $request->accountType : $account->account_type,
            'balance' => $request->has('balance') ? $request->balance : $account->balance,
            'currency' => $request->has('currency') ? $request->currency : $account->currency,
            'date' => $request->has('date') ? $request->date : $account->date,
            'description' => $request->has('description') ? $request->description : $account->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Bank account updated successfully',
            'data' => $account,
        ]);
    }

    public function destroy($id)
    {
        $account = FinanceBankAccount::find($id);

        if (!$account) {
            return response()->json([
                'success' => false,
                'message' => 'Bank account not found',
            ], 404);
        }

        $account->delete();

        return response()->json([
            'success' => true,
            'message' => 'Bank account deleted successfully',
        ]);
    }
}

