<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Store Indigo ProductionCounter meter reading before submit and after print,
 * so each work-order print job can show clicks consumed = after - before.
 */
return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasTable('machine_print_jobs')) {
            return;
        }

        Schema::table('machine_print_jobs', function (Blueprint $table) {
            if (! Schema::hasColumn('machine_print_jobs', 'machine_counter_before')) {
                $table->unsignedBigInteger('machine_counter_before')->nullable()->after('impressions');
            }
            if (! Schema::hasColumn('machine_print_jobs', 'machine_counter_after')) {
                $table->unsignedBigInteger('machine_counter_after')->nullable()->after('machine_counter_before');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('machine_print_jobs')) {
            return;
        }

        Schema::table('machine_print_jobs', function (Blueprint $table) {
            if (Schema::hasColumn('machine_print_jobs', 'machine_counter_after')) {
                $table->dropColumn('machine_counter_after');
            }
            if (Schema::hasColumn('machine_print_jobs', 'machine_counter_before')) {
                $table->dropColumn('machine_counter_before');
            }
        });
    }
};
