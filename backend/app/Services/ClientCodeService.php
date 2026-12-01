<?php

namespace App\Services;

use App\Models\ClientCodeCounter;
use Illuminate\Support\Facades\DB;

class ClientCodeService
{
    public const PREFIX = [
        'individual' => 'IND',
        'press' => 'PRS',
    ];

    public function peekNext(string $commerceType): string
    {
        $type = $this->normalize($commerceType);
        $row = ClientCodeCounter::query()->find($type);
        $n = $row ? (int) $row->next_number : 1;

        return $this->format($type, $n);
    }

    public function allocate(string $commerceType): string
    {
        return DB::transaction(function () use ($commerceType) {
            $type = $this->normalize($commerceType);
            $row = ClientCodeCounter::query()->where('commerce_type', $type)->lockForUpdate()->first();
            if (! $row) {
                ClientCodeCounter::query()->create([
                    'commerce_type' => $type,
                    'next_number' => 1,
                ]);
                $row = ClientCodeCounter::query()->where('commerce_type', $type)->lockForUpdate()->firstOrFail();
            }
            $n = (int) $row->next_number;
            $row->next_number = $n + 1;
            $row->save();

            return $this->format($type, $n);
        });
    }

    public function format(string $commerceType, int $number): string
    {
        $prefix = self::PREFIX[$this->normalize($commerceType)];
        $pad = max(4, strlen((string) $number));

        return $prefix.'-'.str_pad((string) $number, $pad, '0', STR_PAD_LEFT);
    }

    public function normalize(string $commerceType): string
    {
        return $commerceType === 'press' ? 'press' : 'individual';
    }
}
