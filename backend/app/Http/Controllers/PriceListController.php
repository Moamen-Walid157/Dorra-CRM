<?php

namespace App\Http\Controllers;

use App\Models\PriceList;
use App\Models\PriceListData;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PriceListController extends Controller
{
    public function index()
    {
        $items = PriceList::orderByDesc('created_at')->get()->map(fn ($item) => [
            'id' => (string) $item->id,
            'title' => $item->title,
            'type' => $item->type,
            'addedDate' => $item->created_at?->format('d-m-Y h:i A') ?? '',
        ]);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:200',
            'type' => 'sometimes|string|in:special,empty',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $item = PriceList::create([
            'title' => $request->title,
            'type' => $request->get('type', 'special'),
        ]);
        return response()->json([
            'success' => true,
            'message' => 'Price list created',
            'data' => [
                'id' => (string) $item->id,
                'title' => $item->title,
                'type' => $item->type,
                'addedDate' => $item->created_at?->format('d-m-Y h:i A') ?? '',
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = PriceList::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'title' => $item->title,
                'type' => $item->type,
                'addedDate' => $item->created_at?->format('d-m-Y h:i A') ?? '',
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = PriceList::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|string|max:200',
            'type' => 'sometimes|string|in:special,empty',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        if ($request->has('title')) $item->title = $request->title;
        if ($request->has('type')) $item->type = $request->type;
        $item->save();
        return response()->json([
            'success' => true,
            'message' => 'Updated',
            'data' => [
                'id' => (string) $item->id,
                'title' => $item->title,
                'type' => $item->type,
                'addedDate' => $item->created_at?->format('d-m-Y h:i A') ?? '',
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = PriceList::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }

    public function getData($id)
    {
        $list = PriceList::find($id);
        if (!$list) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $categories = ['print', 'copy', 'scan', 'slovan', 'bcard', 'folder', 'services', 'binding', 'ready'];
        $result = [];
        foreach ($categories as $cat) {
            $row = PriceListData::where('price_list_id', $id)->where('category', $cat)->first();
            $result[$cat] = $row && is_array($row->data) ? $row->data : [];
        }
        // قوائم الاسعار: اسعار البنود داخل القائمة فقط (لا تؤثر على السعر الأساسي)
        $result['itemsOverrides'] = is_array($list->items_overrides) ? $list->items_overrides : [];
        return response()->json(['success' => true, 'data' => $result]);
    }

    public function putData(Request $request, $id)
    {
        $list = PriceList::find($id);
        if (!$list) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'category' => 'required|string|max:50',
            'data' => 'required|array',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $category = $request->category;
        $data = $request->data;
        PriceListData::updateOrCreate(
            ['price_list_id' => $id, 'category' => $category],
            ['data' => $data]
        );
        return response()->json(['success' => true, 'message' => 'Saved', 'data' => $data]);
    }

    public function putAllData(Request $request, $id)
    {
        $list = PriceList::find($id);
        if (!$list) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'data' => 'required|array',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $payload = $request->data;
        $categories = ['print', 'copy', 'scan', 'slovan', 'bcard', 'folder', 'services', 'binding', 'ready'];
        foreach ($categories as $cat) {
            $arr = isset($payload[$cat]) && is_array($payload[$cat]) ? $payload[$cat] : [];
            PriceListData::updateOrCreate(
                ['price_list_id' => $id, 'category' => $cat],
                ['data' => $arr]
            );
        }
        // قوائم الاسعار: حفظ اسعار البنود داخل القائمة فقط — لا نعدّل السعر الأساسي لأي بند (material, print, product, etc.)
        if (array_key_exists('itemsOverrides', $payload)) {
            $overrides = $payload['itemsOverrides'];
            if (!is_array($overrides)) {
                $overrides = [];
            }
            // Ensure we only store string keys and string values (itemKey => price)
            $sanitized = [];
            foreach ($overrides as $key => $value) {
                if (is_string($key) && (is_string($value) || is_numeric($value))) {
                    $sanitized[$key] = (string) $value;
                }
            }
            $list->items_overrides = $sanitized;
            $list->save();
        }
        return response()->json(['success' => true, 'message' => 'All data saved']);
    }
}
