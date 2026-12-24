<?php

namespace App\Services;

class PrintJobSpool
{
    public function directory(): string
    {
        $dir = storage_path('app/print_spool');
        if (! is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        return $dir;
    }

    public function payloadPath(int $jobId): string
    {
        return $this->directory().DIRECTORY_SEPARATOR.$jobId.'.json';
    }

    public function uploadPath(int $jobId): string
    {
        return $this->directory().DIRECTORY_SEPARATOR.$jobId.'.pdf';
    }

    public function errorPath(int $jobId): string
    {
        return $this->directory().DIRECTORY_SEPARATOR.$jobId.'.error';
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function write(int $jobId, array $payload): void
    {
        file_put_contents(
            $this->payloadPath($jobId),
            json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        );
    }

    /**
     * @return array<string, mixed>|null
     */
    public function read(int $jobId): ?array
    {
        $path = $this->payloadPath($jobId);
        if (! is_file($path)) {
            return null;
        }
        $decoded = json_decode((string) file_get_contents($path), true);

        return is_array($decoded) ? $decoded : null;
    }

    public function rememberError(int $jobId, string $message): void
    {
        file_put_contents($this->errorPath($jobId), $message);
    }

    public function error(int $jobId): ?string
    {
        $path = $this->errorPath($jobId);
        if (! is_file($path)) {
            return null;
        }
        $message = trim((string) file_get_contents($path));

        return $message !== '' ? $message : null;
    }

    public function forget(int $jobId, bool $deleteUpload): void
    {
        foreach ([$this->payloadPath($jobId), $this->errorPath($jobId)] as $path) {
            if (is_file($path)) {
                @unlink($path);
            }
        }
        if ($deleteUpload && is_file($this->uploadPath($jobId))) {
            @unlink($this->uploadPath($jobId));
        }
    }
}
