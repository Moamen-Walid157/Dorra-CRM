<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PaymentController extends Controller
{
    public function index()
    {
        $payments = Payment::with(['client', 'contract'])->get();
        
        return response()->json([
            'success' => true,
            'data' => $payments->map(function ($payment) {
                return [
                    'id' => $payment->id,
                    'payment_number' => $payment->payment_number,
                    'client' => $payment->client ? [
                        'id' => $payment->client->id,
                        'name' => $payment->client->name,
                    ] : null,
                    'contract' => $payment->contract ? [
                        'id' => $payment->contract->id,
                        'contract_number' => $payment->contract->contract_number,
                    ] : null,
                    'amount' => $payment->amount,
                    'payment_date' => $payment->payment_date->format('Y-m-d'),
                    'payment_method' => $payment->payment_method,
                    'status' => $payment->status,
                    'notes' => $payment->notes,
                ];
            }),
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'paymentNumber' => 'required|string|unique:payments,payment_number',
            'clientId' => 'nullable|exists:clients,id',
            'contractId' => 'nullable|exists:contracts,id',
            'amount' => 'required|numeric|min:0',
            'paymentDate' => 'required|date',
            'paymentMethod' => 'required|in:cash,bank_transfer,check,credit_card,other',
            'status' => 'sometimes|in:pending,completed,failed,cancelled',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $payment = Payment::create([
            'payment_number' => $request->paymentNumber,
            'client_id' => $request->clientId,
            'contract_id' => $request->contractId,
            'amount' => $request->amount,
            'payment_date' => $request->paymentDate,
            'payment_method' => $request->paymentMethod,
            'status' => $request->status ?? 'pending',
            'notes' => $request->notes,
        ]);

        $payment->load(['client', 'contract']);

        return response()->json([
            'success' => true,
            'message' => 'Payment created successfully',
            'data' => [
                'id' => $payment->id,
                'payment_number' => $payment->payment_number,
                'client' => $payment->client ? [
                    'id' => $payment->client->id,
                    'name' => $payment->client->name,
                ] : null,
                'contract' => $payment->contract ? [
                    'id' => $payment->contract->id,
                    'contract_number' => $payment->contract->contract_number,
                ] : null,
                'amount' => $payment->amount,
                'payment_date' => $payment->payment_date->format('Y-m-d'),
                'payment_method' => $payment->payment_method,
                'status' => $payment->status,
                'notes' => $payment->notes,
            ],
        ], 201);
    }

    public function show($id)
    {
        $payment = Payment::with(['client', 'contract'])->find($id);

        if (!$payment) {
            return response()->json([
                'success' => false,
                'message' => 'Payment not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $payment->id,
                'payment_number' => $payment->payment_number,
                'client' => $payment->client ? [
                    'id' => $payment->client->id,
                    'name' => $payment->client->name,
                ] : null,
                'contract' => $payment->contract ? [
                    'id' => $payment->contract->id,
                    'contract_number' => $payment->contract->contract_number,
                ] : null,
                'amount' => $payment->amount,
                'payment_date' => $payment->payment_date->format('Y-m-d'),
                'payment_method' => $payment->payment_method,
                'status' => $payment->status,
                'notes' => $payment->notes,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $payment = Payment::find($id);

        if (!$payment) {
            return response()->json([
                'success' => false,
                'message' => 'Payment not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'paymentNumber' => 'sometimes|required|string|unique:payments,payment_number,' . $id,
            'clientId' => 'nullable|exists:clients,id',
            'contractId' => 'nullable|exists:contracts,id',
            'amount' => 'sometimes|required|numeric|min:0',
            'paymentDate' => 'sometimes|required|date',
            'paymentMethod' => 'sometimes|required|in:cash,bank_transfer,check,credit_card,other',
            'status' => 'sometimes|in:pending,completed,failed,cancelled',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $payment->update([
            'payment_number' => $request->paymentNumber ?? $payment->payment_number,
            'client_id' => $request->clientId ?? $payment->client_id,
            'contract_id' => $request->contractId ?? $payment->contract_id,
            'amount' => $request->amount ?? $payment->amount,
            'payment_date' => $request->paymentDate ?? $payment->payment_date,
            'payment_method' => $request->paymentMethod ?? $payment->payment_method,
            'status' => $request->status ?? $payment->status,
            'notes' => $request->notes ?? $payment->notes,
        ]);

        $payment->load(['client', 'contract']);

        return response()->json([
            'success' => true,
            'message' => 'Payment updated successfully',
            'data' => [
                'id' => $payment->id,
                'payment_number' => $payment->payment_number,
                'client' => $payment->client ? [
                    'id' => $payment->client->id,
                    'name' => $payment->client->name,
                ] : null,
                'contract' => $payment->contract ? [
                    'id' => $payment->contract->id,
                    'contract_number' => $payment->contract->contract_number,
                ] : null,
                'amount' => $payment->amount,
                'payment_date' => $payment->payment_date->format('Y-m-d'),
                'payment_method' => $payment->payment_method,
                'status' => $payment->status,
                'notes' => $payment->notes,
            ],
        ]);
    }

    public function destroy($id)
    {
        $payment = Payment::find($id);

        if (!$payment) {
            return response()->json([
                'success' => false,
                'message' => 'Payment not found',
            ], 404);
        }

        $payment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Payment deleted successfully',
        ]);
    }
}

