<?php

namespace App\Support;

/**
 * php artisan serve finishes the HTTP response only after terminating callbacks.
 * Slow mail, Telegram, and DFE reads must run in another process.
 */
final class DetachedArtisan
{
    public static function run(string $task, int $id = 0): void
    {
        $php = PHP_BINARY;
        $artisan = base_path('artisan');
        $args = 'dorra:deferred '.escapeshellarg($task).' '.escapeshellarg((string) $id);

        if (PHP_OS_FAMILY === 'Windows') {
            $command = 'start /B "" '.escapeshellarg($php).' '.escapeshellarg($artisan).' '.$args;
            pclose(popen($command, 'r'));

            return;
        }

        $command = escapeshellarg($php).' '.escapeshellarg($artisan).' '.$args.' > /dev/null 2>&1 &';
        exec($command);
    }
}
