<?php

namespace App\Http\Controllers;

use App\Services\HpDfeAuditService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

/**
 * Public ReturnJMF / returned-JDF endpoint for Production Pro.
 * DFE POSTs CIP4 JMF/JDF when a queue entry completes.
 */
class HpDfeReturnJmfController extends Controller
{
    public function __construct(private readonly HpDfeAuditService $audit)
    {
    }

    public function __invoke(Request $request, string $token): Response
    {
        $expected = trim((string) env('HP_DFE_RETURN_TOKEN', ''));
        if ($expected === '' || ! hash_equals($expected, $token)) {
            return response('Forbidden', 403);
        }

        $body = (string) $request->getContent();
        if (trim($body) === '') {
            $body = (string) $request->input('jdf', '');
        }

        Log::info('HP DFE ReturnJMF received', [
            'bytes' => strlen($body),
            'content_type' => $request->header('Content-Type'),
        ]);

        if (trim($body) === '') {
            return response('Empty body', 400);
        }

        try {
            $job = $this->audit->handleReturnPayload($body);
            if ($job !== null) {
                \App\Support\HpDfeImpressionsSync::afterResponse(
                    $job->work_order_id ? (int) $job->work_order_id : null
                );
            }
            if ($job === null) {
                Log::warning('HP DFE ReturnJMF: no matching print job', [
                    'snippet' => mb_substr($body, 0, 400),
                ]);
            }
        } catch (\Throwable $e) {
            report($e);

            return response('Error', 500);
        }

        // CIP4 devices expect a simple HTTP success for ReturnQueueEntry.
        return response(
            '<?xml version="1.0" encoding="UTF-8"?><JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" Version="1.4"><Response Type="ReturnQueueEntry" ReturnCode="0"/></JMF>',
            200,
            ['Content-Type' => 'application/vnd.cip4-jmf+xml']
        );
    }
}
