<?php

namespace App\Console\Commands;

use Illuminate\Foundation\Console\ServeCommand as BaseServeCommand;
use Illuminate\Support\Carbon;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * Windows-safe serve: PHP's built-in server often flushes stdout mid-line,
 * so Laravel's stock ServeCommand crashes with "Undefined array key 1"
 * even when PHP_CLI_SERVER_WORKERS=1.
 */
#[AsCommand(name: 'serve')]
class ServeCommand extends BaseServeCommand
{
    /** @var string */
    protected $pendingOutput = '';

    /** @var int unix timestamp of last schedule:run tick */
    protected $lastScheduleRunAt = 0;

    /**
     * Buffer incomplete lines before parsing request logs.
     * Also ticks Laravel's scheduler ~every 60s so hp-dfe:sync-impressions
     * runs automatically while `php artisan serve` is up (no Windows cron needed).
     *
     * @return callable(string, string): void
     */
    protected function handleProcessOutput()
    {
        $parent = parent::handleProcessOutput();

        return function (string $type, string $buffer) use ($parent) {
            $this->pendingOutput .= $buffer;

            while (($pos = strpos($this->pendingOutput, "\n")) !== false) {
                $line = substr($this->pendingOutput, 0, $pos);
                $this->pendingOutput = substr($this->pendingOutput, $pos + 1);
                $parent($type, $line."\n");
            }

            $now = time();
            if ($now - $this->lastScheduleRunAt >= 60) {
                $this->lastScheduleRunAt = $now;
                try {
                    // schedule:run talks to the DFE; keep it off the single-threaded HTTP server.
                    \App\Support\DetachedArtisan::run('schedule-run');
                } catch (\Throwable) {
                    // Never break the HTTP server because of a scheduler tick.
                }
            }
        };
    }

    public function handle()
    {
        try {
            app(\App\Services\LocalPrintAgentRefresher::class)->refreshIfStale();
        } catch (\Throwable) {
            // The cashier agent is optional; serving the app must still start.
        }

        return parent::handle();
    }

    /**
     * @param  string  $line
     * @return \Illuminate\Support\Carbon
     */
    protected function getDateFromLine($line)
    {
        $regex = env('PHP_CLI_SERVER_WORKERS', 1) > 1
            ? '/^\[\d+]\s\[([a-zA-Z0-9: ]+)\]/'
            : '/^\[([^\]]+)\]/';

        $line = str_replace('  ', ' ', $line);

        preg_match($regex, $line, $matches);

        if (empty($matches[1])) {
            return Carbon::now();
        }

        try {
            return Carbon::createFromFormat('D M d H:i:s Y', $matches[1]);
        } catch (\Throwable) {
            return Carbon::now();
        }
    }

    /**
     * @param  string  $line
     * @return int
     */
    protected function getRequestPortFromLine($line)
    {
        preg_match('/:(\d+)\s(?:(?:\w+$)|(?:\[.*))/', $line, $matches);

        return (int) ($matches[1] ?? 0);
    }
}
