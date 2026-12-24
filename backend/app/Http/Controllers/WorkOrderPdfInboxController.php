<?php

namespace App\Http\Controllers;

use App\Services\WorkOrderPdfInbox;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class WorkOrderPdfInboxController extends Controller
{
    public function show(Request $request, string $token, WorkOrderPdfInbox $inbox): BinaryFileResponse
    {
        $error = $inbox->validateToken($token);
        if ($error !== null) {
            abort(404, $error);
        }
        $path = $inbox->pdfPath($token);
        if ($path === null) {
            abort(404, 'ملف PDF غير موجود في مجلد التجهيز');
        }

        return response()->file($path, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$inbox->originalName($token).'"',
            'Accept-Ranges' => 'bytes',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
