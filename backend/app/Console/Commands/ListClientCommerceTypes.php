<?php

namespace App\Console\Commands;

use App\Models\Client;
use Illuminate\Console\Command;

class ListClientCommerceTypes extends Command
{
    protected $signature = 'clients:list-commerce-types {--apply= : Not used; dry-run only}';

    protected $description = 'Dry-run list of clients for commerce_type reclassification (individual|press)';

    public function handle(): int
    {
        $rows = Client::query()->orderBy('id')->get(['id', 'code', 'name', 'client_type', 'commerce_type', 'discount_percentage', 'balance']);
        $this->info('clients='.$rows->count().' (default commerce_type=individual; no writes)');
        $this->table(
            ['id', 'code', 'name', 'client_type', 'commerce_type', 'discount', 'balance'],
            $rows->map(fn ($c) => [
                $c->id,
                $c->code,
                $c->name,
                $c->client_type,
                $c->commerce_type ?? 'individual',
                $c->discount_percentage,
                $c->balance,
            ])->all()
        );

        return self::SUCCESS;
    }
}
