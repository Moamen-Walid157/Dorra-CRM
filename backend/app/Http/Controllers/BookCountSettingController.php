<?php

namespace App\Http\Controllers;

use App\Models\BookCountSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class BookCountSettingController extends Controller
{
    /** كميات الدفاتر والنوت بوك */
    private function typeLabel(string $type): string
    {
        $map = ['20' => 'نوت بوك', '22' => 'تذاكر', '23' => 'ايصالات', '25' => 'فواتير', '26' => 'أوامر شغل', '24' => 'روشتات'];
        return $map[$type] ?? $type;
    }

    public function index()
    {
        $items = BookCountSetting::orderBy('book_type')->get()
            ->map(fn ($item) => [
                'id' => (string) $item->id,
                'typeId' => $item->book_type,
                'typeLabel' => $this->typeLabel($item->book_type),
                'bookCount' => $item->book_count,
            ]);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'book_type' => 'required|string|max:20',
            'book_count' => 'required|string|max:50',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $item = BookCountSetting::create([
            'book_type' => $request->book_type,
            'book_count' => $request->book_count,
        ]);
        return response()->json([
            'success' => true,
            'message' => 'Created',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->book_type,
                'typeLabel' => $this->typeLabel($item->book_type),
                'bookCount' => $item->book_count,
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = BookCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->book_type,
                'typeLabel' => $this->typeLabel($item->book_type),
                'bookCount' => $item->book_count,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = BookCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'book_type' => 'sometimes|string|max:20',
            'book_count' => 'sometimes|string|max:50',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        if ($request->has('book_type')) $item->book_type = $request->book_type;
        if ($request->has('book_count')) $item->book_count = $request->book_count;
        $item->save();
        return response()->json([
            'success' => true,
            'message' => 'Updated',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->book_type,
                'typeLabel' => $this->typeLabel($item->book_type),
                'bookCount' => $item->book_count,
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = BookCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
