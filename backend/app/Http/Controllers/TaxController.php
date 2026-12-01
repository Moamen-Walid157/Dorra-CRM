<?php

namespace App\Http\Controllers;

use App\Models\TaxDeclaration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class TaxController extends Controller
{
    public function index()
    {
        $declarations = TaxDeclaration::all();
        
        return response()->json([
            'success' => true,
            'data' => $declarations->map(function ($declaration) {
                return [
                    'id' => $declaration->id,
                    'declaration_number' => $declaration->declaration_number,
                    'tax_type' => $declaration->tax_type,
                    'filing_date' => $declaration->filing_date->format('Y-m-d'),
                    'period_start' => $declaration->period_start->format('Y-m-d'),
                    'period_end' => $declaration->period_end->format('Y-m-d'),
                    'taxable_amount' => $declaration->taxable_amount,
                    'tax_amount' => $declaration->tax_amount,
                    'status' => $declaration->status,
                    'notes' => $declaration->notes,
                ];
            }),
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'declarationNumber' => 'required|string|unique:tax_declarations,declaration_number',
            'taxType' => 'required|string|max:255',
            'filingDate' => 'required|date',
            'periodStart' => 'required|date',
            'periodEnd' => 'required|date|after:periodStart',
            'taxableAmount' => 'required|numeric|min:0',
            'taxAmount' => 'required|numeric|min:0',
            'status' => 'sometimes|in:draft,submitted,approved,rejected',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $declaration = TaxDeclaration::create([
            'declaration_number' => $request->declarationNumber,
            'tax_type' => $request->taxType,
            'filing_date' => $request->filingDate,
            'period_start' => $request->periodStart,
            'period_end' => $request->periodEnd,
            'taxable_amount' => $request->taxableAmount,
            'tax_amount' => $request->taxAmount,
            'status' => $request->status ?? 'draft',
            'notes' => $request->notes,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Tax declaration created successfully',
            'data' => [
                'id' => $declaration->id,
                'declaration_number' => $declaration->declaration_number,
                'tax_type' => $declaration->tax_type,
                'filing_date' => $declaration->filing_date->format('Y-m-d'),
                'period_start' => $declaration->period_start->format('Y-m-d'),
                'period_end' => $declaration->period_end->format('Y-m-d'),
                'taxable_amount' => $declaration->taxable_amount,
                'tax_amount' => $declaration->tax_amount,
                'status' => $declaration->status,
                'notes' => $declaration->notes,
            ],
        ], 201);
    }

    public function show($id)
    {
        $declaration = TaxDeclaration::find($id);

        if (!$declaration) {
            return response()->json([
                'success' => false,
                'message' => 'Tax declaration not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $declaration->id,
                'declaration_number' => $declaration->declaration_number,
                'tax_type' => $declaration->tax_type,
                'filing_date' => $declaration->filing_date->format('Y-m-d'),
                'period_start' => $declaration->period_start->format('Y-m-d'),
                'period_end' => $declaration->period_end->format('Y-m-d'),
                'taxable_amount' => $declaration->taxable_amount,
                'tax_amount' => $declaration->tax_amount,
                'status' => $declaration->status,
                'notes' => $declaration->notes,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $declaration = TaxDeclaration::find($id);

        if (!$declaration) {
            return response()->json([
                'success' => false,
                'message' => 'Tax declaration not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'declarationNumber' => 'sometimes|required|string|unique:tax_declarations,declaration_number,' . $id,
            'taxType' => 'sometimes|required|string|max:255',
            'filingDate' => 'sometimes|required|date',
            'periodStart' => 'sometimes|required|date',
            'periodEnd' => 'sometimes|required|date|after:periodStart',
            'taxableAmount' => 'sometimes|required|numeric|min:0',
            'taxAmount' => 'sometimes|required|numeric|min:0',
            'status' => 'sometimes|in:draft,submitted,approved,rejected',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $declaration->update([
            'declaration_number' => $request->declarationNumber ?? $declaration->declaration_number,
            'tax_type' => $request->taxType ?? $declaration->tax_type,
            'filing_date' => $request->filingDate ?? $declaration->filing_date,
            'period_start' => $request->periodStart ?? $declaration->period_start,
            'period_end' => $request->periodEnd ?? $declaration->period_end,
            'taxable_amount' => $request->taxableAmount ?? $declaration->taxable_amount,
            'tax_amount' => $request->taxAmount ?? $declaration->tax_amount,
            'status' => $request->status ?? $declaration->status,
            'notes' => $request->notes ?? $declaration->notes,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Tax declaration updated successfully',
            'data' => [
                'id' => $declaration->id,
                'declaration_number' => $declaration->declaration_number,
                'tax_type' => $declaration->tax_type,
                'filing_date' => $declaration->filing_date->format('Y-m-d'),
                'period_start' => $declaration->period_start->format('Y-m-d'),
                'period_end' => $declaration->period_end->format('Y-m-d'),
                'taxable_amount' => $declaration->taxable_amount,
                'tax_amount' => $declaration->tax_amount,
                'status' => $declaration->status,
                'notes' => $declaration->notes,
            ],
        ]);
    }

    public function destroy($id)
    {
        $declaration = TaxDeclaration::find($id);

        if (!$declaration) {
            return response()->json([
                'success' => false,
                'message' => 'Tax declaration not found',
            ], 404);
        }

        $declaration->delete();

        return response()->json([
            'success' => true,
            'message' => 'Tax declaration deleted successfully',
        ]);
    }
}

