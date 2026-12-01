<?php

/**
 * Child process: allocate one client code on the given MySQL database.
 * Usage: php compete-client-code.php <database> <commerce_type>
 */

require __DIR__.'/../../vendor/autoload.php';

$app = require __DIR__.'/../../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$database = $argv[1] ?? '';
$type = $argv[2] ?? 'individual';

if ($database === '' || in_array($database, ['dorraCRM2', 'dorra_crm', 'production'], true)) {
    fwrite(STDERR, "refusing database\n");
    exit(2);
}

config(['database.default' => 'mysql']);
config(['database.connections.mysql.database' => $database]);
Illuminate\Support\Facades\DB::purge('mysql');
Illuminate\Support\Facades\DB::reconnect('mysql');

$name = Illuminate\Support\Facades\DB::select('select database() as n')[0]->n ?? '';
if ($name !== $database) {
    fwrite(STDERR, "connected to {$name}\n");
    exit(3);
}

try {
    $code = app(App\Services\ClientCodeService::class)->allocate($type);
    echo $code;
    exit(0);
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage());
    exit(1);
}
