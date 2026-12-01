<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $gly = DB::table('machines')->where('code', 'gly')->first();
        if (!$gly) return;

        // Release any reserved slots before deleting
        DB::table('machine_inventory_slots')
            ->where('machine_id', $gly->id)
            ->update([
                'is_reserved'        => false,
                'work_order_id'      => null,
                'work_order_item_id' => null,
                'work_order_number'  => null,
                'released_at'        => now(),
            ]);

        DB::table('machine_inventory_slots')->where('machine_id', $gly->id)->delete();
        DB::table('machines')->where('code', 'gly')->delete();
    }

    public function down(): void
    {
        // Re-insert GLY if rolling back
        if (DB::table('machines')->where('code', 'gly')->exists()) return;

        DB::table('machines')->insert([
            'name'       => 'ماكينة التغليف GLY',
            'code'       => 'gly',
            'color'      => '#10b981',
            'is_active'  => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
};
