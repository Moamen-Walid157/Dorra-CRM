<?php

namespace App\Console\Commands;

use App\Mail\WorkOrderStartedMail;
use App\Mail\WorkOrderSubmittedMail;
use App\Models\Machine;
use App\Models\MachinePrintJob;
use App\Models\WorkOrder;
use App\Services\HpDfeAuditService;
use App\Services\HpDfePrintService;
use App\Services\WorkOrderTelegramNotifier;
use App\Jobs\SyncHpDfeImpressionsJob;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class DeferredWorkOrderCommand extends Command
{
    protected $signature = 'dorra:deferred {task} {id=0}';

    protected $description = 'Run slow work-order notifications and DFE reads outside the web request';

    public function handle(HpDfeAuditService $audit, HpDfePrintService $print): int
    {
        $task = (string) $this->argument('task');
        $id = (int) $this->argument('id');

        return match ($task) {
            'submitted-mail' => $this->sendSubmittedMail($id),
            'started-mail' => $this->sendStartedMail($id),
            'started-telegram' => $this->sendStartedTelegram($id),
            'print-counter' => $this->readPrintCounter($id, $audit),
            'impressions-sync' => $this->syncImpressions($id, $audit),
            'jmf-probe' => $this->probeJmf($id, $print),
            'schedule-run' => $this->runSchedule(),
            default => self::FAILURE,
        };
    }

    private function sendSubmittedMail(int $workOrderId): int
    {
        $fresh = WorkOrder::with('client')->find($workOrderId);
        $email = trim((string) ($fresh?->client?->email ?? ''));
        if (! $fresh || $email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return self::SUCCESS;
        }
        try {
            Mail::to($email)->queue(new WorkOrderSubmittedMail($fresh));
        } catch (\Throwable $e) {
            Log::warning('Work order submitted client email failed', [
                'work_order_id' => $fresh->id,
                'message' => $e->getMessage(),
            ]);
        }

        return self::SUCCESS;
    }

    private function sendStartedMail(int $workOrderId): int
    {
        $fresh = WorkOrder::with('client')->find($workOrderId);
        $email = trim((string) ($fresh?->client?->email ?? ''));
        if (! $fresh || $email === '') {
            return self::SUCCESS;
        }
        try {
            Mail::to($email)->queue(new WorkOrderStartedMail($fresh));
        } catch (\Throwable $e) {
            Log::warning('Work order started client email failed', [
                'work_order_id' => $fresh->id,
                'message' => $e->getMessage(),
            ]);
        }

        return self::SUCCESS;
    }

    private function sendStartedTelegram(int $workOrderId): int
    {
        $workOrder = WorkOrder::with('client')->find($workOrderId);
        if ($workOrder) {
            app(WorkOrderTelegramNotifier::class)->notifyStartedNow($workOrder);
        }

        return self::SUCCESS;
    }

    private function readPrintCounter(int $printJobId, HpDfeAuditService $audit): int
    {
        $job = MachinePrintJob::query()->find($printJobId);
        $machine = $job ? Machine::query()->find($job->machine_id) : null;
        if (! $job || ! $machine || $job->machine_counter_before !== null) {
            return self::SUCCESS;
        }
        $counterBefore = $audit->readPressProductionCounter($machine);
        if ($counterBefore !== null) {
            $job->machine_counter_before = $counterBefore;
            $job->save();
        }

        return self::SUCCESS;
    }

    private function syncImpressions(int $workOrderId, HpDfeAuditService $audit): int
    {
        (new SyncHpDfeImpressionsJob($workOrderId > 0 ? $workOrderId : null))->handle($audit);

        return self::SUCCESS;
    }

    private function probeJmf(int $machineId, HpDfePrintService $print): int
    {
        $machine = Machine::query()->find($machineId);
        if ($machine) {
            $print->probeMachineJmf($machine);
        }

        return self::SUCCESS;
    }

    private function runSchedule(): int
    {
        Artisan::call('schedule:run');

        return self::SUCCESS;
    }
}
