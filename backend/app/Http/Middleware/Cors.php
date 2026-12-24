<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class Cors
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Allowed origins - add your frontend URLs here
        $allowedOrigins = [
            'http://localhost:3000',
            'http://localhost:3001',
            'http://127.0.0.1:3000',
            'http://127.0.0.1:3001',
        ];

        $origin = $request->headers->get('Origin');
        
        // Determine allowed origin - never use * with credentials
        $allowedOrigin = null;
        $allowCredentials = false;
        
        if ($origin && in_array($origin, $allowedOrigins)) {
            $allowedOrigin = $origin;
            $allowCredentials = true;
        } elseif ($origin) {
            // For development, allow the origin even if not in list (but without credentials)
            $allowedOrigin = $origin;
        } else {
            // No origin header, allow all
            $allowedOrigin = '*';
        }

        // Handle preflight requests
        if ($request->getMethod() === "OPTIONS") {
            return response('', 200)
                ->header('Access-Control-Allow-Origin', $allowedOrigin)
                ->header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
                ->header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN, Range')
                ->header('Access-Control-Max-Age', '86400')
                ->header('Access-Control-Allow-Credentials', $allowCredentials ? 'true' : 'false');
        }

        // Wrap in try/catch so exceptions never strip CORS headers from the error response
        try {
            $response = $next($request);
        } catch (\Throwable $e) {
            // Re-render the exception as a proper response so we can add CORS headers
            $response = app(\Illuminate\Contracts\Debug\ExceptionHandler::class)
                ->render($request, $e);
        }

        // BinaryFileResponse has no header() helper; set the bag so PDF range replies stay readable.
        $response->headers->set('Access-Control-Allow-Origin', (string) $allowedOrigin);
        $response->headers->set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
        $response->headers->set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN, Range');
        $response->headers->set('Access-Control-Allow-Credentials', $allowCredentials ? 'true' : 'false');
        $response->headers->set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Range, Content-Length, Content-Type');

        return $response;
    }
}

