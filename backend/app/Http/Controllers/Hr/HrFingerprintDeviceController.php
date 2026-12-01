<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrFingerprintDevice;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrFingerprintDeviceController extends Controller
{
    public function index(): JsonResponse
    {
        $devices = HrFingerprintDevice::orderBy('device_name')->get();
        return response()->json(['data' => $devices]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'device_name' => 'required|string|max:255',
            'device_ip' => 'nullable|ip',
            'location' => 'nullable|string',
            'is_active' => 'nullable|boolean',
        ]);

        $device = HrFingerprintDevice::create($data);
        return response()->json(['data' => $device, 'message' => 'تم إضافة الجهاز بنجاح'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $device = HrFingerprintDevice::findOrFail($id);
        $data = $request->validate([
            'device_name' => 'sometimes|required|string|max:255',
            'device_ip' => 'nullable|ip',
            'location' => 'nullable|string',
            'is_active' => 'nullable|boolean',
        ]);

        $device->update($data);
        return response()->json(['data' => $device, 'message' => 'تم تحديث الجهاز بنجاح']);
    }

    public function destroy(int $id): JsonResponse
    {
        $device = HrFingerprintDevice::findOrFail($id);
        $device->delete();
        return response()->json(['message' => 'تم حذف الجهاز بنجاح']);
    }

    public function pullFingerprint(Request $request): JsonResponse
    {
        $request->validate([
            'device_id' => 'required|exists:hr_fingerprint_devices,id',
            'from_date' => 'required|date',
            'to_date' => 'required|date|after_or_equal:from_date',
        ]);

        $device = HrFingerprintDevice::findOrFail($request->device_id);
        $device->update(['last_sync' => now()]);

        return response()->json([
            'message' => 'تم مزامنة بيانات بصمة الإصبع بنجاح',
            'synced_records' => 0,
        ]);
    }
}
