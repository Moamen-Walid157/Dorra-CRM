<?php

/**
 * One competitor in a parallel stock test. Refuses any database other than the
 * name passed on the command line. Waits for a start file so every process
 * enters the stock transaction together.
 */

use App\Exceptions\InsufficientStockException;
use App\Services\StockService;
use Illuminate\Contracts\Console\Kernel;

$database = $argv[1] ?? '';
$runDir = $argv[2] ?? '';
$farkh = $argv[3] ?? '';
$sizeId = (int) ($argv[4] ?? 0);
$take = (int) ($argv[5] ?? 0);
$slot = $argv[6] ?? '0';

if ($database === '' || ! str_starts_with($database, 'dorra_stock_')) {
    fwrite(STDERR, "REFUSED database\n");
    exit(3);
}

foreach ([
    'DB_CONNECTION' => 'mysql',
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_DATABASE' => $database,
    'DB_USERNAME' => 'root',
    'DB_PASSWORD' => '',
] as $key => $value) {
    putenv($key.'='.$value);
    $_ENV[$key] = $value;
    $_SERVER[$key] = $value;
}
putenv('DATABASE_URL');
unset($_ENV['DATABASE_URL'], $_SERVER['DATABASE_URL']);

require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$connected = Illuminate\Support\Facades\DB::select('select database() as db')[0]->db ?? '';
if ($connected !== $database) {
    fwrite(STDERR, 'REFUSED connected='.$connected."\n");
    exit(3);
}

file_put_contents($runDir.DIRECTORY_SEPARATOR.'ready-'.$slot, '1');
$deadline = time() + 30;
while (! is_file($runDir.DIRECTORY_SEPARATOR.'go')) {
    if (time() > $deadline) {
        fwrite(STDERR, "TIMEOUT waiting for go\n");
        exit(4);
    }
    usleep(20000);
}

try {
    app(StockService::class)->issueCompany($farkh, $sizeId, $take, null, 'تنافس مخزون', null);
    echo "OK\n";
    exit(0);
} catch (InsufficientStockException $e) {
    echo 'SHORT '.$e->available.' '.$e->required."\n";
    exit(2);
} catch (Throwable $e) {
    fwrite(STDERR, $e::class.' '.$e->getMessage()."\n");
    exit(1);
}
