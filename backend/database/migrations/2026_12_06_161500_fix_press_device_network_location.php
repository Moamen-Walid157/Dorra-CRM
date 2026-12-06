<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Destination DeviceID must be Production Pro Network Location (Host IP for
 * Press Controller). Queue is selected via Device/GeneralID QueueDestination
 * ∈ {Held, OffPress, Print} — without Print, jobs stay on Master Jobs.
 */
return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasTable('machines') || ! Schema::hasColumn('machines', 'press_device_id')) {
            return;
        }

        DB::table('machines')
            ->where(function ($q) {
                $q->whereNull('press_device_id')
                    ->orWhere('press_device_id', '')
                    ->orWhere('press_device_id', 'HPI7800');
            })
            ->update([
                'press_device_id' => '192.168.0.253',
                'auto_send_to_press' => true,
            ]);

        if (Schema::hasColumn('machines', 'press_queue')) {
            DB::table('machines')
                ->where(function ($q) {
                    $q->whereNull('press_queue')
                        ->orWhere('press_queue', '')
                        ->orWhere('press_queue', 'like', '%queue%')
                        ->orWhere('press_queue', 'Print queue');
                })
                ->update(['press_queue' => 'Print']);
        }
    }

    public function down(): void
    {
        // Irreversible data fix — leave values as-is.
    }
};
