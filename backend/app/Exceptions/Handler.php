<?php

namespace App\Exceptions;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Illuminate\Http\Request;
use Throwable;

class Handler extends ExceptionHandler
{
    /**
     * A list of exception types with their corresponding custom log levels.
     *
     * @var array<class-string<\Throwable>, \Psr\Log\LogLevel::*>
     */
    protected $levels = [
        //
    ];

    /**
     * A list of the exception types that are not reported.
     *
     * @var array<int, class-string<\Throwable>>
     */
    protected $dontReport = [
        //
    ];

    /**
     * A list of the inputs that are never flashed to the session on validation exceptions.
     *
     * @var array<int, string>
     */
    protected $dontFlash = [
        'current_password',
        'password',
        'password_confirmation',
    ];

    /**
     * Register the exception handling callbacks for the application.
     */
    public function register(): void
    {
        $this->reportable(function (Throwable $e) {
            //
        });
    }

    /**
     * API-only app: لا يوجد مسار ويب باسم «login». إرجاع JSON 401 يمنع 500 عند الرموز المنتهية أو الناقصة.
     */
    protected function unauthenticated($request, AuthenticationException $exception)
    {
        if ($this->shouldReturnJsonForRequest($request)) {
            return response()->json([
                'success' => false,
                'message' => 'يجب تسجيل الدخول أو تجديد الجلسة (الرمز غير صالح أو منتهٍ).',
            ], 401);
        }

        try {
            return redirect()->guest($exception->redirectTo($request) ?? route('login'));
        } catch (\Throwable) {
            return response()->json([
                'success' => false,
                'message' => 'يجب تسجيل الدخول.',
            ], 401);
        }
    }

    /** طلبات الـ API (بادئة api أو قبول JSON) لا تُعاد لتوجيه ويب بدون اسم مسار. */
    protected function shouldReturnJsonForRequest(Request $request): bool
    {
        return $request->expectsJson()
            || $request->ajax()
            || $request->wantsJson()
            || str_starts_with(ltrim($request->path(), '/'), 'api/');
    }
}
