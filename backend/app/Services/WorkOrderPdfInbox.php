<?php

namespace App\Services;

use App\Models\Client;
use App\Models\WorkOrder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class WorkOrderPdfInbox
{
    public const MAX_BYTES = 2 * 1024 * 1024 * 1024;

    public function directory(): string
    {
        $dir = storage_path('app/work_order_inbox');
        if (! is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        return $dir;
    }

    public function normalizeToken(mixed $token): ?string
    {
        if (! is_string($token)) {
            return null;
        }
        $token = strtolower(trim($token));

        return preg_match('/^[a-f0-9]{32}$/', $token) === 1 ? $token : null;
    }

    public function pdfPath(string $token): ?string
    {
        $token = $this->normalizeToken($token);
        if ($token === null) {
            return null;
        }

        $root = realpath($this->directory());
        $real = realpath($this->directory().DIRECTORY_SEPARATOR.$token.'.pdf');
        if ($root === false || $real === false || ! str_starts_with($real, $root) || ! is_file($real)) {
            return null;
        }

        return $real;
    }

    public function originalName(string $token): string
    {
        $meta = $this->meta($token);
        $name = is_string($meta['name'] ?? null) ? trim($meta['name']) : '';

        return $name !== '' ? $name : ($token.'.pdf');
    }

    /**
     * @return array{name?: string, size?: int}
     */
    public function meta(string $token): array
    {
        $token = $this->normalizeToken($token);
        if ($token === null) {
            return [];
        }
        $path = $this->directory().DIRECTORY_SEPARATOR.$token.'.json';
        if (! is_file($path)) {
            return [];
        }
        $raw = (string) file_get_contents($path);
        if (str_starts_with($raw, "\xEF\xBB\xBF")) {
            $raw = substr($raw, 3);
        }
        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : [];
    }

    public function validateToken(mixed $token): ?string
    {
        $normalized = $this->normalizeToken($token);
        if ($normalized === null) {
            return 'رمز ملف PDF غير صالح';
        }
        $path = $this->pdfPath($normalized);
        if ($path === null) {
            return 'ملف PDF غير موجود في مجلد التجهيز';
        }
        $size = filesize($path);
        if ($size === false || $size <= 0) {
            return 'ملف PDF فارغ';
        }
        if ($size > self::MAX_BYTES) {
            return 'حجم ملف PDF يجب أن يكون أقل من 2 جيجابايت';
        }
        $handle = fopen($path, 'rb');
        $header = $handle ? (string) fread($handle, 5) : '';
        if (is_resource($handle)) {
            fclose($handle);
        }
        if (! str_starts_with($header, '%PDF')) {
            return 'يجب رفع ملف PDF صالح';
        }

        return null;
    }

    public function attachToWorkOrder(WorkOrder $workOrder, string $token, int $clientId): string
    {
        $error = $this->validateToken($token);
        if ($error !== null) {
            throw new \RuntimeException($error);
        }
        $source = $this->pdfPath($token);
        if ($source === null) {
            throw new \RuntimeException('ملف PDF غير موجود في مجلد التجهيز');
        }

        $clientForFolder = Client::find($clientId);
        $clientName = $clientForFolder && $clientForFolder->name
            ? preg_replace('/[^\p{L}\p{N}\s\-_]/u', '', $clientForFolder->name)
            : 'client';
        $clientName = trim((string) $clientName) ?: 'client';
        $clientName = Str::slug($clientName, '_');
        $dir = 'work_order_pdfs/'.$clientName;
        $original = $this->originalName($token);
        $filename = 'work_order_'.$workOrder->id.'_'.time().'_'.Str::slug(pathinfo($original, PATHINFO_FILENAME));
        if (! Str::endsWith(strtolower($filename), '.pdf')) {
            $filename .= '.pdf';
        }

        Storage::disk('local')->makeDirectory($dir);
        $destination = Storage::disk('local')->path($dir.'/'.$filename);
        if (! @rename($source, $destination)) {
            if (! @copy($source, $destination)) {
                throw new \RuntimeException('تعذر نقل ملف PDF إلى أمر الشغل');
            }
            @unlink($source);
        }

        $relative = $dir.'/'.$filename;
        $oldPath = $workOrder->pdf_file_path;
        $workOrder->update(['pdf_file_path' => $relative]);
        if (is_string($oldPath) && $oldPath !== '' && $oldPath !== $relative && Storage::disk('local')->exists($oldPath)) {
            Storage::disk('local')->delete($oldPath);
        }
        $this->forgetMeta($token);

        return $relative;
    }

    public function forgetMeta(string $token): void
    {
        $token = $this->normalizeToken($token);
        if ($token === null) {
            return;
        }
        $meta = $this->directory().DIRECTORY_SEPARATOR.$token.'.json';
        if (is_file($meta)) {
            @unlink($meta);
        }
    }

    public function purgeExpired(int $maxAgeSeconds = 86400): void
    {
        $dir = $this->directory();
        $cutoff = time() - $maxAgeSeconds;
        foreach (glob($dir.DIRECTORY_SEPARATOR.'*.*') ?: [] as $path) {
            if (! is_file($path)) {
                continue;
            }
            // Windows copy keeps the source LastWriteTime; creation time is the staging time.
            $mtime = filemtime($path);
            $ctime = filectime($path);
            $stamp = max($mtime !== false ? $mtime : 0, $ctime !== false ? $ctime : 0);
            if ($stamp > 0 && $stamp < $cutoff) {
                @unlink($path);
            }
        }
    }
}
