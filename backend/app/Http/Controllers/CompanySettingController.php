<?php

namespace App\Http\Controllers;

use App\Models\CompanySetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class CompanySettingController extends Controller
{
    public function show()
    {
        try {
            $setting = CompanySetting::first();

            if (!$setting) {
                // Create default if doesn't exist
                try {
                    $setting = CompanySetting::create([
                        'name' => 'Dorra | Print',
                        'address' => '76 Ahmed ELZayat, Dokki, Cairo, Egypt',
                        'phone' => '+201060538209',
                        'email' => 'dorraprint@gmail.com',
                        'tax_id' => '',
                    ]);
                } catch (\Exception $e) {
                    Log::error('Company settings create default error: ' . $e->getMessage(), [
                        'trace' => $e->getTraceAsString(),
                    ]);
                    
                    // Return default data if table doesn't exist or creation fails
                    return response()->json([
                        'success' => true,
                        'data' => [
                            'id' => null,
                            'name' => 'Dorra | Print',
                            'address' => '76 Ahmed ELZayat, Dokki, Cairo, Egypt',
                            'phone' => '+201060538209',
                            'email' => 'dorraprint@gmail.com',
                            'tax_id' => '',
                            'created_at' => null,
                            'updated_at' => null,
                        ],
                    ]);
                }
            }

            return response()->json([
                'success' => true,
                'data' => $setting,
            ]);
        } catch (\Exception $e) {
            Log::error('Company settings show error: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);

            // Return default data if there's an error (e.g., table doesn't exist)
            return response()->json([
                'success' => true,
                'data' => [
                    'id' => null,
                    'name' => 'Dorra | Print',
                    'address' => '76 Ahmed ELZayat, Dokki, Cairo, Egypt',
                    'phone' => '+201060538209',
                    'email' => 'dorraprint@gmail.com',
                    'tax_id' => '',
                    'created_at' => null,
                    'updated_at' => null,
                ],
            ]);
        }
    }

    public function update(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:255',
                'address' => 'nullable|string',
                'phone' => 'nullable|string|max:50',
                'email' => 'nullable|email|max:255',
                'taxId' => 'nullable|string|max:255',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation error',
                    'errors' => $validator->errors(),
                ], 422);
            }

            $setting = CompanySetting::first();

            // Convert empty strings to null for nullable fields
            $address = $request->address ?: null;
            $phone = $request->phone ?: null;
            $email = $request->email ?: null;
            $taxId = $request->taxId ?: null;

            if (!$setting) {
                $setting = CompanySetting::create([
                    'name' => $request->name,
                    'address' => $address,
                    'phone' => $phone,
                    'email' => $email,
                    'tax_id' => $taxId,
                ]);
            } else {
                $setting->update([
                    'name' => $request->name,
                    'address' => $address,
                    'phone' => $phone,
                    'email' => $email,
                    'tax_id' => $taxId,
                ]);
            }

            // Refresh the model to get the latest data
            $setting->refresh();

            return response()->json([
                'success' => true,
                'message' => 'Company settings updated successfully',
                'data' => $setting,
            ]);
        } catch (\Exception $e) {
            Log::error('Company settings update error: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'request' => $request->all(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'An error occurred while updating company settings: ' . $e->getMessage(),
            ], 500);
        }
    }
}

