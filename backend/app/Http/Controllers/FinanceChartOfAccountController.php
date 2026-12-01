<?php

namespace App\Http\Controllers;

use App\Models\FinanceChartOfAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceChartOfAccountController extends Controller
{
    public function index()
    {
        $accounts = FinanceChartOfAccount::all();
        
        return response()->json([
            'success' => true,
            'data' => $accounts,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'accountCode' => 'required|string|max:255',
            'accountName' => 'required|string|max:255',
            'accountType' => 'required|string|max:255',
            'parentAccount' => 'nullable|string|max:255',
            'balance' => 'required|numeric',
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

        $account = FinanceChartOfAccount::create([
            'account_code' => $request->accountCode,
            'account_name' => $request->accountName,
            'account_type' => $request->accountType,
            'parent_account' => $request->parentAccount,
            'balance' => $request->balance,
            'date' => $request->date,
            'description' => $request->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Chart of account created successfully',
            'data' => $account,
        ], 201);
    }

    public function show($id)
    {
        $account = FinanceChartOfAccount::find($id);

        if (!$account) {
            return response()->json([
                'success' => false,
                'message' => 'Chart of account not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $account,
        ]);
    }

    public function update(Request $request, $id)
    {
        $account = FinanceChartOfAccount::find($id);

        if (!$account) {
            return response()->json([
                'success' => false,
                'message' => 'Chart of account not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'accountCode' => 'sometimes|required|string|max:255',
            'accountName' => 'sometimes|required|string|max:255',
            'accountType' => 'sometimes|required|string|max:255',
            'parentAccount' => 'nullable|string|max:255',
            'balance' => 'sometimes|required|numeric',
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
            'account_code' => $request->has('accountCode') ? $request->accountCode : $account->account_code,
            'account_name' => $request->has('accountName') ? $request->accountName : $account->account_name,
            'account_type' => $request->has('accountType') ? $request->accountType : $account->account_type,
            'parent_account' => $request->has('parentAccount') ? $request->parentAccount : $account->parent_account,
            'balance' => $request->has('balance') ? $request->balance : $account->balance,
            'date' => $request->has('date') ? $request->date : $account->date,
            'description' => $request->has('description') ? $request->description : $account->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Chart of account updated successfully',
            'data' => $account,
        ]);
    }

    public function destroy($id)
    {
        $account = FinanceChartOfAccount::find($id);

        if (!$account) {
            return response()->json([
                'success' => false,
                'message' => 'Chart of account not found',
            ], 404);
        }

        $account->delete();

        return response()->json([
            'success' => true,
            'message' => 'Chart of account deleted successfully',
        ]);
    }
}

