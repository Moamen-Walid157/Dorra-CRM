<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Backfill barcode_value for existing product rows (pre-barcode migration).
     */
    public function up(): void
    {
        DB::table('products')
            ->whereNull('barcode_value')
            ->orderBy('id')
            ->chunkById(100, function ($rows) {
                foreach ($rows as $row) {
                    DB::table('products')
                        ->where('id', $row->id)
                        ->update(['barcode_value' => 'DORRA-PROD-' . $row->id]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Intentionally empty — do not strip assigned barcodes on rollback
    }
};
