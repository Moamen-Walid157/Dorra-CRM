<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Employee;
use App\Models\Client;
use App\Models\Contract;
use App\Models\Operation;
use App\Models\TaxDeclaration;
use App\Models\Payment;

class SearchController extends Controller
{
    /**
     * Global search across all entities.
     */
    public function search(Request $request)
    {
        $query = $request->get('q', '');
        
        if (empty($query) || strlen($query) < 2) {
            return response()->json([
                'success' => true,
                'data' => [
                    'employees' => [],
                    'clients' => [],
                    'contracts' => [],
                    'operations' => [],
                    'tax_declarations' => [],
                ],
            ]);
        }

        $results = [
            'employees' => [],
            'clients' => [],
            'contracts' => [],
            'operations' => [],
            'tax_declarations' => [],
        ];

        // Search employees
        $employees = Employee::where('full_name', 'like', "%{$query}%")
            ->orWhere('email', 'like', "%{$query}%")
            ->orWhere('phone', 'like', "%{$query}%")
            ->orWhere('department', 'like', "%{$query}%")
            ->orWhere('position', 'like', "%{$query}%")
            ->limit(10)
            ->get()
            ->map(function ($emp) {
                return [
                    'id' => $emp->id,
                    'type' => 'employee',
                    'title' => $emp->full_name,
                    'subtitle' => $emp->email . ' - ' . $emp->department,
                    'link' => '/employees/employee-data',
                ];
            });
        $results['employees'] = $employees;

        // Search clients
        $clients = Client::where('name', 'like', "%{$query}%")
            ->orWhere('email', 'like', "%{$query}%")
            ->orWhere('phone', 'like', "%{$query}%")
            ->orWhere('company', 'like', "%{$query}%")
            ->limit(10)
            ->get()
            ->map(function ($client) {
                return [
                    'id' => $client->id,
                    'type' => 'client',
                    'title' => $client->name,
                    'subtitle' => $client->email ?? $client->phone ?? '',
                    'link' => '/clients/client-data',
                ];
            });
        $results['clients'] = $clients;

        // Search contracts
        $contracts = Contract::where('title', 'like', "%{$query}%")
            ->orWhere('contract_number', 'like', "%{$query}%")
            ->orWhere('description', 'like', "%{$query}%")
            ->with('client')
            ->limit(10)
            ->get()
            ->map(function ($contract) {
                return [
                    'id' => $contract->id,
                    'type' => 'contract',
                    'title' => $contract->title,
                    'subtitle' => $contract->contract_number . ($contract->client ? ' - ' . $contract->client->name : ''),
                    'link' => '/clients/contracts',
                ];
            });
        $results['contracts'] = $contracts;

        // Search operations
        $operations = Operation::where('title', 'like', "%{$query}%")
            ->orWhere('description', 'like', "%{$query}%")
            ->with('responsible')
            ->limit(10)
            ->get()
            ->map(function ($op) {
                return [
                    'id' => $op->id,
                    'type' => 'operation',
                    'title' => $op->title,
                    'subtitle' => $op->responsible ? $op->responsible->full_name : '',
                    'link' => '/operations/tasks',
                ];
            });
        $results['operations'] = $operations;

        // Search tax declarations
        $taxDeclarations = TaxDeclaration::where('declaration_number', 'like', "%{$query}%")
            ->orWhere('tax_type', 'like', "%{$query}%")
            ->limit(10)
            ->get()
            ->map(function ($tax) {
                return [
                    'id' => $tax->id,
                    'type' => 'tax_declaration',
                    'title' => $tax->declaration_number,
                    'subtitle' => $tax->tax_type,
                    'link' => '/tax/declarations',
                ];
            });
        $results['tax_declarations'] = $taxDeclarations;

        return response()->json([
            'success' => true,
            'data' => $results,
        ]);
    }
}

