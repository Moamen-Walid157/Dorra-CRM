<?php

namespace App\Http\Controllers;

use App\Models\FinanceCustomer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceCustomerController extends Controller
{
    public function index()
    {
        $customers = FinanceCustomer::all();
        
        return response()->json([
            'success' => true,
            'data' => $customers,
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

        $customer = FinanceCustomer::create([
            'name' => $request->name,
            'company' => $request->company,
            'tax_id' => $request->taxId,
            'email' => $request->email,
            'phone' => $request->phone,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Customer created successfully',
            'data' => $customer,
        ], 201);
    }

    public function show($id)
    {
        $customer = FinanceCustomer::find($id);

        if (!$customer) {
            return response()->json([
                'success' => false,
                'message' => 'Customer not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $customer,
        ]);
    }

    public function update(Request $request, $id)
    {
        $customer = FinanceCustomer::find($id);

        if (!$customer) {
            return response()->json([
                'success' => false,
                'message' => 'Customer not found',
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

        $customer->update([
            'name' => $request->has('name') ? $request->name : $customer->name,
            'company' => $request->has('company') ? $request->company : $customer->company,
            'tax_id' => $request->has('taxId') ? $request->taxId : $customer->tax_id,
            'email' => $request->has('email') ? $request->email : $customer->email,
            'phone' => $request->has('phone') ? $request->phone : $customer->phone,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Customer updated successfully',
            'data' => $customer,
        ]);
    }

    public function destroy($id)
    {
        $customer = FinanceCustomer::find($id);

        if (!$customer) {
            return response()->json([
                'success' => false,
                'message' => 'Customer not found',
            ], 404);
        }

        $customer->delete();

        return response()->json([
            'success' => true,
            'message' => 'Customer deleted successfully',
        ]);
    }
}

