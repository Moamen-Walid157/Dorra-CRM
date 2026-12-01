<?php

namespace App\Http\Controllers;

use App\Models\Machine;
use App\Models\Product;
use App\Models\ProductSpecification;
use App\Models\ProductMaterial;
use App\Models\ProductSize;
use App\Models\ProductCover;
use App\Models\ProductBinding;
use App\Models\PrinterGroup;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    /** @var array<int, string> */
    private const PRODUCTION_STEP_KEYS = ['طباعة', 'تجليد', 'غلاف', 'سلوفان', 'ريجة'];

    /**
     * Validate production_steps_order: each item is a step string or a non-empty array of distinct step strings (parallel).
     */
    private function validateProductionStepsOrderPayload(\Illuminate\Validation\Validator $validator): void
    {
        $v = $validator->getData()['production_steps_order'] ?? null;
        if ($v === null) {
            return;
        }
        if (! is_array($v)) {
            $validator->errors()->add('production_steps_order', 'Invalid production_steps_order');

            return;
        }
        $allowed = self::PRODUCTION_STEP_KEYS;
        foreach ($v as $i => $item) {
            if (is_string($item)) {
                if (! in_array($item, $allowed, true)) {
                    $validator->errors()->add('production_steps_order.'.$i, 'Invalid step key');
                }
            } elseif (is_array($item)) {
                if (count($item) < 2) {
                    $validator->errors()->add('production_steps_order.'.$i, 'Parallel group must contain at least 2 steps');
                }
                foreach ($item as $j => $sub) {
                    if (! is_string($sub) || ! in_array($sub, $allowed, true)) {
                        $validator->errors()->add('production_steps_order.'.$i.'.'.$j, 'Invalid step key');
                    }
                }
            } else {
                $validator->errors()->add('production_steps_order.'.$i, 'Must be string or array of strings');
            }
        }
    }

    /**
     * Attach machine_name to each finish step in parts[] (from machines table).
     * Used for API responses; not persisted on the product row.
     *
     * @param  array<int, mixed>|null  $parts
     * @return array<int, mixed>
     */
    private function enrichPartsWithMachineNames(?array $parts): array
    {
        $parts = is_array($parts) ? $parts : [];

        $machineIds = collect($parts)->flatMap(function ($part) {
            return collect(['slovan', 'rig', 'binding', 'cover'])->map(
                fn ($k) => data_get($part, $k.'.machine_id')
            );
        })
            ->filter(fn ($id) => $id !== null && $id !== '' && (int) $id > 0)
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $machineNames = [];
        if ($machineIds !== []) {
            Machine::query()
                ->whereIn('id', $machineIds)
                ->get(['id', 'name'])
                ->each(function ($m) use (&$machineNames) {
                    $machineNames[(int) $m->id] = $m->name;
                });
        }

        return collect($parts)->map(function ($part) use ($machineNames) {
            $part = is_array($part) ? $part : (array) $part;
            foreach (['slovan', 'rig', 'binding', 'cover'] as $step) {
                if (! isset($part[$step]) || ! is_array($part[$step])) {
                    continue;
                }
                $mid = $part[$step]['machine_id'] ?? null;
                if ($mid !== null && $mid !== '' && (int) $mid > 0) {
                    $iid = (int) $mid;
                    $part[$step]['machine_name'] = $machineNames[$iid] ?? null;
                }
            }

            return $part;
        })->all();
    }

    /**
     * Product row as array with parts enriched for clients (dashboard + public).
     */
    private function productToArrayWithEnrichedParts(Product $product): array
    {
        $row = $product->toArray();
        $row['parts'] = $this->enrichPartsWithMachineNames($product->parts);

        return $row;
    }

    /**
     * List all products (history).
     */
    public function index()
    {
        $products = Product::orderBy('created_at', 'desc')->get();

        $data = $products->map(fn (Product $p) => $this->productToArrayWithEnrichedParts($p))->values()->all();

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    /**
     * Calculate total price from selected items.
     */
    private function calculateTotalPrice($specificationIds, $materialIds, $sizeIds, $coverIds, $bindingIds, $printerGroupName = null)
    {
        $totalPrice = 0;

        // Calculate specifications price
        if (!empty($specificationIds)) {
            $specifications = ProductSpecification::whereIn('id', $specificationIds)->get();
            $totalPrice += $specifications->sum('price');
        }

        // Calculate materials price
        if (!empty($materialIds)) {
            $materials = ProductMaterial::whereIn('id', $materialIds)->get();
            $totalPrice += $materials->sum('price');
        }

        // Calculate sizes price
        if (!empty($sizeIds)) {
            $sizes = ProductSize::whereIn('id', $sizeIds)->get();
            $totalPrice += $sizes->sum('price');
        }

        // Calculate covers price
        if (!empty($coverIds)) {
            $covers = ProductCover::whereIn('id', $coverIds)->get();
            $totalPrice += $covers->sum('price');
        }

        // Calculate binding price
        if (!empty($bindingIds)) {
            $bindings = ProductBinding::whereIn('id', $bindingIds)->get();
            $totalPrice += $bindings->sum('price');
        }

        // Calculate printer group price
        if (!empty($printerGroupName)) {
            $printerGroup = PrinterGroup::where('name', $printerGroupName)->first();
            if ($printerGroup) {
                $totalPrice += $printerGroup->price;
            }
        }

        return $totalPrice;
    }

    /**
     * Get item names from IDs (or labels). Accepts mixed array of integer IDs and strings (labels from pre-production).
     */
    private function getItemNames($ids, $modelClass)
    {
        if (empty($ids)) {
            return [];
        }

        $names = [];
        $numericIds = array_filter($ids, function ($id) {
            return is_numeric($id);
        });
        $stringLabels = array_filter($ids, function ($id) {
            return !is_numeric($id) && (string) $id !== '';
        });

        if (!empty($numericIds)) {
            $items = $modelClass::whereIn('id', $numericIds)->get();
            $names = array_merge($names, $items->pluck('name')->toArray());
        }
        if (!empty($stringLabels)) {
            $names = array_merge($names, array_values($stringLabels));
        }
        return $names;
    }

    /**
     * Add a new product.
     */
    public function store(Request $request)
    {
        if ($request->has('manufacturerCode')) {
            $mc = $request->input('manufacturerCode');
            $request->merge([
                'manufacturerCode' => ($mc !== null && trim((string) $mc) !== '') ? trim((string) $mc) : null,
            ]);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'specifications' => 'nullable|array',
            'specifications.*' => 'integer',
            'materials' => 'nullable|array',
            'materials.*' => 'integer',
            'sizes' => 'nullable|array',
            'sizes.*' => 'integer',
            'covers' => 'nullable|array',
            'covers.*' => 'nullable',
            'binding' => 'nullable|array',
            'binding.*' => 'nullable',
            'slovan' => 'nullable|array',
            'slovan.*' => 'string',
            'rig' => 'nullable|array',
            'rig.*' => 'string',
            'printerGroup' => 'nullable|string|max:255',
            'minQuantity' => 'nullable|integer|min:0',
            'productUnit' => 'nullable|string|max:255',
            'status' => 'nullable|string|max:50',
            'canEditPrice' => 'nullable|boolean',
            'totalPrice' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:5000',
            'production_steps_order' => 'nullable|array',
            'parts' => 'nullable|array',
            'parts.*' => 'array',
            'assembly' => 'nullable|array',
            'manufacturerCode' => 'nullable|string|max:120|unique:products,manufacturer_code',
        ]);

        $validator->after(function (\Illuminate\Validation\Validator $v) {
            $this->validateProductionStepsOrderPayload($v);
        });

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Total price: use provided value or calculate from items
        $totalPrice = $request->has('totalPrice') && $request->totalPrice !== null && $request->totalPrice !== ''
            ? (float) $request->totalPrice
            : $this->calculateTotalPrice(
                $request->specifications ?? [],
                $request->materials ?? [],
                $request->sizes ?? [],
                $request->covers ?? [],
                $request->binding ?? [],
                $request->printerGroup
            );

        // Get item names for storage
        $specificationNames = $this->getItemNames($request->specifications ?? [], ProductSpecification::class);
        $materialNames = $this->getItemNames($request->materials ?? [], ProductMaterial::class);
        $sizeNames = $this->getItemNames($request->sizes ?? [], ProductSize::class);
        $coverNames = $this->getItemNames($request->covers ?? [], ProductCover::class);
        $bindingNames = $this->getItemNames($request->binding ?? [], ProductBinding::class);
        $slovanNames = is_array($request->slovan) ? array_values(array_filter($request->slovan)) : [];
        $rigNames = is_array($request->rig) ? array_values(array_filter($request->rig)) : [];

        $product = Product::create([
            'name' => $request->name,
            'specifications' => $specificationNames,
            'materials' => $materialNames,
            'sizes' => $sizeNames,
            'covers' => $coverNames,
            'binding' => $bindingNames,
            'slovan' => $slovanNames,
            'rig' => $rigNames,
            'printer_group' => $request->printerGroup,
            'min_quantity' => $request->minQuantity ?? 0,
            'product_unit' => $request->productUnit,
            'status' => $request->status ?? 'active',
            'total_price' => $totalPrice,
            'can_edit_price' => $request->has('canEditPrice') ? (bool)$request->canEditPrice : false,
            'notes' => $request->notes,
            'production_steps_order' => $request->production_steps_order,
            'parts' => $request->parts ?? null,
            'assembly' => $request->assembly ?? null,
        ]);

        $product->barcode_value = Product::generateUniqueBarcodeToken();
        if ($request->filled('manufacturerCode')) {
            $product->manufacturer_code = trim($request->manufacturerCode);
        }
        $product->save();

        return response()->json([
            'success' => true,
            'message' => 'Product created successfully',
            'data' => $this->productToArrayWithEnrichedParts($product->fresh()),
        ], 201);
    }

    /**
     * Show a single product.
     */
    public function show($id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $this->productToArrayWithEnrichedParts($product),
        ]);
    }

    /**
     * Edit/update a product.
     */
    public function update(Request $request, $id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        $bv = (string) ($product->barcode_value ?? '');
        if ($bv === '' || ! preg_match('/^\d{6}$/', $bv) || str_starts_with($bv, 'DORRA-')) {
            $product->barcode_value = Product::generateUniqueBarcodeToken();
            $product->save();
        }

        if ($request->has('manufacturerCode')) {
            $mc = $request->input('manufacturerCode');
            $request->merge([
                'manufacturerCode' => ($mc !== null && trim((string) $mc) !== '') ? trim((string) $mc) : null,
            ]);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'specifications' => 'nullable|array',
            'specifications.*' => 'integer',
            'materials' => 'nullable|array',
            'materials.*' => 'integer',
            'sizes' => 'nullable|array',
            'sizes.*' => 'integer',
            'covers' => 'nullable|array',
            'covers.*' => 'nullable',
            'binding' => 'nullable|array',
            'binding.*' => 'nullable',
            'slovan' => 'nullable|array',
            'slovan.*' => 'string',
            'rig' => 'nullable|array',
            'rig.*' => 'string',
            'printerGroup' => 'nullable|string|max:255',
            'minQuantity' => 'nullable|integer|min:0',
            'productUnit' => 'nullable|string|max:255',
            'status' => 'nullable|string|max:50',
            'canEditPrice' => 'nullable|boolean',
            'totalPrice' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:5000',
            'production_steps_order' => 'nullable|array',
            'parts' => 'nullable|array',
            'parts.*' => 'array',
            'assembly' => 'nullable|array',
            'manufacturerCode' => [
                'nullable',
                'string',
                'max:120',
                Rule::unique('products', 'manufacturer_code')->ignore($id),
            ],
        ]);

        $validator->after(function (\Illuminate\Validation\Validator $v) {
            $this->validateProductionStepsOrderPayload($v);
        });

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Calculate total price if items are provided
        $specificationIds = $request->has('specifications') ? ($request->specifications ?? []) : null;
        $materialIds = $request->has('materials') ? ($request->materials ?? []) : null;
        $sizeIds = $request->has('sizes') ? ($request->sizes ?? []) : null;
        $coverIds = $request->has('covers') ? ($request->covers ?? []) : null;
        $bindingIds = $request->has('binding') ? ($request->binding ?? []) : null;

        $totalPrice = $request->has('totalPrice') && $request->totalPrice !== null && $request->totalPrice !== ''
            ? (float) $request->totalPrice
            : null;
        $printerGroupName = $request->has('printerGroup') ? $request->printerGroup : null;
        if ($totalPrice === null && ($specificationIds !== null || $materialIds !== null || $sizeIds !== null || $coverIds !== null || $bindingIds !== null || $printerGroupName !== null)) {
            $totalPrice = $this->calculateTotalPrice(
                $specificationIds ?? [],
                $materialIds ?? [],
                $sizeIds ?? [],
                $coverIds ?? [],
                $bindingIds ?? [],
                $printerGroupName
            );
        }

        // Get item names for storage
        $specificationNames = $specificationIds !== null 
            ? $this->getItemNames($specificationIds, ProductSpecification::class)
            : $product->specifications;
        $materialNames = $materialIds !== null 
            ? $this->getItemNames($materialIds, ProductMaterial::class)
            : $product->materials;
        $sizeNames = $sizeIds !== null 
            ? $this->getItemNames($sizeIds, ProductSize::class)
            : $product->sizes;
        $coverNames = $coverIds !== null 
            ? $this->getItemNames($coverIds, ProductCover::class)
            : $product->covers;
        $bindingNames = $bindingIds !== null 
            ? $this->getItemNames($bindingIds, ProductBinding::class)
            : $product->binding;
        $slovanNames = $request->has('slovan') && is_array($request->slovan) ? array_values(array_filter($request->slovan)) : ($product->slovan ?? []);
        $rigNames = $request->has('rig') && is_array($request->rig) ? array_values(array_filter($request->rig)) : ($product->rig ?? []);

        $updateData = [
            'name' => $request->has('name') ? $request->name : $product->name,
            'specifications' => $specificationNames,
            'materials' => $materialNames,
            'sizes' => $sizeNames,
            'covers' => $coverNames,
            'binding' => $bindingNames,
            'slovan' => $slovanNames,
            'rig' => $rigNames,
            'printer_group' => $request->has('printerGroup') ? $request->printerGroup : $product->printer_group,
            'min_quantity' => $request->has('minQuantity') ? ($request->minQuantity ?? 0) : $product->min_quantity,
            'product_unit' => $request->has('productUnit') ? $request->productUnit : $product->product_unit,
            'status' => $request->has('status') ? ($request->status ?? $product->status) : $product->status,
        ];

        if ($totalPrice !== null) {
            $updateData['total_price'] = $totalPrice;
        }

        if ($request->has('canEditPrice')) {
            $updateData['can_edit_price'] = (bool)$request->canEditPrice;
        }

        if ($request->has('notes')) {
            $updateData['notes'] = $request->notes;
        }

        if ($request->has('production_steps_order')) {
            $updateData['production_steps_order'] = $request->production_steps_order;
        }

        if ($request->has('parts')) {
            $updateData['parts'] = $request->parts;
        }

        if ($request->has('assembly')) {
            $updateData['assembly'] = $request->assembly;
        }

        if ($request->has('manufacturerCode')) {
            $updateData['manufacturer_code'] = $request->manufacturerCode;
        }

        $product->update($updateData);

        return response()->json([
            'success' => true,
            'message' => 'Product updated successfully',
            'data' => $this->productToArrayWithEnrichedParts($product->fresh()),
        ]);
    }

    /**
     * Public product JSON (no auth) — shared by id and token lookups.
     */
    private function publicProductPayload(Product $product): array
    {
        $enrichedParts = $this->enrichPartsWithMachineNames($product->parts ?? []);

        return [
            'id' => $product->id,
            'name' => $product->name,
            'specifications' => $product->specifications ?? [],
            'materials' => $product->materials,
            'sizes' => $product->sizes,
            'covers' => $product->covers,
            'binding' => $product->binding,
            'printer_group' => $product->printer_group,
            'min_quantity' => $product->min_quantity,
            'product_unit' => $product->product_unit,
            'status' => $product->status,
            'total_price' => $product->total_price,
            'notes' => $product->notes,
            'production_steps_order' => $product->production_steps_order ?? [],
            'parts' => $enrichedParts,
            'assembly' => $product->assembly ?? null,
            'barcode_value' => $product->barcode_value,
            'manufacturer_code' => $product->manufacturer_code,
        ];
    }

    /**
     * Normalize manufacturer / vendor scan codes for comparison (spaces, hyphens, case).
     */
    private function normalizeManufacturerScanKey(string $code): string
    {
        $s = preg_replace('/[\s\-_]+/u', '', trim($code));

        return mb_strtolower($s, 'UTF-8');
    }

    /**
     * Public lookup by internal 6-digit token or external manufacturer code (discover / vendor barcode).
     */
    public function publicLookupByScan(Request $request): JsonResponse
    {
        $code = $request->query('code');
        if ($code === null || trim((string) $code) === '') {
            return response()->json(['message' => 'Missing code'], 422);
        }
        $code = trim((string) $code);

        $digitsOnly = preg_replace('/\D/', '', $code);
        if (strlen($digitsOnly) === 6) {
            $byBarcode = Product::where('barcode_value', $digitsOnly)->first();
            if ($byBarcode) {
                return response()->json($this->publicProductPayload($byBarcode));
            }
        }

        $norm = $this->normalizeManufacturerScanKey($code);
        if ($norm === '') {
            return response()->json(['message' => 'Product not found'], 404);
        }

        $product = Product::query()
            ->whereNotNull('manufacturer_code')
            ->where(function ($q) use ($code, $norm) {
                $q->where('manufacturer_code', $code)
                    ->orWhereRaw(
                        'LOWER(REPLACE(REPLACE(REPLACE(TRIM(manufacturer_code), "-", ""), " ", ""), "_", "")) = ?',
                        [$norm]
                    );
            })
            ->first();

        if (! $product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        return response()->json($this->publicProductPayload($product));
    }

    /**
     * Public product details (no auth) — for barcode / QR landing page.
     */
    public function publicShow($id): JsonResponse
    {
        $product = Product::findOrFail($id);

        return response()->json($this->publicProductPayload($product));
    }

    /**
     * Public product lookup by 6-character barcode token (discover / wand scan).
     */
    public function publicShowByToken(string $token): JsonResponse
    {
        $normalized = preg_replace('/\D/', '', $token);
        if (strlen($normalized) !== 6) {
            return response()->json(['message' => 'Invalid token'], 404);
        }

        $product = Product::where('barcode_value', $normalized)->first();
        if (! $product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        return response()->json($this->publicProductPayload($product));
    }

    /**
     * Delete a product.
     */
    public function destroy($id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        $product->delete();

        return response()->json([
            'success' => true,
            'message' => 'Product deleted successfully',
        ]);
    }
}

