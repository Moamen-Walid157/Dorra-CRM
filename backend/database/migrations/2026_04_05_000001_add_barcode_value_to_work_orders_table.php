<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->string('barcode_value', 16)->nullable()->unique()->after('invoice_number');
        });

        $seq = 0;
        foreach (DB::table('work_orders')->orderBy('id')->cursor() as $row) {
            $seq++;
            $bc = 'WR'.str_pad((string) $seq, 5, '0', STR_PAD_LEFT);
            DB::table('work_orders')->where('id', $row->id)->update(['barcode_value' => $bc]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropColumn('barcode_value');
        });
    }
};
