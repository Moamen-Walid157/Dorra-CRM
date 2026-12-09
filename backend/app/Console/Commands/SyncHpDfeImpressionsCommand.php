<?php

namespace App\Console\Commands;

use App\Services\HpDfeAuditService;
use Illuminate\Console\Command;

class SyncHpDfeImpressionsCommand extends Command
{
    protected $signature = 'hp-dfe:sync-impressions {--limit=40 : Max open jobs to check}';

    protected $description = 'Poll HP Production Pro / Indigo for completed jobs and store impressions (clicks)';

    public function handle(HpDfeAuditService $audit): int
    {
        $limit = max(1, (int) $this->option('limit'));
        $result = $audit->syncOpenJobs($limit);
        $this->info("Checked {$result['checked']} open print jobs; updated {$result['updated']}.");

        return self::SUCCESS;
    }
}
