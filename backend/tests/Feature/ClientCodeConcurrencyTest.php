<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\TestCase as Base;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PDO;
use Tests\CreatesApplication;

/**
 * Parallel processes allocate IND-/PRS- codes; must never duplicate.
 * Throwaway MySQL only — never dorraCRM2.
 */
class ClientCodeConcurrencyTest extends Base
{
    use CreatesApplication;

    private const QA_DATABASE = 'dorra_code_race';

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
            throw new \RuntimeException('Refusing code race against database ['.$connected.']');
        }

        Artisan::call('migrate', ['--force' => true]);
    }

    protected function tearDown(): void
    {
        parent::tearDown();
        try {
            $this->serverPdo()->exec('DROP DATABASE IF EXISTS `'.self::QA_DATABASE.'`');
        } catch (\Throwable $e) {
            fwrite(STDERR, "\nCode race DB drop failed: ".$e->getMessage()."\n");
        }
    }

    public function test_parallel_allocate_never_duplicates(): void
    {
        $this->assertSame('mysql', DB::connection()->getDriverName());
        $this->assertSame(self::QA_DATABASE, DB::select('select database() as db')[0]->db);

        $workers = 12;
        $script = escapeshellarg(base_path('tests/Support/compete-client-code.php'));
        $db = escapeshellarg(self::QA_DATABASE);
        $procs = [];
        $pipes = [];

        for ($i = 0; $i < $workers; $i++) {
            $cmd = PHP_BINARY.' '.$script.' '.$db.' individual';
            $procs[$i] = proc_open($cmd, [
                0 => ['pipe', 'r'],
                1 => ['pipe', 'w'],
                2 => ['pipe', 'w'],
            ], $pipes[$i], base_path());
            fclose($pipes[$i][0]);
        }

        $codes = [];
        $errors = [];
        foreach ($procs as $i => $proc) {
            $out = trim(stream_get_contents($pipes[$i][1]));
            $err = trim(stream_get_contents($pipes[$i][2]));
            fclose($pipes[$i][1]);
            fclose($pipes[$i][2]);
            $exit = proc_close($proc);
            if ($exit !== 0 || $out === '' || ! str_starts_with($out, 'IND-')) {
                $errors[] = "worker {$i} exit={$exit} out={$out} err={$err}";
                continue;
            }
            $codes[] = $out;
        }

        fwrite(STDERR, "\nAllocated: ".implode(', ', $codes)."\n");
        if ($errors !== []) {
            fwrite(STDERR, implode("\n", $errors)."\n");
        }

        $this->assertSame([], $errors);
        $this->assertCount($workers, $codes);
        $this->assertCount($workers, array_unique($codes));

        $next = (int) DB::table('client_code_counters')->where('commerce_type', 'individual')->value('next_number');
        $this->assertSame($workers + 1, $next);
    }

    private function serverPdo(): PDO
    {
        return new PDO('mysql:host=127.0.0.1;port=3306', 'root', '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
    }
}
