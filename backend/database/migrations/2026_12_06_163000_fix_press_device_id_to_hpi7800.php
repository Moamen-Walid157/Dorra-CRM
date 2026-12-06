<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Controller host IP was incorrectly used as Destination DeviceID, which made
 * jobs land on "press controller" and still require drag-drop. The Indigo press
 * KnownDevices DeviceID is HPI7800 (UI: HPI7800 / HP Indigo 7800 Digital Press).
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
                    ->orWhere('press_device_id', '192.168.0.253')
                    ->orWhere('press_device_id', 'like', '192.168.%');
            })
            ->update([
                'press_device_id' => 'HPI7800',
                'press_queue' => 'Print',
                'auto_send_to_press' => true,
            ]);
    }

    public function down(): void
    {
        // Irreversible correction.
    }
};
