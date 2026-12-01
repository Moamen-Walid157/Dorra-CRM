<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\User;
use App\Models\WorkOrder;
use App\Services\ClientCodeService;
use App\Services\ClientPricingService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * Feature suite for commerce_type, client codes, pricing/balance gates, and pending WOs.
 * Uses throwaway MySQL dorra_feature_qa — never dorraCRM2.
 */
class ClientCommercePendingTest extends TestCase
{
    private string $db = 'dorra_feature_qa';

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->createDatabase();
        config(['database.connections.mysql.database' => $this->db]);
        DB::purge('mysql');
        DB::reconnect('mysql');
        $name = DB::select('select database() as n')[0]->n ?? '';
        if ($name !== $this->db) {
            $this->fail("refusing database {$name}");
        }
        Artisan::call('migrate', ['--force' => true]);
        $this->admin = User::create([
            'name' => 'Feature Admin',
            'email' => 'feature-admin@example.test',
            'password' => Hash::make('secret'),
            'role' => 'admin',
        ]);
        $this->actingAs($this->admin, 'sanctum');
    }

    protected function tearDown(): void
    {
        try {
            DB::disconnect();
            $pdo = new \PDO('mysql:host=127.0.0.1;port=3306', 'root', '');
            $pdo->exec('DROP DATABASE IF EXISTS `'.$this->db.'`');
        } catch (\Throwable $e) {
            // ignore
        }
        parent::tearDown();
    }

    private function createDatabase(): void
    {
        $pdo = new \PDO('mysql:host=127.0.0.1;port=3306', 'root', '');
        $pdo->exec('DROP DATABASE IF EXISTS `'.$this->db.'`');
        $pdo->exec('CREATE DATABASE `'.$this->db.'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    }

    public function test_pricing_balance_codes_and_pending(): void
    {
        $rows = [];

        $pricing = app(ClientPricingService::class);
        $sections = [[
            'sectionTitle' => 'طباعة',
            'parts' => [['label' => 'job', 'quantity' => 1, 'unitPrice' => 100, 'total' => 100]],
        ]];

        $ind = Client::create([
            'code' => 'TMP-I',
            'name' => 'فردي',
            'client_type' => 'normal',
            'commerce_type' => 'individual',
            'balance' => 50,
            'balance_credit_limit' => 0,
        ]);
        $prs = Client::create([
            'code' => 'TMP-P',
            'name' => 'مطبعة',
            'client_type' => 'normal',
            'commerce_type' => 'press',
            'discount_percentage' => 10,
            'balance' => 5,
            'balance_credit_limit' => 20,
        ]);

        $retail = $pricing->priceSections($ind, $sections);
        $wholesale = $pricing->priceSections($prs, $sections);
        $okRetail = abs($retail['total'] - 100) < 0.001 && $retail['price_profile'] === 'retail';
        $okWholesale = abs($wholesale['total'] - 90) < 0.001 && str_contains($wholesale['price_profile'], 'wholesale');
        $rows[] = $this->row('Same job retail vs wholesale', '100 retail / 90 wholesale -10%', "{$retail['total']} {$retail['price_profile']} / {$wholesale['total']} {$wholesale['price_profile']}", $okRetail && $okWholesale);

        $blocked = false;
        try {
            $pricing->assertBalanceAllowsCharge($ind, 100);
        } catch (\Illuminate\Validation\ValidationException $e) {
            $blocked = str_contains(collect($e->errors())->flatten()->first() ?? '', 'الفردي');
        }
        $rows[] = $this->row('Individual below zero', 'Arabic 422', $blocked ? 'blocked' : 'allowed', $blocked);

        $pressOk = true;
        try {
            $pricing->assertBalanceAllowsCharge($prs, 20); // 5-20=-15 >= -20
        } catch (\Throwable $e) {
            $pressOk = false;
        }
        $pressBlocked = false;
        try {
            $pricing->assertBalanceAllowsCharge($prs, 30); // 5-30=-25 < -20
        } catch (\Illuminate\Validation\ValidationException $e) {
            $pressBlocked = str_contains(collect($e->errors())->flatten()->first() ?? '', 'الائتمان');
        }
        $rows[] = $this->row('Press credit_limit', '20 ok, 30 reject', ($pressOk ? 'ok' : 'fail').'/'.($pressBlocked ? 'reject' : 'allowed'), $pressOk && $pressBlocked);

        $codes = app(ClientCodeService::class);
        $a = $codes->allocate('individual');
        $b = $codes->allocate('individual');
        $p = $codes->allocate('press');
        $rows[] = $this->row('Code sequences', 'IND-0001 then IND-0002 and PRS-0001', "{$a}, {$b}, {$p}", $a === 'IND-0001' && $b === 'IND-0002' && $p === 'PRS-0001');

        $createInd = $this->postJson('/api/clients', [
            'name' => 'فردي جديد',
            'client_type' => 'normal',
            'commerce_type' => 'individual',
            'balance' => 200,
        ]);
        $createPrs = $this->postJson('/api/clients', [
            'name' => 'مطبعة جديدة',
            'client_type' => 'normal',
            'commerce_type' => 'press',
            'discount_percentage' => 10,
            'balance_credit_limit' => 50,
            'balance' => 100,
        ]);
        $indCode = $createInd->json('data.code');
        $prsCode = $createPrs->json('data.code');
        $rows[] = $this->row('API client create codes', 'IND-* and PRS-* unique', "{$indCode} / {$prsCode}", $createInd->status() === 201 && $createPrs->status() === 201 && str_starts_with((string) $indCode, 'IND-') && str_starts_with((string) $prsCode, 'PRS-') && $indCode !== $prsCode);

        $payload = function (int $clientId, float $unit, ?string $status = null, ?string $reason = null) {
            $body = [
                'client_id' => $clientId,
                'without_files' => true,
                'sections' => [[
                    'sectionTitle' => 'طباعة',
                    'parts' => [['label' => 'عمل', 'quantity' => 1, 'unitPrice' => $unit, 'total' => $unit]],
                ]],
                'delivery_date' => now()->toDateString(),
            ];
            if ($status) {
                $body['status'] = $status;
            }
            if ($reason) {
                $body['pending_reason'] = $reason;
            }

            return $body;
        };

        $indId = (int) $createInd->json('data.id');
        $prsId = (int) $createPrs->json('data.id');
        Client::where('id', $indId)->update(['balance' => 200]);
        Client::where('id', $prsId)->update(['balance' => 100, 'discount_percentage' => 10]);

        $woInd = $this->postJson('/api/work-orders', $payload($indId, 100));
        $woPrs = $this->postJson('/api/work-orders', $payload($prsId, 100));
        $indTotal = (float) $woInd->json('data.total');
        $prsTotal = (float) $woPrs->json('data.total');
        $indBal = (float) Client::find($indId)->balance;
        $prsBal = (float) Client::find($prsId)->balance;
        $rows[] = $this->row(
            'WO priced + charged',
            'ind total 100 bal 100; press total 90 bal 10',
            "ind {$indTotal}/{$indBal} press {$prsTotal}/{$prsBal} profiles ".$woInd->json('data.price_profile').'/'.$woPrs->json('data.price_profile'),
            $woInd->status() === 201 && $woPrs->status() === 201
                && abs($indTotal - 100) < 0.001 && abs($prsTotal - 90) < 0.001
                && abs($indBal - 100) < 0.001 && abs($prsBal - 10) < 0.001
        );

        $shortInd = $this->postJson('/api/work-orders', $payload($indId, 500));
        $rows[] = $this->row('Individual short balance on create', '422 Arabic', $shortInd->status().' '.$shortInd->json('message'), $shortInd->status() === 422);

        $pending = $this->postJson('/api/work-orders', $payload($prsId, 10, 'pending', 'needs_review'));
        $pendingId = (int) $pending->json('data.id');
        $balBefore = (float) Client::find($prsId)->balance;
        $rows[] = $this->row('Pending create no charge', 'status pending balance unchanged', $pending->json('data.status').' bal='.$balBefore, $pending->status() === 201 && $pending->json('data.status') === 'pending' && abs($balBefore - 10) < 0.001);

        $startPending = $this->postJson('/api/work-orders/'.$pendingId.'/start');
        $rows[] = $this->row('Pending cannot start', '422', $startPending->status().' '.$startPending->json('message'), $startPending->status() === 422);

        $assign = $this->postJson('/api/work-orders/'.$pendingId.'/pending-assign', ['assigned_to' => $this->admin->id]);
        $approve = $this->postJson('/api/work-orders/'.$pendingId.'/pending-approve');
        $balAfterApprove = (float) Client::find($prsId)->balance;
        $rows[] = $this->row(
            'Pending assign + approve once',
            'confirmed; balance charged once (~9 after 10%?) wait press unit 10 → 9',
            $approve->status().' status='.$approve->json('data.status').' bal='.$balAfterApprove.' assign='.$assign->status(),
            $assign->status() === 200 && $approve->status() === 200 && $approve->json('data.status') === 'confirmed' && abs($balAfterApprove - 1) < 0.001
        );

        $pending2 = $this->postJson('/api/work-orders', $payload($prsId, 1, 'pending', 'awaiting_files'));
        $p2 = (int) $pending2->json('data.id');
        $cancel = $this->putJson('/api/work-orders/'.$p2, ['status' => 'cancelled', 'reason' => 'ملف ناقص']);
        $rows[] = $this->row('Pending cancel with reason', 'cancelled', $cancel->status().' '.$cancel->json('data.status'), $cancel->status() === 200 && $cancel->json('data.status') === 'cancelled');

        $this->printTable($rows);
        foreach ($rows as $row) {
            $this->assertTrue($row['pass'], $row['scenario'].' => '.$row['actual']);
        }
    }

    private function row(string $scenario, string $expected, string $actual, bool $pass): array
    {
        return compact('scenario', 'expected', 'actual', 'pass');
    }

    private function printTable(array $rows): void
    {
        echo "\n| Scenario | Expected | Actual | Status |\n| --- | --- | --- | --- |\n";
        foreach ($rows as $row) {
            echo '| '.$row['scenario'].' | '.$row['expected'].' | '.$row['actual'].' | '.($row['pass'] ? 'Pass' : 'Fail')." |\n";
        }
    }
}
