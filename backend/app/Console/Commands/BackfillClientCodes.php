<?php

namespace App\Console\Commands;

use App\Models\Client;
use App\Services\ClientCodeService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class BackfillClientCodes extends Command
{
    protected $signature = 'clients:backfill-codes {--apply : Write codes}';

    protected $description = 'Assign IND-/PRS- codes to existing clients by creation order (dry-run by default)';

    public function handle(ClientCodeService $codes): int
    {
        $apply = (bool) $this->option('apply');
        $rows = Client::query()->orderBy('id')->get(['id', 'name', 'code', 'commerce_type', 'created_at']);
        $plan = [];
        foreach ($rows as $client) {
            $type = ($client->commerce_type ?? 'individual') === 'press' ? 'press' : 'individual';
            $needs = $client->code === null
                || $client->code === ''
                || ! preg_match('/^(IND|PRS)-\d+$/', (string) $client->code);
            if (! $needs) {
                continue;
            }
            $plan[] = [
                'id' => $client->id,
                'name' => $client->name,
                'old' => $client->code,
                'commerce_type' => $type,
            ];
        }

        $this->info(($apply ? 'APPLY' : 'DRY-RUN').': '.$this->count($plan).' clients need codes');
        foreach (array_slice($plan, 0, 10) as $row) {
            $this->line("#{$row['id']} {$row['name']} old=".($row['old'] ?: '∅')." type={$row['commerce_type']}");
        }
        if (count($plan) > 10) {
            $this->line('... and '.(count($plan) - 10).' more');
        }
        if (! $apply) {
            return self::SUCCESS;
        }

        DB::transaction(function () use ($plan, $codes) {
            foreach ($plan as $row) {
                $code = $codes->allocate($row['commerce_type']);
                Client::where('id', $row['id'])->update(['code' => $code]);
                $this->line("assigned {$code} to #{$row['id']}");
            }
        });

        return self::SUCCESS;
    }

    private function count(array $plan): int
    {
        return count($plan);
    }
}
