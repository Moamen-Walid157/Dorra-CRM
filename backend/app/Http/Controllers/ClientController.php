<?php

namespace App\Http\Controllers;

use App\Mail\WelcomeClientMail;
use App\Models\Client;
use App\Models\ClientBalanceLog;
use App\Models\ClientProfileChangeLog;
use App\Models\WorkOrder;
use App\Services\ClientCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;

class ClientController extends Controller
{
    public function __construct(private readonly ClientCodeService $codes)
    {
    }

    public function index(Request $request)
    {
        $query = Client::with(['clientSegment', 'studentFaculty', 'howKnowUs'])->orderBy('id', 'desc');
        if ($request->filled('commerce_type') && in_array($request->commerce_type, ['individual', 'press'], true)) {
            $query->where('commerce_type', $request->commerce_type);
        }
        if ($request->filled('q')) {
            $q = '%'.$request->q.'%';
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', $q)
                    ->orWhere('code', 'like', $q)
                    ->orWhere('email', 'like', $q)
                    ->orWhere('mobile', 'like', $q);
            });
        }
        $clients = $query->get();

        return response()->json([
            'success' => true,
            'data' => $clients,
        ]);
    }

    public function nextCode(Request $request)
    {
        $type = $request->query('commerce_type', 'individual');

        return response()->json([
            'success' => true,
            'data' => [
                'commerce_type' => $type === 'press' ? 'press' : 'individual',
                'preview_code' => $this->codes->peekNext($type),
                'note' => 'الكود النهائي يُؤكد عند الحفظ',
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'nullable|email',
            'phone' => 'nullable|string|max:20',
            'mobile' => 'nullable|string|max:20',
            'company' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:255',
            'country' => 'nullable|string|max:255',
            'client_segment_id' => 'nullable|exists:client_segments,id',
            'discount_percentage' => 'nullable|numeric|min:0|max:100',
            'client_type' => 'nullable|in:normal,contract,school',
            'commerce_type' => 'nullable|in:individual,press',
            'has_contract' => 'nullable|boolean',
            'price_list' => 'nullable|string|max:255',
            'price_list_items' => 'nullable|array',
            'price_list_items.*.key' => 'required_with:price_list_items.*|string|max:255',
            'price_list_items.*.label' => 'nullable|string|max:500',
            'price_list_items.*.price' => 'required_with:price_list_items.*|string|max:50',
            'price_list_items.*.mainPrice' => 'nullable|string|max:50',
            'student_faculty_id' => 'nullable|exists:student_faculties,id',
            'classification' => 'nullable|string|in:A,B,C,D',
            'degree' => 'nullable|string|max:255',
            'how_know_us_id' => 'nullable|exists:how_know_us,id',
            'balance' => 'nullable|numeric',
            'balance_credit_limit' => 'nullable|numeric|min:0',
            'expire_balance_date' => 'nullable|date',
            'seller' => 'nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $request->except(['code', 'telegram_chat_id', 'telegram_notify_mode']);
        $commerce = (($data['commerce_type'] ?? 'individual') === 'press') ? 'press' : 'individual';
        $data['commerce_type'] = $commerce;
        $data['client_type'] = 'normal';
        $data['has_contract'] = $commerce === 'press';
        if ($commerce !== 'press') {
            $data['discount_percentage'] = 0;
            $data['balance_credit_limit'] = 0;
        } elseif (! Auth::user() || Auth::user()->role !== 'admin') {
            unset($data['balance_credit_limit']);
        }

        $client = DB::transaction(function () use ($data, $commerce) {
            $data['code'] = $this->codes->allocate($commerce);

            return Client::create($data);
        });

        if (! empty(trim((string) ($client->email ?? '')))) {
            Mail::to(trim((string) $client->email))->queue(new WelcomeClientMail($client));
        }

        $client->load(['clientSegment', 'studentFaculty', 'howKnowUs']);
        return response()->json([
            'success' => true,
            'message' => 'تم إنشاء العميل بالكود '.$client->code,
            'data' => $client,
        ], 201);
    }

    public function show($id)
    {
        $client = Client::with(['clientSegment', 'studentFaculty', 'howKnowUs'])->find($id);

        if (!$client) {
            return response()->json([
                'success' => false,
                'message' => 'Client not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $client,
        ]);
    }

    public function update(Request $request, $id)
    {
        $client = Client::find($id);

        if (!$client) {
            return response()->json([
                'success' => false,
                'message' => 'Client not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'email' => 'nullable|email',
            'phone' => 'nullable|string|max:20',
            'mobile' => 'nullable|string|max:20',
            'company' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:255',
            'country' => 'nullable|string|max:255',
            'client_segment_id' => 'nullable|exists:client_segments,id',
            'discount_percentage' => 'nullable|numeric|min:0|max:100',
            'client_type' => 'nullable|in:normal,contract,school',
            'commerce_type' => 'nullable|in:individual,press',
            'has_contract' => 'nullable|boolean',
            'price_list' => 'nullable|string|max:255',
            'price_list_items' => 'nullable|array',
            'price_list_items.*.key' => 'required_with:price_list_items.*|string|max:255',
            'price_list_items.*.label' => 'nullable|string|max:500',
            'price_list_items.*.price' => 'required_with:price_list_items.*|string|max:50',
            'price_list_items.*.mainPrice' => 'nullable|string|max:50',
            'student_faculty_id' => 'nullable|exists:student_faculties,id',
            'classification' => 'nullable|string|in:A,B,C,D',
            'degree' => 'nullable|string|max:255',
            'how_know_us_id' => 'nullable|exists:how_know_us,id',
            'balance' => 'nullable|numeric',
            'balance_credit_limit' => 'nullable|numeric|min:0',
            'expire_balance_date' => 'nullable|date',
            'seller' => 'nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $request->except(['code', 'telegram_chat_id', 'telegram_notify_mode']);
        unset($data['client_type'], $data['has_contract']);
        if (array_key_exists('commerce_type', $data)) {
            $data['commerce_type'] = $data['commerce_type'] === 'press' ? 'press' : 'individual';
            $data['has_contract'] = $data['commerce_type'] === 'press';
            if ($data['commerce_type'] !== 'press') {
                $data['discount_percentage'] = 0;
                $data['balance_credit_limit'] = 0;
            }
        }
        if (array_key_exists('balance_credit_limit', $data) && (! Auth::user() || Auth::user()->role !== 'admin')) {
            unset($data['balance_credit_limit']);
        }

        $tracked = ['commerce_type', 'discount_percentage', 'balance_credit_limit'];
        $before = [];
        foreach ($tracked as $field) {
            $before[$field] = $client->{$field};
        }

        $oldBalance = (float) ($client->balance ?? 0);
        $client->update($data);
        foreach ($tracked as $field) {
            if (! array_key_exists($field, $data)) {
                continue;
            }
            $old = (string) ($before[$field] ?? '');
            $new = (string) ($client->{$field} ?? '');
            if ($old !== $new) {
                ClientProfileChangeLog::create([
                    'client_id' => $client->id,
                    'field' => $field,
                    'old_value' => $old,
                    'new_value' => $new,
                    'changed_by' => Auth::id(),
                ]);
            }
        }
        if (array_key_exists('balance', $data)) {
            $newBalance = $data['balance'] !== null && $data['balance'] !== '' ? (float) $data['balance'] : null;
            $newBalanceVal = $newBalance ?? 0;
            $oldBalanceVal = $oldBalance;
            if ($oldBalanceVal != $newBalanceVal) {
                ClientBalanceLog::create([
                    'client_id' => $client->id,
                    'amount_delta' => $newBalanceVal - $oldBalanceVal,
                    'balance_after' => $newBalanceVal,
                    'reason' => 'manual',
                    'reference_type' => null,
                    'reference_id' => null,
                    'notes' => 'تعديل الرصيد من لوحة بيانات العملاء',
                    'created_by' => Auth::id(),
                ]);
            }
        }
        $client->refresh();
        $newBalanceAfter = (float) ($client->balance ?? 0);
        if ($newBalanceAfter > $oldBalance) {
            $this->tryAutoRunPendingWorkOrders($client);
        }
        $client->load(['clientSegment', 'studentFaculty', 'howKnowUs']);

        return response()->json([
            'success' => true,
            'message' => 'Client updated successfully',
            'data' => $client,
        ]);
    }

    /**
     * When balance is topped up, confirm pending contract orders paid from balance (oldest first)
     * until the first one that cannot be fully covered.
     */
    private function tryAutoRunPendingWorkOrders(Client $client): void
    {
        $pendingOrders = WorkOrder::where('client_id', $client->id)
            ->where('status', 'pending')
            ->where('payment_type', 'from_balance')
            ->orderBy('created_at', 'asc')
            ->get();

        foreach ($pendingOrders as $order) {
            $client->refresh();
            $runningBalance = (float) ($client->balance ?? 0);
            $orderTotal = (float) $order->total;

            if ($runningBalance < $orderTotal) {
                break;
            }

            if ($order->fresh()->status !== 'pending') {
                continue;
            }

            try {
            DB::transaction(function () use ($client, $order, $orderTotal) {
                $lockedClient = Client::where('id', $client->id)->lockForUpdate()->first();
                $lockedOrder = WorkOrder::where('id', $order->id)->lockForUpdate()->first();
                if (! $lockedClient || ! $lockedOrder || $lockedOrder->status !== 'pending') {
                    return;
                }

                $bal = (float) ($lockedClient->balance ?? 0);
                if ($bal < $orderTotal) {
                    return;
                }

                app(\App\Services\ClientBalanceService::class)->debitOrder(
                    $lockedOrder,
                    $orderTotal,
                    Auth::id(),
                    'تنفيذ تلقائي بعد رفع الرصيد'
                );

                \App\Support\WorkOrderStockOverride::automatic(function () use ($lockedOrder) {
                    app(\App\Services\WorkOrderStatusService::class)->transition($lockedOrder, 'confirmed', Auth::user());
                });
            });
            } catch (\App\Exceptions\InsufficientStockException|\Illuminate\Validation\ValidationException) {
                break;
            }

            if ($order->fresh()->status === 'pending') {
                break;
            }
        }
    }

    /**
     * List balance activity logs for a client.
     */
    public function balanceLogs($id)
    {
        $client = Client::find($id);
        if (!$client) {
            return response()->json([
                'success' => false,
                'message' => 'Client not found',
            ], 404);
        }
        $logs = ClientBalanceLog::where('client_id', $id)
            ->with('creator:id,name')
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();
        return response()->json([
            'success' => true,
            'data' => $logs,
        ]);
    }

    /**
     * Returns client type, balance, and client inventory for the work order form.
     * Used by the contract client pre-execution panel.
     */
    public function workOrderContext(Client $client): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data'    => [
                'commerce_type'    => $client->commerce_type ?? 'individual',
                'balance'          => (float) ($client->balance ?? 0),
                'balance_credit_limit' => (float) ($client->balance_credit_limit ?? 0),
                'client_inventory' => $client->clientInventory()->get([
                    'id', 'item_name', 'quantity', 'min_alert_quantity', 'unit',
                ])->map(function ($item) {
                    return array_merge($item->toArray(), [
                        'is_low_stock' => $item->is_low_stock,
                    ]);
                })->values(),
            ],
        ]);
    }

    public function destroy($id)
    {
        $client = Client::find($id);

        if (!$client) {
            return response()->json([
                'success' => false,
                'message' => 'Client not found',
            ], 404);
        }

        $client->delete();

        return response()->json([
            'success' => true,
            'message' => 'Client deleted successfully',
        ]);
    }
}

