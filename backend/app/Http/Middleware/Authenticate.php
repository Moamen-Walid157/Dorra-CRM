<?php

namespace App\Http\Middleware;

use Illuminate\Auth\Middleware\Authenticate as Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

class Authenticate extends Middleware
{
    /**
     * Get the path the user should be redirected to when they are not authenticated.
     *
     * Multipart API requests (e.g. work-orders + PDF) often omit Accept: application/json, so
     * expectsJson() is false — calling route('login') when no web login route exists throws and becomes 500.
     */
    protected function redirectTo(Request $request): ?string
    {
        if ($request->expectsJson()) {
            return null;
        }
        if ($request->is('api/*') || ! Route::has('login')) {
            return null;
        }

        return route('login');
    }
}
