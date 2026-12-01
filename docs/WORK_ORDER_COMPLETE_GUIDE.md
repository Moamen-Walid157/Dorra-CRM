# Work Order System — Complete Implementation Guide

> ⚠️ AUTO-GENERATED FROM LIVE CODE — 2026-04-26. Update this file whenever the work order pipeline changes.

> Last updated: 2026-04-26  
> Stack: Next.js (frontend) + Laravel (backend)  
> This document reflects the live codebase.

## Table of Contents

1. [Core Concepts & Data Model](#1-core-concepts--data-model)
2. [Work Order Creation — Two Paths](#2-work-order-creation--two-paths)
   - [2a. Manual Mode (طباعة tab, no product selected)](#2a-manual-mode-طباعة-tab-no-product-selected)
   - [2b. Product-Selector Mode (product chosen from dropdown)](#2b-product-selector-mode-product-chosen-from-dropdown)
3. [The `sections[]` Payload — Exact Shape](#3-the-sections-payload--exact-shape)
4. [`work_order_items` — Creation, Fields, and Status Machine](#4-work_order_items--creation-fields-and-status-machine)
5. [Execution Start — «بدأ التنفيذ»](#5-execution-start--بدأ-التنفيذ)
6. [Sequential Step Locking](#6-sequential-step-locking)
7. [Machine Screens — Queue Logic and Display Rules](#7-machine-screens--queue-logic-and-display-rules)
8. [Barcode Scanning — Every Case](#8-barcode-scanning--every-case)
9. [Real-Time Tracking (`/machine-screens/work-orders/{id}`)](#9-real-time-tracking-machine-screensworkordersid)
10. [Work Order Cards List (`/machine-screens/work-orders`)](#10-work-order-cards-list-machine-screensworkorders)
11. [Collector Step](#11-collector-step)
12. [Work Order Completion](#12-work-order-completion)
13. [`steps_progress` — Backend ↔ Frontend](#13-steps_progress--backend--frontend)
14. [Slot Reservation](#14-slot-reservation)
15. [Barcode Token Formats](#15-barcode-token-formats)
16. [API Reference](#16-api-reference)
17. [Frontend State Reference](#17-frontend-state-reference)
18. [Error Cases & Expected Responses](#18-error-cases--expected-responses)
19. [File Map](#19-file-map)

---

## 1. Core Concepts & Data Model

### 1.1 `work_orders` columns (from `App\Models\WorkOrder` + migrations referenced in `docs/CODEBASE_GUARD.md`)

| Column | PHP / DB type | Nullable | Purpose |
|--------|---------------|----------|---------|
| `id` | bigint PK | no | Primary key |
| `invoice_number` | string | no | Auto: `WO-YYYY-NNNN` via `WorkOrder::generateInvoiceNumber()` |
| `barcode_value` | string | yes | Unique work-order barcode `WR` + 5 digits |
| `execution_barcode_start` | string | yes | Work-order-level PR token (when columns exist) |
| `execution_barcode_done` | string | yes | Work-order-level PD token |
| `client_id` | FK | no | Client |
| `created_by` | FK users | no | Creator |
| `delivery_date` | date | yes | Delivery date |
| `delivery_after_minutes` | int | yes | Timer hint |
| `notes` | text | yes | Notes (max 5000 on create) |
| `pdf_file_path` | string | yes | Path under `storage/app/` |
| `without_files` | boolean | no | Flag |
| `print_option` | string | yes | Print option key |
| `service_option` | string | yes | Service option key |
| `sections` | JSON → array | yes | Invoice sections (`sectionTitle`, `parts[]`) |
| `inventory_deduction` | JSON | yes | Legacy single deduction object |
| `main_stand_cell_id` | FK | yes | Reserved cell on main delivery stand |
| `delivery_handoff_token` | string | yes | Legacy `DH-…` token lookup |
| `delivery_handoff_scanned_at` | datetime | yes | When delivery handoff was scanned |
| `total` | decimal(10,2) | yes | Invoice total |
| `status` | string | no | `draft`, `confirmed`, `completed`, `cancelled` |
| `steps_progress` | JSON | yes | Execution tracker rows for dashboard UI |
| `execution_status` | string | no | `not_started`, `in_progress`, `completed` |
| `execution_started_at` | datetime | yes | Set on start |
| `ready_product_ids` | JSON | yes | Ready product lines / legacy ids |
| `ready_product_items` | JSON | yes | Per-line metadata (e.g. `sheet_count`) |
| `product_slot_reservations` | JSON | yes | Map from `ProductSlotReservationService` |
| `items_initialized` | boolean | yes | After first successful `initializeItems()` |
| `created_at`, `updated_at` | timestamp | yes | Laravel timestamps |

**Relationships (model):** `client`, `creator`, `productionSteps`, `workOrderItems`, `mainInventorySlot`, `mainStandCell`.

### 1.2 `work_order_items` columns (from `App\Models\WorkOrderItem` + `CODEBASE_GUARD`)

| Column | Type | Nullable | Purpose |
|--------|------|----------|---------|
| `id` | bigint PK | no | |
| `work_order_id` | FK | no | Parent work order |
| `machine_id` | FK machines | yes | Physical machine (nullable for group-only rows) |
| `printer_group_id` | FK printer_groups | yes | Printer group tab / screen matching |
| `item_name` | string | no | Display name (section title or `sectionTitle — part.label`) |
| `quantity` | int | no | Quantity |
| `process_steps` | JSON | no | Step objects (`id`, `name` or `title`, `status`, …) |
| `item_status` | string | no | `waiting`, `pending`, `in_progress`, `completed` |
| `machine_slot_id` | FK | yes | Reserved machine slot |
| `machine_slot_label` | string | yes | Human-readable slot label |
| `sort_order` | int | no | Ordering / wave grouping |
| `barcode_start`, `barcode_done` | string | yes | Per-item PR/PD tokens |
| `unlocked_by_item_id` | FK self | yes | **Schema supports** predecessor link; app code **clears** this in `initializeItems()`; **no current writer** sets it — sequential unlock is implemented in `WorkOrderInventoryService::tryUnlockNextSlotAfterItemCompleted` |
| `is_collector` | boolean | yes | Final collector row when column exists |
| `stand_id`, `cell_id` | FK | yes | Inventory stand cells when enabled |
| `started_at`, `completed_at` | datetime | yes | Timestamps |
| `created_at`, `updated_at` | timestamp | yes | |

### 1.3 Relationships diagram (text)

```
work_orders 1 ── * work_order_items
work_order_items * ── 1 machines (optional)
work_order_items * ── 1 printer_groups (optional)
machines * ── 0..1 printer_groups (machines.printer_group_id)
```

Queue visibility uses `WorkOrderItem::scopeForMachineScreen`: match `machine_id` **or** (`machine_id` null/0 **and** `printer_group_id` in groups resolved for the machine via `PrinterGroupMachineResolver`).

### 1.4 Status enumerations (exact strings in code)

| Layer | Values |
|-------|--------|
| `work_order_items.item_status` | `waiting`, `pending`, `in_progress`, `completed` |
| `work_orders.execution_status` | `not_started`, `in_progress`, `completed` (empty treated as `not_started` in several places) |
| `work_orders.status` | `draft`, `confirmed`, `completed`, `cancelled` |
| `process_steps[].status` (typical) | `pending`, `available`, `in_progress`, `completed` |

---

## 2. Work Order Creation — Two Paths

### 2a. Manual Mode (طباعة tab, no product selected)

**Frontend:** `frontend/app/work-order/new/page.tsx` + `frontend/components/dashboard/new-invoice-print-form-cards.tsx` (`NewInvoicePrintForm`).

1. Each click **«إضافة»** on the print form appends a row to `orderItems`; each row holds `sections` (`PreProductionSection[]`) built by the form.
2. `preProductionSections = orderItems.flatMap((i) => i.sections)` — flattened for summary and save.
3. Machine / printer group choices are stored inside each part’s `descriptionLines` as `{ label, value }` pairs (e.g. **«ماكينة الطباعة»** with display value; metadata lines use exact labels **`machine_id`** and **`printer_group_id`** with numeric string values where the product-selector path uses them).
4. On **«حفظ»**, `normalizeSectionsForWorkOrderApi(allSections)` ensures every part has `label`, `quantity`, `unitPrice`, `total` (required by Laravel validation).
5. The page builds `work_order_items` for the API from sections where a tracked machine or group exists (`WorkOrderItemInput`-style rows with `process_steps` as string array of section titles — see `handleSave` / builder logic in `page.tsx`).
6. **POST** `/api/work-orders` with JSON or multipart (`data` + `pdf_file`). Payload includes `sections`, optional `work_order_items`, `inventory_deductions`, `ready_products`, etc.

**Manual step order:** Driven by the print form’s tab/chip flow (`manualStepOrder` / step types are configured in `new-invoice-print-form-cards.tsx` — each added section gets a `sectionTitle` such as **الطباعة**, **ماكينة الطباعة**, **السلوفان**, etc.).

### 2b. Product-Selector Mode (product chosen from dropdown)

**Detection (backend):** `WorkOrderInventoryService::isProductSelectorSection($section)` returns true if **any** part has a `descriptionLines` entry with `label === 'machine_id'`.

**Frontend:** Dynamic sections per selected `Product`: parts come from `product.parts`, `production_steps_order` is read via `flattenProductionStepsOrder` / `normalizeProductionStepsOrder`. Per-step UI groups (طباعة، سلوفان، …) write **`machine_id`** (and optionally **`printer_group_id`**) into `descriptionLines`. Assembly rows are flagged in the planner meta (`WorkOrderProductionSyncPlanner::parsePartMeta` / `is_assembly`).

**Section shape:** `sectionTitle` is typically **`[product name]`**; each `part.label` is the **step name** (e.g. **الطباعة**), not a material name. **`createWorkOrderItemFromProductPart`** builds `item_name` as `sectionTitle — part.label` when both differ.

---

## 3. The `sections[]` Payload — Exact Shape

Laravel validation (`WorkOrderController::store`):

- `sections.*.sectionTitle` — required string  
- `sections.*.parts.*.label` — required string  
- `sections.*.parts.*.quantity`, `unitPrice`, `total` — required numeric ≥ 0  
- Optional: `descriptionLines[]` with `{ label, value }`, `notes`

**Rules:**

- **Product-selector sections:** detected by `machine_id` in `descriptionLines`.  
- **Legacy manual printer sections:** **no** `machine_id` line; backend uses `tryCreateLegacyPrinterItem` for **«ماكينة الطباعة»** / **«الطباعة»** naming.
- **Metadata lines:** `machine_id` and `printer_group_id` must keep **exact** label strings for `createWorkOrderItemFromProductPart` and slot assignment.

**Annotated examples (conceptual):**

_Manual — طباعة + ريجة (simplified):_

```json
[
  {
    "sectionTitle": "الطباعة",
    "parts": [{
      "label": "الطباعة",
      "descriptionLines": [
        { "label": "خامة", "value": "كوشيه" },
        { "label": "ماكينة الطباعة", "value": "مجموعة أوفست — HP1" }
      ],
      "quantity": 100,
      "unitPrice": 2,
      "total": 200
    }]
  },
  {
    "sectionTitle": "الريجة",
    "parts": [{
      "label": "الريجة",
      "descriptionLines": [{ "label": "النوع", "value": "لمعة" }],
      "quantity": 1,
      "unitPrice": 50,
      "total": 50
    }]
  }
]
```

_Product-selector — one product, two parts (simplified):_

```json
[
  {
    "sectionTitle": "كتاب التخرج",
    "parts": [
      {
        "label": "الطباعة",
        "descriptionLines": [
          { "label": "machine_id", "value": "12" },
          { "label": "printer_group_id", "value": "3" }
        ],
        "quantity": 1,
        "unitPrice": 100,
        "total": 100
      },
      {
        "label": "التجليد",
        "descriptionLines": [{ "label": "machine_id", "value": "5" }],
        "quantity": 1,
        "unitPrice": 40,
        "total": 40
      }
    ]
  }
]
```

**Display filtering:** Admin-facing invoice UI may show all lines; operator **`step_spec_details`** in scan responses is built by `formatInvoiceSectionForOperator` — it does **not** strip `machine_id` / `printer_group_id` by name in that formatter (lines are included if label/value non-empty). Machine screen detail emphasis is on human-readable fields in `MachineItemDetailSheet` (step detail keys like `material`, `size`, …).

---

## 4. `work_order_items` — Creation, Fields, and Status Machine

### 4.1 Who creates items at save time?

| Path | Initial `item_status` | Code |
|------|----------------------|------|
| `syncProductionStagesFromSections` → `createWorkOrderItemFromProductPart` | **`waiting`** | `WorkOrderController` |
| `syncProductionStagesFromSections` → `tryCreateLegacyPrinterItem` | **`pending`** | `WorkOrderInventoryService` |
| `reserveAll` → `createWorkOrderItemsOnly` → `buildItemData` | **`pending`** | `WorkOrderInventoryService` |
| `ProductSlotReservationService::reserveForWorkOrder` | **`pending`** | per ready-product step row |

**Important:** The guard doc statement “all items start `waiting` at store()” is **not universally true**: legacy printer sync and explicit `work_order_items` payload use **`pending`**. After **«بدأ التنفيذ»**, `initializeItems()` recomputes `waiting` / `pending` for the sequential pipeline.

### 4.2 Transition graph (operational)

```
[store — various] → waiting OR pending (see table above)
[POST /work-orders/{id}/start → initializeItems] → first unlocked rows pending, others waiting
[scan PR / execution PR] pending → in_progress (transactionBeginPendingItemsOnMachine)
[scan PD / execution PD] in_progress → completed (markWorkOrderItemFullyCompleted)
[tryUnlockNextSlotAfterItemCompleted] → next row(s) waiting → pending (lane / simple / assembly rules)
[tryUnlockCollectorIfReady] → collector waiting → pending
[collector PD scan] → completed → finalizeWorkOrderAfterCollector (WO execution + status)
[delivery handoff API] → QC auto-complete, collector forced completed, stand release, slots release
```

### 4.3 `sort_order`

Assigned by `WorkOrderProductionSyncPlanner` for product segments (waves / parallel slots share the same `sort_order`). Legacy items use incremental order in `syncProductionStagesFromSections`. Ready-product items use per-slot `sort_order` from `ProductSlotReservationService`.

---

## 5. Execution Start — «بدأ التنفيذ»

**Route:** `POST /api/work-orders/{id}/start` → `WorkOrderController::start(int $id)`.

**Phase 1 — DB transaction:**

1. `WorkOrder::lockForUpdate()->findOrFail($id)`
2. Require `execution_status` empty or `not_started`; else 422 **«تم بدء التنفيذ بالفعل»**
3. `WorkOrderInventoryService::reservePhysicalSlotsForWorkOrder($workOrder)`  
   - `assignMachinesForPrinterGroupItems`  
   - Reserve `machine_inventory_slots` per item with `machine_id` and null slot  
   - Reserve one `main_inventory_slots` row if none exists  
   - Throws `ValidationException` if no free slot (Arabic message)
4. `(new ProductSlotReservationService())->syncReservationMapFromItems($workOrder->fresh())`
5. `reserveInventoryStandCellsIfNeeded($workOrder)` — main stand cell + per-machine cells when schema present

**Phase 2 — outside first transaction:**

6. `WorkOrderExecutionService::initializeWorkOrderSteps($id)`  
   - Sets `steps_progress`, `execution_status = in_progress`, `execution_started_at`  
   - Initializes per-item `process_steps` statuses  
   - Calls `initializeItems()`, sets `items_initialized`, `ensureCollectorItem()`, refreshes `steps_progress`  
   - Calls `WorkOrderItemBarcodeService::assignExecutionBarcodes($workOrder)` when columns exist

**Frontend:** `workOrderApi.startExecution(id)` → `POST` with empty body. `work-order-invoice-history.tsx` updates `selected` / list, then prints `execution_barcode_start` / `execution_barcode_done` via `printExecutionBarcodes` when present, else pending `item_barcodes`.

---

## 6. Sequential Step Locking

- **Only one “active” unlock pattern per lane:** `initializeItems()` sets the first open row(s) per product lane / simple chain to `pending`; others `waiting`.
- **After PD:** `markWorkOrderItemFullyCompleted` → `tryUnlockNextSlotAfterItemCompleted` evaluates **lane key** (`itemProductionLaneKey`), **sort_order** waves, **assembly** gating (`allNonAssemblyItemsCompletedForProduct`), and **simple** global chain (items without product prefix).
- **`tryUnlockCollectorIfReady`:** When no non-collector item has `item_status != completed`, sets collector from `waiting` to `pending`.
- **Scanning `waiting`:** `scanStart` returns **422** with **«هذا العنصر في الانتظار — يجب اكتمال المرحلة السابقة أولاً»** for per-item PR tokens.

There is **no** `WorkOrderItemScanController::unlockNextItem` method — unlock is in **`WorkOrderInventoryService::tryUnlockNextSlotAfterItemCompleted`**. `scanDone` also loops `$item->unlocksItems` (would only apply if `unlocked_by_item_id` were populated).

---

## 7. Machine Screens — Queue Logic and Display Rules

### 7.1 Authenticated JSON queues

- **`GET /api/machines/{code}/queue`** — `MachineController::queue`  
  - `WorkOrderItem::forMachineScreen($machine)`  
  - `whereIn('item_status', ['pending', 'in_progress'])`  
  - Ordering: `FIELD(item_status, 'in_progress', 'pending')`, then `sort_order`

- **`GET /api/machines/{code}/machine-queue`** — `MachineController::machineQueue`  
  - Same whitelist filter via `forMachineScreen` (includes `where('is_collector', false)` inside scope when column exists)  
  - Same `whereIn(['pending','in_progress'])`

### 7.2 `forMachineScreen` scope (`WorkOrderItem.php`)

- Excludes collector when `is_collector` column exists.  
- `(machine_id = machine.id) OR ((machine_id NULL or 0) AND printer_group_id IN resolver(machine)))`

### 7.3 Frontend `MachineScreenView`

- Loads `machineApi.getSlotsWithStatus` + `machineApi.getMachineQueue`.  
- **SSE:** `useMachineEvents` → `GET /api/machines/{code}/events`; on `update`, merges items/slots.  
- **Polling:** `refreshMachineData` every **5 s** when tab visible; cache-bust query on machine-queue and slots.  
- **Scan:** `useMachineBarcodeScan` → public `POST` scan endpoints with `?machine_code=`.

---

## 8. Barcode Scanning — Every Case

**Base URL:** `/api/public/…` (no auth). Optional `machine_code` query for machine mismatch checks.

| Case | Endpoint | Behavior |
|------|----------|----------|
| **8a. PR on pending (per-item token)** | `POST /api/public/items/scan-start/{token}` | `transactionBeginPendingItemsOnMachine` → `item_status = in_progress`, first open process step → `available`. JSON success + `scanStartStepPayload`. |
| **8b. PR on in_progress** | same | **200**, `reminder: true`, message **«تعليمات المرحلة الحالية»**, same payload shape. |
| **8c. PD on in_progress** | `POST /api/public/items/scan-done/{token}` | `markWorkOrderItemFullyCompleted`, merge `unlocked_next` from lane unlock + slot helper, optional `delivery_handoff` hint when all items complete. |
| **8d. PD on pending** | same | **422**, message **«يجب بدء التنفيذ أولاً قبل الإتمام»** (`match` branch for `pending`). |
| **8e. PR on waiting** | scan-start | **422**, **«هذا العنصر في الانتظار — يجب اكتمال المرحلة السابقة أولاً»**. |
| **8f. PR/PD on completed** | scan-start / scan-done | **422**, **«هذا العنصر مكتمل بالفعل»**. |
| **8g. Unknown token** | either | **404**, **«باركود غير معروف»**. |
| **8h. Work-order execution PR** | scan-start | Resolves `WorkOrder` by `execution_barcode_start`, requires `machine_code`, picks pending/in_progress row **on that machine**; same transition as 8a. |
| **8i. Work-order execution PD** | scan-done | Resolves by `execution_barcode_done`, finds `in_progress` item on machine, completes it. |
| **8j. Delivery handoff (PD / done token)** | `POST /api/public/work-orders/delivery-handoff-by-done/{token}` | Resolves work order from done barcode; validates production complete (excluding QC + collector); `runDeliveryHandoffRelease`. |
| **8k. Delivery handoff (DH legacy)** | `POST /api/public/work-orders/delivery-handoff/{token}` | Looks up `delivery_handoff_token` on `work_orders`. |

**`assertMachineMatchesRequest`:** If `machine_code` present and item not visible on that machine → **422** wrong-screen Arabic message.

---

## 9. Real-Time Tracking (`/machine-screens/work-orders/{id}`)

- **Page:** `frontend/app/machine-screens/work-orders/[id]/page.tsx`
- **Hook:** `useWorkOrderLive(id, { pollIntervalMs: 1200, pollIntervalHiddenMs: 15000 })` → `workOrderApi.get(id)` on interval + focus/visibility refresh.
- **Map:** `WorkOrderLiveProcessMap` (`WorkOrderLiveProcessMap.tsx`) — SVG process map, colors: `C_DONE` green, `C_RUN` yellow, `C_WAIT` red (ready/not_started), `C_LOCKED` grey (waiting). Premium gradients for `variant="premium"`.
- **Data:** `work_order_items` from API; matching uses `item_name` + `sort_order` (`matchWorkOrderItem`).
- **Detail panel:** Not a separate route — cards page opens full map in new tab. Map is inline on `[id]` page.
- **Legend (page footer):** مكتمل / جاري (مع الماكينة) / جاهز للبدء / في الانتظار (مؤمَّن).

---

## 10. Work Order Cards List (`/machine-screens/work-orders`)

- **Component:** `MachineScreensWorkOrdersPage.tsx`
- **Fetch:** `workOrderApi.getAll({ per_page: 100, page: 1 })` on mount + every **30 s**
- **`getWorkOrderCardStatus(order, now)`:**  
  - `completed` if `execution_status === 'completed'` OR `status === 'completed'`  
  - `not_started` if `execution_status` missing or `not_started`  
  - `in_progress` if `execution_status === 'in_progress'` and **&lt; 60 minutes** since `execution_started_at`  
  - `overdue` if `in_progress` and **≥ 60 minutes**  
- **Sort:** `overdue` → `in_progress` → `not_started` → `completed`, then by `execution_started_at` or `created_at`
- **`now` tick:** `setInterval` **60 s** for overdue UI without refetch
- **Progress bar:** `computeWorkOrderStepsProgress(wo)` from `WorkOrderLiveProcessMap`
- **Styles:** `statusStyles` — grey/yellow/red/green borders and badges (`border-r-4`, `bg-*-50`, etc.)

---

## 11. Collector Step

- **Row:** `WorkOrderExecutionService::ensureCollectorItem` creates `WorkOrderItem` with `is_collector = true`, `item_name = 'المجمّع — التسليم النهائي'`, `item_status = waiting`, single `process_steps` step.
- **Never in machine queue:** `scopeForMachineScreen` excludes collector.
- **Unlock:** `tryUnlockCollectorIfReady` sets `waiting` → `pending` when all non-collector items are `completed`.
- **Barcodes:** `WorkOrderItemBarcodeService::generateTokens($collector)` after create.
- **Completing collector PD:** `tryUnlockNextSlotAfterItemCompleted` detects collector completed → `finalizeWorkOrderAfterCollector` → `execution_status` and `status` on work order set **`completed`**, `mergeCollectorStepIntoProgress`, `releaseMachineAndMainSlotsForDelivery`.
- **Delivery handoff shortcut:** `runDeliveryHandoffRelease` marks collector rows completed when schema allows.

---

## 12. Work Order Completion

**Typical path:** save → start → scan PR/PD per item → collector PD → **or** delivery-handoff API after production done.

**`releaseMachineAndMainSlotsForDelivery`:** Clears `machine_inventory_slots` and `main_inventory_slots` reservations for the work order id (`is_reserved`, `work_order_id`, …).

**Work order fields:** `finalizeWorkOrderAfterCollector` sets `execution_status = completed`, `status = completed`. Delivery handoff sets `delivery_handoff_scanned_at`, releases stand cell, clears `main_stand_cell_id`.

---

## 13. `steps_progress` — Backend ↔ Frontend

**Generator (PHP):** `App\Support\WorkOrderStepGenerator::generateWorkOrderSteps` — returns `[{ id: start, title: بدأ التنفيذ }, { id: section_N, title: … }, …]` using `WorkOrderProductionSyncPlanner::sectionSegments` (product segments expand per part; legacy sections skip product-selector duplicate titles). **No collector step id is appended here.**

**Frontend mirror:** `frontend/lib/work-order-steps.ts` `generateWorkOrderSteps` — iterates `sections` in order; product sections detected by `machine_id` line; builds `section_${n}` ids. **Does not use `WorkOrderProductionSyncPlanner`** — long sections of consecutive product blocks may differ from PHP if planner ordering diverges; **risk** documented in guard file.

**After start:** `WorkOrderExecutionService::buildLegacyStepsProgress` sets first step `available`, rest `pending`. Multi-step items use per-item `steps_progress` entries with `id: item_{id}`.

**Invoice UI:** `work-order-invoice-history.tsx` renders squares from `steps_progress` with `status` `pending` | `available` | `completed`.

---

## 14. Slot Reservation

| Concern | When | Code |
|---------|------|------|
| Machine slots | Start execution (or immediately if `deferPhysicalSlots` false) | `reservePhysicalSlotsForWorkOrder` |
| Main inventory slot | Same | `MainInventorySlot` |
| Ready product map | On store | `ProductSlotReservationService::reserveForWorkOrder(..., true)` — defers physical slots |
| Map sync | Start | `syncReservationMapFromItems` |
| Stand cells | Start | `reserveInventoryStandCellsIfNeeded` |
| Release on delivery | Handoff or collector finalize | `releaseMachineAndMainSlotsForDelivery` |

---

## 15. Barcode Token Formats

| Token | Storage | Notes |
|-------|---------|-------|
| `PR-{digits}` | `work_order_items.barcode_start` / `work_orders.execution_barcode_start` | Allocated by `WorkOrderItemBarcodeService` |
| `PD-{digits}` | `barcode_done` / `execution_barcode_done` | Pair suffixes allocated together |
| `WR#####` | `work_orders.barcode_value` | `allocateWorkOrderBarcode` |
| `DH-…` | `delivery_handoff_token` | Legacy handoff; frontend `parseDeliveryHandoffToken` |
| `IS-xxxxxxxx`, `ID-xxxxxxxx` | legacy | Still accepted per comments in `item-barcode-scan.ts` |

Regex for work-order barcode lookup: `^WR\d{5}$` in `publicShowByBarcode`.

---

## 16. API Reference

| Method | URI | Controller@Method | Auth | Purpose |
|--------|-----|-------------------|------|---------|
| GET | `/api/work-orders` | `WorkOrderController@index` | Yes | Paginated list |
| POST | `/api/work-orders` | `WorkOrderController@store` | Yes | Create |
| GET | `/api/work-orders/{id}` | `WorkOrderController@show` | Yes | Detail |
| PUT | `/api/work-orders/{id}` | `WorkOrderController@update` | Yes | Update |
| DELETE | `/api/work-orders/{id}` | `WorkOrderController@destroy` | Yes | Delete + release slots |
| POST | `/api/work-orders/{id}/start` | `WorkOrderController@start` | Yes | Start execution |
| PATCH | `/api/work-orders/{id}/steps/{stepId}/complete` | `WorkOrderController@completeExecutionStep` | Yes | Legacy/flat step complete |
| POST | `/api/work-orders/{workOrder}/register-production` | `WorkOrderController@registerProduction` | Yes | Backfill items from sections |
| POST | `/api/public/items/scan-start/{token}` | `WorkOrderItemScanController@scanStart` | No | PR |
| POST | `/api/public/items/scan-done/{token}` | `WorkOrderItemScanController@scanDone` | No | PD |
| POST | `/api/public/work-orders/delivery-handoff/{token}` | `WorkOrderItemScanController@deliveryHandoffScan` | No | DH |
| POST | `/api/public/work-orders/delivery-handoff-by-done/{token}` | `WorkOrderItemScanController@deliveryHandoffByDoneBarcode` | No | PD at stand |
| GET | `/api/public/items/by-barcode/{token}` | `WorkOrderItemScanController@lookupBarcode` | No | Preview |
| GET | `/api/machines/{code}/queue` | `MachineController@queue` | Yes | Operator queue |
| GET | `/api/machines/{code}/machine-queue` | `MachineController@machineQueue` | Yes | Flat queue |
| GET | `/api/machines/{code}/events` | `MachineController@eventStream` | Yes | SSE |
| GET | `/api/machines/{code}/poll` | `MachineController@poll` | Yes | Poll fallback |
| GET | `/api/printer-groups/{printerGroup}/production-work-orders` | `PrinterGroupController@productionWorkOrders` | Yes | Group board |
| GET | `/api/work-orders/{workOrderId}/items` | `WorkOrderItemController@index` | Yes | Items list |

---

## 17. Frontend State Reference

| Location | Key state |
|----------|-----------|
| `work-order/new/page.tsx` | `orderItems`, `preProductionSections`, `allSections`, `client`, `deliveryDate`, `selectedProducts`, `printSheetCounts`, `inventoryDeductions`, `pdfFiles`, `work_order_items` built at save |
| `work-order-invoice-history.tsx` | `orders`, `selected`, `startingExecution`, `completingStepId`, `trackerError`, `steps_progress` driven UI |
| `machine-screens/work-orders/[id]/page.tsx` | Uses hook only; no local item state beyond `useWorkOrderLive` |
| `machine-screens/work-orders` (`MachineScreensWorkOrdersPage`) | `workOrderRows`, `lastUpdated`, `now`, loading flags |
| `MachineScreenView.tsx` | `queueItems`, `machineDetail`, `selectedItem`, `sheetOpen`, `scanBuffer`, SSE/poll |
| `MachineItemDetailSheet.tsx` | Presentational from `MachineQueueItem` + `step_spec_details` |

---

## 18. Error Cases & Expected Responses

| Scenario | HTTP | Response / behavior |
|----------|------|---------------------|
| Start when already started | 422 | `success: false`, message **«تم بدء التنفيذ بالفعل»** |
| Start — no machine slot | 422 | Validation message Arabic from `reservePhysicalSlotsForWorkOrder` |
| Scan waiting PR | 422 | Arabic waiting message |
| Scan PD pending | 422 | **«يجب بدء التنفيذ أولاً قبل الإتمام»** |
| Unknown barcode | 404 | **«باركود غير معروف»** |
| Execution PR without machine_code | 422 | **«يجب مسح الباركود من شاشة الماكينة»** |
| Delivery handoff twice | 422 | **«تم تسجيل التسليم مسبقاً»** |
| Delivery handoff before production done | 422 | Long Arabic message about completing machines first |

---

## 19. File Map

| Concern | Backend | Frontend |
|---------|---------|----------|
| Create / start WO | `WorkOrderController.php` | `work-order/new/page.tsx`, `work-order-invoice-history.tsx` |
| Execution init | `WorkOrderExecutionService.php` | `workOrderApi.startExecution` |
| Sequential unlock | `WorkOrderInventoryService.php` | — |
| Scan | `WorkOrderItemScanController.php` | `use-machine-barcode-scan.ts`, `MachineScreenView.tsx` |
| Barcodes | `WorkOrderItemBarcodeService.php` | `item-barcode-scan.ts`, `work-order-item-barcodes.ts` |
| Machine queue | `MachineController.php` | `MachineScreenView.tsx`, `MachineQueueList.tsx` |
| Flowchart | — | `WorkOrderLiveProcessMap.tsx`, `[id]/page.tsx` |
| Cards | — | `MachineScreensWorkOrdersPage.tsx` |
| Steps list gen | `WorkOrderStepGenerator.php` | `work-order-steps.ts` |
| Product slots | `ProductSlotReservationService.php` | `new/page.tsx` ready products |
| Section planning | `WorkOrderProductionSyncPlanner.php` | mirrors in invoice form cards |

---

*End of WORK_ORDER_COMPLETE_GUIDE.md*
