<?php

namespace App\Services\Finance;

use Illuminate\Support\Facades\DB;

class SequenceGenerator
{
    public function next(string $prefix): string
    {
        $year = now()->year;
        $key = $prefix.'-'.$year;

        $row = DB::table('finance_sequences')->where('sequence_key', $key)->lockForUpdate()->first();
        if (! $row) {
            DB::table('finance_sequences')->insert([
                'sequence_key' => $key,
                'last_number' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $number = 1;
        } else {
            $number = ((int) $row->last_number) + 1;
            DB::table('finance_sequences')->where('id', $row->id)->update([
                'last_number' => $number,
                'updated_at' => now(),
            ]);
        }

        return sprintf('%s-%d-%05d', $prefix, $year, $number);
    }
}
