<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\FinanceInvoice;
use App\Models\Role;
use App\Models\Safe;
use App\Models\SafeTransaction;
use App\Services\Finance\Money;
use Tests\FinanceTestCase;

class FinanceTreasuryTest extends FinanceTestCase
{
    public function test_transfer_is_atomic_and_blocked_by_max_balance(): void
    {
        $admin = $this->makeUser();
        $source = $this->actingAs($admin, 'sanctum')->postJson('/api/finance/safes', [
            'name_ar' => 'مصدر',
            'opening_balance' => '100.00',
            'safe_kind' => 'cash',
        ])->assertCreated()->json('data.id');

        $dest = $this->postJson('/api/finance/safes', [
            'name_ar' => 'وجهة',
            'parent_id' => Safe::where('type', 'main')->value('id') ?: null,
            'max_balance_limit' => '10.00',
        ])->assertCreated()->json('data.id');

        $this->postJson('/api/finance/transfers', [
            'from_safe_id' => $source,
            'to_safe_id' => $dest,
            'amount' => '20.00',
        ])->assertStatus(422)->assertJsonPath('error_code', 'max_balance_exceeded');

        $this->assertSame('100.00', Money::normalize((string) Safe::find($source)->current_balance));
        $this->assertSame('0.00', Money::normalize((string) Safe::find($dest)->current_balance));
    }

    public function test_successful_transfer_updates_both_safes(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $source = $this->postJson('/api/finance/safes', ['name_ar' => 'أ', 'opening_balance' => '80.00'])->json('data.id');
        $dest = $this->postJson('/api/finance/safes', ['name_ar' => 'ب', 'parent_id' => $source])->json('data.id');

        $this->postJson('/api/finance/transfers', [
            'from_safe_id' => $source,
            'to_safe_id' => $dest,
            'amount' => '30.00',
        ])->assertCreated()->assertJsonPath('data.status', 'posted');

        $this->assertSame('50.00', Money::normalize((string) Safe::find($source)->current_balance));
        $this->assertSame('30.00', Money::normalize((string) Safe::find($dest)->current_balance));
        $this->assertSame(2, SafeTransaction::query()->whereIn('type', ['transfer_in', 'transfer_out'])->count());
    }

    public function test_second_withdrawal_cannot_overdraw(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $safe = $this->postJson('/api/finance/safes', ['name_ar' => 'صندوق', 'opening_balance' => '100.00'])->json('data.id');

        $this->postJson('/api/finance/payments', [
            'safe_id' => $safe,
            'payee_type' => 'other',
            'payee_name' => 'مورد',
            'amount' => '60.00',
        ])->assertCreated();

        $this->postJson('/api/finance/payments', [
            'safe_id' => $safe,
            'payee_type' => 'other',
            'payee_name' => 'مورد',
            'amount' => '50.00',
        ])->assertStatus(422)->assertJsonPath('error_code', 'insufficient_balance');

        $this->assertSame('40.00', Money::normalize((string) Safe::find($safe)->current_balance));
    }

    public function test_posted_transaction_cannot_be_edited_and_reversal_is_linked(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $safe = $this->postJson('/api/finance/safes', ['name_ar' => 'خزينة', 'opening_balance' => '20.00'])->json('data.id');
        $tx = SafeTransaction::where('safe_id', $safe)->where('type', 'opening_balance')->first();
        $tx->amount = '5.00';
        try {
            $tx->save();
            $this->fail('Posted ledger row was edited');
        } catch (\App\Exceptions\FinanceException $e) {
            $this->assertSame('immutable_transaction', $e->errorCode);
        }

        $this->postJson('/api/finance/safe-transactions/'.$tx->id.'/reverse', ['reason' => 'خطأ في الافتتاح'])
            ->assertOk();
        $this->assertSame('reversed', $tx->fresh()->status);
        $this->assertSame('0.00', Money::normalize((string) Safe::find($safe)->current_balance));
        $this->assertNotNull(SafeTransaction::where('reversal_of_id', $tx->id)->first());
    }

    public function test_staff_cannot_see_unassigned_safe_and_cannot_approve_own_payment(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $this->putJson('/api/finance/settings', ['approval_threshold' => '10.00'])->assertOk();
        $mine = $this->postJson('/api/finance/safes', ['name_ar' => 'خزينة الموظف', 'opening_balance' => '500.00'])->json('data.id');
        $other = $this->postJson('/api/finance/safes', ['name_ar' => 'خزينة أخرى', 'opening_balance' => '500.00'])->json('data.id');

        $staff = $this->makeUser('employee', 'staff@test.local');
        $staff->roles()->attach(Role::where('slug', 'finance')->value('id'));
        \Illuminate\Support\Facades\DB::table('safe_user')->insert([
            'safe_id' => $mine,
            'user_id' => $staff->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($staff, 'sanctum');
        $this->getJson('/api/finance/safes/'.$other)->assertStatus(403)->assertJsonPath('error_code', 'safe_forbidden');
        $payment = $this->postJson('/api/finance/payments', [
            'safe_id' => $mine,
            'payee_type' => 'other',
            'payee_name' => 'نثرية',
            'amount' => '25.00',
        ])->assertCreated();
        $this->assertSame('pending_approval', $payment->json('data.status'));
        $this->assertSame('500.00', Money::normalize((string) Safe::find($mine)->current_balance));
        $this->postJson('/api/finance/payments/'.$payment->json('data.id').'/approve')->assertStatus(403);

        $manager = $this->makeUser('employee', 'manager@test.local');
        $manager->roles()->attach(Role::where('slug', 'finance_manager')->value('id'));
        $this->actingAs($manager, 'sanctum')
            ->postJson('/api/finance/payments/'.$payment->json('data.id').'/approve')
            ->assertOk();
        $this->assertSame('475.00', Money::normalize((string) Safe::find($mine)->current_balance));
    }

    public function test_receipt_allocation_partial_full_and_overpayment(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $safe = $this->postJson('/api/finance/safes', ['name_ar' => 'قبض', 'opening_balance' => '0.00'])->json('data.id');
        $client = Client::create(['name' => 'عميل طباعة', 'client_type' => 'normal']);
        $invoice = FinanceInvoice::create([
            'invoice_number' => 'INV-1',
            'to_name' => 'عميل طباعة',
            'date' => '2026-11-01',
            'due_date' => '2026-11-01',
            'total' => 100,
            'status' => 'sent',
            'client_id' => $client->id,
            'paid_amount' => 0,
            'payment_status' => 'unpaid',
        ]);

        $this->postJson('/api/finance/receipts', [
            'safe_id' => $safe,
            'client_id' => $client->id,
            'amount' => '40.00',
            'allocations' => [['type' => 'finance_invoice', 'id' => $invoice->id, 'amount' => '40.00']],
        ])->assertCreated();
        $invoice->refresh();
        $this->assertSame('partial', $invoice->payment_status);

        $this->postJson('/api/finance/receipts', [
            'safe_id' => $safe,
            'client_id' => $client->id,
            'amount' => '80.00',
            'allocations' => [['type' => 'finance_invoice', 'id' => $invoice->id, 'amount' => '60.00']],
        ])->assertCreated();
        $invoice->refresh();
        $client->refresh();
        $this->assertSame('paid', $invoice->payment_status);
        $this->assertSame('100.00', Money::normalize((string) $invoice->paid_amount));
        $this->assertSame('20.00', Money::normalize((string) $client->finance_credit));
        $this->assertSame('120.00', Money::normalize((string) Safe::find($safe)->current_balance));
    }

    public function test_closing_locks_the_day(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $safe = $this->postJson('/api/finance/safes', ['name_ar' => 'إقفال'])->json('data.id');
        $today = now()->toDateString();
        $this->postJson('/api/finance/closings', [
            'safe_id' => $safe,
            'business_date' => $today,
            'actual_balance' => '0.00',
        ])->assertCreated();

        $this->postJson('/api/finance/receipts', [
            'safe_id' => $safe,
            'amount' => '5.00',
            'date' => $today,
        ])->assertStatus(422)->assertJsonPath('error_code', 'locked_period');
    }

    public function test_main_safe_reports_own_and_rollup_balances(): void
    {
        $admin = $this->makeUser();
        $this->actingAs($admin, 'sanctum');
        $main = $this->postJson('/api/finance/safes', ['name_ar' => 'رئيسية', 'opening_balance' => '10.00'])->json('data.id');
        $this->postJson('/api/finance/safes', ['name_ar' => 'فرعية', 'parent_id' => $main, 'opening_balance' => '15.00'])->assertCreated();
        $tree = $this->getJson('/api/finance/safes/tree')->assertOk()->json('data');
        $node = collect($tree)->firstWhere('id', $main);
        $this->assertSame('10.00', $node['own_balance']);
        $this->assertSame('15.00', $node['descendants_balance']);
        $this->assertSame('25.00', $node['rollup_balance']);
    }
}
