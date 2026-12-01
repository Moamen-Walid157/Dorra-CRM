<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\FinanceIdempotencyKey;
use App\Models\User;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class IdempotencyGuard
{
    public function run(Request $request, User $user, Closure $callback): JsonResponse
    {
        $key = $request->header('Idempotency-Key');
        if ($key !== null && $key !== '') {
            if (! is_string($key) || strlen($key) > 80 || ! preg_match('/^[A-Za-z0-9_.:\-]+$/', $key)) {
                throw new FinanceException('مفتاح منع التكرار غير صالح', 422, 'invalid_idempotency_key');
            }
        } else {
            $key = null;
        }

        try {
            return DB::transaction(function () use ($request, $user, $callback, $key) {
                if ($key) {
                    $existing = FinanceIdempotencyKey::query()
                        ->where('user_id', $user->id)
                        ->where('idempotency_key', $key)
                        ->lockForUpdate()
                        ->first();
                    if ($existing) {
                        return response()->json(json_decode($existing->response_body, true), $existing->response_status)
                            ->header('Idempotency-Replayed', 'true');
                    }
                }

                [$status, $payload] = $callback();
                if ($key) {
                    FinanceIdempotencyKey::create([
                        'user_id' => $user->id,
                        'idempotency_key' => $key,
                        'endpoint' => $request->path(),
                        'response_status' => $status,
                        'response_body' => json_encode($payload, JSON_UNESCAPED_UNICODE),
                        'created_at' => now(),
                    ]);
                }

                return response()->json($payload, $status);
            });
        } catch (QueryException $e) {
            if ($key && str_contains(strtolower($e->getMessage()), 'unique')) {
                $existing = FinanceIdempotencyKey::query()
                    ->where('user_id', $user->id)
                    ->where('idempotency_key', $key)
                    ->first();
                if ($existing) {
                    return response()->json(json_decode($existing->response_body, true), $existing->response_status)
                        ->header('Idempotency-Replayed', 'true');
                }
            }
            throw $e;
        }
    }
}
