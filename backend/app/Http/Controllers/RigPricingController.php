<?php

namespace App\Http\Controllers;

use App\Models\RigPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RigPricingController extends Controller
{
    public function index()
    {
        $items = RigPricing::with('rigType')->orderBy('type')->orderBy('quantity_from')->get()
            ->map(function ($item) {
                return [
                    'id' => (string) $item->id,
                    'typeId' => $item->type,
                    'typeLabel' => $item->rigType ? $item->rigType->name : (string) $item->type,
                    'from' => (string) $item->quantity_from,
                    'to' => (string) $item->quantity_to,
                    'price' => (string) $item->price,
                ];
            });

        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'type' => 'required|string|max:10',
            'quantity_from' => 'required|numeric|min:0',
            'quantity_to' => 'required|numeric|min:0',
            'price' => 'required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        $item = RigPricing::create([
            'type' => $request->type,
            'quantity_from' => $request->quantity_from,
            'quantity_to' => $request->quantity_to,
            'price' => $request->price,
        ]);
        $item->load('rigType');

        return response()->json([
            'success' => true,
            'message' => 'Rig pricing created successfully',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->type,
                'typeLabel' => $item->rigType ? $item->rigType->name : (string) $item->type,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = RigPricing::with('rigType')->find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Rig pricing not found'], 404);
        }
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->type,
                'typeLabel' => $item->rigType ? $item->rigType->name : (string) $item->type,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = RigPricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Rig pricing not found'], 404);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|required|string|max:10',
            'quantity_from' => 'sometimes|required|numeric|min:0',
            'quantity_to' => 'sometimes|required|numeric|min:0',
            'price' => 'sometimes|required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        if ($request->has('type')) $item->type = $request->type;
        if ($request->has('quantity_from')) $item->quantity_from = $request->quantity_from;
        if ($request->has('quantity_to')) $item->quantity_to = $request->quantity_to;
        if ($request->has('price')) $item->price = $request->price;
        $item->save();
        $item->load('rigType');

        return response()->json([
            'success' => true,
            'message' => 'Rig pricing updated successfully',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->type,
                'typeLabel' => $item->rigType ? $item->rigType->name : (string) $item->type,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = RigPricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Rig pricing not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Rig pricing deleted successfully']);
    }
}
