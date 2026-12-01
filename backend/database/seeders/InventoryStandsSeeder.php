<?php

namespace Database\Seeders;

use App\Models\InventoryStand;
use App\Models\InventoryStandCell;
use Illuminate\Database\Seeder;

class InventoryStandsSeeder extends Seeder
{
    public function run(): void
    {
        $stands = [
            ['name' => 'Main Stand', 'type' => 'main', 'machine_name' => null],
            ['name' => 'HP Stand', 'type' => 'machine', 'machine_name' => 'HP'],
            ['name' => 'SSS Stand', 'type' => 'machine', 'machine_name' => 'SSS'],
            ['name' => 'Canon Stand', 'type' => 'machine', 'machine_name' => 'Canon'],
            ['name' => 'Epson Stand', 'type' => 'machine', 'machine_name' => 'Epson'],
        ];

        $rows = ['A', 'B', 'C', 'D', 'E'];
        $cols = ['1', '2', '3', '4', '5'];

        foreach ($stands as $data) {
            $stand = InventoryStand::query()->firstOrCreate(
                ['name' => $data['name']],
                [
                    'type' => $data['type'],
                    'machine_name' => $data['machine_name'],
                    'rows' => 5,
                    'columns' => 5,
                ]
            );

            foreach ($rows as $r) {
                foreach ($cols as $c) {
                    InventoryStandCell::query()->firstOrCreate(
                        ['stand_id' => $stand->id, 'row_label' => $r, 'col_label' => $c],
                        [
                            'status' => 'free',
                            'reserved_for' => null,
                            'work_order_id' => null,
                            'work_order_item_ref' => null,
                            'client_name' => null,
                            'reserved_at' => null,
                        ]
                    );
                }
            }
        }
    }
}

