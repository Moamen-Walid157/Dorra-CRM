<?php

namespace App\Http\Controllers\Finance;

use App\Exceptions\FinanceException;
use App\Http\Controllers\Controller;
use App\Models\Safe;
use App\Models\User;
use App\Services\Finance\FinanceAuthorizer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

abstract class FinanceController extends Controller
{
    public function __construct(protected FinanceAuthorizer $auth) {}

    protected function user(Request $request): User
    {
        /** @var User $user */
        $user = $request->user();

        return $user;
    }

    protected function run(callable $callback)
    {
        try {
            return $callback();
        } catch (FinanceException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'error_code' => $e->errorCode,
                'errors' => $e->errors,
            ], $e->status);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'بيانات غير صالحة',
                'error_code' => 'validation_error',
                'errors' => $e->errors(),
            ], 422);
        }
    }

    protected function ok(mixed $data, string $message = 'تم', int $status = 200)
    {
        return response()->json(['success' => true, 'message' => $message, 'data' => $data], $status);
    }

    protected function paginate(Builder $query, Request $request, array $sortable, string $default = 'id'): array
    {
        $sort = (string) $request->query('sort', $default);
        if (! in_array($sort, $sortable, true)) {
            $sort = $default;
        }
        $dir = $request->query('direction') === 'asc' ? 'asc' : 'desc';
        $perPage = min(100, max(1, (int) $request->query('per_page', 20)));
        $page = $query->orderBy($sort, $dir)->paginate($perPage)->appends($request->query());

        return [
            'items' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ];
    }

    protected function scopeSafes(Builder $query, User $user, string $column = 'safe_id'): Builder
    {
        $ids = $this->auth->accessibleSafeIds($user);
        if ($ids !== null) {
            $query->whereIn($column, $ids === [] ? [0] : $ids);
        }

        return $query;
    }

    protected function safeOrFail(User $user, int $id): Safe
    {
        $safe = Safe::find($id);
        if (! $safe) {
            throw new FinanceException('الخزينة غير موجودة', 404, 'safe_not_found');
        }
        $this->auth->assertSafe($user, $safe);

        return $safe;
    }

    protected function csv(string $filename, array $header, array $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($header, $rows) {
            echo "\xEF\xBB\xBF";
            $out = fopen('php://output', 'w');
            fputcsv($out, $header);
            foreach ($rows as $row) {
                fputcsv($out, $row);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
