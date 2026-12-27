<?php

namespace App\Http\Middleware;

use App\Exceptions\InsufficientStockException;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkOrderStockResponses
{
    public function handle(Request $request, Closure $next)
    {
        InsufficientStockException::$last = null;
        $response = $next($request);

        $exception = InsufficientStockException::$last;
        InsufficientStockException::$last = null;

        if ($exception
            && $response instanceof JsonResponse
            && $response->getStatusCode() === 422
            && preg_match('#(^|/)work-orders(/|$)#', $request->path())) {
            $data = $response->getData(true);
            if (is_array($data)
                && ($data['success'] ?? null) === false
                && ($data['message'] ?? null) === $exception->getMessage()) {
                $data['error_code'] = 'insufficient_stock';
                $data['shortages'] = $exception->shortages !== []
                    ? $exception->shortages
                    : [[
                        'item' => $exception->itemName,
                        'available' => $exception->available,
                        'required' => $exception->required,
                    ]];
                $response->setData($data);
            }
        }

        return $response;
    }
}
