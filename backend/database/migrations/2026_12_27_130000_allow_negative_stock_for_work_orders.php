<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::getDriverName();
        foreach (['material_stocks', 'store_contents', 'client_inventory'] as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            if (in_array($driver, ['mysql', 'mariadb'], true)) {
                DB::statement("ALTER TABLE `{$table}` MODIFY `quantity` BIGINT NOT NULL DEFAULT 0");
            } elseif ($driver !== 'sqlite') {
                Schema::table($table, function ($t) {
                    $t->bigInteger('quantity')->default(0)->change();
                });
            }
        }
    }

    public function down(): void
    {
        // Keep signed columns so recorded shortages are not lost.
    }
};
