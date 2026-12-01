<?php

namespace App\Http\Middleware;

use App\Services\Finance\FinanceAuthorizer;
use Closure;
use Illuminate\Http\Request;

class EnsureFinancePermission
{
    public function __construct(private FinanceAuthorizer $auth) {}

    public function handle(Request $request, Closure $next, string $permission)
    {
        if (! $request->user() || ! $this->auth->can($request->user(), $permission)) {
            return response()->json([
                'success' => false,
                'message' => 'غير مصرح لك بهذا الإجراء',
                'error_code' => 'forbidden',
            ], 403);
        }

        return $next($request);
    }
}
