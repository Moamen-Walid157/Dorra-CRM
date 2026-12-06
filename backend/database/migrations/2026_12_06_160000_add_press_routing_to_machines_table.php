<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Route JDF jobs to a specific Indigo press after RIP (no drag-drop in Production Pro).
 * press_device_id must match the press Network Location / DeviceID (e.g. HPI7800).
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            $table->boolean('auto_send_to_press')->default(true)->after('jobs_root');
            $table->string('press_device_id', 120)->nullable()->after('auto_send_to_press');
            $table->string('press_queue', 80)->nullable()->after('press_device_id');
        });

        // Known working press from Dorra printer KnownDevices response.
        if (Schema::hasTable('machines')) {
            DB::table('machines')
                ->where('code', 'hp')
                ->orWhere('name', 'like', '%HP%')
                ->update([
                    'auto_send_to_press' => true,
                    'press_device_id' => 'HPI7800',
                    'press_queue' => 'Print',
                ]);
        }
    }

    public function down(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            $table->dropColumn(['auto_send_to_press', 'press_device_id', 'press_queue']);
        });
    }
};
