<?php

namespace App\Http\Controllers;

use App\Models\FinanceInvoice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FinanceInvoiceController extends Controller
{
    public function index()
    {
        $invoices = FinanceInvoice::orderBy('date', 'desc')->get();
        
        return response()->json([
            'success' => true,
            'data' => $invoices,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'invoiceNumber' => 'nullable|string|max:255',
            'fromName' => 'required|string|max:255',
            'fromAddress' => 'nullable|string',
            'fromPhone' => 'nullable|string|max:20',
            'fromEmail' => 'nullable|email|max:255',
            'fromTaxId' => 'nullable|string|max:255',
            'toName' => 'required|string|max:255',
            'toAddress' => 'nullable|string',
            'toPhone' => 'nullable|string|max:20',
            'toEmail' => 'nullable|email|max:255',
            'toTaxId' => 'nullable|string|max:255',
            'date' => 'required|date',
            'dueDate' => 'nullable|date',
            'currency' => 'nullable|string|max:10',
            'items' => 'required|array|min:1',
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|numeric|min:0',
            'items.*.unitPrice' => 'required|numeric|min:0',
            'items.*.total' => 'required|numeric|min:0',
            'subtotal' => 'required|numeric|min:0',
            'tax' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'total' => 'required|numeric|min:0',
            'status' => 'nullable|in:draft,sent,paid,overdue,cancelled',
            'notes' => 'nullable|string',
            'legalPoints' => 'nullable|string',
            'clientId' => 'nullable|integer|exists:clients,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Generate invoice number if not provided
        $invoiceNumber = $request->invoiceNumber ?? 'INV-' . date('Ymd') . '-' . str_pad(FinanceInvoice::count() + 1, 4, '0', STR_PAD_LEFT);

        $invoice = FinanceInvoice::create([
            'invoice_number' => $invoiceNumber,
            'from_name' => $request->fromName,
            'from_address' => $request->fromAddress,
            'from_phone' => $request->fromPhone,
            'from_email' => $request->fromEmail,
            'from_tax_id' => $request->fromTaxId,
            'to_name' => $request->toName,
            'to_address' => $request->toAddress,
            'to_phone' => $request->toPhone,
            'to_email' => $request->toEmail,
            'to_tax_id' => $request->toTaxId,
            'date' => $request->date,
            'due_date' => $request->dueDate,
            'currency' => $request->currency ?? 'EGP',
            'items' => $request->items,
            'subtotal' => $request->subtotal,
            'tax' => $request->tax ?? 0,
            'discount' => $request->discount ?? 0,
            'total' => $request->total,
            'status' => $request->status ?? 'draft',
            'notes' => $request->notes,
            'legal_points' => $request->legalPoints,
        ]);

        if ($request->filled('clientId') && \Illuminate\Support\Facades\Schema::hasColumn('finance_invoices', 'client_id')) {
            $client = \App\Models\Client::find($request->clientId);
            if ($client && $client->credit_limit !== null) {
                try {
                    app(\App\Services\Finance\CreditLimitService::class)->assertCanExtend($client, (string) $request->total);
                } catch (\App\Exceptions\FinanceException $e) {
                    return response()->json([
                        'success' => false,
                        'message' => $e->getMessage(),
                        'error_code' => $e->errorCode,
                    ], $e->status);
                }
            }
            $invoice->client_id = $request->clientId;
            $invoice->payment_status = 'unpaid';
            $invoice->paid_amount = 0;
            $invoice->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Invoice created successfully',
            'data' => $invoice,
        ], 201);
    }

    public function show($id)
    {
        $invoice = FinanceInvoice::find($id);

        if (!$invoice) {
            return response()->json([
                'success' => false,
                'message' => 'Invoice not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $invoice,
        ]);
    }

    public function update(Request $request, $id)
    {
        $invoice = FinanceInvoice::find($id);

        if (!$invoice) {
            return response()->json([
                'success' => false,
                'message' => 'Invoice not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'invoiceNumber' => 'sometimes|required|string|max:255',
            'fromName' => 'sometimes|required|string|max:255',
            'fromAddress' => 'nullable|string',
            'fromPhone' => 'nullable|string|max:20',
            'fromEmail' => 'nullable|email|max:255',
            'fromTaxId' => 'nullable|string|max:255',
            'toName' => 'sometimes|required|string|max:255',
            'toAddress' => 'nullable|string',
            'toPhone' => 'nullable|string|max:20',
            'toEmail' => 'nullable|email|max:255',
            'toTaxId' => 'nullable|string|max:255',
            'date' => 'sometimes|required|date',
            'dueDate' => 'nullable|date',
            'items' => 'sometimes|required|array|min:1',
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|numeric|min:0',
            'items.*.unitPrice' => 'required|numeric|min:0',
            'items.*.total' => 'required|numeric|min:0',
            'subtotal' => 'sometimes|required|numeric|min:0',
            'tax' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'total' => 'sometimes|required|numeric|min:0',
            'status' => 'nullable|in:draft,sent,paid,overdue,cancelled',
            'notes' => 'nullable|string',
            'legalPoints' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $updateData = [];
        if ($request->has('invoiceNumber')) $updateData['invoice_number'] = $request->invoiceNumber;
        if ($request->has('fromName')) $updateData['from_name'] = $request->fromName;
        if ($request->has('fromAddress')) $updateData['from_address'] = $request->fromAddress;
        if ($request->has('fromPhone')) $updateData['from_phone'] = $request->fromPhone;
        if ($request->has('fromEmail')) $updateData['from_email'] = $request->fromEmail;
        if ($request->has('fromTaxId')) $updateData['from_tax_id'] = $request->fromTaxId;
        if ($request->has('toName')) $updateData['to_name'] = $request->toName;
        if ($request->has('toAddress')) $updateData['to_address'] = $request->toAddress;
        if ($request->has('toPhone')) $updateData['to_phone'] = $request->toPhone;
        if ($request->has('toEmail')) $updateData['to_email'] = $request->toEmail;
        if ($request->has('toTaxId')) $updateData['to_tax_id'] = $request->toTaxId;
        if ($request->has('date')) $updateData['date'] = $request->date;
        if ($request->has('dueDate')) $updateData['due_date'] = $request->dueDate;
        if ($request->has('currency')) $updateData['currency'] = $request->currency;
        if ($request->has('items')) $updateData['items'] = $request->items;
        if ($request->has('subtotal')) $updateData['subtotal'] = $request->subtotal;
        if ($request->has('tax')) $updateData['tax'] = $request->tax;
        if ($request->has('discount')) $updateData['discount'] = $request->discount;
        if ($request->has('total')) $updateData['total'] = $request->total;
        if ($request->has('status')) $updateData['status'] = $request->status;
        if ($request->has('notes')) $updateData['notes'] = $request->notes;
        if ($request->has('legalPoints')) $updateData['legal_points'] = $request->legalPoints;

        $invoice->update($updateData);

        return response()->json([
            'success' => true,
            'message' => 'Invoice updated successfully',
            'data' => $invoice,
        ]);
    }

    public function destroy($id)
    {
        $invoice = FinanceInvoice::find($id);

        if (!$invoice) {
            return response()->json([
                'success' => false,
                'message' => 'Invoice not found',
            ], 404);
        }

        $invoice->delete();

        return response()->json([
            'success' => true,
            'message' => 'Invoice deleted successfully',
        ]);
    }
}

