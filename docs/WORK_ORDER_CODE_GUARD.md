# Work Order System — Code Guard

> ⚠️ AUTO-GENERATED FROM LIVE CODE — 2026-04-28. Update this file whenever the work order pipeline changes.

> READ THIS BEFORE TOUCHING ANY WORK ORDER CODE.  
> These rules exist because the work order pipeline is a tightly coupled system.  
> Breaking one rule breaks the entire production floor.

## SECTION A — Absolute Invariants (Never Change These)

### A1 — `item_status` After Product-Section Sync Is `waiting`

**RULE:** Rows created by `WorkOrderController::createWorkOrderItemFromProductPart()` MUST use `item_status = 'waiting'`.

**REASON:** Execution start runs `initializeItems()` which expects to promote the correct subset to `pending`. Items must not all be scannable before «بدأ التنفيذ».

**NOTE:** Other creation paths (`tryCreateLegacyPrinterItem`, `WorkOrderInventoryService::buildItemData`, `ProductSlotReservationService::reserveForWorkOrder`) currently create rows with **`pending`**. Do not assume every row is `waiting` immediately after `store()` — only after `initializeItems()` is the sequential gate authoritative.

**FILE:** `WorkOrderController.php`, `WorkOrderInventoryService.php`, `ProductSlotReservationService.php`

### A2 — Sequential Unlock Chain

**RULE:** Only the first eligible row(s) per lane / simple chain should be `pending` after `initializeItems()`. Others remain `waiting` until `tryUnlockNextSlotAfterItemCompleted` promotes them.

**RULE:** The promotion `waiting` → `pending` is implemented in:

- `WorkOrderExecutionService::initializeItems()`
- `WorkOrderExecutionService::tryUnlockCollectorIfReady()`
- `WorkOrderInventoryService::tryUnlockNextSlotAfterItemCompleted()` (primary)
- `WorkOrderItemScanController::scanDone` (loops `$item->unlocksItems` — only effective if `unlocked_by_item_id` is populated; **currently nothing sets this FK** except nulling in `initializeItems`)

**VIOLATION:** Setting arbitrary items to `pending` outside these paths breaks sequencing.

**FILES:** `WorkOrderInventoryService.php`, `WorkOrderExecutionService.php`, `WorkOrderItemScanController.php`

### A3 — Machine Queue Filter (Whitelist)

**RULE:** Machine-facing queries MUST use:

```php
->whereIn('item_status', ['pending', 'in_progress'])
```

and **`forMachineScreen`**, which adds `where('is_collector', false)` when the column exists.

**REASON:** Blacklist filters would include unexpected future statuses.

**FILES:** `MachineController::queue()`, `MachineController::machineQueue()`, `PrinterGroupController::productionWorkOrders()` (active count + queue; uses whitelist + collector exclusion).

### A4 — `sections[]` Payload Shape

**RULE:** Laravel validation in `WorkOrderController::store` requires:

- `sections.*.sectionTitle`, `parts`, `parts.*.label`, `quantity`, `unitPrice`, `total`

**RULE:** Product-selector detection uses **`descriptionLines` entries with `label === 'machine_id'`** (`WorkOrderInventoryService::isProductSelectorSection`).

**FORBIDDEN:** Renaming metadata labels **`machine_id`** or **`printer_group_id`** without updating `createWorkOrderItemFromProductPart` and all frontend writers.

#### Reserved `descriptionLines` label names (do not rename)

| Label | Scope | Value format | Purpose |
|---|---|---|---|
| `machine_id` | all steps | numeric string | Backend production item detection |
| `printer_group_id` | printing steps | numeric string | Backend queue row assignment |
| `عدد النسخ` | product mode all steps | numeric string | `productCopies` multiplier — used by summary card breakdown |
| `أوجه الطباعة` | printing steps (manual + product) | `"1"` or `"2"` | Faces detection for B4 summary card annotation |
| `أوجه السلوفان` | slovan steps | `"1"` or `"2"` | Faces detection for B4 summary card annotation |
| `كمية الورق الفعلي` | manual printing | numeric string | Actual sheet count after faces calculation |

**NOTE:** `أوجه الطباعة` must be stored as the **numeric string** `"1"` or `"2"` (not Arabic "وجه واحد"/"وجهين") because summary card code does `=== "2"` comparison via `getDescriptionValue`.

### A5 — `part.label` Rule

**RULE:** `part.label` MUST be the **production step name** (e.g. **الطباعة**), never a free-text spec (material name alone, etc.) in product-selector flows.

**REASON:** `item_name` and flowcharts use `sectionTitle` + `part.label`; wrong labels duplicate nodes.

### A6 — `steps_progress` Backend ↔ Frontend Sync

**RULE:** `WorkOrderStepGenerator::generateWorkOrderSteps()` (PHP) and `generateWorkOrderSteps()` in `frontend/lib/work-order-steps.ts` MUST stay logically aligned for invoice step squares.

**CAUTION:** PHP uses `WorkOrderProductionSyncPlanner::sectionSegments` / `orderedProductRows`. TypeScript iterates **flat `sections` array** only — **divergence is possible** for complex consecutive product blocks. Treat any planner change as requiring a TS update.

**RULE:** Neither file currently appends a synthetic **`collector`** id to the generated list; collector is a **`work_order_item`**, not automatically a `steps_progress` row from `WorkOrderStepGenerator`.

**FILES:** `backend/app/Support/WorkOrderStepGenerator.php`, `frontend/lib/work-order-steps.ts`

### A7 — Barcode Token Formats

**RULE:** `WorkOrderItemBarcodeService` uses prefixes **`PR-`** and **`PD-`** with numeric suffixes. Work order barcode is **`WR` + 5 digits**.

**REASON:** Changing prefixes breaks routing in `WorkOrderItemScanController` and printed labels in the wild.

**SERVICE:** `App\Services\WorkOrderItemBarcodeService` — do not bypass for production tokens.

### A8 — Collector Item Isolation

**RULE:** Collector rows (`is_collector = true`) MUST NOT appear in machine queues (`scopeForMachineScreen` excludes them).

**RULE:** Collector is created only in `WorkOrderExecutionService::ensureCollectorItem()` (guarded: one collector, only if production items exist).

**RULE:** Collector unlock **only** via `tryUnlockCollectorIfReady` (not generic lane unlock).

**RULE:** Final work-order completion for execution path goes through `finalizeWorkOrderAfterCollector` or delivery-handoff release — do not set `execution_status = completed` from random item completions without reviewing `markWorkOrderItemFullyCompleted` / `tryUnlockNextSlotAfterItemCompleted`.

---

## SECTION B — Methods You Must Not Refactor Without Reading This First

| Method | File | Purpose | Calls (summary) | Called by |
|--------|------|---------|-------------------|-----------|
| `store(Request)` | `WorkOrderController.php` | Create WO, balance deduct, sync production items | `syncProductionStagesFromSections`, `reserveAll`, `ProductSlotReservationService::reserveForWorkOrder`, etc. | Route `POST /work-orders` |
| `start(int $id)` | `WorkOrderController.php` | Reserve slots + start execution | `reservePhysicalSlotsForWorkOrder`, `syncReservationMapFromItems`, `reserveInventoryStandCellsIfNeeded`, `initializeWorkOrderSteps` | Route `POST /work-orders/{id}/start` |
| `completeExecutionStep(int $id, string $stepId)` | `WorkOrderController.php` | Dashboard step completion | `WorkOrderExecutionService::completeWorkOrderStep` | `PATCH .../steps/{stepId}/complete` |
| `initializeWorkOrderSteps(int $workOrderId)` | `WorkOrderExecutionService.php` | Sets execution fields + steps_progress + items | `initializeItems`, `ensureCollectorItem`, `assignExecutionBarcodes`, `buildLegacyStepsProgress` | `WorkOrderController::start` |
| `initializeItems(WorkOrder $workOrder)` | `WorkOrderExecutionService.php` | private — sequential pending/waiting | DB transaction, `WorkOrderItemBarcodeService::assignExecutionBarcodes` | `initializeWorkOrderSteps` |
| `tryUnlockCollectorIfReady(int $workOrderId)` | `WorkOrderExecutionService.php` | Collector waiting → pending | DB update | `tryUnlockNextSlotAfterItemCompleted`, `syncWorkOrderItemsWithLegacySectionStep` |
| `scanStart(Request, string $token)` | `WorkOrderItemScanController.php` | PR scan | `transactionBeginPendingItemsOnMachine`, `scanStartViaWorkOrderExecutionBarcode` | Public API |
| `scanDone(Request, string $token)` | `WorkOrderItemScanController.php` | PD scan | `markWorkOrderItemFullyCompleted`, `tryUnlockNextSlotAfterItemCompleted`, delivery hint | Public API |
| `tryUnlockNextSlotAfterItemCompleted(WorkOrderItem $completedItem)` | `WorkOrderInventoryService.php` | Lane / assembly / simple chain unlock | `finalizeWorkOrderAfterCollector`, `tryUnlockCollectorIfReady` | `scanDone`, `completeItemStep`, legacy sync |
| `assignExecutionBarcodes(WorkOrder $workOrder)` | `WorkOrderItemBarcodeService.php` | WO-level PR/PD | DB allocate | `initializeItems` |
| `generateWorkOrderSteps(WorkOrder $workOrder)` | `WorkOrderStepGenerator.php` | Step list for progress | `WorkOrderProductionSyncPlanner` | `buildLegacyStepsProgress`, invoice-derived flows |
| `releaseMachineAndMainSlotsForDelivery(int $workOrderId)` | `WorkOrderInventoryService.php` | Free digital slots | DB update | `finalizeWorkOrderAfterCollector`, `runDeliveryHandoffRelease` |
| `syncProductionStagesFromSections(WorkOrder, bool)` | `WorkOrderController.php` | private — items from sections | `createWorkOrderItemFromProductPart`, `tryCreateLegacyPrinterItem`, barcode backfill | `store`, `update` |

---

## SECTION C — Status Transition Rules

### Allowed `item_status` transitions (implemented paths)

| From | To | Mechanism |
|------|-----|-----------|
| (new from product part sync) | `waiting` | `createWorkOrderItemFromProductPart` |
| (new legacy / payload / ready product) | `pending` | `tryCreateLegacyPrinterItem`, `buildItemData`, `ProductSlotReservationService` |
| `waiting` | `pending` | `initializeItems`, `tryUnlockNextSlotAfterItemCompleted`, `tryUnlockCollectorIfReady`, `scanDone` on `unlocksItems` (if FK used) |
| `pending` | `in_progress` | `transactionBeginPendingItemsOnMachine` (scan PR) |
| `in_progress` | `completed` | `markWorkOrderItemFullyCompleted` |
| `waiting` / `pending` / `in_progress` | `completed` | `runDeliveryHandoffRelease` (collector bulk update) |

### Forbidden (bugs)

- `waiting` → `in_progress` **without** `pending` in between (per-item token path) — blocked by `scanStart`.
- Arbitrary `completed` → anything (no downgrade path implemented).

### `pending` → `completed` via PD only when `in_progress`

**Actual:** `scanDone` requires `item_status === 'in_progress'`. PD on `pending` → **422** **«يجب بدء التنفيذ أولاً قبل الإتمام»**.

---

## SECTION D — Fields That Are Backend-Only (Never Render to User)

Use judgment for operator UIs:

- Raw `machine_id` / `printer_group_id` **numeric IDs** in tables — prefer machine name / slot label.
- `unlocked_by_item_id` — internal (and currently unused for chaining).
- `delivery_handoff_token` — treat as opaque scan token; do not expose in public marketing copy.
- Client PII and prices on **public** scan endpoints — already curated; never expand casually.

`MachineItemDetailSheet` intentionally shows operational fields (invoice number, slot labels, step specs).

---

## SECTION E — The Five Files That Must Stay in Sync

1. **`WorkOrderStepGenerator.php`** ↔ **`frontend/lib/work-order-steps.ts`** (step list / ids)  
2. **`WorkOrderItem` model / DB** ↔ **`frontend/lib/api.ts`** `WorkOrderItem.item_status` union  
3. **`MachineController` machine queue** ↔ **`PrinterGroupController::productionWorkOrders`** whitelist semantics + collector exclusion  
4. **Frontend section builders** (`work-order/new`, `new-invoice-print-form-cards`) ↔ **`WorkOrderController` / `WorkOrderInventoryService::isProductSelectorSection`** / `createWorkOrderItemFromProductPart`  
5. **Public scan behavior** ↔ **`frontend/lib/item-barcode-scan.ts`** token classification

---

## SECTION F — What «Adding a New Step Type» Requires

1. Manual invoice UI: step chip + form branch in `new-invoice-print-form-cards.tsx` (and any manual order array).  
2. Product form: `steps_flags` / `production_steps_order` in `add-product-form.tsx`.  
3. Backend product reservation: `ProductSlotReservationService` (`STEP_PART_KEY`, `buildProcessStep`, `resolveMachineId`).  
4. `WorkOrderStepGenerator` + **`work-order-steps.ts`** if the step must appear in `steps_progress` / invoice tracker.  
5. `WorkOrderLiveProcessMap` / `work-order-process-map-pdf` if the floor map must visualize it.  
6. Re-test `initializeItems` lane keys (`itemProductionLaneKey`) for Arabic names containing separators.
7. **Product mode pricing:** If the new step has its own pricing table, add a handler inside `renderDynamicFinishBlock`'s `stepSubtotal` IIFE (`sk === "new_step_key"` branch). If it is a service-based step like القص/البشر, call `resolveCutOrBashrLine(group, kindField, machineField, productCopies)` — pass `productCopies`, NOT `qty`.
8. **`descriptionLines`:** Include `{ label: 'عدد النسخ', value: String(productCopies) }` so summary card breakdown works. If the step has a faces multiplier, store `{ label: 'أوجه الخطوة', value: "1" | "2" }` using the numeric string format.
9. **Manual mode subtotals (B3):** Add a corresponding `manualXTotal` inline `const` before the JSX `return` and render it below the step's triggered section, respecting `!hidePrices`.

---

## SECTION G — What «Adding a New Work Order Mode» Requires

1. Emit **`sections[]`** passing Laravel validation.  
2. If production tracking is needed, either:  
   - include **`machine_id`** / **`printer_group_id`** metadata lines for product-style detection, or  
   - extend **`tryCreateLegacyPrinterItem`** / new sync branch.  
3. Keep **`part.label`** as step name for multi-part flows.  
4. Ensure new rows participate correctly in **`initializeItems`** (lane vs simple vs assembly).  
5. Document the mode in **`WORK_ORDER_COMPLETE_GUIDE.md` §2**.

---

*End of WORK_ORDER_CODE_GUARD.md*
