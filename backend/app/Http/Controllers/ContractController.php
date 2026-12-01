<?php

namespace App\Http\Controllers;

use App\Models\Contract;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ContractController extends Controller
{
    public function index()
    {
        $contracts = Contract::with('client')->get();
        
        return response()->json([
            'success' => true,
            'data' => $contracts->map(function ($contract) {
                return [
                    'id' => $contract->id,
                    'client' => $contract->client ? [
                        'id' => $contract->client->id,
                        'name' => $contract->client->name,
                    ] : null,
                    'contract_number' => $contract->contract_number,
                    'title' => $contract->title,
                    'description' => $contract->description,
                    'start_date' => $contract->start_date->format('Y-m-d'),
                    'end_date' => $contract->end_date?->format('Y-m-d'),
                    'value' => $contract->value,
                    'status' => $contract->status,
                ];
            }),
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'clientId' => 'required|exists:clients,id',
            'contractNumber' => 'required|string|unique:contracts,contract_number',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'startDate' => 'required|date',
            'endDate' => 'nullable|date|after:startDate',
            'value' => 'required|numeric|min:0',
            'status' => 'sometimes|in:draft,active,expired,cancelled',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $contract = Contract::create([
            'client_id' => $request->clientId,
            'contract_number' => $request->contractNumber,
            'title' => $request->title,
            'description' => $request->description,
            'start_date' => $request->startDate,
            'end_date' => $request->endDate,
            'value' => $request->value,
            'status' => $request->status ?? 'draft',
        ]);

        $contract->load('client');

        return response()->json([
            'success' => true,
            'message' => 'Contract created successfully',
            'data' => [
                'id' => $contract->id,
                'client' => $contract->client ? [
                    'id' => $contract->client->id,
                    'name' => $contract->client->name,
                ] : null,
                'contract_number' => $contract->contract_number,
                'title' => $contract->title,
                'description' => $contract->description,
                'start_date' => $contract->start_date->format('Y-m-d'),
                'end_date' => $contract->end_date?->format('Y-m-d'),
                'value' => $contract->value,
                'status' => $contract->status,
            ],
        ], 201);
    }

    public function show($id)
    {
        $contract = Contract::with('client')->find($id);

        if (!$contract) {
            return response()->json([
                'success' => false,
                'message' => 'Contract not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $contract->id,
                'client' => $contract->client ? [
                    'id' => $contract->client->id,
                    'name' => $contract->client->name,
                ] : null,
                'contract_number' => $contract->contract_number,
                'title' => $contract->title,
                'description' => $contract->description,
                'start_date' => $contract->start_date->format('Y-m-d'),
                'end_date' => $contract->end_date?->format('Y-m-d'),
                'value' => $contract->value,
                'status' => $contract->status,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $contract = Contract::find($id);

        if (!$contract) {
            return response()->json([
                'success' => false,
                'message' => 'Contract not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'clientId' => 'sometimes|required|exists:clients,id',
            'contractNumber' => 'sometimes|required|string|unique:contracts,contract_number,' . $id,
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'startDate' => 'sometimes|required|date',
            'endDate' => 'nullable|date|after:startDate',
            'value' => 'sometimes|required|numeric|min:0',
            'status' => 'sometimes|in:draft,active,expired,cancelled',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $contract->update([
            'client_id' => $request->clientId ?? $contract->client_id,
            'contract_number' => $request->contractNumber ?? $contract->contract_number,
            'title' => $request->title ?? $contract->title,
            'description' => $request->description ?? $contract->description,
            'start_date' => $request->startDate ?? $contract->start_date,
            'end_date' => $request->endDate ?? $contract->end_date,
            'value' => $request->value ?? $contract->value,
            'status' => $request->status ?? $contract->status,
        ]);

        $contract->load('client');

        return response()->json([
            'success' => true,
            'message' => 'Contract updated successfully',
            'data' => [
                'id' => $contract->id,
                'client' => $contract->client ? [
                    'id' => $contract->client->id,
                    'name' => $contract->client->name,
                ] : null,
                'contract_number' => $contract->contract_number,
                'title' => $contract->title,
                'description' => $contract->description,
                'start_date' => $contract->start_date->format('Y-m-d'),
                'end_date' => $contract->end_date?->format('Y-m-d'),
                'value' => $contract->value,
                'status' => $contract->status,
            ],
        ]);
    }

    public function destroy($id)
    {
        $contract = Contract::find($id);

        if (!$contract) {
            return response()->json([
                'success' => false,
                'message' => 'Contract not found',
            ], 404);
        }

        $contract->delete();

        return response()->json([
            'success' => true,
            'message' => 'Contract deleted successfully',
        ]);
    }
}

