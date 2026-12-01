<?php

namespace App\Http\Controllers;

use App\Models\Regulation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RegulationController extends Controller
{
    /**
     * Display a listing of regulations.
     */
    public function index(Request $request)
    {
        $query = Regulation::query();

        // Filter by type if provided
        if ($request->has('type')) {
            $query->where('type', $request->type);
        }

        // Filter by active status if provided
        if ($request->has('is_active')) {
            $query->where('is_active', $request->is_active);
        }

        $regulations = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $regulations,
        ]);
    }

    /**
     * Store a newly created regulation.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'type' => 'required|string|max:255',
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $regulation = Regulation::create([
            'type' => $request->type,
            'title' => $request->title,
            'content' => $request->content,
            'is_active' => $request->is_active ?? true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة اللائحة بنجاح',
            'data' => $regulation,
        ], 201);
    }

    /**
     * Update the specified regulation.
     */
    public function update(Request $request, $id)
    {
        $regulation = Regulation::find($id);

        if (!$regulation) {
            return response()->json([
                'success' => false,
                'message' => 'اللائحة غير موجودة',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|required|string|max:255',
            'title' => 'sometimes|required|string|max:255',
            'content' => 'sometimes|required|string',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $regulation->update($request->only(['type', 'title', 'content', 'is_active']));

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث اللائحة بنجاح',
            'data' => $regulation,
        ]);
    }

    /**
     * Display the specified regulation.
     */
    public function show($id)
    {
        $regulation = Regulation::find($id);

        if (!$regulation) {
            return response()->json([
                'success' => false,
                'message' => 'اللائحة غير موجودة',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $regulation,
        ]);
    }

    /**
     * Remove the specified regulation.
     */
    public function destroy($id)
    {
        $regulation = Regulation::find($id);

        if (!$regulation) {
            return response()->json([
                'success' => false,
                'message' => 'اللائحة غير موجودة',
            ], 404);
        }

        $regulation->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف اللائحة بنجاح',
        ]);
    }
}

