<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $machines = [
            ['name' => 'ماكينة الطباعة HP', 'code' => 'hp', 'color' => '#0ea5e9', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
        ];
        DB::table('machines')->insert($machines);

        $machineRows = DB::table('machines')->get();
        $subSlots = [];
        foreach ($machineRows as $machine) {
            $prefix = strtoupper($machine->code);
            for ($i = 1; $i <= 20; $i++) {
                $subSlots[] = [
                    'machine_id'  => $machine->id,
                    'slot_label'  => $prefix . '-' . str_pad($i, 3, '0', STR_PAD_LEFT),
                    'is_reserved' => false,
                    'created_at'  => now(),
                    'updated_at'  => now(),
                ];
            }
        }
        DB::table('machine_inventory_slots')->insert($subSlots);

        $mainSlots = [];
        for ($i = 1; $i <= 50; $i++) {
            $mainSlots[] = [
                'slot_label'  => 'MAIN-' . str_pad($i, 3, '0', STR_PAD_LEFT),
                'is_reserved' => false,
                'created_at'  => now(),
                'updated_at'  => now(),
            ];
        }
        DB::table('main_inventory_slots')->insert($mainSlots);
    }

    public function down(): void
    {
        DB::table('machine_inventory_slots')->delete();
        DB::table('main_inventory_slots')->delete();
        DB::table('machines')->delete();
    }
};
