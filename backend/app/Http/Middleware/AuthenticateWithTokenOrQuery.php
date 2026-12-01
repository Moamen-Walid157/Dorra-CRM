<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * EventSource cannot set Authorization headers — copy ?token= into Bearer for Sanctum.
 */
class AuthenticateWithTokenOrQuery
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->bearerToken()) {
            $t = $request->query('token');
            if (is_string($t) && $t !== '') {
                $request->headers->set('Authorization', 'Bearer '.$t);
            }
        }

        return $next($request);
    }
}
