<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\ClientInventory;
use App\Models\ProductSize;
use App\Models\StoreContent;
use App\Models\User;
use App\Models\WorkOrder;
use Illuminate\Foundation\Testing\TestCase as Base;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PDO;
use Tests\CreatesApplication;

/**
 * Role-play of the printing inventory workflow against a throwaway MySQL
 * database (dorra_printing_qa). Never connects to the application database.
 *
 * The test records expected-vs-actual rows. It does not change production code.
 * Business failures are logged as Fail; the harness itself must finish.
 */
class PrintingInventoryWorkflowTest extends Base
{
    use CreatesApplication;

    private const QA_DATABASE = 'dorra_printing_qa';

    /** @var array<int, array{scenario:string,steps:string,expected:string,actual:string,status:string}> */
    private array $rows = [];

    private User $user;

    private Client $normal;

    private Client $school;

    private Client $contract;

    private Client $other;

    /** @var array<string, ProductSize> */
    private array $sizes = [];

    protected function setUp(): void
    {
        $this->bootThrowawayDatabase();
        parent::setUp();

        config()->set('database.default', 'mysql');
        config()->set('database.connections.mysql.database', self::QA_DATABASE);
        DB::purge('mysql');
        DB::reconnect('mysql');

        $connected = DB::select('select database() as db')[0]->db ?? '';
        if ($connected !== self::QA_DATABASE) {
            throw new \RuntimeException('Refusing to run printing QA against database ['.$connected.']');
        }

        $this->bootSchema();
        $this->seedActors();
        $this->actingAs($this->user, 'sanctum');
    }

    protected function tearDown(): void
    {
        if ($this->rows !== []) {
            fwrite(STDERR, "\n".$this->markdownTable()."\n");
        }

        parent::tearDown();

        try {
            $pdo = $this->serverPdo();
            $pdo->exec('DROP DATABASE IF EXISTS `'.self::QA_DATABASE.'`');
        } catch (\Throwable $e) {
            fwrite(STDERR, "\nQA database drop failed: ".$e->getMessage()."\n");
        }
    }

    public function test_printing_inventory_roleplay(): void
    {
        $this->assertSame(self::QA_DATABASE, DB::select('select database() as db')[0]->db);

        $this->scenarioA();
        $this->scenarioB();
        $this->scenarioC();
        $this->scenarioD();
        $this->scenarioLegacy();
        $this->scenarioBalance();
        $this->scenarioOpeningBalances();

        $pass = count(array_filter($this->rows, fn ($r) => $r['status'] === 'Pass'));
        $fail = count(array_filter($this->rows, fn ($r) => $r['status'] === 'Fail'));
        fwrite(STDERR, "\nQA totals: {$pass} pass, {$fail} fail, ".count($this->rows)." rows. Database ".self::QA_DATABASE." was dropped.\n");

        $this->assertNotEmpty($this->rows);
        $this->assertSame(0, $fail, "Printing QA still has {$fail} failing scenario(s).");
    }

    private function scenarioA(): void
    {
        $beforeMaterials = DB::table('product_materials')->count();
        $beforeStore = DB::table('store_contents')->count();

        $created = [];
        foreach ([
            ['name' => 'Paper A4 80g', 'material_type' => 'paper', 'weight_grams' => 80, 'price' => 10],
            ['name' => 'Offset ink Cyan', 'material_type' => 'ink', 'price' => 20],
            ['name' => 'Vinyl roll', 'material_type' => 'vinyl', 'price' => 15],
        ] as $body) {
            $res = $this->postJson('/api/product-materials', $body);
            $created[] = $body['name'].' HTTP '.$res->status().' id='.($res->json('data.id') ?? 'null').' price='.($res->json('data.price') ?? 'null');
        }

        $this->record(
            'A1 catalog materials',
            'POST /api/product-materials ×3 (paper, ink, vinyl) with a price and weight where relevant',
            'Catalog only: three materials stored, price kept, and no stock row (catalog is not inventory)',
            implode(' | ', $created).' | product_materials '. $beforeMaterials.'→'.DB::table('product_materials')->count().' | store_contents '.$beforeStore.'→'.DB::table('store_contents')->count().' | columns: '.implode(',', Schema::getColumnListing('product_materials')),
            (DB::table('product_materials')->count() === $beforeMaterials + 3
                && DB::table('store_contents')->count() === $beforeStore
                && ! in_array('quantity', Schema::getColumnListing('product_materials'), true)) ? 'Pass' : 'Fail'
        );

        $dup = $this->postJson('/api/product-materials', ['name' => 'Paper A4 80g', 'price' => 10]);
        $names = DB::table('product_materials')->where('name', 'Paper A4 80g')->count();
        $this->record(
            'A2 duplicate catalog name',
            'POST the same material name again',
            'Rejected as a duplicate name/SKU',
            'HTTP '.$dup->status().', rows named Paper A4 80g='.$names.', sku column '.(in_array('sku', Schema::getColumnListing('product_materials'), true) ? 'exists' : 'does not exist'),
            ($dup->status() === 422) ? 'Pass' : 'Fail'
        );

        $paper = $this->postJson('/api/clients/'.$this->contract->id.'/inventory', [
            'item_name' => 'Paper A4 80g',
            'item_type' => 'paper',
            'quantity' => 5000,
            'min_alert_quantity' => 1000,
            'unit' => 'sheets',
        ]);
        $ink = $this->postJson('/api/clients/'.$this->contract->id.'/inventory', [
            'item_name' => 'Offset ink Cyan',
            'item_type' => 'ink',
            'quantity' => 20,
            'min_alert_quantity' => 5,
            'unit' => 'kg',
        ]);
        $vinyl = $this->postJson('/api/clients/'.$this->contract->id.'/inventory', [
            'item_name' => 'Vinyl roll',
            'item_type' => 'vinyl',
            'quantity' => 100,
            'min_alert_quantity' => 20,
            'unit' => 'meters',
        ]);

        $list = $this->getJson('/api/clients/'.$this->contract->id.'/inventory');
        $byName = collect($list->json('data'))->keyBy('item_name');
        $actualQty = sprintf(
            'Paper %s %s, Ink %s %s, Vinyl %s %s',
            $byName['Paper A4 80g']['quantity'] ?? 'missing',
            $byName['Paper A4 80g']['unit'] ?? '',
            $byName['Offset ink Cyan']['quantity'] ?? 'missing',
            $byName['Offset ink Cyan']['unit'] ?? '',
            $byName['Vinyl roll']['quantity'] ?? 'missing',
            $byName['Vinyl roll']['unit'] ?? ''
        );
        $this->record(
            'A1 client raw-material stock',
            'POST /api/clients/{id}/inventory for sheets 5000, kg 20, meters 100',
            '5000 sheets, 20 kg, 100 meters, each with its own inventory row',
            'HTTP '.$paper->status().'/'.$ink->status().'/'.$vinyl->status().' | list: '.$actualQty,
            ($paper->status() === 201 && $ink->status() === 201 && $vinyl->status() === 201
                && (int) ($byName['Paper A4 80g']['quantity'] ?? -1) === 5000
                && (int) ($byName['Offset ink Cyan']['quantity'] ?? -1) === 20
                && (int) ($byName['Vinyl roll']['quantity'] ?? -1) === 100) ? 'Pass' : 'Fail'
        );

        $neg = $this->postJson('/api/clients/'.$this->contract->id.'/inventory', [
            'item_name' => 'Bad paper',
            'quantity' => -10,
            'unit' => 'sheets',
        ]);
        $this->record(
            'A2 negative quantity',
            'POST client inventory quantity=-10',
            '422, no row created',
            'HTTP '.$neg->status().' '.json_encode($neg->json('errors'), JSON_UNESCAPED_UNICODE),
            $neg->status() === 422 ? 'Pass' : 'Fail'
        );

        $noUnit = $this->postJson('/api/clients/'.$this->contract->id.'/inventory', [
            'item_name' => 'Unnamed unit stock',
            'quantity' => 12,
        ]);
        $this->record(
            'A2 missing unit',
            'POST client inventory without unit',
            '422 because unit is required',
            'HTTP '.$noUnit->status().' stored unit='.var_export($noUnit->json('data.unit'), true),
            $noUnit->status() === 422 ? 'Pass' : 'Fail'
        );

        $dupItem = $this->postJson('/api/clients/'.$this->contract->id.'/inventory', [
            'item_name' => 'Paper A4 80g',
            'quantity' => 1,
            'unit' => 'sheets',
        ]);
        $dupCount = ClientInventory::where('client_id', $this->contract->id)->where('item_name', 'Paper A4 80g')->count();
        $this->record(
            'A2 duplicate material name',
            'POST a second Paper A4 80g for the same client',
            '422 duplicate name',
            'HTTP '.$dupItem->status().', rows='.$dupCount,
            $dupItem->status() === 422 ? 'Pass' : 'Fail'
        );

        $paperId = (int) $paper->json('data.id');
        $moves = $this->movementRowsFor('client_inventory', $paperId);
        $this->record(
            'A3 opening stock movement',
            'Look for an IN movement with date, user, and reason after creating Paper A4 80g',
            'One IN row linked to the item, with user, timestamp, and reason',
            $moves,
            str_contains($moves, 'no stock-movement table') ? 'Fail' : 'Pass'
        );
    }

    private function scenarioB(): void
    {
        $list = $this->getJson('/api/clients/'.$this->contract->id.'/inventory');
        $byName = collect($list->json('data'))->keyBy('item_name');
        $match = (int) ($byName['Paper A4 80g']['quantity'] ?? -1) === 5000
            && (int) ($byName['Offset ink Cyan']['quantity'] ?? -1) === 20
            && (int) ($byName['Vinyl roll']['quantity'] ?? -1) === 100;
        $this->record(
            'B1 inventory list',
            'GET /api/clients/{id}/inventory',
            'Paper 5000, Ink 20, Vinyl 100',
            sprintf(
                'Paper %s, Ink %s, Vinyl %s',
                $byName['Paper A4 80g']['quantity'] ?? 'missing',
                $byName['Offset ink Cyan']['quantity'] ?? 'missing',
                $byName['Vinyl roll']['quantity'] ?? 'missing'
            ),
            $match ? 'Pass' : 'Fail'
        );

        $ink = ClientInventory::where('client_id', $this->contract->id)->where('item_name', 'Offset ink Cyan')->first();
        $up = $this->putJson('/api/clients/'.$this->contract->id.'/inventory/'.$ink->id, ['quantity' => 25, 'reason' => 'جرد زيادة']);
        $down = $this->putJson('/api/clients/'.$this->contract->id.'/inventory/'.$ink->id, ['quantity' => 4, 'reason' => 'جرد عجز']);
        $fresh = ClientInventory::find($ink->id);
        $moves = $this->movementRowsFor('client_inventory', (int) $ink->id);
        $this->record(
            'B2 manual adjustment',
            'PUT ink 20→25 then 25→4',
            'Quantity 4, and both changes logged with user and reason',
            'HTTP '.$up->status().'/'.$down->status().', quantity='.$fresh->quantity.' | '.$moves,
            ($fresh->quantity === 4 && str_contains($moves, 'ADJUST ')) ? 'Pass' : 'Fail'
        );

        $low = $this->getJson('/api/clients/'.$this->contract->id.'/inventory');
        $inkRow = collect($low->json('data'))->firstWhere('item_name', 'Offset ink Cyan');
        $paperRow = collect($low->json('data'))->firstWhere('item_name', 'Paper A4 80g');
        $companyLow = $this->postJson('/api/store-contents/add', [
            'store_type' => 'company',
            'farkh_type' => 'qa-floor',
            'min_alert_quantity' => 10,
            'additions' => [['product_size_id' => $this->sizes['floor']->id, 'quantity' => 3]],
        ]);
        $companyFlag = $companyLow->json('data.0.is_low_stock');
        $this->record(
            'B3 low-stock alert',
            'Ink qty 4 with min_alert 5; paper qty 5000 with min_alert 1000. Company sheet qty 3 with min_alert 10.',
            'Ink flagged low, paper not flagged, company sheet flagged low.',
            'ink is_low_stock='.var_export($inkRow['is_low_stock'] ?? null, true)
                .' (qty '.$inkRow['quantity'].' min '.$inkRow['min_alert_quantity'].')'
                .' | paper is_low_stock='.var_export($paperRow['is_low_stock'] ?? null, true)
                .' | company HTTP '.$companyLow->status().' is_low_stock='.var_export($companyFlag, true)
                .' qty='.var_export($companyLow->json('data.0.quantity'), true)
                .' min='.var_export($companyLow->json('data.0.min_alert_quantity'), true),
            (($inkRow['is_low_stock'] ?? false) === true
                && ($paperRow['is_low_stock'] ?? true) === false
                && $companyFlag === true
                && (int) $companyLow->json('data.0.quantity') === 3) ? 'Pass' : 'Fail'
        );

        $negPut = $this->putJson('/api/clients/'.$this->contract->id.'/inventory/'.$ink->id, ['quantity' => -3]);
        $this->seedCompany('qa-floor', $this->sizes['floor']->id, 5);
        $sub = $this->postJson('/api/store-contents/subtract', [
            'store_type' => 'company',
            'farkh_type' => 'qa-floor',
            'reason' => 'محاولة سحب أكبر من المتاح',
            'additions' => [['product_size_id' => $this->sizes['floor']->id, 'quantity' => 999]],
        ]);
        $this->record(
            'B4 stock cannot go negative',
            'PUT client qty=-3, and POST store-contents/subtract 999 from a row of 5',
            'Both rejected, quantities unchanged (ink stays 4, company stays 5)',
            'client HTTP '.$negPut->status().' ink='.ClientInventory::find($ink->id)->quantity
                .' | subtract HTTP '.$sub->status().' company='.$this->qty('qa-floor', $this->sizes['floor']->id),
            ($negPut->status() === 422
                && (int) ClientInventory::find($ink->id)->quantity === 4
                && $sub->status() === 422
                && $this->qty('qa-floor', $this->sizes['floor']->id) === '5') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-adjust', $this->sizes['adjust']->id, 100);
        $add = $this->postJson('/api/store-contents/add', [
            'store_type' => 'company',
            'farkh_type' => 'qa-adjust',
            'additions' => [['product_size_id' => $this->sizes['adjust']->id, 'quantity' => 25]],
        ]);
        $sub2 = $this->postJson('/api/store-contents/subtract', [
            'store_type' => 'company',
            'farkh_type' => 'qa-adjust',
            'reason' => 'صرف يدوي',
            'additions' => [['product_size_id' => $this->sizes['adjust']->id, 'quantity' => 10]],
        ]);
        $adjustMoves = $this->movementRowsFor('company_sheet', $this->companyStockId('qa-adjust', $this->sizes['adjust']->id));
        $this->record(
            'B2 company sheet adjustment',
            'Company store 100, add 25, subtract 10 with a reason',
            '115, with an IN movement and an ADJUST movement',
            'add HTTP '.$add->status().' subtract HTTP '.$sub2->status().' qty='.$this->qty('qa-adjust', $this->sizes['adjust']->id).' | '.$adjustMoves,
            ($this->qty('qa-adjust', $this->sizes['adjust']->id) === '115'
                && str_contains($adjustMoves, 'IN ')
                && str_contains($adjustMoves, 'ADJUST ')) ? 'Pass' : 'Fail'
        );
    }

    private function scenarioC(): void
    {
        $missingClient = $this->postJson('/api/work-orders', $this->orderPayload(0, [
            $this->section('طباعة', 10, 2),
        ]));
        $negQty = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', -5, 2),
        ]));
        $missingPrice = $this->postJson('/api/work-orders', [
            'client_id' => $this->normal->id,
            'sections' => [[
                'sectionTitle' => 'طباعة',
                'parts' => [['label' => 'طباعة', 'quantity' => 1]],
            ]],
        ]);
        $draftAttempt = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1),
        ], ['status' => 'draft', 'notes' => 'qa-draft-attempt']));

        $this->record(
            'C1 manual validation',
            'Create with client 0, quantity -5, missing prices, and status=draft',
            '422 for invalid client, negative quantity, and missing prices. Draft is stored only when asked.',
            'client HTTP '.$missingClient->status()
                .' | negative HTTP '.$negQty->status()
                .' | missing price HTTP '.$missingPrice->status()
                .' | draft request HTTP '.$draftAttempt->status().' stored status='.($draftAttempt->json('data.status') ?? 'none'),
            ($missingClient->status() === 422 && $negQty->status() === 422 && $missingPrice->status() === 422
                && $draftAttempt->json('data.status') === 'draft') ? 'Pass' : 'Fail'
        );

        $manual = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 10, 2, 'Business cards'),
        ], [
            'delivery_date' => '2026-12-15',
            'notes' => 'qa-manual',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-manual',
                'product_size_id' => $this->sizes['manual']->id,
                'sheet_quantity' => 10,
            ]],
        ]));
        $emptyStock = $this->qty('qa-manual', $this->sizes['manual']->id);
        $this->record(
            'C1 manual order against empty paper stock',
            'POST work order for customer, job, qty 10, material qa-manual, due 2026-12-15, before any stock row exists',
            'Order rejected, and no stock row is invented',
            $this->orderBrief($manual).' | store row '.$emptyStock,
            ($manual->status() === 422 || $manual->status() === 409) ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-manual', $this->sizes['manual']->id, 500);
        $manualOk = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 10, 2, 'Business cards'),
        ], [
            'delivery_date' => '2026-12-15',
            'notes' => 'qa-manual-ok',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-manual',
                'product_size_id' => $this->sizes['manual']->id,
                'sheet_quantity' => 40,
            ]],
        ]));
        $this->record(
            'C1 manual work order saved',
            'POST customer + job name + qty 10 + 40 sheets of qa-manual + due date, opening stock 500',
            'Saved as confirmed and 40 sheets leave stock once (500→460) with an OUT movement',
            $this->orderBrief($manualOk).' | stock 500→'.$this->qty('qa-manual', $this->sizes['manual']->id)
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-manual', $this->sizes['manual']->id))
                .' | stored deduction='.json_encode($manualOk->json('data.inventory_deduction')),
            ($manualOk->status() === 201 && $manualOk->json('data.status') === 'confirmed'
                && $this->qty('qa-manual', $this->sizes['manual']->id) === '460') ? 'Pass' : 'Fail'
        );

        $pdf = UploadedFile::fake()->createWithContent('artwork.pdf', "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<<>>\n%%EOF");
        $withPdf = $this->post('/api/work-orders', [
            'data' => json_encode($this->orderPayload($this->normal->id, [
                $this->section('طباعة', 1, 1, 'From file'),
            ], ['notes' => 'qa-pdf', 'without_files' => false, 'page_count' => 3])),
            'pdf_file' => $pdf,
        ], ['Accept' => 'application/json']);
        $png = UploadedFile::fake()->create('logo.png', 12, 'image/png');
        $pngRes = $this->post('/api/work-orders', [
            'data' => json_encode($this->orderPayload($this->normal->id, [
                $this->section('طباعة', 1, 1),
            ], ['notes' => 'qa-png'])),
            'pdf_file' => $png,
        ], ['Accept' => 'application/json']);
        $empty = UploadedFile::fake()->createWithContent('empty.pdf', '');
        $emptyRes = $this->post('/api/work-orders', [
            'data' => json_encode($this->orderPayload($this->normal->id, [
                $this->section('طباعة', 1, 1),
            ], ['notes' => 'qa-empty-pdf'])),
            'pdf_file' => $empty,
        ], ['Accept' => 'application/json']);
        $fakePdf = UploadedFile::fake()->createWithContent('photo.pdf', 'this is a png pretending');
        $fakeRes = $this->post('/api/work-orders', [
            'data' => json_encode($this->orderPayload($this->normal->id, [
                $this->section('طباعة', 1, 1),
            ], ['notes' => 'qa-fake-pdf'])),
            'pdf_file' => $fakePdf,
        ], ['Accept' => 'application/json']);
        // ~20 MB is under the 2 GB app limit; must be accepted (content must look like a PDF).
        $big = UploadedFile::fake()->createWithContent(
            'huge.pdf',
            "%PDF-1.4\n".str_repeat('0', 20 * 1024 * 1024)."\n%%EOF"
        );
        $bigRes = $this->post('/api/work-orders', [
            'data' => json_encode($this->orderPayload($this->normal->id, [
                $this->section('طباعة', 1, 1),
            ], ['notes' => 'qa-big-pdf'])),
            'pdf_file' => $big,
        ], ['Accept' => 'application/json']);

        $pdfData = $withPdf->json('data') ?? [];
        $this->record(
            'C2 work order from PDF',
            'Upload a one-page PDF and create the order',
            'Server stores the file and the page count sent by the form',
            'HTTP '.$withPdf->status()
                .' path='.($pdfData['pdf_file_path'] ?? 'null')
                .' page_count='.var_export($pdfData['page_count'] ?? null, true),
            ($withPdf->status() === 201 && ! empty($pdfData['pdf_file_path'])
                && (int) ($pdfData['page_count'] ?? 0) === 3) ? 'Pass' : 'Fail'
        );
        $this->record(
            'C2 wrong file type',
            'Upload logo.png',
            '422, no order',
            'HTTP '.$pngRes->status().' '.($pngRes->json('message') ?? ''),
            $pngRes->status() === 422 ? 'Pass' : 'Fail'
        );
        $this->record(
            'C2 empty file',
            'Upload empty.pdf (0 bytes)',
            '422',
            'HTTP '.$emptyRes->status().' path='.($emptyRes->json('data.pdf_file_path') ?? 'null').' '.($emptyRes->json('message') ?? ''),
            $emptyRes->status() === 422 ? 'Pass' : 'Fail'
        );
        $this->record(
            'C2 non-PDF renamed to .pdf',
            'Upload photo.pdf whose contents are plain text',
            '422',
            'HTTP '.$fakeRes->status().' path='.($fakeRes->json('data.pdf_file_path') ?? 'null'),
            $fakeRes->status() === 422 ? 'Pass' : 'Fail'
        );
        $this->record(
            'C2 large file under 2GB',
            'Upload huge.pdf of ~20 MB (under 2 GB limit)',
            '201, file stored',
            'HTTP '.$bigRes->status().' path='.($bigRes->json('data.pdf_file_path') ?? 'null').' '.($bigRes->json('message') ?? ''),
            ($bigRes->status() === 201 && ! empty($bigRes->json('data.pdf_file_path'))) ? 'Pass' : 'Fail'
        );

        $lifeId = (int) $manualOk->json('data.id');
        if ($lifeId <= 0) {
            $this->record('C3 status walk', 'Need a saved order', 'Order id', 'manual order was not created', 'Fail');

            return;
        }

        $before = $this->qty('qa-manual', $this->sizes['manual']->id);
        $illegalDraft = $this->putJson('/api/work-orders/'.$lifeId, ['status' => 'draft']);
        $illegalDone = $this->putJson('/api/work-orders/'.$lifeId, ['status' => 'completed']);
        $cancel = $this->putJson('/api/work-orders/'.$lifeId, [
            'status' => 'cancelled',
            'reason' => 'إلغاء قبل الإنتاج',
        ]);
        $afterCancel = $this->qty('qa-manual', $this->sizes['manual']->id);
        $revive = $this->putJson('/api/work-orders/'.$lifeId, ['status' => 'confirmed']);
        $this->record(
            'C3 status machine',
            'From confirmed: PUT draft, PUT completed, PUT cancelled, then PUT confirmed again',
            'draft and completed are 422. Cancel before production returns the 40 sheets. A cancelled order cannot be confirmed again.',
            'before '.$before
                .' | draft HTTP '.$illegalDraft->status().' '.($illegalDraft->json('message') ?? '')
                .' | completed HTTP '.$illegalDone->status().' '.($illegalDone->json('message') ?? '')
                .' | cancel HTTP '.$cancel->status().' status='.($cancel->json('data.status') ?? '?').' stock='.$afterCancel
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-manual', $this->sizes['manual']->id))
                .' | revive HTTP '.$revive->status().' '.($revive->json('message') ?? ''),
            ($illegalDraft->status() === 422
                && $illegalDone->status() === 422
                && $cancel->status() === 200
                && $cancel->json('data.status') === 'cancelled'
                && $before === '460'
                && $afterCancel === '500'
                && $revive->status() === 422) ? 'Pass' : 'Fail'
        );
    }

    private function scenarioD(): void
    {
        DB::table('clients')->where('id', $this->normal->id)->update(['balance' => 500]);
        $this->normal->refresh();
        $this->seedCompany('qa-life', $this->sizes['life']->id, 1000);
        $created = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 2, 10, 'Lifecycle job'),
        ], [
            'notes' => 'qa-lifecycle',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-life',
                'product_size_id' => $this->sizes['life']->id,
                'sheet_quantity' => 100,
            ]],
        ]));
        $id = (int) $created->json('data.id');
        $afterCreate = $this->qty('qa-life', $this->sizes['life']->id);
        $balanceAfter = (string) Client::find($this->normal->id)->balance;
        $this->record(
            'D1 creation',
            'Normal client balance 500.00, company stock 1000, order total 20, sheet_quantity 100',
            'Confirmed immediately: stock 1000→900 with one OUT movement. This order deducts its own total of 20 from balance (500→480).',
            $this->orderBrief($created).' | stock 1000→'.$afterCreate.' | balance 500.00→'.$balanceAfter
                .' | movements '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-life', $this->sizes['life']->id)),
            ($created->status() === 201 && $created->json('data.status') === 'confirmed'
                && $afterCreate === '900' && abs((float) $balanceAfter - 480) < 0.001) ? 'Pass' : 'Fail'
        );

        $start = $this->postJson('/api/work-orders/'.$id.'/start');
        $afterStart = $this->qty('qa-life', $this->sizes['life']->id);
        $this->record(
            'D2 start production',
            'POST /api/work-orders/{id}/start',
            'Stock stays 900. Order status becomes in_production and execution becomes in_progress.',
            'HTTP '.$start->status().' status='.($start->json('data.status') ?? '?').' exec='.($start->json('data.execution_status') ?? '?').' | stock '.$afterCreate.'→'.$afterStart,
            ($start->status() === 200 && $start->json('data.status') === 'in_production'
                && $start->json('data.execution_status') === 'in_progress'
                && $afterStart === $afterCreate && $afterStart === '900') ? 'Pass' : 'Fail'
        );

        $guard = 0;
        $lastExec = $start->json('data.execution_status');
        while ($guard++ < 8 && $lastExec !== 'completed') {
            $show = $this->getJson('/api/work-orders/'.$id);
            $available = null;
            foreach ($show->json('data.steps_progress') ?? [] as $step) {
                if (($step['status'] ?? '') === 'available') {
                    $available = $step['id'];
                    break;
                }
            }
            if ($available === null) {
                break;
            }
            $done = $this->patchJson('/api/work-orders/'.$id.'/steps/'.$available.'/complete', [
                'waste' => [[
                    'farkh_type' => 'qa-life',
                    'product_size_id' => $this->sizes['life']->id,
                    'quantity' => 5,
                    'reason' => 'هالك تجريبي',
                ]],
            ]);
            $lastExec = $done->json('data.execution_status');
        }
        $afterDone = $this->qty('qa-life', $this->sizes['life']->id);
        $order = WorkOrder::find($id);
        $this->record(
            'D3 completion and waste',
            'Complete every execution step',
            'Order status and production_status become completed. Optional waste of 5 sheets is a separate WASTE deduction (900→895).',
            'execution_status='.($order->execution_status ?? '?').' status='.($order->status ?? '?')
                .' | stock '.$afterStart.'→'.$afterDone
                .' | production_status='.$order->production_status
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-life', $this->sizes['life']->id)),
            ($order->status === 'completed' && $order->production_status === 'completed'
                && $afterStart === '900' && $afterDone === '895') ? 'Pass' : 'Fail'
        );

        $cancel = $this->putJson('/api/work-orders/'.$id, ['status' => 'cancelled']);
        $afterCancel = $this->qty('qa-life', $this->sizes['life']->id);
        $this->record(
            'D4 cancellation',
            'PUT status=cancelled after the sheets were consumed',
            '422. A completed order cannot be cancelled, and the 895 sheets stay consumed.',
            'HTTP '.$cancel->status().' status='.($cancel->json('data.status') ?? '?').' '.($cancel->json('message') ?? '')
                .' | stock '.$afterDone.'→'.$afterCancel,
            ($cancel->status() === 422 && $afterCancel === '895' && $afterCancel === $afterDone) ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-edit', $this->sizes['edit']->id, 500);
        $editOrder = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 10, 1, 'Edit me'),
        ], [
            'notes' => 'qa-edit',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-edit',
                'product_size_id' => $this->sizes['edit']->id,
                'sheet_quantity' => 40,
            ]],
        ]));
        $editId = (int) $editOrder->json('data.id');
        $mid = $this->qty('qa-edit', $this->sizes['edit']->id);
        $sectionOnly = $this->putJson('/api/work-orders/'.$editId, [
            'sections' => [$this->section('طباعة', 90, 1, 'Edit me')],
        ]);
        $afterSection = $this->qty('qa-edit', $this->sizes['edit']->id);
        $stockEdit = $this->putJson('/api/work-orders/'.$editId, [
            'inventory_deductions' => [[
                'farkh_type' => 'qa-edit',
                'product_size_id' => $this->sizes['edit']->id,
                'sheet_quantity' => 90,
            ]],
        ]);
        $afterEdit = $this->qty('qa-edit', $this->sizes['edit']->id);
        $this->record(
            'D5 edit quantity after confirmation',
            'Order consumed 40 from 500. PUT section quantity only, then PUT inventory_deductions 40→90, before production starts.',
            'Section edit leaves stock at 460. The deduction edit applies the difference: 460→410.',
            'stock 500→'.$mid.' after create | section HTTP '.$sectionOnly->status().' stock='.$afterSection
                .' | deduction HTTP '.$stockEdit->status().' stock='.$afterEdit
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-edit', $this->sizes['edit']->id)),
            ($mid === '460' && $afterSection === '460' && $stockEdit->status() === 200 && $afterEdit === '410') ? 'Pass' : 'Fail'
        );

        $deleted = $this->deleteJson('/api/work-orders/'.$editId);
        $afterDelete = $this->qty('qa-edit', $this->sizes['edit']->id);
        $this->record(
            'D5 delete order',
            'DELETE the edited work order',
            'The 90 consumed sheets are returned and the order is gone. Stock is 500.',
            'HTTP '.$deleted->status().' stock '.$afterEdit.'→'.$afterDelete.' | order still exists='.(WorkOrder::find($editId) ? 'yes' : 'no')
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-edit', $this->sizes['edit']->id)),
            ($deleted->status() === 200 && $afterDelete === '500' && ! WorkOrder::find($editId)) ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-short', $this->sizes['short']->id, 10);
        $short = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Too many sheets'),
        ], [
            'notes' => 'qa-short',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-short',
                'product_size_id' => $this->sizes['short']->id,
                'sheet_quantity' => 50,
            ]],
        ]));
        $this->record(
            'D6 insufficient company stock',
            'Stock 10, work order asks for 50 sheets',
            'Order blocked, stock stays 10',
            $this->orderBrief($short).' | stock 10→'.$this->qty('qa-short', $this->sizes['short']->id),
            ($short->status() >= 400 && $this->qty('qa-short', $this->sizes['short']->id) === '10') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-compete', $this->sizes['compete']->id, 100);
        $first = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Job A'),
        ], [
            'notes' => 'qa-compete-a',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-compete',
                'product_size_id' => $this->sizes['compete']->id,
                'sheet_quantity' => 80,
            ]],
        ]));
        $midCompete = $this->qty('qa-compete', $this->sizes['compete']->id);
        $second = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Job B'),
        ], [
            'notes' => 'qa-compete-b',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-compete',
                'product_size_id' => $this->sizes['compete']->id,
                'sheet_quantity' => 80,
            ]],
        ]));
        $this->record(
            'D7 two orders, one material',
            'Stock 100. Order A takes 80, order B takes 80',
            'Second order blocked, stock stays 20',
            'A '.$this->orderBrief($first).' stock→'.$midCompete.' | B '.$this->orderBrief($second).' stock→'.$this->qty('qa-compete', $this->sizes['compete']->id),
            ($first->status() === 201 && $midCompete === '20' && $second->status() >= 400
                && $this->qty('qa-compete', $this->sizes['compete']->id) === '20') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-race', $this->sizes['race']->id, 100);
        $raceA = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Race A'),
        ], [
            'notes' => 'qa-race-a',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-race',
                'product_size_id' => $this->sizes['race']->id,
                'sheet_quantity' => 60,
            ]],
        ]));
        $raceMid = $this->qty('qa-race', $this->sizes['race']->id);
        $raceB = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Race B'),
        ], [
            'notes' => 'qa-race-b',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-race',
                'product_size_id' => $this->sizes['race']->id,
                'sheet_quantity' => 60,
            ]],
        ]));
        $this->record(
            'D8 two orders locking the same stock',
            'Stock 100. Two confirmed orders each ask for 60 of qa-race.',
            'First order takes 60 (stock 40). Second order is 422 and stock stays 40.',
            'A '.$this->orderBrief($raceA).' stock→'.$raceMid.' | B '.$this->orderBrief($raceB).' stock→'.$this->qty('qa-race', $this->sizes['race']->id)
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-race', $this->sizes['race']->id)),
            ($raceA->status() === 201 && $raceMid === '40' && $raceB->status() === 422
                && $this->qty('qa-race', $this->sizes['race']->id) === '40') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-bundle', $this->sizes['a3']->id, 100);
        $this->seedCompany('qa-bundle', $this->sizes['a5']->id, 200);
        $bundle = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'One A3'),
        ], [
            'notes' => 'qa-bundle',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-bundle',
                'product_size_id' => $this->sizes['a3']->id,
                'sheet_quantity' => 1,
            ]],
        ]));
        $this->record(
            'D9 unit conversion A3/A5',
            'count_from_a3 A3=4 A5=8, stock A3=100 A5=200, consume 1 A3. Comment in code says A3-=1 and A5-=2',
            'Only A3 changes: A3 99, A5 stays 200',
            $this->orderBrief($bundle).' | A3 100→'.$this->qty('qa-bundle', $this->sizes['a3']->id).' | A5 200→'.$this->qty('qa-bundle', $this->sizes['a5']->id),
            ($this->qty('qa-bundle', $this->sizes['a3']->id) === '99' && $this->qty('qa-bundle', $this->sizes['a5']->id) === '200') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-round', $this->sizes['small']->id, 10);
        $this->seedCompany('qa-round', $this->sizes['large']->id, 10);
        $round = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'One small'),
        ], [
            'notes' => 'qa-round',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-round',
                'product_size_id' => $this->sizes['small']->id,
                'sheet_quantity' => 1,
            ]],
        ]));
        $this->record(
            'D9 rounding across sizes',
            'Small count_from_a3=3, large=4, both stock 10, consume 1 small',
            'Only the selected size changes, or the ratio is exact (large should not lose a full sheet for 1/3 of a parent)',
            $this->orderBrief($round).' | small 10→'.$this->qty('qa-round', $this->sizes['small']->id).' | large 10→'.$this->qty('qa-round', $this->sizes['large']->id),
            ($this->qty('qa-round', $this->sizes['small']->id) === '9' && $this->qty('qa-round', $this->sizes['large']->id) === '10') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-roll', $this->sizes['roll']->id, 100);
        $roll = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 30, 1, 'Vinyl meters'),
        ], [
            'notes' => 'qa-roll',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-roll',
                'product_size_id' => $this->sizes['roll']->id,
                'sheet_quantity' => 30,
            ]],
        ]));
        $rollSize = ProductSize::find($this->sizes['roll']->id);
        $this->record(
            'D9 roll vs meters',
            'Size deduct_from_roll=true, length_m=50, stock quantity 100, consume 30',
            'Roll meters are ignored. Sheet quantity 100→70 and length_m stays 50.',
            $this->orderBrief($roll).' | quantity 100→'.$this->qty('qa-roll', $this->sizes['roll']->id)
                .' | length_m='.$rollSize->length_m.' deduct_from_roll='.($rollSize->deduct_from_roll ? 'true' : 'false'),
            ($roll->status() === 201 && $this->qty('qa-roll', $this->sizes['roll']->id) === '70' && (string) $rollSize->length_m === '50') ? 'Pass' : 'Fail'
        );

        $vinyl = ClientInventory::where('client_id', $this->contract->id)->where('item_name', 'Vinyl roll')->first();
        $vinylBefore = (int) $vinyl->quantity;
        $clientOrder = $this->postJson('/api/work-orders', $this->orderPayload($this->contract->id, [
            $this->section('طباعة', 6, 1, 'Cards'),
            $this->section('تغليف', 9, 1, 'Wrap'),
        ], [
            'notes' => 'qa-client-stock',
            'payment_type' => 'instant',
            'inventory_source' => 'client',
            'client_inventory_id' => $vinyl->id,
            'client_inventory_quantity' => 12,
            'client_inventory_unit' => 'meters',
        ]));
        $vinyl->refresh();
        $this->record(
            'D9 client material units',
            'Vinyl is 100 meters. Sections are 6 and 9. The operator enters 12 meters.',
            'Deduct 12 meters only. Sections are not summed. Vinyl 100→88.',
            $this->orderBrief($clientOrder).' | vinyl '.$vinylBefore.'→'.$vinyl->quantity
                .' | client_inventory_deducted='.($clientOrder->json('data.client_inventory_deducted') ?? 'null')
                .' | unit='.$vinyl->unit
                .' | '.$this->movementRowsFor('client_inventory', (int) $vinyl->id),
            ($clientOrder->status() === 201 && (int) $vinyl->quantity === 88
                && (int) $clientOrder->json('data.client_inventory_deducted') === 12) ? 'Pass' : 'Fail'
        );

        $ink = ClientInventory::where('client_id', $this->contract->id)->where('item_name', 'Offset ink Cyan')->first();
        $inkBefore = (int) $ink->quantity;
        $over = $this->postJson('/api/work-orders', $this->orderPayload($this->contract->id, [
            $this->section('طباعة', 25, 1, 'Ink job'),
        ], [
            'notes' => 'qa-ink-over',
            'payment_type' => 'instant',
            'inventory_source' => 'client',
            'client_inventory_id' => $ink->id,
            'client_inventory_quantity' => 25,
            'client_inventory_unit' => 'kg',
        ]));
        $ink->refresh();
        $this->record(
            'D6 insufficient client stock',
            'Ink quantity '.$inkBefore.', operator asks for 25 kg',
            'Blocked, ink stays '.$inkBefore,
            $this->orderBrief($over).' | ink '.$inkBefore.'→'.$ink->quantity,
            ($over->status() >= 400 && (int) $ink->quantity === $inkBefore) ? 'Pass' : 'Fail'
        );

        $victimBefore = 80;
        $victimItem = ClientInventory::create([
            'client_id' => $this->other->id,
            'item_name' => 'Other client paper',
            'quantity' => $victimBefore,
            'min_alert_quantity' => 10,
            'unit' => 'sheets',
        ]);
        $steal = $this->postJson('/api/work-orders', $this->orderPayload($this->contract->id, [
            $this->section('طباعة', 25, 1, 'Wrong client'),
        ], [
            'notes' => 'qa-cross-client',
            'payment_type' => 'instant',
            'inventory_source' => 'client',
            'client_inventory_id' => $victimItem->id,
            'client_inventory_quantity' => 5,
            'client_inventory_unit' => 'sheets',
        ]));
        $victimItem->refresh();
        $crossPut = $this->putJson('/api/clients/'.$this->contract->id.'/inventory/'.$victimItem->id, ['quantity' => 1]);
        $victimItem->refresh();
        $this->record(
            'D10 cross-client stock',
            'Contract client submits a work order using another client inventory id, then PUT that item through the contract client URL',
            'Both rejected. Other client paper stays 80',
            'order '.$this->orderBrief($steal).' | PUT HTTP '.$crossPut->status().' | other client qty='.$victimItem->quantity,
            ((int) $victimItem->quantity === $victimBefore && $steal->status() >= 400 && $crossPut->status() >= 400) ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-school', $this->sizes['school']->id, 80);
        $schoolBal = (string) Client::find($this->school->id)->balance;
        $schoolOrder = $this->postJson('/api/work-orders', $this->orderPayload($this->school->id, [
            $this->section('طباعة', 4, 5, 'School job'),
        ], [
            'notes' => 'qa-school',
            'status' => 'pending',
            'pending_reason' => 'needs_review',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-school',
                'product_size_id' => $this->sizes['school']->id,
                'sheet_quantity' => 30,
            ]],
        ]));
        $schoolId = (int) $schoolOrder->json('data.id');
        $afterSchoolCreate = $this->qty('qa-school', $this->sizes['school']->id);
        $balAfterCreate = (string) Client::find($this->school->id)->balance;
        $exec = $this->postJson('/api/work-orders/'.$schoolId.'/execute');
        $afterExec = $this->qty('qa-school', $this->sizes['school']->id);
        $balAfterExec = (string) Client::find($this->school->id)->balance;
        $execAgain = $this->postJson('/api/work-orders/'.$schoolId.'/execute');
        $schoolLogs = DB::table('client_balance_logs')->where('reference_id', $schoolId)->where('reason', 'work_order')->count();
        $this->record(
            'D1 pending vs deduction',
            'Pending work order. Stock 80, sheet_quantity 30, balance '.$schoolBal.', order total 20.',
            'Create stays pending and does not charge. Execute consumes stock once and charges 20 once. A second Execute does not charge again.',
            'create '.$this->orderBrief($schoolOrder).' stock 80→'.$afterSchoolCreate
                .' balance '.$schoolBal.'→'.$balAfterCreate
                .' | execute HTTP '.$exec->status().' status='.($exec->json('data.status') ?? '?').' stock→'.$afterExec.' balance→'.$balAfterExec
                .' | execute again HTTP '.$execAgain->status().' debits='.$schoolLogs,
            ($schoolOrder->json('data.status') === 'pending' && $afterSchoolCreate === '80'
                && abs((float) $balAfterCreate - (float) $schoolBal) < 0.001
                && $afterExec === '50' && abs((float) $balAfterExec - ((float) $schoolBal - 20)) < 0.001
                && $execAgain->status() === 422 && $schoolLogs === 1) ? 'Pass' : 'Fail'
        );

        $multi = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Two papers'),
        ], [
            'notes' => 'qa-multi-deduct',
            'inventory_deduction' => [
                'farkh_type' => 'qa-life',
                'product_size_id' => $this->sizes['life']->id,
                'sheet_quantity' => 1,
            ],
            'inventory_deductions' => [
                [
                    'farkh_type' => 'qa-adjust',
                    'product_size_id' => $this->sizes['adjust']->id,
                    'sheet_quantity' => 2,
                ],
                [
                    'farkh_type' => 'qa-floor',
                    'product_size_id' => $this->sizes['floor']->id,
                    'sheet_quantity' => 3,
                ],
            ],
        ]));
        $this->record(
            'D10 deduction audit trail',
            'Send inventory_deductions for two sizes, and a different inventory_deduction object',
            'Stored deduction lists every size taken, linked to the work order',
            'HTTP '.$multi->status().' stored='.json_encode($multi->json('data.inventory_deduction'))
                .' | qa-adjust='.$this->qty('qa-adjust', $this->sizes['adjust']->id)
                .' qa-floor='.$this->qty('qa-floor', $this->sizes['floor']->id)
                .' qa-life='.$this->qty('qa-life', $this->sizes['life']->id),
            ($multi->status() === 201
                && count($multi->json('data.inventory_deduction') ?? []) === 2
                && $this->qty('qa-adjust', $this->sizes['adjust']->id) === '113'
                && $this->qty('qa-floor', $this->sizes['floor']->id) === '2'
                && $this->qty('qa-life', $this->sizes['life']->id) === '895') ? 'Pass' : 'Fail'
        );

        $this->seedCompany('qa-edit', $this->sizes['edit']->id, 500);
        $started = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 1, 'Already running'),
        ], [
            'notes' => 'qa-after-start',
            'inventory_deductions' => [[
                'farkh_type' => 'qa-edit',
                'product_size_id' => $this->sizes['edit']->id,
                'sheet_quantity' => 20,
            ]],
        ]));
        $startedId = (int) $started->json('data.id');
        $this->postJson('/api/work-orders/'.$startedId.'/start');
        $beforeLocked = $this->qty('qa-edit', $this->sizes['edit']->id);
        $editLocked = $this->putJson('/api/work-orders/'.$startedId, [
            'inventory_deductions' => [[
                'farkh_type' => 'qa-edit',
                'product_size_id' => $this->sizes['edit']->id,
                'sheet_quantity' => 30,
            ]],
        ]);
        $deleteLocked = $this->deleteJson('/api/work-orders/'.$startedId);
        $cancelLocked = $this->putJson('/api/work-orders/'.$startedId, [
            'status' => 'cancelled',
            'reason' => 'إيقاف بعد بدء الإنتاج',
        ]);
        $afterLocked = $this->qty('qa-edit', $this->sizes['edit']->id);
        $this->record(
            'D4 cancel and edit after production starts',
            'Confirm an order for 20 sheets, start it, then edit the deduction, delete it, and cancel it with a manager reason',
            'Edit and delete are 422. Cancel is allowed and does not return the 20 sheets. Stock stays 480.',
            'create '.$this->orderBrief($started)
                .' | edit HTTP '.$editLocked->status().' '.($editLocked->json('message') ?? '')
                .' | delete HTTP '.$deleteLocked->status().' '.($deleteLocked->json('message') ?? '')
                .' | cancel HTTP '.$cancelLocked->status().' status='.($cancelLocked->json('data.status') ?? '?')
                .' | stock '.$beforeLocked.'→'.$afterLocked
                .' | '.$this->movementRowsFor('company_sheet', $this->companyStockId('qa-edit', $this->sizes['edit']->id)),
            ($started->status() === 201 && $beforeLocked === '480'
                && $editLocked->status() === 422 && $deleteLocked->status() === 422
                && $cancelLocked->status() === 200 && $cancelLocked->json('data.status') === 'cancelled'
                && $afterLocked === '480') ? 'Pass' : 'Fail'
        );
    }

    private function scenarioLegacy(): void
    {
        $this->seedCompany('qa-legacy', $this->sizes['school']->id, 100);
        $plan = [[
            'stock_type' => 'company_sheet',
            'farkh_type' => 'qa-legacy',
            'product_size_id' => $this->sizes['school']->id,
            'quantity' => 30,
            'store_type' => 'company',
            'client_id' => 0,
        ]];
        $pending = WorkOrder::create([
            'invoice_number' => 'WO-2026-9001',
            'client_id' => $this->school->id,
            'created_by' => $this->user->id,
            'sections' => [$this->section('طباعة', 1, 1, 'Legacy school')],
            'inventory_deduction' => $plan,
            'total' => 1,
            'status' => 'pending',
            'execution_status' => 'not_started',
            'stock_consumed_legacy' => false,
        ]);
        $confirmed = WorkOrder::create([
            'invoice_number' => 'WO-2026-9002',
            'client_id' => $this->normal->id,
            'created_by' => $this->user->id,
            'sections' => [$this->section('طباعة', 1, 1, 'Legacy confirmed')],
            'inventory_deduction' => $plan,
            'total' => 1,
            'status' => 'confirmed',
            'execution_status' => 'not_started',
            'stock_consumed_legacy' => false,
        ]);

        $before = now()->addMinute()->format('Y-m-d H:i:s');
        $this->artisan('stock:mark-legacy-consumed', ['--before' => $before])
            ->expectsOutputToContain('Dry run. No rows were changed.')
            ->expectsOutputToContain('Affected orders: 2')
            ->expectsOutputToContain('Pending school orders: 1')
            ->assertExitCode(0);
        $this->artisan('stock:mark-legacy-consumed', ['--apply' => true, '--before' => $before])
            ->expectsOutputToContain('Flagged 2 order(s)')
            ->assertExitCode(0);

        $exec = $this->postJson('/api/work-orders/'.$pending->id.'/execute');
        $edit = $this->putJson('/api/work-orders/'.$confirmed->id, [
            'inventory_deductions' => [[
                'farkh_type' => 'qa-legacy',
                'product_size_id' => $this->sizes['school']->id,
                'sheet_quantity' => 10,
            ]],
        ]);
        $delete = $this->deleteJson('/api/work-orders/'.$confirmed->id);
        DB::table('clients')->where('id', $this->normal->id)->update(['balance' => 100]);
        DB::table('client_balance_logs')->insert([
            'client_id' => $this->normal->id,
            'amount_delta' => -20,
            'balance_after' => 100,
            'reason' => 'work_order',
            'reference_type' => 'work_order',
            'reference_id' => $confirmed->id,
            'notes' => 'legacy debit',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $cancelBare = $this->putJson('/api/work-orders/'.$confirmed->id, ['status' => 'cancelled']);
        $cancel = $this->putJson('/api/work-orders/'.$confirmed->id, [
            'status' => 'cancelled',
            'reason' => 'تسوية يدوية لاحقاً',
        ]);
        $moves = $this->movementRowsFor('company_sheet', $this->companyStockId('qa-legacy', $this->sizes['school']->id));
        $legacyBalance = (string) Client::find($this->normal->id)->balance;
        $legacyReversals = DB::table('client_balance_logs')->where('reference_id', $confirmed->id)->where('reason', 'work_order_reversal')->count();
        $this->record(
            'Legacy pending school and legacy cancel/edit/delete',
            'Flag two pre-ledger orders, execute the pending school order, then edit, delete, and cancel the confirmed one',
            'Execute skips the 30 sheets (stock stays 100). Edit and delete are 422. Cancel without a reason is 422. Cancel with a reason does not return stock or the 20 balance debit.',
            'flagged pending='.(int) $pending->fresh()->stock_consumed_legacy
                .' confirmed='.(int) $confirmed->fresh()->stock_consumed_legacy
                .' | execute '.$this->orderBrief($exec).' stock='.$this->qty('qa-legacy', $this->sizes['school']->id)
                .' | edit HTTP '.$edit->status().' '.($edit->json('message') ?? '')
                .' | delete HTTP '.$delete->status().' exists='.(WorkOrder::find($confirmed->id) ? 'yes' : 'no')
                .' | cancel bare HTTP '.$cancelBare->status()
                .' | cancel HTTP '.$cancel->status().' status='.($cancel->json('data.status') ?? '?')
                .' | balance='.$legacyBalance.' reversals='.$legacyReversals
                .' | movements '.$moves,
            ($exec->status() === 200 && $exec->json('data.status') === 'confirmed'
                && $this->qty('qa-legacy', $this->sizes['school']->id) === '100'
                && $edit->status() === 422 && $delete->status() === 422
                && WorkOrder::find($confirmed->id)
                && $cancelBare->status() === 422
                && $cancel->status() === 200 && $cancel->json('data.status') === 'cancelled'
                && abs((float) $legacyBalance - 100) < 0.001 && $legacyReversals === 0
                && ! str_contains($moves, 'OUT ') && ! str_contains($moves, 'RETURN ')) ? 'Pass' : 'Fail'
        );
    }

    private function scenarioBalance(): void
    {
        DB::table('clients')->where('id', $this->normal->id)->update(['balance' => 700]);
        $this->seedCompany('qa-money', $this->sizes['manual']->id, 50);
        $moneyPlan = [[
            'farkh_type' => 'qa-money',
            'product_size_id' => $this->sizes['manual']->id,
            'sheet_quantity' => 1,
        ]];
        $created = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 2, 10, 'Balance job'),
        ], [
            'notes' => 'qa-balance-cancel',
            'inventory_deductions' => $moneyPlan,
        ]));
        $id = (int) $created->json('data.id');
        $afterCreate = (string) Client::find($this->normal->id)->balance;
        $stockAfterCreate = $this->qty('qa-money', $this->sizes['manual']->id);
        $this->putJson('/api/work-orders/'.$id, ['status' => 'cancelled', 'reason' => 'إلغاء قبل الإنتاج']);
        $afterCancel = (string) Client::find($this->normal->id)->balance;
        $this->putJson('/api/work-orders/'.$id, ['status' => 'cancelled', 'reason' => 'إلغاء مرة ثانية']);
        $afterSecondCancel = (string) Client::find($this->normal->id)->balance;
        $logs = DB::table('client_balance_logs')->where('reference_id', $id)->orderBy('id')->get(['id', 'amount_delta', 'balance_after', 'reason', 'reverses_log_id']);
        $logText = $logs->map(fn ($row) => $row->amount_delta.' after '.$row->balance_after.' '.$row->reason.' reverses='.($row->reverses_log_id ?? 'null'))->implode(' ; ');

        $deleted = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 1, 10, 'Balance delete'),
        ], [
            'notes' => 'qa-balance-delete',
            'inventory_deductions' => $moneyPlan,
        ]));
        $deleteId = (int) $deleted->json('data.id');
        $beforeDelete = (string) Client::find($this->normal->id)->balance;
        $this->deleteJson('/api/work-orders/'.$deleteId);
        $afterDelete = (string) Client::find($this->normal->id)->balance;
        $deleteLogs = DB::table('client_balance_logs')->where('reference_id', $deleteId)->orderBy('id')->get(['amount_delta', 'balance_after', 'reason', 'reverses_log_id']);
        $deleteLogText = $deleteLogs->map(fn ($row) => $row->amount_delta.' after '.$row->balance_after.' '.$row->reason)->implode(' ; ');

        DB::table('clients')->where('id', $this->normal->id)->update(['balance' => 400]);
        $edited = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 2, 10, 'Balance edit'),
        ], [
            'notes' => 'qa-balance-edit',
            'inventory_deductions' => $moneyPlan,
        ]));
        $editId = (int) $edited->json('data.id');
        $afterEditCreate = (string) Client::find($this->normal->id)->balance;
        $this->putJson('/api/work-orders/'.$editId, [
            'sections' => [$this->section('طباعة', 3, 10, 'Balance edit')],
        ]);
        $afterEdit = (string) Client::find($this->normal->id)->balance;
        $this->putJson('/api/work-orders/'.$editId, ['status' => 'cancelled', 'reason' => 'إلغاء بعد تعديل الإجمالي']);
        $afterEditCancel = (string) Client::find($this->normal->id)->balance;
        $editLogs = DB::table('client_balance_logs')->where('reference_id', $editId)->orderBy('id')->get(['amount_delta', 'reason', 'reverses_log_id']);

        DB::table('clients')->where('id', $this->normal->id)->update(['balance' => 200]);
        $started = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 2, 10, 'Balance started'),
        ], [
            'notes' => 'qa-balance-started',
            'inventory_deductions' => $moneyPlan,
        ]));
        $startedId = (int) $started->json('data.id');
        $this->postJson('/api/work-orders/'.$startedId.'/start');
        $blockedEdit = $this->putJson('/api/work-orders/'.$startedId, [
            'sections' => [$this->section('طباعة', 4, 10, 'Balance started')],
        ]);
        $afterBlocked = (string) Client::find($this->normal->id)->balance;
        $credit = $this->postJson('/api/work-orders/'.$startedId.'/balance-credit', [
            'amount' => 20,
            'reason' => 'تسوية بعد بدء الإنتاج',
        ]);
        $afterCredit = (string) Client::find($this->normal->id)->balance;
        $creditAgain = $this->postJson('/api/work-orders/'.$startedId.'/balance-credit', [
            'amount' => 20,
            'reason' => 'محاولة ثانية',
        ]);
        $employee = User::create([
            'name' => 'QA Employee',
            'email' => 'qa-employee@example.test',
            'password' => bcrypt('secret-secret'),
            'role' => 'employee',
        ]);
        $this->actingAs($employee, 'sanctum');
        $employeeCredit = $this->postJson('/api/work-orders/'.$startedId.'/balance-credit', [
            'amount' => 1,
            'reason' => 'موظف',
        ]);
        $this->actingAs($this->user, 'sanctum');
        $afterEmployee = (string) Client::find($this->normal->id)->balance;

        DB::table('clients')->where('id', $this->contract->id)->update(['balance' => 5]);
        $shortContract = $this->postJson('/api/work-orders', $this->orderPayload($this->contract->id, [
            $this->section('طباعة', 2, 10, 'Short contract'),
        ], [
            'notes' => 'qa-short-contract',
            'payment_type' => 'from_balance',
        ]));
        $contractBal = (string) Client::find($this->contract->id)->balance;
        DB::table('clients')->where('id', $this->normal->id)->update(['balance' => 5]);
        $shortNormal = $this->postJson('/api/work-orders', $this->orderPayload($this->normal->id, [
            $this->section('طباعة', 2, 10, 'Short normal'),
        ], ['notes' => 'qa-short-normal']));
        $normalBal = (string) Client::find($this->normal->id)->balance;

        $reversal = $logs->firstWhere('reason', 'work_order_reversal');
        $debit = $logs->firstWhere('reason', 'work_order');
        $editReversal = $editLogs->firstWhere('reason', 'work_order_reversal');
        $pass = $created->status() === 201
            && abs((float) $afterCreate - 680) < 0.001
            && $stockAfterCreate === '49'
            && abs((float) $afterCancel - 700) < 0.001
            && abs((float) $afterSecondCancel - 700) < 0.001
            && $logs->count() === 2
            && $reversal && $debit && (int) $reversal->reverses_log_id === (int) $debit->id
            && abs((float) $beforeDelete - 690) < 0.001
            && abs((float) $afterDelete - 700) < 0.001
            && $deleteLogs->count() === 2
            && abs((float) $afterEditCreate - 380) < 0.001
            && abs((float) $afterEdit - 370) < 0.001
            && abs((float) $afterEditCancel - 400) < 0.001
            && $editReversal && (float) $editReversal->amount_delta === 30.0
            && $blockedEdit->status() === 422
            && abs((float) $afterBlocked - 180) < 0.001
            && $credit->status() === 200
            && abs((float) $afterCredit - 200) < 0.001
            && $creditAgain->status() === 422
            && $employeeCredit->status() === 403
            && abs((float) $afterEmployee - 200) < 0.001
            && $shortContract->json('data.status') === 'confirmed'
            && abs((float) $contractBal - (-15)) < 0.001
            && $shortNormal->json('data.status') === 'confirmed'
            && abs((float) $normalBal - (-15)) < 0.001;

        $this->record(
            'Client balance reversal',
            'Cancel and delete before production, a second cancel, a total edit, a credit after start, and a short balance.',
            '700→680→700 on cancel, and a second cancel stays 700 with one reversal. Delete 690→700. Edit 400→380→370 then cancel returns 400. After start the total edit is 422 and balance stays 180 until a manager credits 20. A contract order of 20 against balance 5 is confirmed and the balance becomes -15, the same as a normal order.',
            'cancel 700→'.$afterCreate.'→'.$afterCancel.' second='.$afterSecondCancel.' logs ['.$logText.'] stock='.$stockAfterCreate
                .' | delete '.$beforeDelete.'→'.$afterDelete.' ['.$deleteLogText.']'
                .' | edit '.$afterEditCreate.'→'.$afterEdit.'→'.$afterEditCancel
                .' | started edit HTTP '.$blockedEdit->status().' balance='.$afterBlocked
                .' credit HTTP '.$credit->status().'→'.$afterCredit.' again HTTP '.$creditAgain->status()
                .' employee HTTP '.$employeeCredit->status().' balance='.$afterEmployee
                .' | contract HTTP '.$shortContract->status().' status='.($shortContract->json('data.status') ?? '?').' balance='.$contractBal
                .' | normal HTTP '.$shortNormal->status().' status='.($shortNormal->json('data.status') ?? '?').' balance='.$normalBal,
            $pass ? 'Pass' : 'Fail'
        );
    }

    private function scenarioOpeningBalances(): void
    {
        $negativeId = DB::table('client_inventory')->insertGetId([
            'client_id' => $this->contract->id,
            'item_name' => 'Negative legacy ink',
            'quantity' => -3,
            'min_alert_quantity' => 0,
            'unit' => 'kg',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $positiveId = DB::table('client_inventory')->insertGetId([
            'client_id' => $this->contract->id,
            'item_name' => 'Opening vinyl snapshot',
            'quantity' => 8,
            'min_alert_quantity' => 0,
            'unit' => 'meters',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->artisan('stock:opening-balances')
            ->expectsOutputToContain('Dry run. No rows were written.')
            ->expectsOutputToContain('Negative legacy ink')
            ->assertExitCode(0);
        $this->artisan('stock:opening-balances', ['--apply' => true])
            ->expectsOutputToContain('Apply mode')
            ->assertExitCode(0);

        $opening = DB::table('stock_movements')
            ->where('stock_type', 'client_inventory')
            ->where('stock_id', $positiveId)
            ->first();
        $negativeMoves = DB::table('stock_movements')
            ->where('stock_type', 'client_inventory')
            ->where('stock_id', $negativeId)
            ->count();
        $positiveQty = (int) DB::table('client_inventory')->where('id', $positiveId)->value('quantity');
        $negativeQty = (int) DB::table('client_inventory')->where('id', $negativeId)->value('quantity');

        $this->record(
            'Opening balance snapshot',
            'Dry-run then apply opening ADJUST rows. One positive client row and one negative row have no ledger yet.',
            'Positive 8 gets ADJUST 0→8 and stays 8. Negative -3 is listed and not written.',
            'opening '.($opening->type ?? 'none').' '.($opening->quantity_before ?? '?').'→'.($opening->quantity_after ?? '?')
                .' qty='.($opening->quantity ?? '?').' reason='.($opening->reason ?? '')
                .' | stored quantity='.$positiveQty
                .' | negative qty='.$negativeQty.' movements='.$negativeMoves,
            ($opening && $opening->type === 'ADJUST' && (int) $opening->quantity_before === 0
                && (int) $opening->quantity_after === 8 && (int) $opening->quantity === 8
                && $positiveQty === 8 && $negativeQty === -3 && $negativeMoves === 0) ? 'Pass' : 'Fail'
        );
    }

    private function bootThrowawayDatabase(): void
    {
        foreach ([
            'DB_CONNECTION' => 'mysql',
            'DB_HOST' => '127.0.0.1',
            'DB_PORT' => '3306',
            'DB_DATABASE' => self::QA_DATABASE,
            'DB_USERNAME' => 'root',
            'DB_PASSWORD' => '',
        ] as $key => $value) {
            putenv($key.'='.$value);
            $_ENV[$key] = $value;
            $_SERVER[$key] = $value;
        }
        putenv('DATABASE_URL');
        unset($_ENV['DATABASE_URL'], $_SERVER['DATABASE_URL']);

        $pdo = $this->serverPdo();
        $pdo->exec('DROP DATABASE IF EXISTS `'.self::QA_DATABASE.'`');
        $pdo->exec('CREATE DATABASE `'.self::QA_DATABASE.'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    }

    private function serverPdo(): PDO
    {
        return new PDO('mysql:host=127.0.0.1;port=3306', 'root', '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
    }

    private function bootSchema(): void
    {
        Schema::create('users', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('email', 191)->unique();
            $table->string('password');
            $table->string('role')->default('employee');
            $table->rememberToken();
            $table->timestamps();
        });
        Schema::create('user_permissions', function ($table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('permission');
            $table->timestamps();
        });
        Schema::create('clients', function ($table) {
            $table->id();
            $table->string('code', 64)->nullable();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->string('mobile')->nullable();
            $table->string('telegram_chat_id')->nullable();
            $table->string('telegram_notify_mode')->nullable();
            $table->string('company')->nullable();
            $table->string('address')->nullable();
            $table->string('client_type', 32)->nullable();
            $table->string('commerce_type', 16)->default('individual');
            $table->boolean('has_contract')->default(false);
            $table->decimal('balance', 18, 2)->nullable();
            $table->decimal('balance_credit_limit', 15, 2)->default(0);
            $table->timestamps();
        });
        Schema::create('client_balance_logs', function ($table) {
            $table->id();
            $table->unsignedBigInteger('client_id');
            $table->decimal('amount_delta', 15, 2);
            $table->decimal('balance_after', 15, 2);
            $table->string('reason', 100);
            $table->string('reference_type', 50)->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->unsignedBigInteger('reverses_log_id')->nullable()->unique();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
        });
        Schema::create('client_inventory', function ($table) {
            $table->id();
            $table->unsignedBigInteger('client_id');
            $table->string('item_name');
            $table->string('item_type')->nullable();
            $table->integer('quantity')->default(0);
            $table->integer('min_alert_quantity')->default(50);
            $table->string('unit')->default('ورقة');
            $table->text('notes')->nullable();
            $table->timestamps();
        });
        Schema::create('product_materials', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('material_type', 50)->nullable();
            $table->json('selected_sizes')->nullable();
            $table->json('print_types')->nullable();
            $table->json('colors')->nullable();
            $table->boolean('double_face')->default(false);
            $table->json('extra_options')->nullable();
            $table->decimal('price', 10, 2)->default(0);
            $table->integer('weight_grams')->nullable();
            $table->timestamps();
        });
        Schema::create('product_sizes', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('farkh_type', 50)->nullable();
            $table->string('count_from_a3', 20)->nullable();
            $table->string('length_m', 20)->nullable();
            $table->string('width_m', 20)->nullable();
            $table->unsignedInteger('sort_order')->nullable();
            $table->boolean('deduct_from_roll')->default(false);
            $table->decimal('price', 10, 2)->default(0);
            $table->timestamps();
        });
        Schema::create('store_contents', function ($table) {
            $table->id();
            $table->string('store_type', 20)->default('company');
            $table->unsignedBigInteger('client_id')->default(0);
            $table->string('farkh_type', 50);
            $table->unsignedBigInteger('product_size_id');
            $table->unsignedInteger('quantity')->default(0);
            $table->unsignedInteger('min_alert_quantity')->default(0);
            $table->timestamps();
            $table->unique(['farkh_type', 'product_size_id', 'store_type', 'client_id'], 'store_contents_qa_unique');
        });
        Schema::create('work_orders', function ($table) {
            $table->id();
            $table->string('invoice_number', 64)->unique();
            $table->string('barcode_value', 32)->nullable()->unique();
            $table->string('execution_barcode_start', 64)->nullable();
            $table->string('execution_barcode_done', 64)->nullable();
            $table->unsignedBigInteger('client_id');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->date('delivery_date')->nullable();
            $table->unsignedSmallInteger('delivery_after_minutes')->nullable();
            $table->text('notes')->nullable();
            $table->string('pdf_file_path')->nullable();
            $table->boolean('without_files')->default(false);
            $table->string('print_option', 32)->nullable();
            $table->string('service_option', 32)->nullable();
            $table->json('sections');
            $table->json('inventory_deduction')->nullable();
            $table->unsignedInteger('page_count')->nullable();
            $table->timestamp('stock_consumed_at')->nullable();
            $table->boolean('stock_consumed_legacy')->default(false);
            $table->decimal('total', 15, 2)->default(0);
            $table->string('price_profile', 64)->nullable();
            $table->string('status', 32)->default('draft');
            $table->string('pending_reason', 32)->nullable();
            $table->text('pending_note')->nullable();
            $table->unsignedBigInteger('assigned_to')->nullable();
            $table->timestamp('pending_since')->nullable();
            $table->json('steps_progress')->nullable();
            $table->string('execution_status', 32)->nullable();
            $table->json('telegram_notified_stages')->nullable();
            $table->timestamp('execution_started_at')->nullable();
            $table->json('ready_product_ids')->nullable();
            $table->json('ready_product_items')->nullable();
            $table->json('product_slot_reservations')->nullable();
            $table->boolean('items_initialized')->default(false);
            $table->string('payment_type', 32)->nullable();
            $table->string('inventory_source', 32)->nullable();
            $table->unsignedBigInteger('client_inventory_id')->nullable();
            $table->integer('client_inventory_deducted')->nullable();
            $table->unsignedBigInteger('main_stand_cell_id')->nullable();
            $table->timestamps();
        });
        Schema::create('order_actions', function ($table) {
            $table->id();
            $table->unsignedBigInteger('work_order_id');
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('action', 32);
            $table->text('note')->nullable();
            $table->json('meta')->nullable();
            $table->timestamps();
        });
        Schema::create('machines', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('step_type')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('printer_group_id')->nullable();
            $table->timestamps();
        });
        Schema::create('work_order_items', function ($table) {
            $table->id();
            $table->unsignedBigInteger('work_order_id');
            $table->unsignedBigInteger('machine_id')->nullable();
            $table->unsignedBigInteger('printer_group_id')->nullable();
            $table->string('item_name');
            $table->integer('quantity')->default(1);
            $table->json('process_steps')->nullable();
            $table->string('item_status')->default('pending');
            $table->unsignedBigInteger('machine_slot_id')->nullable();
            $table->string('machine_slot_label')->nullable();
            $table->integer('sort_order')->default(0);
            $table->boolean('is_collector')->default(false);
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->string('barcode_start')->nullable();
            $table->string('barcode_done')->nullable();
            $table->unsignedBigInteger('stand_id')->nullable();
            $table->unsignedBigInteger('cell_id')->nullable();
            $table->unsignedBigInteger('unlocked_by_item_id')->nullable();
            $table->timestamps();
        });
        Schema::create('work_order_production_steps', function ($table) {
            $table->id();
            $table->unsignedBigInteger('work_order_id');
            $table->string('step_name');
            $table->unsignedSmallInteger('step_order');
            $table->string('status', 32)->default('pending');
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });
        Schema::create('machine_inventory_slots', function ($table) {
            $table->id();
            $table->unsignedBigInteger('machine_id');
            $table->string('slot_label');
            $table->boolean('is_reserved')->default(false);
            $table->unsignedBigInteger('work_order_id')->nullable();
            $table->unsignedBigInteger('work_order_item_id')->nullable();
            $table->string('work_order_number')->nullable();
            $table->timestamp('reserved_at')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->timestamps();
        });
        Schema::create('main_inventory_slots', function ($table) {
            $table->id();
            $table->string('slot_label');
            $table->boolean('is_reserved')->default(false);
            $table->unsignedBigInteger('work_order_id')->nullable();
            $table->string('work_order_number')->nullable();
            $table->timestamp('reserved_at')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->timestamps();
        });
        Schema::create('stock_movements', function ($table) {
            $table->id();
            $table->string('stock_type', 32);
            $table->unsignedBigInteger('stock_id');
            $table->string('type', 16);
            $table->unsignedInteger('quantity');
            $table->integer('quantity_before');
            $table->integer('quantity_after');
            $table->unsignedBigInteger('work_order_id')->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('reason', 500);
            $table->timestamp('created_at')->useCurrent();
            $table->index(['stock_type', 'stock_id']);
        });
        Schema::create('work_order_stock_lines', function ($table) {
            $table->id();
            $table->unsignedBigInteger('work_order_id');
            $table->string('stock_type', 32);
            $table->unsignedBigInteger('stock_id');
            $table->unsignedInteger('quantity');
            $table->timestamp('returned_at')->nullable();
            $table->timestamps();
        });
    }

    private function seedActors(): void
    {
        $this->user = User::create([
            'name' => 'QA Printer',
            'email' => 'qa-printer@example.test',
            'password' => bcrypt('secret-secret'),
            'role' => 'admin',
        ]);

        $this->normal = Client::create([
            'code' => 'QA-N',
            'name' => 'QA Normal Client',
            'commerce_type' => 'individual',
            'balance' => 500,
        ]);
        $this->school = Client::create([
            'code' => 'QA-S',
            'name' => 'QA School',
            'commerce_type' => 'individual',
            'balance' => 500,
        ]);
        $this->contract = Client::create([
            'code' => 'QA-C',
            'name' => 'QA Contract',
            'commerce_type' => 'press',
            'balance' => 500,
            'balance_credit_limit' => 500,
        ]);
        $this->other = Client::create([
            'code' => 'QA-O',
            'name' => 'QA Other Client',
            'commerce_type' => 'press',
            'balance' => 500,
            'balance_credit_limit' => 500,
        ]);

        $defs = [
            'floor' => ['Floor size', 'qa-floor', '0', false, null],
            'adjust' => ['Adjust size', 'qa-adjust', '0', false, null],
            'manual' => ['Manual size', 'qa-manual', '0', false, null],
            'life' => ['Life size', 'qa-life', '0', false, null],
            'edit' => ['Edit size', 'qa-edit', '0', false, null],
            'short' => ['Short size', 'qa-short', '0', false, null],
            'compete' => ['Compete size', 'qa-compete', '0', false, null],
            'race' => ['Race size', 'qa-race', '0', false, null],
            'a3' => ['A3', 'qa-bundle', '4', false, null],
            'a5' => ['A5', 'qa-bundle', '8', false, null],
            'small' => ['Small', 'qa-round', '3', false, null],
            'large' => ['Large', 'qa-round', '4', false, null],
            'roll' => ['Vinyl roll size', 'qa-roll', '0', true, '50'],
            'school' => ['School size', 'qa-school', '0', false, null],
        ];
        foreach ($defs as $key => [$name, $farkh, $count, $roll, $length]) {
            $this->sizes[$key] = ProductSize::create([
                'name' => $name,
                'farkh_type' => $farkh,
                'count_from_a3' => $count,
                'deduct_from_roll' => $roll,
                'length_m' => $length,
                'price' => 0,
            ]);
        }
    }

    private function seedCompany(string $farkh, int $sizeId, int $quantity): void
    {
        StoreContent::updateOrCreate(
            [
                'farkh_type' => $farkh,
                'product_size_id' => $sizeId,
                'store_type' => 'company',
                'client_id' => 0,
            ],
            ['quantity' => $quantity]
        );
    }

    private function qty(string $farkh, int $sizeId): string
    {
        $row = StoreContent::where('farkh_type', $farkh)
            ->where('product_size_id', $sizeId)
            ->where('store_type', 'company')
            ->where('client_id', 0)
            ->first();

        return $row ? (string) $row->quantity : 'NO ROW';
    }

    /**
     * @param  array<int, array<string, mixed>>  $sections
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function orderPayload(int $clientId, array $sections, array $extra = []): array
    {
        return array_merge([
            'client_id' => $clientId,
            'sections' => $sections,
            'without_files' => true,
        ], $extra);
    }

    /**
     * @return array<string, mixed>
     */
    private function section(string $title, int $quantity, float $unitPrice, ?string $label = null): array
    {
        return [
            'sectionTitle' => $title,
            'parts' => [[
                'label' => $label ?? $title,
                'quantity' => $quantity,
                'unitPrice' => $unitPrice,
                'total' => round($quantity * $unitPrice, 2),
            ]],
        ];
    }

    private function orderBrief(\Illuminate\Testing\TestResponse $response): string
    {
        return 'HTTP '.$response->status()
            .' id='.($response->json('data.id') ?? 'null')
            .' status='.($response->json('data.status') ?? 'null')
            .' '.($response->json('message') ?? '');
    }

    private function movementTableExists(): bool
    {
        foreach (['stock_movements', 'inventory_movements', 'store_content_movements', 'material_stock_movements'] as $table) {
            if (Schema::hasTable($table)) {
                return true;
            }
        }

        return false;
    }

    private function companyStockId(string $farkh, int $sizeId): int
    {
        return (int) StoreContent::where('farkh_type', $farkh)
            ->where('product_size_id', $sizeId)
            ->where('store_type', 'company')
            ->where('client_id', 0)
            ->value('id');
    }

    private function movementRowsFor(string $stockType, int $stockId): string
    {
        if (! Schema::hasTable('stock_movements')) {
            return 'no stock-movement table';
        }

        $query = DB::table('stock_movements')->orderBy('id');
        if ($stockId > 0) {
            $query->where('stock_type', $stockType)->where('stock_id', $stockId);
        }
        $rows = $query->get(['type', 'quantity', 'quantity_before', 'quantity_after', 'work_order_id', 'user_id', 'reason']);
        if ($rows->isEmpty()) {
            return '0 movements';
        }

        return $rows->map(function ($row) {
            return $row->type.' '.$row->quantity_before.'→'.$row->quantity_after
                .' qty='.$row->quantity
                .' wo='.($row->work_order_id ?? 'null')
                .' user='.($row->user_id ?? 'null')
                .' reason='.$row->reason;
        })->implode(' ; ');
    }

    /**
     * Same statements as WorkOrderController::deductSingleStoreRow, overlapped on two connections.
     */
    private function reproduceUnlockedReadModifyWrite(int $rowId, int $take): string
    {
        $dsn = 'mysql:host=127.0.0.1;port=3306;dbname='.self::QA_DATABASE.';charset=utf8mb4';
        $a = new PDO($dsn, 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $b = new PDO($dsn, 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $a->beginTransaction();
        $b->beginTransaction();
        $q1 = (int) $a->query('SELECT quantity FROM store_contents WHERE id='.(int) $rowId)->fetchColumn();
        $q2 = (int) $b->query('SELECT quantity FROM store_contents WHERE id='.(int) $rowId)->fetchColumn();
        $a->exec('UPDATE store_contents SET quantity='.max(0, $q1 - $take).' WHERE id='.(int) $rowId);
        $a->commit();
        $b->exec('UPDATE store_contents SET quantity='.max(0, $q2 - $take).' WHERE id='.(int) $rowId);
        $b->commit();
        $final = (int) DB::table('store_contents')->where('id', $rowId)->value('quantity');

        return "read {$q1} and {$q2}, each subtract {$take}, final={$final}";
    }

    private function record(string $scenario, string $steps, string $expected, string $actual, string $status): void
    {
        $this->rows[] = [
            'scenario' => $scenario,
            'steps' => $steps,
            'expected' => $expected,
            'actual' => $actual,
            'status' => $status,
        ];
        fwrite(STDERR, sprintf("[%s] %s\n  actual: %s\n", $status, $scenario, $actual));
    }

    private function markdownTable(): string
    {
        $lines = [
            '| Scenario | Steps | Expected | Actual | Status |',
            '| --- | --- | --- | --- | --- |',
        ];
        foreach ($this->rows as $row) {
            $lines[] = '| '.implode(' | ', array_map(fn ($v) => str_replace('|', '/', $v), [
                $row['scenario'],
                $row['steps'],
                $row['expected'],
                $row['actual'],
                $row['status'],
            ])).' |';
        }

        return implode("\n", $lines);
    }
}
