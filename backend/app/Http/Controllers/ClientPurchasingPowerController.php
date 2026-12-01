<?php

namespace App\Http\Controllers;

use App\Models\ClientPurchasingPower;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ClientPurchasingPowerController extends Controller
{
    public function index()
    {
        $items = ClientPurchasingPower::orderBy('amount_from')->get();

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'classification' => 'required|string|max:255',
            'amount_from' => 'required|numeric|min:0',
            'amount_to' => 'required|numeric|min:0|gte:amount_from',
            'discount_percentage' => 'required|numeric|min:0|max:100',
        ], [
            'amount_to.gte' => 'المبلغ إلي يجب أن يكون أكبر من أو يساوي المبلغ من',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item = ClientPurchasingPower::create([
            'classification' => $request->classification,
            'amount_from' => $request->amount_from,
            'amount_to' => $request->amount_to,
            'discount_percentage' => $request->discount_percentage,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Client purchasing power created successfully',
            'data' => $item,
        ], 201);
    }

    public function show($id)
    {
        $item = ClientPurchasingPower::find($id);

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
        $item = ClientPurchasingPower::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'classification' => 'sometimes|required|string|max:255',
            'amount_from' => 'sometimes|required|numeric|min:0',
            'amount_to' => 'sometimes|required|numeric|min:0|gte:amount_from',
            'discount_percentage' => 'sometimes|required|numeric|min:0|max:100',
        ], [
            'amount_to.gte' => 'المبلغ إلي يجب أن يكون أكبر من أو يساوي المبلغ من',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item->update([
            'classification' => $request->has('classification') ? $request->classification : $item->classification,
            'amount_from' => $request->has('amount_from') ? $request->amount_from : $item->amount_from,
            'amount_to' => $request->has('amount_to') ? $request->amount_to : $item->amount_to,
            'discount_percentage' => $request->has('discount_percentage') ? $request->discount_percentage : $item->discount_percentage,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Client purchasing power updated successfully',
            'data' => $item,
        ]);
    }

    public function destroy($id)
    {
        $item = ClientPurchasingPower::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Record not found',
            ], 404);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Client purchasing power deleted successfully',
        ]);
    }
}
