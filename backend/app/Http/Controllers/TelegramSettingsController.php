<?php

namespace App\Http\Controllers;

use App\Models\TelegramSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TelegramSettingsController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => TelegramSetting::query()->orderBy('id')->get(),
        ]);
    }

    public function update(Request $request, string $key): JsonResponse
    {
        $validated = $request->validate([
            'enabled'       => 'required|boolean',
            'offer_content' => 'nullable|string|max:2000',
        ]);

        /** @var \App\Models\TelegramSetting $setting */
        $setting = TelegramSetting::query()->where('key', $key)->firstOrFail();

        $payload = ['enabled' => $validated['enabled']];
        if ($setting->key === 'offers' && array_key_exists('offer_content', $validated)) {
            $payload['offer_content'] = $validated['offer_content'];
        }

        $setting->update($payload);

        return response()->json(['data' => $setting->fresh()]);
    }

    public function bulkUpdate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => 'required|boolean',
        ]);

        TelegramSetting::query()->update(['enabled' => $validated['enabled']]);

        return response()->json([
            'data'    => TelegramSetting::query()->orderBy('id')->get(),
            'message' => $validated['enabled'] ? 'تم تفعيل جميع الميزات' : 'تم إيقاف جميع الميزات',
        ]);
    }
}
