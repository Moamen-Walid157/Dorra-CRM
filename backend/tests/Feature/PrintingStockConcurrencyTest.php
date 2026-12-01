<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\TestCase as Base;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PDO;
use Tests\CreatesApplication;

/**
 * Two or more OS processes compete for one stock row on MySQL.
 * The database is created for this test and dropped afterwards.
 */
class PrintingStockConcurrencyTest extends Base
{
    use CreatesApplication;

    private const QA_DATABASE = 'dorra_stock_race';

    protected function setUp(): void
    {
        parent::setUp();

        $pdo = $this->serverPdo();
        $pdo->exec('DROP DATABASE IF EXISTS `'.self::QA_DATABASE.'`');
        $pdo->exec('CREATE DATABASE `'.self::QA_DATABASE.'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');

        config()->set('database.default', 'mysql');
        config()->set('database.connections.mysql.database', self::QA_DATABASE);
        DB::purge('mysql');
        DB::reconnect('mysql');

        $connected = DB::select('select database() as db')[0]->db ?? '';
        if ($connected !== self::QA_DATABASE) {
            throw new \RuntimeException('Refusing to run the stock race against database ['.$connected.']');
        }

        Schema::create('product_sizes', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('farkh_type', 50)->nullable();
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
        });
    }

    protected function tearDown(): void
    {
        parent::tearDown();
        try {
            $this->serverPdo()->exec('DROP DATABASE IF EXISTS `'.self::QA_DATABASE.'`');
        } catch (\Throwable $e) {
            fwrite(STDERR, "\nRace database drop failed: ".$e->getMessage()."\n");
        }
    }

    public function test_parallel_processes_cannot_oversell_one_row(): void
    {
        $driver = DB::connection()->getDriverName();
        fwrite(STDERR, "\nConcurrency driver={$driver} database=".self::QA_DATABASE."\n");
        fwrite(STDERR, "Earlier printing QA used the same phpunit.xml, which does not switch on sqlite. That run's connection was mysql / dorra_printing_qa.\n");
        $this->assertSame('mysql', $driver);

        $sizeId = DB::table('product_sizes')->insertGetId([
            'name' => 'Race size',
            'farkh_type' => 'qa-parallel',
            'price' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('store_contents')->insert([
            'store_type' => 'company',
            'client_id' => 0,
            'farkh_type' => 'qa-parallel',
            'product_size_id' => $sizeId,
            'quantity' => 100,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $pair = $this->compete('qa-parallel', $sizeId, 2, 60);
        $afterPair = (int) DB::table('store_contents')->where('farkh_type', 'qa-parallel')->value('quantity');
        fwrite(STDERR, "60+60 on 100: ok={$pair['ok']} short={$pair['short']} other=".count($pair['other'])." final={$afterPair}\n");
        if ($pair['other'] !== []) {
            fwrite(STDERR, implode("\n", $pair['other'])."\n");
        }
        $this->assertSame(1, $pair['ok']);
        $this->assertSame(1, $pair['short']);
        $this->assertSame([], $pair['other']);
        $this->assertSame(40, $afterPair);

        DB::table('stock_movements')->delete();
        DB::table('store_contents')->where('farkh_type', 'qa-parallel')->update(['quantity' => 100]);

        $crowd = $this->compete('qa-parallel', $sizeId, 10, 15);
        $afterCrowd = (int) DB::table('store_contents')->where('farkh_type', 'qa-parallel')->value('quantity');
        fwrite(STDERR, "10 x 15 on 100: ok={$crowd['ok']} short={$crowd['short']} other=".count($crowd['other'])." final={$afterCrowd}\n");
        if ($crowd['other'] !== []) {
            fwrite(STDERR, implode("\n", $crowd['other'])."\n");
        }
        $this->assertSame(6, $crowd['ok']);
        $this->assertSame(4, $crowd['short']);
        $this->assertSame([], $crowd['other']);
        $this->assertSame(10, $afterCrowd);
    }

    /**
     * @return array{ok:int,short:int,other:array<int,string>}
     */
    private function compete(string $farkh, int $sizeId, int $processes, int $take): array
    {
        $runDir = sys_get_temp_dir().DIRECTORY_SEPARATOR.'dorra-stock-race-'.bin2hex(random_bytes(4));
        mkdir($runDir);
        $script = dirname(__DIR__).DIRECTORY_SEPARATOR.'Support'.DIRECTORY_SEPARATOR.'compete-stock.php';
        $procs = [];

        for ($slot = 0; $slot < $processes; $slot++) {
            $pipes = [];
            $proc = proc_open(
                [PHP_BINARY, $script, self::QA_DATABASE, $runDir, $farkh, (string) $sizeId, (string) $take, (string) $slot],
                [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
                $pipes,
                null,
                null
            );
            if (! is_resource($proc)) {
                throw new \RuntimeException('Could not start stock competitor '.$slot);
            }
            $procs[] = ['proc' => $proc, 'pipes' => $pipes];
        }

        $deadline = time() + 30;
        while (count(glob($runDir.DIRECTORY_SEPARATOR.'ready-*') ?: []) < $processes) {
            if (time() > $deadline) {
                $details = $this->finishProcesses($procs);
                throw new \RuntimeException('Stock competitors did not become ready. '.$details);
            }
            usleep(20000);
        }
        file_put_contents($runDir.DIRECTORY_SEPARATOR.'go', '1');

        $ok = 0;
        $short = 0;
        $other = [];
        foreach ($procs as $slot => $item) {
            $stdout = stream_get_contents($item['pipes'][1]);
            $stderr = stream_get_contents($item['pipes'][2]);
            fclose($item['pipes'][1]);
            fclose($item['pipes'][2]);
            $code = proc_close($item['proc']);
            if ($code === 0 && str_contains($stdout, 'OK')) {
                $ok++;
            } elseif ($code === 2 && str_contains($stdout, 'SHORT')) {
                $short++;
            } else {
                $other[] = "slot {$slot} exit {$code} out=".trim($stdout).' err='.trim($stderr);
            }
        }

        foreach (glob($runDir.DIRECTORY_SEPARATOR.'*') ?: [] as $file) {
            @unlink($file);
        }
        @rmdir($runDir);

        return ['ok' => $ok, 'short' => $short, 'other' => $other];
    }

    /**
     * @param  array<int, array{proc:resource,pipes:array<int,resource>}>  $procs
     */
    private function finishProcesses(array $procs): string
    {
        $details = [];
        foreach ($procs as $slot => $item) {
            proc_terminate($item['proc']);
            if (is_resource($item['pipes'][1])) {
                stream_set_blocking($item['pipes'][1], false);
            }
            if (is_resource($item['pipes'][2])) {
                stream_set_blocking($item['pipes'][2], false);
            }
            $stdout = is_resource($item['pipes'][1]) ? stream_get_contents($item['pipes'][1]) : '';
            $stderr = is_resource($item['pipes'][2]) ? stream_get_contents($item['pipes'][2]) : '';
            foreach ($item['pipes'] as $pipe) {
                if (is_resource($pipe)) {
                    fclose($pipe);
                }
            }
            $code = proc_close($item['proc']);
            $details[] = "slot {$slot} exit {$code} out=".trim((string) $stdout).' err='.trim((string) $stderr);
        }

        return implode(' || ', $details);
    }

    private function serverPdo(): PDO
    {
        return new PDO('mysql:host=127.0.0.1;port=3306', 'root', '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
    }
}
