<?php

namespace App\Http\Controllers;

use App\Models\FinanceVendor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceVendorController extends Controller
{
    public function index()
    {
        $vendors = FinanceVendor::all();
        
        return response()->json([
            'success' => true,
            'data' => $vendors,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'company' => 'nullable|string|max:255',
            'taxId' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:20',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $vendor = FinanceVendor::create([
            'name' => $request->name,
            'company' => $request->company,
            'tax_id' => $request->taxId,
            'email' => $request->email,
            'phone' => $request->phone,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Vendor created successfully',
            'data' => $vendor,
        ], 201);
    }

    public function show($id)
    {
        $vendor = FinanceVendor::find($id);

        if (!$vendor) {
            return response()->json([
                'success' => false,
                'message' => 'Vendor not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $vendor,
        ]);
    }

    public function update(Request $request, $id)
    {
        $vendor = FinanceVendor::find($id);

        if (!$vendor) {
            return response()->json([
                'success' => false,
                'message' => 'Vendor not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'company' => 'nullable|string|max:255',
            'taxId' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:20',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $vendor->update([
            'name' => $request->has('name') ? $request->name : $vendor->name,
            'company' => $request->has('company') ? $request->company : $vendor->company,
            'tax_id' => $request->has('taxId') ? $request->taxId : $vendor->tax_id,
            'email' => $request->has('email') ? $request->email : $vendor->email,
            'phone' => $request->has('phone') ? $request->phone : $vendor->phone,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Vendor updated successfully',
            'data' => $vendor,
        ]);
    }

    public function destroy($id)
    {
        $vendor = FinanceVendor::find($id);

        if (!$vendor) {
            return response()->json([
                'success' => false,
                'message' => 'Vendor not found',
            ], 404);
        }

        $vendor->delete();

        return response()->json([
            'success' => true,
            'message' => 'Vendor deleted successfully',
        ]);
    }
}

