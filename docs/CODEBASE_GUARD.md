# CODEBASE GUARD FILE

> **Last Updated:** 2026-04-28  
> **Purpose:** Read this file in full before making ANY change to this codebase. It documents every system, relationship, side effect, and known issue.  
> **Companion:** `PROJECT_ANALYSIS.md` — broader file/route/schema reference; keep both aligned when you change products, work orders, public scan APIs, or barcode/token formats.

---

## 1. PROJECT OVERVIEW

### Tech Stack
| Layer | Technology |
|---|---|
| Frontend | Next.js **16.1.x** (App Router), React **19.2.x**, TypeScript 5, Tailwind CSS v4 |
| UI Components | Radix UI primitives + Shadcn-style UI (Dialog, **Sheet**, Dropdown Menu, Button, Input, Select, Card, Tabs, Tooltip, etc.) |
| Charts | Recharts **3.6.x** (plus `components/ui/chart.tsx` helpers where used) |
| PDF Export | html2canvas + **jsPDF 4.x** (client-side) |
| Barcode / QR (labels & public pages) | jsbarcode, qrcode |
| Label printing (optional) | **qz-tray** + `lib/qz-tray-print.ts` / `lib/qz-server-verify.ts` — thermal/office printers via QZ Tray |
| Drag-and-drop ordering | @dnd-kit (core, sortable, utilities) |
| Excel Export | xlsx library |
| Backend | Laravel 10 (PHP), RESTful API |
| Auth | Laravel Sanctum (Bearer tokens) |
| Database | MySQL |
| File Storage | Laravel local disk (`storage/app/`) |
| State | React `useState`/`useEffect` (no Redux/Vuex/Pinia) |
| Permissions | Custom `user_permissions` table + React `usePermissions` hook |

### App Purpose
**Dorra CRM** is a full-stack print shop management system for an Egyptian printing company (دراء للطباعة). It manages work orders (أوامر الشغل), clients, contracts, pricing tables for all print services, employees and HR, inventory (store contents, main warehouse slots, machine slots), finance (invoices, transactions, VAT), production **machines** and **work order items** (per-item `process_steps`), and a complete HR module. It includes **public** (no-auth) **product** and **work order** JSON endpoints and Next.js pages for **QR/barcode** workflows plus a unified **`/discover`** scanner. The app is Arabic-first (RTL) and all user-facing text is in Arabic.

### User Roles
| Role | Access Level |
|---|---|
| `admin` | Full access to all tabs, pricing, prices in work orders, all HR, finance, reports, settings |
| `employee` | Limited access based on `user_permissions` table; cannot see prices in work orders; cannot access pricing tabs; sees own home dashboard with attendance, regulations, rewards, sanctions |

The role is stored as a string column `role` on the `users` table (`admin` or `employee`). In addition, granular permissions are stored in `user_permissions` table (one row per permission per user).

---

## 2. ENVIRONMENT VARIABLES

### Backend (`.env` — based on `.env.example`)

| Variable | Purpose | Notes |
|---|---|---|
| `APP_NAME` | Application name | Default: `Laravel` |
| `APP_ENV` | Environment | `local` / `production` |
| `APP_KEY` | Laravel encryption key | Must be set via `php artisan key:generate` |
| `APP_DEBUG` | Debug mode | `true` in dev |
| `APP_URL` | Base URL of backend | e.g. `http://localhost:8000` |
| `DB_CONNECTION` | Database driver | `mysql` |
| `DB_HOST` | DB host | `127.0.0.1` |
| `DB_PORT` | DB port | `3306` |
| `DB_DATABASE` | Database name | Set to actual DB name |
| `DB_USERNAME` | DB user | |
| `DB_PASSWORD` | DB password | |
| `FILESYSTEM_DISK` | Default disk | `local` (files go to `storage/app/`) |
| `QUEUE_CONNECTION` | Queue driver | `sync` (no background queues) |
| `SESSION_DRIVER` | Session driver | `file` |
| `LOG_CHANNEL` | Logging | `stack` |
| `BROADCAST_DRIVER` | Broadcasting | `log` (no real-time push) |

### Frontend

| Variable | Used In | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `lib/api.ts`, public `fetch` helpers | Backend API base URL. Defaults to `/backend/api` (uses Next.js rewrite proxy); use a full `http(s)://…/api` URL when a page must call the API without the Next proxy (e.g. some public routes). |
| `BACKEND_URL` | `next.config.ts` | Backend origin for Next.js rewrite. Defaults to `http://127.0.0.1:8000` |
| `NEXT_PUBLIC_QZ_PRINTER_NAME` | `qz-tray-print.ts` | Optional default printer name for QZ Tray |
| `NEXT_PUBLIC_QZ_BROWSER_FALLBACK` | `work-order-item-barcodes.ts` | Set to `"1"` to fall back to browser print if QZ fails |

> ⚠️ **No committed `.env` in frontend** is guaranteed; configure the above at build/runtime as needed. The Next.js `rewrites()` proxy maps `/backend/:path*` → `{BACKEND_URL}/:path*` (see `next.config.ts`).

---

## 3. DATABASE SCHEMA

### `users`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `name` | varchar(255) | no | |
| `email` | varchar(255) | no | unique |
| `phone` | varchar(20) | yes | added in migration `2026_01_14_000005` |
| `role` | varchar | no | default `employee`; values: `admin`, `employee` |
| `hr_role` | varchar | yes | added in `2026_02_24_100028`; nullable HR role |
| `email_verified_at` | timestamp | yes | |
| `password` | varchar | no | bcrypt hashed |
| `remember_token` | varchar | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

Relationships:
- `hasMany` → `user_permissions` (custom permissions)
- `hasMany` → `employees` (legacy employee link)

---

### `user_permissions`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `user_id` | bigint FK → `users.id` | no | cascadeOnDelete |
| `permission` | varchar | no | e.g. `employees.create`, `operations.view` |
| `created_at`, `updated_at` | timestamp | yes | |

Known permission values (from migration `2026_01_13_000001`):
`employees.overview`, `employees.attendance`, `employees.create`, `employees.view`, `employees.edit`, `employees.delete`, `employees.tasks`, `employees.communication`, `employees.requests`, `employees.dues`, `employees.regulations`, `employees.reports`, `employees.performance`, `operations.view`, `operations.create`, `operations.edit`, `operations.delete`, `operations.workOrders.edit`, `operations.workOrders.delete`, `reports.view`, `reports.create`, `clients.view`, `clients.create`, `clients.edit`, `clients.delete`, `contracts.view`, `contracts.create`, `tax.view`, `tax.create`, `tax.edit`, `payments.view`, `payments.create`

---

### `employees` (legacy — not HR module)
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `user_id` | bigint FK → `users.id` | yes | |
| `full_name` | varchar | no | |
| `email` | varchar | yes | |
| `phone` | varchar | yes | |
| `department` | varchar | yes | |
| `position` | varchar | yes | |
| `start_date` | date | yes | |
| `salary` | decimal(8,2) | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

Relationships: `belongsTo` → `users`; `hasMany` → `employee_permissions`

---

### `employee_permissions`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `employee_id` | bigint FK → `employees.id` | no | |
| `permission` | varchar | no | |
| `created_at`, `updated_at` | timestamp | yes | |

---

### `clients`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `code` | varchar(50) | yes | |
| `name` | varchar(255) | no | |
| `email` | varchar | yes | |
| `phone` | varchar(20) | yes | |
| `mobile` | varchar(20) | yes | |
| `company` | varchar(255) | yes | |
| `address` | text | yes | |
| `city` | varchar(255) | yes | |
| `country` | varchar(255) | yes | |
| `client_segment_id` | bigint FK → `client_segments.id` | yes | nullable |
| `discount_percentage` | decimal(5,2) | yes | |
| `has_contract` | boolean | no | default false |
| `price_list` | varchar(255) | yes | price list name |
| `price_list_items` | json | yes | array of `{key, label, price, mainPrice}` |
| `student_faculty_id` | bigint FK → `student_faculties.id` | yes | |
| `classification` | varchar(1) | yes | A/B/C/D |
| `degree` | varchar(255) | yes | |
| `how_know_us_id` | bigint FK → `how_know_us.id` | yes | |
| `balance` | decimal(10,2) | yes | client pre-paid balance |
| `expire_balance_date` | date | yes | |
| `seller` | varchar(255) | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

Relationships: `belongsTo` → `client_segments`, `student_faculties`, `how_know_us`; `hasMany` → `contracts`, `payments`, `client_balance_logs`

> ⚠️ **CRITICAL SIDE EFFECT:** When a work order is created (`WorkOrderController::store()`), the work order `total` is **automatically deducted** from `client.balance`. A `client_balance_logs` entry is also created. If a client's balance becomes negative, this is allowed (no guard).

---

### `client_balance_logs`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `client_id` | bigint FK → `clients.id` | no | cascadeOnDelete |
| `amount_delta` | decimal(12,2) | no | negative = deduction |
| `balance_after` | decimal(12,2) | no | balance after this transaction |
| `reason` | varchar | no | e.g. `work_order`, `manual_adjustment` |
| `reference_type` | varchar | yes | e.g. `work_order` |
| `reference_id` | bigint | yes | e.g. work order ID |
| `notes` | text | yes | |
| `created_by` | bigint FK → `users.id` | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

---

### `work_orders`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `invoice_number` | varchar | no | auto-generated: `WO-YYYY-NNNN` |
| `barcode_value` | varchar(16) | yes | unique; format **WR** + **5 digits** (e.g. `WR12345`); assigned in `WorkOrderController::store()` via `allocateWorkOrderBarcode()` |
| `execution_barcode_start` | varchar(64) | yes | unique; **PR-…** style token for work-order-level execution scan (see `WorkOrderItemBarcodeService`); migration `2026_04_12_000001_add_execution_barcodes_to_work_orders_table.php` |
| `execution_barcode_done` | varchar(64) | yes | unique; **PD-…** pair for same flow |
| `client_id` | bigint FK → `clients.id` | no | |
| `created_by` | bigint FK → `users.id` | no | |
| `delivery_date` | date | yes | |
| `delivery_after_minutes` | integer | yes | minutes for delivery timer |
| `notes` | text | yes | max 5000 chars |
| `pdf_file_path` | varchar(512) | yes | relative path in `storage/app/` |
| `without_files` | boolean | no | default false |
| `print_option` | varchar(32) | yes | |
| `service_option` | varchar(32) | yes | |
| `sections` | json | yes | array of `{sectionTitle, parts[]}` |
| `inventory_deduction` | json | yes | `{farkh_type, product_size_id, sheet_quantity, deduct_from_client}` |
| `total` | decimal(10,2) | yes | sum of all section part totals |
| `status` | varchar | no | `draft` / `confirmed` / `completed` / `cancelled` |
| `steps_progress` | json | yes | execution tracker: array of `{id, title, status, completedAt}` — see **Work order execution tracking** below |
| `execution_status` | varchar(32) | no | default `not_started` — `not_started` \| `in_progress` \| `completed` |
| `execution_started_at` | timestamp | yes | set when user clicks «بدأ التنفيذ» |
| `created_at`, `updated_at` | timestamp | yes | |

`sections` JSON structure:
```json
[
  {
    "sectionTitle": "الطباعة",
    "parts": [
      {
        "label": "...",
        "descriptionLines": [{"label": "...", "value": "..."}],
        "quantity": 100,
        "unitPrice": 5.00,
        "total": 500.00
      }
    ]
  }
]
```

Relationships: `belongsTo` → `clients`, `users` (creator); `hasMany` → `work_order_production_steps` (legacy); `hasMany` → `work_order_items` (production queue + barcodes)

> ⚠️ **PRICE HIDING RULE:** `formatWorkOrder()` checks `auth()->user()->role === 'admin'`. If NOT admin, `unitPrice` and `total` are stripped from every section's parts, and the top-level `total` field is omitted from the response. The `index()` endpoint also hides `total` for non-admin via `makeHidden(['total'])`.

> ⚠️ **PRODUCTION STAGES AUTO-SYNC (مراحل الانتاج):** On `store()` (create) and on `update()` when `sections` are provided, the backend auto-generates production queue rows in `work_order_items` from the stored `sections` (printer group selection in sections “ماكينة الطباعة” / “الطباعة”). This makes work orders appear under tabs in “مراحل الانتاج” without any manual action.

> ⚠️ **MIGRATION REQUIRED:** Columns `steps_progress`, `execution_status`, `execution_started_at` are added by migration `2026_03_26_000001_add_execution_fields_to_work_orders_table.php`. Run `php artisan migrate` after deploy. Until then, `WorkOrderController@index` / `store` / `formatWorkOrder` skip selecting or writing those columns when absent (`Schema::hasColumns`); `WorkOrderExecutionService` rejects start/complete with a clear message if columns are missing.

---

### `work_order_items` (مراحل الانتاج / production queue)

This table is the **source of truth** for “مراحل الانتاج” queue rows. A `work_order_item` is created either:
- from the frontend-provided `work_order_items` payload (with optional slot reservation), or
- auto-generated from `work_orders.sections` (printer group only, no machine slot).

| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `work_order_id` | bigint FK → `work_orders.id` | no | cascadeOnDelete |
| `machine_id` | bigint FK → `machines.id` | **yes** | Nullable (group-only items have NULL) — migration `2026_03_30_000001_make_machine_id_nullable_on_work_order_items.php` |
| `item_name` | varchar | no | Usually `sectionTitle` (e.g. `الطباعة`, `ماكينة الطباعة`) |
| `quantity` | int | no | derived from section parts |
| `process_steps` | json | no | array of step objects; sequential completion |
| `item_status` | varchar | no | `pending` \| `in_progress` \| `completed` |
| `machine_slot_id` | bigint FK → `machine_inventory_slots.id` | yes | nullOnDelete |
| `machine_slot_label` | varchar | yes | |
| `sort_order` | int | no | |
| `barcode_start` | varchar(64) | yes | unique; **PR-…** (or legacy **IS-xxxxxxxx**) — public `scan-start` |
| `barcode_done` | varchar(64) | yes | unique; **PD-…** (or legacy **ID-xxxxxxxx**) — public `scan-done` |
| `unlocked_by_item_id` | bigint FK → `work_order_items.id` | yes | nullOnDelete — set when this row was unlocked after a sibling item completed |
| `printer_group_id` | bigint FK → `printer_groups.id` | yes | nullOnDelete — migration `2026_03_29_000002_add_printer_group_id_to_work_order_items.php` |
| `created_at`, `updated_at` | timestamp | yes | |

Barcode columns: migration `2026_04_08_000001_add_barcodes_to_work_order_items_table.php`. Allocation/backfill: `App\Services\WorkOrderItemBarcodeService`.

> ⚠️ **`item_status` values:** In addition to `pending` / `in_progress` / `completed`, the production pipeline may use **`waiting`** (sequential unlock — scan APIs return a dedicated message if the operator scans too early).

Relationships:
- `belongsTo` → `work_orders` (work order number, client, delivery date)
- `belongsTo` → `machines` (operator machine tracking; optional)
- `belongsTo` → `printer_groups` (tabs/groups in مراحل الانتاج)

### Work order execution tracking (تتبع التنفيذ حسب الأقسام)

**Purpose:** UI in `WorkOrderInvoiceHistory` view modal: green button «بدأ التنفيذ», horizontal square steps, sequential completion. Steps reflect **filled `sections` only** (e.g. الطباعة، السلوفان، الريجة، التجليد، الغلاف، التغليف — titles come from `sectionTitle` in JSON). Always includes a synthetic first step `بدأ التنفيذ` (`id: start`). `print_option` / `service_option` are **not** separate execution steps.

**Backend:**
- **Step list:** `App\Support\WorkOrderStepGenerator::generateWorkOrderSteps(WorkOrder)` — must stay aligned with `frontend/lib/work-order-steps.ts` (`generateWorkOrderSteps`).
- **Service:** `App\Services\WorkOrderExecutionService` — `initializeWorkOrderSteps($id)` (first click: first step `available`, rest `pending`; sets `execution_status` = `in_progress`, `execution_started_at` = now), `completeWorkOrderStep($id, $stepId)` (only `available` → `completed`, unlock next `available`, or set `execution_status` = `completed`).
- **API:** `POST /api/work-orders/{id}/start` → `WorkOrderController@start`; `PATCH /api/work-orders/{id}/steps/{stepId}/complete` → `completeExecutionStep` (string `stepId`, e.g. `start`, `section_1`). `GET /api/work-orders/{id}` and list responses include `steps_progress`, `execution_status`, `execution_started_at` when columns exist.

**Legacy (unchanged):** `work_order_production_steps` + `GET /api/work-orders/{id}/steps` + `PUT /api/work-orders/{id}/steps/{stepId}/complete` + page `frontend/app/work-order/[id]/process/page.tsx` remain for the older fixed pipeline; do not confuse with section-based execution above.

---

### `work_order_production_steps`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `work_order_id` | bigint FK → `work_orders.id` | no | cascadeOnDelete |
| `step_name` | varchar(255) | no | |
| `step_order` | smallint unsigned | no | |
| `status` | enum(`pending`,`active`,`completed`) | no | default `pending` |
| `completed_at` | timestamp | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

Unique constraint: `(work_order_id, step_order)`

Default step names (created on first access):
1. مرحلة الطباعة
2. مرحلة التغليف
3. مرحلة السلوفان
4. مرحلة التجميع النهائي

> ⚠️ Steps must be completed in order. `completeStep()` enforces sequential completion — step N-1 must be `completed` before step N can be marked `completed`. Uses `lockForUpdate()` to prevent race conditions.

---

### `operations`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `title` | varchar | no | |
| `description` | text | yes | |
| `responsible_id` | bigint FK → `employees.id` | yes | |
| `due_date` | date | yes | |
| `priority` | varchar | no | `low`/`medium`/`high` |
| `status` | varchar | no | `pending`/`in_progress`/`completed`/`cancelled` |
| `created_at`, `updated_at` | timestamp | yes | |

---

### `contracts`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `client_id` | bigint FK → `clients.id` | no | |
| `contract_number` | varchar | no | unique |
| `title` | varchar | no | |
| `description` | text | yes | |
| `start_date` | date | yes | |
| `end_date` | date | yes | must be after start_date |
| `value` | decimal(12,2) | yes | |
| `status` | varchar | no | `draft`/`active`/`expired`/`cancelled` |
| `created_at`, `updated_at` | timestamp | yes | |

---

### `store_contents`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `farkh_type` | varchar(50) | yes | inventory type name (e.g. كرتونة A3) |
| `product_size_id` | bigint FK → `product_sizes.id` | yes | |
| `quantity` | integer | no | current sheet quantity |
| `store_type` | varchar | no | `company` or `client` |
| `client_id` | integer | no | 0 for company store; client ID for client store |
| `created_at`, `updated_at` | timestamp | yes | |

> ⚠️ When `inventory_deduction.deduct_from_client = true` in work order, deduction comes from `store_type='client'` row; otherwise from `store_type='company'` row. Quantity floors at 0 (never goes negative in DB, but no error is thrown if insufficient stock).

---

### `notifications`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `user_id` | bigint FK → `users.id` | yes | null = broadcast to all |
| `type` | varchar | no | `info`/`success`/`warning`/`error`/`important` |
| `title` | varchar | no | |
| `message` | text | no | |
| `is_read` | boolean | no | default false |
| `link` | varchar | yes | ⚠️ clicking link items in the UI is intentionally disabled (404 prevention) |
| `created_at`, `updated_at` | timestamp | yes | |

Index: `(user_id, is_read)`, `created_at`

> ⚠️ **FAN-OUT:** If `user_id` is null when creating a notification, `NotificationController::store()` creates one notification row per user in the `users` table.

---

### `public_announcements`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `title` | varchar | no | |
| `content` | text | no | |
| `type` | enum(`info`,`success`,`warning`,`important`) | no | default `info` |
| `is_active` | boolean | no | default true |
| `created_by` | bigint FK → `users.id` | no | cascadeOnDelete |
| `created_at`, `updated_at` | timestamp | yes | |

The `GET /api/announcements` endpoint is **public** (no auth required) — used on the employee home and login page.

---

### `public_form_submissions`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `user_id` | bigint FK → `users.id` | yes | cascadeOnDelete |
| `form_type` | varchar | no | form identifier |
| `form_title` | varchar | no | |
| `form_data` | json | no | submitted data |
| `status` | enum(`pending`,`approved`,`rejected`) | no | default `pending` |
| `admin_notes` | text | yes | |
| `reviewed_by` | bigint FK → `users.id` | yes | nullOnDelete |
| `reviewed_at` | timestamp | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

Indexes: `(user_id, status)`, `(form_type, status)`, `created_at`

---

### `departments`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `name` | varchar | no | |
| `description` | text | yes | |
| `manager_id` | bigint FK → `employees.id` | yes | nullOnDelete |
| `is_active` | boolean | no | default true |
| `created_at`, `updated_at` | timestamp | yes | |

---

### `product_materials` (تسعير منتجات / خامات الطباعة)
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `name` | varchar(255) | no | |
| `material_type` | varchar(50) | yes | |
| `selected_sizes` | json | yes | array of size names |
| `print_types` | json | yes | |
| `colors` | json | yes | |
| `double_face` | boolean | no | default false |
| `extra_options` | json | yes | |
| `price` | decimal | yes | default 0 — **stored with 10% markup applied** |
| `weight_grams` | integer | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

> ⚠️ **10% RULE:** `ProductMaterialController::store()` and `update()` multiply the entered price by 1.10 before saving: `round((float) $request->price * 1.10, 4)`. When new sizes are added via `ProductSizeController::store()`, the new size name is automatically appended to `selected_sizes` of ALL existing materials.

---

### `product_sizes` (تسعير مقاسات)
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `name` | varchar(255) | no | |
| `farkh_type` | varchar(50) | yes | inventory type for deduction |
| `count_from_a3` | varchar(20) | yes | how many of this size fit from A3 |
| `length_m` | varchar(20) | yes | |
| `width_m` | varchar(20) | yes | |
| `sort_order` | integer | yes | |
| `deduct_from_roll` | boolean | no | default false |
| `price` | decimal | yes | default 0 — **stored with 10% markup applied** |
| `created_at`, `updated_at` | timestamp | yes | |

> ⚠️ **10% RULE:** `ProductSizeController::store()` and `update()` multiply the entered price by 1.10 before saving. Adding a new size also appends the size name to ALL `product_materials.selected_sizes` arrays.

---

### `material_pricing` (تسعير الخامات — per material+size combination)
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `product_material_id` | bigint FK → `product_materials.id` | no | |
| `size` | varchar(100) | no | size name (string, not FK) |
| `price` | decimal | no | **stored with 10% markup applied** |
| `created_at`, `updated_at` | timestamp | yes | |

Unique: `(product_material_id, size)` — upsert behavior in `store()`.

> ⚠️ **10% RULE:** `MaterialPricingController::store()` and `update()` multiply the entered price by 1.10 before saving: `round((float) $request->price * 1.10, 4)`.

---

### `finance_cash_transactions`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `type` | varchar | no | `in` / `out` |
| `amount` | decimal(12,2) | no | |
| `date` | date | no | |
| `category` | varchar | yes | |
| `description` | text | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

---

### `finance_invoices`
| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `invoice_number` | varchar | yes | auto-generated `INV-YYYYMMDD-NNNN` if not provided |
| `from_name`, `from_address`, `from_phone`, `from_email`, `from_tax_id` | varchar | yes | sender info |
| `to_name`, `to_address`, `to_phone`, `to_email`, `to_tax_id` | varchar | yes | recipient info |
| `date` | date | yes | |
| `due_date` | date | yes | |
| `currency` | varchar | no | default `EGP` |
| `items` | json | yes | array of `{description, quantity, unitPrice, total}` |
| `subtotal` | decimal | yes | |
| `tax` | decimal | yes | |
| `discount` | decimal | yes | |
| `total` | decimal | yes | |
| `status` | varchar | no | `draft`/`sent`/`paid`/`overdue`/`cancelled`; default `draft` |
| `notes` | text | yes | |
| `legal_points` | text | yes | |
| `created_at`, `updated_at` | timestamp | yes | |

---

### HR Module Tables (prefix `hr_`)

| Table | Purpose |
|---|---|
| `hr_employees` | HR employee records (separate from legacy `employees`) |
| `hr_job_titles` | Job titles |
| `hr_departments` | HR departments (separate from legacy `departments`) |
| `hr_employee_positions` | Position history per employee |
| `hr_employee_financials` | Salary and financial details |
| `hr_employee_contracts` | Employment contracts |
| `hr_employee_history` | Change log for position/salary/status/department changes |
| `hr_work_shifts` | Work shift definitions |
| `hr_employee_shifts` | Employee ↔ work shift assignments |
| `hr_attendance_records` | Check-in/check-out records |
| `hr_overtime_requests` | Overtime requests (pending/approved) |
| `hr_fingerprint_devices` | Fingerprint device records |
| `hr_leave_types` | Leave type definitions |
| `hr_employee_leave_balances` | Per-employee leave balances |
| `hr_leave_requests` | Leave requests |
| `hr_wfh_requests` | Work-from-home requests |
| `hr_permission_requests` | Permission/absence requests |
| `hr_payroll_months` | Payroll month records |
| `hr_employee_payroll` | Per-employee payroll detail |
| `hr_payslips` | Generated payslip files |
| `hr_allowances` | Employee allowances |
| `hr_rewards_deductions` | Rewards and deductions |
| `hr_advance_schedule` | Salary advance schedules |
| `hr_performance_cycles` | Performance review cycles |
| `hr_performance_reviews` | Performance review records |
| `hr_kpis` | KPI definitions |
| `hr_kpi_scores` | KPI scores per review |
| `hr_improvement_plans` | Improvement plans |

---

### `products` (المنتجات — catalog + optional structured parts)

| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | bigint PK | no | |
| `name` | varchar(255) | no | |
| `specifications` | json | yes | array of strings (resolved spec names) |
| `materials` | json | yes | array of strings (material **names**, not only IDs — from `getItemNames`) |
| `sizes` | json | yes | array of strings (size names/labels) |
| `covers` | json | yes | array of strings / mixed |
| `binding` | json | yes | array of strings / mixed |
| `slovan` | json | yes | array of strings (display labels) |
| `rig` | json | yes | array of strings |
| `printer_group` | varchar | yes | **Printer group name** (`printer_groups.name`) — “سعر الكلكة”, not `machines` |
| `min_quantity` | integer | yes | default 0 |
| `product_unit` | varchar | yes | |
| `status` | varchar | yes | e.g. `active` |
| `total_price` | decimal | yes | |
| `can_edit_price` | boolean | yes | |
| `notes` | text | yes | max 5000 in forms |
| `production_steps_order` | json | yes | ordered keys: `طباعة`, `تجليد`, `غلاف`, `سلوفان`, `ريجة` — see `ProductionStepsArrangement` |
| **`parts`** | json | yes | **Per-part production detail** — see **§ Product parts JSON** below |
| **`barcode_value`** | varchar | yes | unique; **6-digit** string; auto-generated on create (`Product::generateUniqueBarcodeToken()`) — internal CODE128 / wand |
| **`manufacturer_code`** | varchar(120) | yes | unique; optional vendor / external barcode; normalized for `publicLookupByScan` |
| `created_at`, `updated_at` | timestamp | yes | |

**Migrations:** `2026_04_02_000002_add_parts_to_products_table.php` adds `parts` after `production_steps_order`. Barcode columns: `2026_04_03_000001_add_barcode_to_products_table.php` and follow-ups (`2026_04_05_*` — six-digit tokens, `manufacturer_code`).

**Model** (`App\Models\Product`): `$fillable` includes `parts`; `$casts['parts'] = 'array'`.

**Controller** (`ProductController@store` / `@update`): validates `'parts' => 'nullable|array'`, `'parts.*' => 'array'`; passes `parts` into `Product::create` / `update` when present.

**⚠️ Two different “machine” concepts on products:**

| Concept | Table / API | Used for |
|--------|-------------|----------|
| **Printer group** | `printer_groups`, `printerGroup` in API body | “ماكينة الطباعة” pricing (per click), stored as **name** on product / inside each part as `printer_group_name` |
| **Physical machine** | `machines`, `GET /api/machines`, `machineApi.getAll()` | **Per-step** assignment on each part: `slovan` / `rig` / `binding` / `cover` each have `machine_id` → actual equipment |

Do **not** store React **local keys** (`part.id`, `print_types[].id`) in `parts` — strip in `serializeParts` before API (see `add-product-form.tsx`).

---

#### Product parts JSON (stored in `products.parts`)

Each array element is one serialized part (`ProductPartSerialized` in `frontend/lib/api.ts`). Typical keys:

| Key | Purpose |
|-----|---------|
| `description` | Part title (اسم الجزء) |
| `print_types` | `string[]` — only user-entered labels (no local ids) |
| `material_name`, `size_name`, `printer_group_name` | Resolved at save from dropdowns |
| `print_faces`, `print_colors`, `slovan_faces` | Optional strings from selects |
| `slovan`, `rig`, `binding`, `cover` | Each `{ value: string, machine_id: number \| null }` — `value` is label from pricing where applicable |

**Frontend aggregate (backward compatibility):** On submit, the form also sends top-level `materials` (IDs), `sizes` (IDs), `slovan`/`rig`/`binding`/`covers` arrays and `printerGroup` **derived from all parts** so `ProductController::getItemNames` and `calculateTotalPrice` still receive coherent lists.

**UI location:** `AddProductForm` — مواصفات + الفنش live **inside each part card**; **ترتيب مراحل الإنتاج** is **below** the parts card; optional **manufacturer code** field when present in form. Edit uses same component with `initialProduct` + `productId`. **View:** `ProductDetailModal` (`product-detail-modal.tsx`) — read-only parts + **QR** + **CODE128** for share links / internal token.

### `machines`, `machine_inventory_slots`, `main_inventory_slots`

| Table | Role |
|---|---|
| `machines` | Physical device: `name`, **`code`** (used in `/machines/[code]`, `/machine-screen/[code]`, API), `color`, `description`, `is_active`, optional `printer_group_id`, optional **`step_type`** (production category for monitoring UI), optional **`price`** |
| `machine_inventory_slots` | Labeled slots per machine; reservation fields tie to `work_order_id` / `work_order_item_id` |
| `main_inventory_slots` | Main warehouse labeled slots; reservation tied to `work_order_id` |

**API:** `GET /api/main-inventory` — reserved main slots + item breakdown (`MainInventoryController`). Machine queue: `GET /api/machines/{code}/queue`, `GET /api/machines/{code}/work-orders`.

### `inventory_stands`, `inventory_stand_cells`

Stand/cell metadata for inventory UI. **API:** `GET /api/inventory-stands`, `GET /api/inventory-stands/{id}`, `POST /api/inventory-stands/{id}/release-cell/{cellId}`.

---

### Pricing Tables Summary

| Table | Controller | 10% Applied | Purpose |
|---|---|---|---|
| `product_materials` | `ProductMaterialController` | ✅ YES | Printing material definitions with price |
| `product_sizes` | `ProductSizeController` | ✅ YES | Size definitions with price |
| `material_pricing` | `MaterialPricingController` | ✅ YES | Price per material+size combination |
| `slovan_pricing` | `SlovanPricingController` | ❌ No | Slovan pricing by type+size+quantity range |
| `slovan_pricing_settings` | `SlovanPricingController` | ❌ No | Min settings (min_by_size, min_per_meter) |
| `rig_pricing` | `RigPricingController` | ❌ No | Rig pricing by type+quantity range |
| `rig_types` | `RigTypeController` | ❌ No | Rig type definitions |
| `binding_pricing` | `BindingPricingController` | ❌ No | Binding pricing |
| `cover_size_pricing` | `CoverSizePricingController` | ❌ No | Cover size pricing |
| `cover_pricing` | `CoverPricingController` | ❌ No | Cover pricing (material+size+color+faces) |
| `sharshara_pricing` | `SharsharaPricingController` | ❌ No | Sharshara pricing |
| `double_face_pricing` | `DoubleFacePricingController` | ❌ No | Double face pricing |
| `card_pricing` | `CardPricingController` | ❌ No | Card pricing |
| `folder_pricing` | `FolderPricingController` | ❌ No | Folder pricing |
| `folder_pocket_pricing` | `FolderPocketPricingController` | ❌ No | Folder pocket pricing |
| `general_print_pricing` | `GeneralPrintPricingController` | ❌ No | General print pricing |
| `general_copy_pricing` | `GeneralCopyPricingController` | ❌ No | Copy pricing |
| `general_scan_pricing` | `GeneralScanPricingController` | ❌ No | Scan pricing |
| `general_print_cut_pricing` | `GeneralPrintCutPricingController` | ❌ No | Print+cut pricing |
| `general_coverage_pricing` | `GeneralCoveragePricingController` | ❌ No | Coverage pricing |
| `general_cutter_plotter_pricing` | `GeneralCutterPlotterPricingController` | ❌ No | Cutter/plotter pricing |
| `stands_machines_pricing` | `StandsMachinesPricingController` | ❌ No | Stands machines pricing |
| `roll_up_stands_pricing` | `RollUpStandsPricingController` | ❌ No | Roll-up stands pricing |
| `waste_pricing` | `WastePricingController` | ❌ No | Waste pricing |
| `services_pricing` | `ServicesPricingController` | ❌ No | Services pricing |
| `printer_groups` | `PrinterGroupController` | ❌ No | Printer group price per click |
| `product_specifications` | `ProductSpecificationController` | ❌ No | Product specifications with price |
| `product_covers` | `ProductCoverController` | ❌ No | Cover definitions with price |
| `product_binding` | `ProductBindingController` | ❌ No | Binding type definitions with price |

---

## 4. BACKEND API REFERENCE

All protected endpoints require: `Authorization: Bearer {token}` header.
All endpoints are under the `auth:sanctum` middleware unless marked **[PUBLIC]** below.

### [PUBLIC] Products & work orders (share / scanner — no token)

| Method | URI | Notes |
|---|---|---|
| GET | `/api/public/products/{id}` | Numeric product id — JSON for public product page |
| GET | `/api/public/products/by-token/{token}` | **Exactly 6 digits** — internal `barcode_value` |
| GET | `/api/public/products/lookup` | Query string scan: digits → internal token; longer/alphanumeric → **`manufacturer_code`** (normalized match) |
| GET | `/api/public/work-orders/{id}` | Numeric work order id |
| GET | `/api/public/work-orders/by-barcode/{code}` | **WR** + **5 digits** (case-insensitive) → `barcode_value` |
| POST | `/api/public/items/scan-start/{token}` | **Start** scan: token = **PR-…** (or legacy **IS-…**), or work-order **`execution_barcode_start`** — moves queue row(s) forward; optional `?machine_code=` query |
| POST | `/api/public/items/scan-done/{token}` | **Done** scan: **PD-…** / **ID-…** / `execution_barcode_done` |
| GET | `/api/public/items/by-barcode/{token}` | Lookup item by start/done token (no prices) |
| POST | `/api/public/work-orders/delivery-handoff/{token}` | Delivery store: **DH-** handoff (see `parseDeliveryHandoffToken` in `frontend/lib/item-barcode-scan.ts`) |
| POST | `/api/public/work-orders/delivery-handoff-by-done/{token}` | Alternate handoff using **PD-…** / done token |

**Controller:** `App\Http\Controllers\WorkOrderItemScanController` — responses are curated to **exclude** prices, client PII, and admin-only fields; still treat any newly added field as public.

> ⚠️ **Security / privacy:** These routes are intentionally unauthenticated for warehouse flows. Any field added to `ProductController::publicShow*`, `WorkOrderController::publicShow*`, or scan payloads is **world-readable**. Do not expose internal costs, client PII, or admin notes without an explicit review.

**Frontend helpers:** `frontend/lib/item-barcode-scan.ts` (token classification), `frontend/lib/work-order-item-barcodes.ts` (CODE128 labels + optional QZ Tray print). **`/discover`** and **`MachineScreenView`** POST to the scan endpoints.

### Auth

| Method | URI | Controller@Method | Notes |
|---|---|---|---|
| POST | `/api/register` | `AuthController@register` | **[PUBLIC]** Creates user + Sanctum token |
| POST | `/api/login` | `AuthController@login` | **[PUBLIC]** Returns `{user, token, permissions}` |
| GET | `/api/user` | `AuthController@user` | Returns auth user + permissions |
| POST | `/api/logout` | `AuthController@logout` | Revokes current token |
| PUT | `/api/profile` | `AuthController@updateProfile` | Patch name/email/phone |
| POST | `/api/change-password` | `AuthController@changePassword` | Requires current_password |
| POST | `/api/request-password-reset` | `AuthController@requestPasswordReset` | **[PUBLIC]** Email sending NOT implemented |
| POST | `/api/reset-password` | `AuthController@resetPassword` | **[PUBLIC]** Token NOT verified (placeholder) |

### Work Orders

| Method | URI | Controller@Method | Notes |
|---|---|---|---|
| GET | `/api/work-orders` | `WorkOrderController@index` | Paginated; excludes `sections` JSON; hides `total` for non-admin |
| POST | `/api/work-orders` | `WorkOrderController@store` | Accepts JSON or multipart/form-data with `data` field + `pdf_file`; deducts client balance; deducts inventory |
| POST | `/api/work-orders/{workOrder}/register-production` | `WorkOrderController@registerProduction` | Optional manual trigger: generate `work_order_items` from stored `sections` |
| GET | `/api/work-orders/{id}` | `WorkOrderController@show` | Full detail with sections; strips prices for non-admin |
| PUT | `/api/work-orders/{id}` | `WorkOrderController@update` | Updates status/client/delivery/notes/sections |
| DELETE | `/api/work-orders/{id}` | `WorkOrderController@destroy` | Hard delete |
| POST | `/api/work-orders/{id}/start` | `WorkOrderController@start` | Initializes `steps_progress`; auth required; 422 if already started |
| PATCH | `/api/work-orders/{id}/steps/{stepId}/complete` | `WorkOrderController@completeExecutionStep` | Completes one section-based step; `stepId` is string; returns full work order |
| GET | `/api/work-orders/{id}/steps` | `WorkOrderController@steps` | **Legacy** production steps; creates default rows if none exist |
| PUT | `/api/work-orders/{id}/steps/{stepId}/complete` | `WorkOrderController@completeStep` | **Legacy**; numeric `stepId`; sequential; uses `lockForUpdate` |
| GET | `/api/work-orders/{id}/pdf` | `WorkOrderController@downloadPdf` | Streams PDF inline from local storage |
| GET | `/api/work-orders/{workOrderId}/items` | `WorkOrderItemController@index` | All `work_order_items` for order |
| GET | `/api/work-orders/{workOrderId}/items/by-machine/{machineId}` | `WorkOrderItemController@byMachine` | Filtered queue rows |
| PATCH | `/api/work-order-items/{item}/steps/{stepId}/complete` | `WorkOrderItemController@completeStep` | Completes one step in item's `process_steps` JSON |
| GET | `/api/main-inventory` | `MainInventoryController@index` | Main warehouse reserved slots + counts |
| GET | `/api/inventory-stands` | `InventoryStandController@index` | |
| GET | `/api/inventory-stands/{id}` | `InventoryStandController@show` | |
| POST | `/api/inventory-stands/{id}/release-cell/{cellId}` | `InventoryStandController@releaseCell` | |
| GET | `/api/machines` | `MachineController@index` | |
| POST | `/api/machines` | `MachineController@store` | |
| GET | `/api/machines/{code}/queue` | `MachineController@queue` | Operator queue by machine **code** |
| GET | `/api/machines/{code}/work-orders` | `MachineController@workOrders` | |
| PUT | `/api/machines/{machine}` | `MachineController@update` | |
| DELETE | `/api/machines/{machine}` | `MachineController@destroy` | |

**Store request body:**
```json
{
  "client_id": 1,
  "delivery_date": "2026-03-15",
  "delivery_after_minutes": 1440,
  "notes": "...",
  "without_files": false,
  "print_option": "...",
  "service_option": "...",
  "sections": [
    {
      "sectionTitle": "الطباعة",
      "parts": [
        {"label": "...", "descriptionLines": [...], "quantity": 100, "unitPrice": 5, "total": 500}
      ]
    }
  ],
  "total": 500,
  "inventory_deduction": {
    "farkh_type": "كرتونة A3",
    "product_size_id": 1,
    "sheet_quantity": 50,
    "deduct_from_client": false
  }
}
```

**Side effects of store:**
1. Creates `work_orders` row
2. Deducts `total` from `clients.balance`
3. Creates `client_balance_logs` entry
4. If `inventory_deduction` provided: deducts `sheet_quantity` from `store_contents`
5. If `pdf_file` uploaded: saves to `storage/app/work_order_pdfs/{slug_client_name}/work_order_{id}_{timestamp}_{slug_filename}.pdf`
6. Auto-sync “مراحل الانتاج”: generates `work_order_items` from `sections` (printer group tracking)
7. Assigns **`barcode_value`** (**WR#####**) via `allocateWorkOrderBarcode()`

### Store contents (subtract)

| Method | URI | Notes |
|---|---|---|
| POST | `/api/store-contents/subtract` | Reduces quantity (auth) — pair with `add` for adjustments |

### Dashboard

| Method | URI | Controller@Method | Notes |
|---|---|---|---|
| GET | `/api/dashboard/all-stats` | `DashboardController@allStats` | Consolidated stats using SQL conditional aggregation |
| GET | `/api/dashboard/all-charts` | `DashboardController@allCharts` | Consolidated chart data; accepts `?months=N` |
| GET | `/api/dashboard/operations-stats` | `DashboardController@operationsStats` | Operations KPIs |
| GET | `/api/dashboard/clients-stats` | `DashboardController@clientsStats` | Clients KPIs |
| GET | `/api/dashboard/tax-stats` | `DashboardController@taxStats` | Tax declarations KPIs |
| GET | `/api/dashboard/marketing-stats` | `DashboardController@marketingStats` | Sales/marketing KPIs |
| GET | `/api/dashboard/accounts-stats` | `DashboardController@accountsStats` | Finance KPIs |
| GET | `/api/dashboard/suppliers-stats` | `DashboardController@suppliersStats` | Suppliers KPIs |
| GET | `/api/dashboard/stores-stats` | `DashboardController@storesStats` | Inventory KPIs |
| GET | `/api/dashboard/machines-stats` | `DashboardController@machinesStats` | Machines/printer groups KPIs |
| GET | `/api/dashboard/reports-stats` | `DashboardController@reportsStats` | Reports KPIs |
| GET | `/api/dashboard/charts/sales-revenue` | `DashboardController@chartSalesRevenue` | Individual chart |
| GET | `/api/dashboard/charts/revenue-trend` | `DashboardController@chartRevenueTrend` | Individual chart |
| GET | `/api/dashboard/charts/expenses-profit` | `DashboardController@chartExpensesProfit` | Individual chart |
| GET | `/api/dashboard/charts/orders-trend` | `DashboardController@chartOrdersTrend` | Individual chart |
| GET | `/api/dashboard/charts/employees-distribution` | `DashboardController@chartEmployeesDistribution` | Individual chart |
| GET | `/api/dashboard/charts/machines-status` | `DashboardController@chartMachinesStatus` | Individual chart |

### Clients

| Method | URI | Controller@Method |
|---|---|---|
| GET | `/api/clients` | `ClientController@index` (with `clientSegment`, `studentFaculty`, `howKnowUs` eager loaded) |
| POST | `/api/clients` | `ClientController@store` |
| GET | `/api/clients/{id}` | `ClientController@show` |
| PUT | `/api/clients/{id}` | `ClientController@update` (creates `client_balance_logs` if balance changed) |
| DELETE | `/api/clients/{id}` | `ClientController@destroy` |
| GET | `/api/clients/{id}/balance-logs` | `ClientController@balanceLogs` (last 100 entries) |

### Employees (Legacy)

| Method | URI | Controller@Method | Notes |
|---|---|---|---|
| GET | `/api/employees` | `EmployeeController@index` | Returns with permissions |
| POST | `/api/employees` | `EmployeeController@store` | Creates User (role=employee) + UserPermissions + Employee + EmployeePermissions |
| GET | `/api/employees/{id}` | `EmployeeController@show` | |
| PUT | `/api/employees/{id}` | `EmployeeController@update` | Syncs User + replaces all permissions |
| DELETE | `/api/employees/{id}` | `EmployeeController@destroy` | Deletes linked User (cascades permissions) then Employee |

### Finance

| Prefix | Controller | CRUD |
|---|---|---|
| `/api/finance/customers` | `FinanceCustomerController` | Full CRUD |
| `/api/finance/vendors` | `FinanceVendorController` | Full CRUD |
| `/api/finance/bank-accounts` | `FinanceBankAccountController` | Full CRUD |
| `/api/finance/cash-transactions` | `FinanceCashTransactionController` | Full CRUD |
| `/api/finance/chart-of-accounts` | `FinanceChartOfAccountController` | Full CRUD |
| `/api/finance/vat-tax-records` | `FinanceVatTaxRecordController` | Full CRUD |
| `/api/finance/invoices` | `FinanceInvoiceController` | Full CRUD; auto-generates invoice number |

### Products

| Method | URI | Notes |
|---|---|---|
| GET/POST/PUT/DELETE | `/api/products` | Product CRUD; `store()` assigns **`barcode_value`** (6-digit), optional **`manufacturerCode`** (unique); **`parts`** optional; see **`products` table** |
| GET/POST/PUT/DELETE | `/api/product-specifications` | Specification definitions with price |
| GET/POST/PUT/DELETE | `/api/product-materials` | Material definitions; **10% markup applied** |
| GET/POST/PUT/DELETE | `/api/product-sizes` | Size definitions; **10% markup applied** |
| GET/POST/PUT/DELETE | `/api/material-pricing` | Material pricing per size; **10% markup applied** |
| GET/POST/PUT/DELETE | `/api/product-covers` | Cover definitions with price |
| GET/POST/PUT/DELETE | `/api/product-binding` | Binding type definitions with price |
| GET/POST/PUT/DELETE | `/api/printer-groups` | Printer group with price per click |
| GET | `/api/machines` | **Physical machines** (for `machine_id` on product part steps — not the same as printer groups) |

**Frontend types** (`lib/api.ts`): `Product.parts?: ProductPartSerialized[] | null`; `CreateProductData` / `UpdateProductData` include optional `parts`. Local-only types: `ProductPart`, `ProductPartPrintType`, `ProductPartStep` — include ephemeral `id` fields for React keys; **must be stripped** before JSON sent to API.

### Production Stages (مراحل الانتاج)

| Method | URI | Controller@Method | Notes |
|---|---|---|---|
| GET | `/api/printer-groups/{printerGroup}/production-work-orders` | `PrinterGroupController@productionWorkOrders` | Returns `work_orders` with filtered `work_order_items` plus `production_queue` (flat rows) |
| POST | `/api/printer-groups/{printerGroup}/backfill-items` | `PrinterGroupController@backfillItems` | Stamps `printer_group_id` on existing `work_order_items` matched by machine (legacy data repair) |

**One-time backfill for old work orders (recommended after deploy):**
```bash
php artisan work-orders:sync-production-stages
```

### Notifications

| Method | URI | Notes |
|---|---|---|
| GET | `/api/notifications` | Auth user's notifications, limit 50, with `unread_count` |
| POST | `/api/notifications` | Create; if `user_id=null` → fan-out to ALL users |
| PUT | `/api/notifications/{id}/read` | Mark single as read (ownership check) |
| PUT | `/api/notifications/read-all` | Bulk mark all unread as read for auth user |
| DELETE | `/api/notifications/{id}` | Delete (ownership check) |

### HR Module

All under `/api/hr/` prefix. Full CRUD for:
- `employees` — with sub-routes: `status`, `position`, `salary`, `contracts`, `history`
- `job-titles`, `departments`
- `attendance` — with `checkin`, `checkout`, `pull-fingerprint`, `summary/{employeeId}`
- `work-shifts`, `employee-shifts/{employeeId}`
- `overtime` — with `approve`
- `fingerprint-devices`
- `leave-types`, `leave-balances/{employeeId}`, `leave-requests` — with `approve`, `cancel`
- `wfh-requests` — with `approve`
- `permission-requests` — with `approve`
- `payroll` — with `process`, `show/{monthId}/employee/{employeeId}`, `approve`
- `allowances` — CRUD

---

## 5. FRONTEND ROUTES

The **primary app** is still a **large tabbed dashboard** on **`app/page.tsx`** (**~15.5k+ lines**): navigation uses `activeMainTab`, `activeSubtab`, `activeNestedSubtab` and permission checks.

**Additional real Next.js routes** (separate `page.tsx` files):

| Path | Auth | Purpose |
|---|---|---|
| `/` | Yes (in-component) | Main dashboard |
| `/discover` | **No** | Unified barcode scanner → public product or work order |
| `/products/[id]` | **No** | Public product view |
| `/work-order/view/[id]` | **No** | Public work order view (numeric id) |
| `/work-order/new` | Yes | New invoice form |
| `/work-order/[id]` | Yes | Work order detail (**invoice_number** in URL) |
| `/work-order/[id]/process` | Yes | Legacy production steps |
| `/work-order/steps` | N/A | Local simulation only |
| `/machines/[code]` | Yes | **Authenticated** machine queue + per-item `process_steps` completion (`workOrderItemApi`, legacy-style operator UI) |
| `/machine-screen/[code]` | Yes | **Full-screen operator UI** — public scan API for **PR/PD** (and delivery **DH**), inventory grid, `MachineItemDetailSheet`; opens print links via `machineScreenUrl` helper |
| `/operations-monitoring` | Yes | **Floor monitoring** — all machines + main inventory; uses **`useAllMachineEvents`** (SSE) and shared `MachineInventoryGrid` |
| `/main-inventory` | Yes | Main warehouse slot board |

There is **no** `middleware.ts` — no Next.js route-level guards on these extra routes; each page that needs auth checks `localStorage` (e.g. `/work-order/[id]`, `/main-inventory`, machine screens). Public routes do not require a token.

**Dashboard entry:** Main tab **`machine-screens`** (`MachineScreensTab`) links to **`/operations-monitoring`** and lists machine screen URLs.

### Virtual "Routes" (tab-based navigation)

| Main Tab | Subtab/Panel | Component Rendered |
|---|---|---|
| `home` (admin) | — | Stats cards + charts via `AllDashboardStats` + `AllDashboardCharts` |
| `home` (employee, no permissions) | — | `EmployeeDashboard` component |
| `home` (employee, with permissions) | — | Admin-style home with filtered sidebar |
| `employees` | various | Employee management, HR views |
| `operations` | `operations-work-orders` | `AddWorkOrderPanel` (client search + invoice list) |
| `operations` | `operations-work-orders-invoice-history` | `WorkOrderInvoiceHistory` |
| `operations` | `operations-pre-production-*` | Various pricing managers |
| `operations` | `operations-products-*` | `ProductItemsManager`, **`AddProductForm`** (parts + `production_steps_order` + optional manufacturer code), `ProductsHistory`; product **view** → **`ProductDetailModal`**; **edit** dialog → `AddProductForm` (`editingProduct` in `page.tsx`) |
| `clients` | — | `ClientDataManager` |
| `tax` | — | Tax declaration management |
| `marketing` | — | Marketing stats and tools |
| `accounts` | — | Finance module |
| `stores` | — | `StoreContentsList`, inventory management |
| `machines` | — | Machines and printer groups |
| `machine-screens` | — | `MachineScreensTab` — links to `/operations-monitoring` and `/machine-screen/[code]` |
| `reports` | — | Reports |
| `public-forms` | — | `PublicFormSubmission` (employee-only) |

### Key State Variables in `page.tsx`
- `userRole: string` — read from `localStorage.getItem('user')` (JSON parse → `.role`)
- `userPermissions: string[]` — from `usePermissions()` hook
- `isAdmin: boolean` — `userRole === 'admin'`
- `isEmployee: boolean` — `userRole.toLowerCase() === 'employee'`
- `hasPermission(perm): boolean` — checks `userPermissions.includes(perm)`
- **Products modals:** `viewingProduct: Product | null` — opens **`ProductDetailModal`** (parts, QR, barcode); `editingProduct: Product | null` — edit dialog + **`AddProductForm`** (`initialProduct` + `productId`)

---

## 6. STATE MANAGEMENT

No global state library. State is managed via:
1. **React `useState`** in `page.tsx` (massive component, ~15.5k+ lines)
2. **`usePermissions()` hook** (React Context) — persisted to `localStorage.userPermissions`; provider is wrapped around the **main dashboard** in `app/page.tsx` (not in `app/layout.tsx` — standalone routes rely on their own auth checks / API 401)
3. **`useMaterialSizes()` hook** — in-memory cache with 2-minute TTL for product sizes
4. **`useWorkOrderFormOptions()` hook** — loads pricing data when edit modal opens
5. **`useMachineEvents` / `useAllMachineEvents`** — SSE subscriptions for live machine queue updates (operations monitoring)

### `usePermissions` Hook
- **Context:** `PermissionProvider` must wrap the app (in `app/layout.tsx` or similar)
- **Storage:** `localStorage.userPermissions` (JSON array of permission strings)
- **Sync:** Calls `GET /api/user` on mount to refresh permissions
- **Methods:** `hasPermission(perm)`, `hasAnyPermission(perms[])`, `hasAllPermissions(perms[])`

### `useMaterialSizes` Hook
- **Cache:** Shared module-level cache (all hook instances share one fetch)
- **TTL:** 2 minutes
- **API:** `GET /api/product-sizes`
- **Used by:** `MaterialPricingManager`, `WorkOrderInvoiceHistory`

### `useWorkOrderFormOptions` Hook
- **Triggered when:** `editOpen === true` (passed as `enabled` parameter)
- **Loads:** product materials (full), product sizes (full), binding pricing, material size settings, slovan types/pricing, rig types/pricing, printer groups, general print pricing, cover pricing, cover size pricing
- **Purpose:** Provides options for the work order edit form's part selector dropdowns

---

## 7. COMPONENT REGISTRY

### Core Dashboard Components

#### Machine screens & monitoring (`components/dashboard/machine-screens/`)

| File | Role |
|---|---|
| `MachineScreensTab.tsx` | Dashboard tab: machine list, open **`/operations-monitoring`**, copy/open **`/machine-screen/[code]`** URLs |
| `MachineScreenView.tsx` | Standalone operator page — scan input, `MachineQueueList`, `MachineInventoryGrid`, item detail **Sheet** |
| `OperationsMonitoringView.tsx` | **`/operations-monitoring`** — multi-machine board + main inventory stats |
| `MachineQueueList.tsx`, `MachineInventoryGrid.tsx` | Queue and slot grid UI |
| `MachineItemDetailSheet.tsx` | **Radix Sheet** — expanded item / step detail |

Related: `components/dashboard/work-order-news-bar.tsx`, `components/dashboard/DeliveryStoreTab.tsx` (delivery handoff calls public API).

#### `WorkOrderInvoiceHistory`
- **File:** `components/dashboard/work-order-invoice-history.tsx`
- **Props:**
  - `hidePrices?: boolean` — hides all price/total fields for employees
  - `hideEdit?: boolean` — hides Edit button
  - `hideDelete?: boolean` — hides Delete button
- **Used in:** `page.tsx` at panel `operations-work-orders-invoice-history`
- **API calls:** `workOrderApi.getAll()` (paginated), `workOrderApi.get(id)` (for view/edit detail), `workOrderApi.startExecution(id)`, `workOrderApi.completeExecutionStep(id, stepId)` (execution tracker in view modal)
- **Execution UI (view modal):** When `execution_status === 'not_started'`, shows green «بدأ التنفيذ» → `POST .../start`. When `in_progress` or `completed`, shows RTL row of squares (pending / available / clickable / completed ✓), connector lines, badge «تم التنفيذ ✓». List table column **الحالة** uses `execution_status` when present (`لم يبدأ` / `جاري التنفيذ` / `مكتمل`) plus `x/y خطوات` while in progress. Local state: `startingExecution`, `completingStepId`, `trackerError`; merges updated order into `orders[]` on success.
- **Shared step logic:** `lib/work-order-steps.ts` — `generateWorkOrderSteps(workOrder)` (must mirror backend `WorkOrderStepGenerator` for display/fallback).
- **State:** `orders[]`, `selected` (view), `editOrder` (edit), `editSections[]` (edit form state), `deleteConfirmOpen`, `deletingOrder`, `isDeleting`
- **⚠️ Side effects:**
  - Delete calls `workOrderApi.delete(id)` — hard delete, no recovery
  - Edit calls `workOrderApi.update(id, {...})` — saves full sections array
  - Print/PDF export uses `lib/work-order-print.ts` (no server call, client-side only)
  - CSV export uses `exportWorkOrderTableToPdf` / `exportWorkOrderTableToExcel`

#### `AddWorkOrderPanel`
- **File:** `components/dashboard/add-work-order-panel.tsx`
- **Props:**
  - `setActiveMainTab`, `setActiveSubtab`, `setActiveNestedSubtab` — navigation callbacks
  - `hidePrices?: boolean` — hides prices in the client's work order history list
- **Used in:** `page.tsx` at panel `operations-work-orders`
- **Function:** Client search (by code, name, or phone) + show/edit client info + view client's work order history + trigger new invoice creation
- **New invoice flow:** Stores client data in `sessionStorage.newInvoiceClient`, then navigates to the new invoice print form

#### `MaterialPricingManager`
- **File:** `components/dashboard/material-pricing-manager.tsx`
- **Used in:** `page.tsx` at panel `operations-pre-production-product-materials-pricing`
- **⚠️ Price info message:** Shows "السعر النهائي سيكون: X ج.م (السعر المدخل + 10%)" below price input
- **API:** `materialPricingApi` (GET/POST/PUT/DELETE `/api/material-pricing`)
- **Only accessible to:** admin (employee gets "غير مصرح لك" screen)

#### `ProductItemsManager`
- **File:** `components/dashboard/product-items-manager.tsx`
- **Props:** `type: 'specifications' | 'materials' | 'sizes' | 'covers' | 'binding'`, `title: string`
- **⚠️ Price info message:** Shows "السعر النهائي سيكون: X ج.م (السعر المدخل + 10%)" ONLY when `type === 'materials'` OR `type === 'sizes'`
- **API map:** specifications→`productSpecificationApi`, materials→`productMaterialApi`, sizes→`productSizeApi`, covers→`productCoverApi`, binding→`productBindingApi`

#### `ProductDetailModal` (عرض منتج — QR / barcode)
- **File:** `components/dashboard/product-detail-modal.tsx`
- **Used in:** `page.tsx` when `viewingProduct` is set (from `ProductsHistory`)
- **Behavior:** Read-only specs and **`parts`**; renders **QR** and **CODE128** for public URLs / internal token; uses `jsbarcode` + `qrcode`

#### `AddProductForm` (إضافة / تعديل منتج — parts-based)
- **File:** `components/dashboard/add-product-form.tsx`
- **Used in:** `page.tsx` — panel **إضافة منتج جديد** (`productApi.create`); dialog **تعديل المنتج** (`productApi.update`, `initialProduct` + `productId`).
- **Layout order (do not reorder without UX sign-off):**
  1. **البيانات الأساسية** — name, price (override or sum of per-part calculated totals), notes.
  2. **أجزاء المنتج** — list of `ProductPartCard`; “+ إضافة جزء جديد للمنتج”.
  3. **ترتيب مراحل الإنتاج** — `ProductionStepsArrangement` **below** parts; `binding` / `covers` / `slovan` / `rig` props reflect whether **any** part has that finish.
- **Per part:** **مواصفات المنتج** (خامة + مقاس + **printer group** + faces/colors via `productMaterialApi.get`), **أنواع الطباعة** (repeatable text), **الفنش - الغلاف** (pricing `SearchableSelect`s + **physical** `MachineSelect` per step). Faces/colors filtered per part via local `materialDetail` fetch.
- **APIs:** `machineApi.getAll()` for machines; printer groups, slovan/rig/binding/cover pricing, materials, sizes — loaded once at form level.
- **Serialization:** `serializeParts` / `deserializeParts`; never persist React local ids (`part.id`, print type row ids).
- **Submit:** Sends `parts`, `production_steps_order`, and aggregated top-level `materials` / `sizes` / `slovan` / `rig` / `binding` / `covers` / `printerGroup` for `ProductController` compatibility.

#### `AdvancedHeader`
- **File:** `components/dashboard/advanced-header.tsx`
- **Features:** Notifications dropdown (clicking items does NOT navigate — `e.preventDefault()` to avoid 404)
- **⚠️ Known fix:** Notification link navigation was disabled because all links led to 404 pages

#### `EmployeeDashboard`
- **File:** `components/dashboard/employee-dashboard.tsx`
- **Shown when:** `isEmployee && !hasAnyDashboardPermission` (zero permissions)
- **Content:** Announcements, personal attendance, personal regulations/rewards/sanctions

---

## 8. FORM REFERENCE

### فاتورة أمر شغل جديدة (New Work Order Invoice)
- **Component:** `new-invoice-print-form-cards.tsx` (`NewInvoicePrintForm`) — accessed after `AddWorkOrderPanel` stores client in sessionStorage
- **Submit API:** `POST /api/work-orders` (JSON or multipart/form-data)
- **Fields:**
  | Field | Type | Required | Notes |
  |---|---|---|---|
  | `client_id` | integer | YES | FK → clients |
  | `delivery_date` | string (`YYYY-MM-DD`) | no | Backend rule `date_format:Y-m-d` — avoid datetime strings |
  | `delivery_after_minutes` | integer | no | |
  | `notes` | text | no | max 5000 |
  | `without_files` | boolean | no | |
  | `print_option` | string | no | max 32 |
  | `service_option` | string | no | max 32 |
  | `sections` | array | YES | `[{sectionTitle, parts[{label, descriptionLines, quantity, unitPrice, total}]}]` |
  | `total` | decimal | no | Computed from sections if not provided |
  | `inventory_deduction` | object | no | `{farkh_type, product_size_id, sheet_quantity, deduct_from_client}` |
  | `pdf_file` | file | no | PDF only, max 2GB |
- **On success:** Adds to work orders list, shows toast, clears form
- **Side effects:** Client balance deducted, inventory deducted (if specified), PDF stored

#### Product Mode (وضع المنتج الديناميكي) — key behaviors
- **`productCopies`** (`useState(1)`): Global copies multiplier for all steps. Shown as a single `عدد نسخ المنتج` input at the bottom of product mode (above "اضافة"). Resets to `1` on "اضافة". **Do not add per-step copies inputs back** — `getCopies()` always returns this value.
- **Pricing formula per step:** `total = unitPrice × quantity × productCopies`; `quantity` stays as base sheets; only `total` is multiplied.
- **`descriptionLines` invariant:** Every product-mode step part (طباعة, سلوفان, ريجة, تجليد, قص تاريش, بشر) MUST include `{ label: 'عدد النسخ', value: String(productCopies) }` for summary card breakdown and backend traceability.
- **القص/البشر pricing:** Uses `productCopies` directly as the `copies` argument to `resolveCutOrBashrLine` — **not** the inherited paper `qty`. These steps do not factor faces or paper quantity; only `(servicePrice + machineClick) × productCopies`.
- **Pricing option filter (A3):** `slovanOptionsWithPrice` and `rigOptionsWithPrice` filter out any option whose label contains `"البشر"` or `"القص"`. This is UI-only — the workflow steps themselves are not removed.
- **`hidePrices` prop:** `NewInvoicePrintForm` accepts `hidePrices?: boolean`. When `true`, all subtotal rows, grand totals, and `quantity × unitPrice = total` breakdown lines in summary cards are hidden. Passed from `page.tsx` via `hidePrices={hidePrices}`.

#### Manual Mode (الوضع اليدوي) — key behaviors
- **أوجه الطباعة = 2:** (1) actual paper = `Math.round(pages × copies / 2)`; (2) machine click price is doubled (`×2`). `كمية الورق الفعلي` is stored in `descriptionLines`.
- **أوجه السلوفان = 2:** total slovan price multiplied by 2. `أوجه السلوفان` value `"1"` or `"2"` stored in `descriptionLines` for summary card detection.
- **`descriptionLines` field names for face detection (B4 summary cards):**
  - `أوجه الطباعة` → numeric string `"1"` or `"2"` (not Arabic text)
  - `أوجه السلوفان` → numeric string `"1"` or `"2"`
  - `كمية الورق الفعلي` → computed actual sheet count string

#### `getDescriptionValue` helper (top of file)
```ts
function getDescriptionValue(
  part: { descriptionLines?: Array<{ label: string; value: string }> },
  label: string
): string | undefined {
  return part.descriptionLines?.find((l) => l.label === label)?.value
}
```
Used in summary card breakdown rendering to read `عدد النسخ`, `أوجه الطباعة`, `أوجه السلوفان`.

### تعديل أمر شغل (Edit Work Order)
- **Component:** Edit modal inside `WorkOrderInvoiceHistory`
- **Submit API:** `PUT /api/work-orders/{id}`
- **Fields:** Same as create but optional; re-sends full `sections` array
- **⚠️ Price fields hidden for employees:** `hidePrices` prop hides `unitPrice` input, total display, section totals, grand total in edit form

### تسعير الخامات (Material Pricing)
- **Component:** `MaterialPricingManager`
- **Submit API:** `POST /api/material-pricing` (upserts on `product_material_id + size`)
- **Fields:** material (required), size (required), price (required)
- **⚠️ 10% markup:** Backend multiplies price × 1.10 before saving

### إضافة خامة طباعة (Add Printing Material)
- **Component:** `ProductItemsManager type="materials"`
- **Submit API:** `POST /api/product-materials`
- **Fields:** name (required), price (required)
- **⚠️ 10% markup:** Backend multiplies price × 1.10
- **⚠️ Side effect:** Automatically adds new material name to `selected_sizes` of ALL existing `product_materials`

### إضافة مقاس (Add Size)
- **Component:** `ProductItemsManager type="sizes"`
- **Submit API:** `POST /api/product-sizes`
- **Fields:** name (required), farkh_type, count_from_a3, length_m, width_m, sort_order, deduct_from_roll, price
- **⚠️ 10% markup:** Backend multiplies price × 1.10
- **⚠️ Side effect:** Appends new size name to `selected_sizes` of ALL existing `product_materials`

### إضافة موظف (Add Employee)
- **Component:** `AddEmployeeForm` / `EditEmployeeDialog`
- **Submit API:** `POST /api/employees`
- **Side effects:** Creates User (role=employee) + UserPermissions + Employee + EmployeePermissions records atomically

### إضافة / تعديل منتج (Add / Edit Product — parts)
- **Component:** `AddProductForm` (`components/dashboard/add-product-form.tsx`)
- **Submit API:** `POST /api/products` (create), `PUT /api/products/{id}` (edit)
- **Body highlights:** `name`, `totalPrice`, `notes`, `production_steps_order`, **`parts`**, optional **`manufacturerCode`** (unique when set), plus aggregated `materials`, `sizes`, `slovan`, `rig`, `binding`, `covers`, `printerGroup` for controller compatibility. **`barcode_value`** is assigned on the server at create (not usually sent from the form).
- **Types:** `CreateProductData` / `UpdateProductData` in `lib/api.ts`; nested shape `ProductPartSerialized[]`
- **⚠️** Do not send React local keys inside `parts`; use `serializeParts` logic. Printer **group** names vs physical **`machine_id`** must remain distinct (see **`products` table** section above)

---

## 9. ROLE & PERMISSION MAP

| Feature | Admin | Employee | Enforcement |
|---|---|---|---|
| View dashboard home stats/charts | ✅ | ❌ (sees employee home) | Frontend: `isAdmin` check in `page.tsx` |
| View work order list | ✅ | ✅ (with perm) | Frontend: perm check |
| View work order prices (total, unitPrice) | ✅ | ❌ | **Backend:** `formatWorkOrder()` strips prices for non-admin; Frontend: `hidePrices={isEmployee}` |
| Edit work order | ✅ | ✅ if `operations.workOrders.edit` | Frontend: `hideEdit={isEmployee && !hasPermission(...)}` |
| Delete work order | ✅ | ✅ if `operations.workOrders.delete` | Frontend: `hideDelete={isEmployee && !hasPermission(...)}` |
| Add new work order | ✅ | ✅ if `operations.create` | Frontend: permission check |
| View تسعير الخامات tab | ✅ | ❌ | Frontend: `isEmployee → blocked screen` (line 9701 page.tsx) |
| View تسعير التجليد tab | ✅ | ❌ | Frontend: `isEmployee → blocked screen` (line 9764 page.tsx) |
| View تسعير الغلاف tab | ✅ | ❌ | Frontend: `isEmployee → blocked screen` (line 9817 page.tsx) |
| View تسعير الريجة tab | ✅ | ❌ | Frontend: `isEmployee → blocked screen` (line 9870 page.tsx) |
| View تسعير السلوفان tab | ✅ | ❌ | Frontend: `isEmployee → blocked screen` (line 9919 page.tsx) |
| View إدارة مجموعات الطابعات | ✅ | ❌ | Frontend: filtered from `preProductionCards` |
| View grouping-service | ✅ | ❌ | Frontend: filtered from `preProductionCards` |
| View Finance tabs | ✅ | Role-gated | Permission-based |
| View HR module | ✅ | Partial | Permission-based |
| Create announcements | ✅ | ❌ | Admin-only route |
| View announcements | ✅ | ✅ | Public endpoint |
| Export work orders to PDF/Excel | ✅ | ❌ (hidePrices hides export button) | Frontend: `{filtered.length > 0 && !hidePrices && (export buttons)}` |

### Where Auth is Enforced
- **Backend:** All `/api/*` routes under `auth:sanctum` middleware. Role check is **only** in `WorkOrderController::formatWorkOrder()` for price hiding — no other controllers check roles currently.
- **Frontend:** `usePermissions` hook + `isAdmin`/`isEmployee` checks throughout `page.tsx`. Auth token checked in `apiClient` — on 401, clears `localStorage.auth_token` and fires `auth:unauthorized` event.

> ⚠️ **SECURITY NOTE:** The backend only enforces role-based filtering for work order prices. All other role/permission restrictions are **frontend-only** and can be bypassed by making direct API calls. If security is a concern, add middleware checks per controller.

---

## 10. PDF GENERATION

### Client-Side Export (Work Orders)
- **Trigger:** User clicks print/PDF button in `WorkOrderInvoiceHistory` or `AddWorkOrderPanel`
- **File:** `frontend/lib/work-order-print.ts`
- **Functions:**
  - `printWorkOrder(order, options)` — opens new browser window, writes HTML, calls `window.print()`
  - `exportWorkOrderToPdf(order, options)` — creates hidden iframe, uses `html2canvas` + `jsPDF`, saves as `work-order-{invoice_number}.pdf`
  - `exportWorkOrderTableToPdf(rows, options)` — exports list table as landscape A4 PDF
  - `exportWorkOrderTableToExcel(rows)` — uses `xlsx` library, saves as `work-orders.xlsx`
- **Logo:** Embedded SVG (Dorra logo) as data URL — no network request, always renders
- **Watermark:** Same logo at 16% opacity, rotated -25°, fixed centered behind content
- **⚠️ Price in PDF:** PDF is generated from the frontend data. If employee views the PDF with `hidePrices`, prices will not appear in their PDF since the data was stripped at the API level.

### Server-Side PDF Upload (Work Order Attachments)
- **Trigger:** User uploads a PDF file when creating a work order
- **Controller:** `WorkOrderController::store()` (inside `DB::transaction`)
- **Validation:** PDF only, max 2GB
- **File naming:** `work_order_{id}_{timestamp}_{slug_original_filename}.pdf` — appends `.pdf` if not already present
- **Folder:** `storage/app/work_order_pdfs/{slug_client_name}/`
  - `slug_client_name` = `Str::slug(preg_replace('/[^\p{L}\p{N}\s\-_]/u', '', $client->name), '_')`
  - Example: client "محمد علي" → slug = `mhmd_aly` → `storage/app/work_order_pdfs/mhmd_aly/`
- **DB storage:** `work_orders.pdf_file_path` — relative path from `storage/app/`
- **Download route:** `GET /api/work-orders/{id}/pdf` — streams inline via `Storage::disk('local')->get($path)`

---

## 11. FILE STORAGE MAP

| Feature | Disk | Folder Pattern | File Naming | DB Column |
|---|---|---|---|---|
| Work Order PDF (uploaded) | `local` | `work_order_pdfs/{slug_client_name}/` | `work_order_{id}_{timestamp}_{slug_filename}.pdf` | `work_orders.pdf_file_path` |
| HR Payslips | `local` | TBD | TBD | `hr_payslips.file_url` |

> ⚠️ No `public` disk symlink is configured. All files are served through the Laravel application via the `/api/work-orders/{id}/pdf` route. Files are **not directly accessible** via a public URL.

---

## 12. CRITICAL SIDE EFFECTS & WARNINGS

### ⚠️ Client Balance Auto-Deduction on Work Order Creation
- **File:** `WorkOrderController::store()` (~line 148–183)
- **What it does:** Every new work order **automatically deducts** its `total` from `clients.balance`. This happens inside a `DB::transaction`.
- **What breaks if modified carelessly:** If you skip the transaction, partial deductions may occur. If you remove the deduction, client balances become inaccurate. The deduction is permanent (no reversal on work order update or delete).
- **Safe edit checklist:**
  - [ ] Keep the deduction inside `DB::transaction`
  - [ ] Create `client_balance_logs` entry with correct `amount_delta`, `balance_after`, `reference_type`, `reference_id`
  - [ ] Test with a client that has a balance

### ⚠️ Inventory Deduction on Work Order Creation
- **File:** `WorkOrderController::deductInventory()` and `store()` (~line 185–194)
- **What it does:** If `inventory_deduction` is provided and valid, deducts `sheet_quantity` from `store_contents` (company or client store). Quantity floors at 0 — no error if stock is insufficient.
- **What breaks if modified carelessly:** Wrong `farkh_type`/`product_size_id` combination will silently find no row and do nothing. No rollback on partial inventory deduction if the work order transaction fails after this point.

### ⚠️ 10% Price Markup on 3 Controllers
- **Files:** `ProductMaterialController.php`, `ProductSizeController.php`, `MaterialPricingController.php`
- **What it does:** Any price entered through these forms is multiplied by 1.10 before storage. The user enters the base cost; the system stores the final price.
- **What breaks if modified carelessly:** Removing the 10% will store raw costs. Adding it again will double-markup existing prices on update. The frontend info message ("السعر النهائي سيكون: X ج.م") is shown in `MaterialPricingManager` and `ProductItemsManager` (materials/sizes only).
- **Safe edit checklist:**
  - [ ] Both `store()` AND `update()` methods must apply the markup
  - [ ] Use `round(..., 4)` to avoid float precision issues
  - [ ] Frontend message: only show when `type === 'materials'` or `type === 'sizes'` in `ProductItemsManager`

### ⚠️ Work Order Prices Hidden for Employees (Backend + Frontend)
- **Backend file:** `WorkOrderController::formatWorkOrder()` (~line 557–615)
- **Frontend file:** `work-order-invoice-history.tsx` (multiple locations), `page.tsx` (passes `hidePrices={isEmployee}`), `new-invoice-print-form-cards.tsx` (receives `hidePrices` prop)
- **What it does:** For non-admin users:
  1. Backend strips `unitPrice` and `total` from every section part, omits top-level `total`
  2. `index()` hides `total` column via `makeHidden(['total'])`
  3. Frontend hides price column in table, price in view modal, price fields in edit modal, section/grand totals in edit modal
  4. **New (2026-04-28):** `NewInvoicePrintForm` also hides all inline step subtotals, the manual grand total, and the `quantity × unitPrice = total` calculation breakdown in summary cards when `hidePrices={true}`
- **What breaks if modified carelessly:** Exposing prices to employees. Removing the backend check means API can be called directly to get prices. Removing frontend check breaks UX.
- **⚠️ Subtotals are derived state — never `useState`.** All subtotal values in `new-invoice-print-form-cards.tsx` (`printGroupSubtotal`, `stepSubtotal`, `manualPrintTotal`, `manualSlovanTotal`, etc., `manualGrandTotal`) are inline `const` calculations. Do NOT convert them to `useState` or `useMemo` — they must be recomputed every render from current state.

### ⚠️ Production Steps Sequential Enforcement
- **File:** `WorkOrderController::completeStep()` (~line 449–520)
- **What it does:** Step N cannot be completed unless step N-1 is already `completed`. Uses `lockForUpdate()` to prevent race conditions.
- **What breaks if modified carelessly:** Removing the sequence check allows steps to be completed out of order. Removing the lock may cause duplicate completions under concurrent requests.

### ⚠️ Adding a New Product Size Mutates ALL Materials
- **File:** `ProductSizeController::store()` (~line 60–72)
- **What it does:** When a new size is added, it iterates ALL `product_materials` (chunked by 100) and appends the new size name to each material's `selected_sizes` JSON array.
- **What breaks if modified carelessly:** If this logic is removed, existing materials won't automatically support the new size. If chunk logic is broken, some materials may be missed. This is a bulk write operation that may be slow with many materials.

### ⚠️ Notification Fan-Out on `user_id = null`
- **File:** `NotificationController::store()`
- **What it does:** If `user_id` is null, creates one notification per user in the entire `users` table.
- **What breaks:** If there are thousands of users, this can be very slow and create thousands of rows.

### ⚠️ Password Reset Token Not Verified
- **File:** `AuthController::resetPassword()`
- **What it does:** The `token` field is accepted but **not verified**. Anyone who knows a user's email can reset their password.
- **Status:** Known placeholder, not fixed.

### ⚠️ No Frontend Route Guards
- **File:** `next.config.ts`, no `middleware.ts`
- **What it does:** There are no Next.js route-level guards. All auth checks happen inside `page.tsx` components. A user who manually navigates or makes API calls can access data based only on their token and role.

### ⚠️ Single Massive Page Component (dashboard shell)
- **File:** `frontend/app/page.tsx` (~**15.5k+** lines)
- **What it does:** Most admin UI lives in one component (tabs, permissions, modals). **Separate routes** (`/discover`, `/products/*`, `/work-order/*`, `/machines/*`, `/main-inventory`) own their own pages — do not assume all logic is in `page.tsx`.
- **What breaks if modified carelessly:** Tab/panel ID string changes break navigation. New top-level flows may belong in `app/<route>/page.tsx` instead of inflating `page.tsx` further.

---

## 13. KNOWN ISSUES LOG

### Issue: Notification Dropdown Items Navigated to 404
- **Status:** Fixed
- **Affected files:** `components/dashboard/advanced-header.tsx`
- **Root cause:** `DropdownMenuItem` had `onClick` that called `router.push(notification.link)` — links pointed to non-existent routes
- **Fix applied:** Removed `router.push(notification.link)`, added `e.preventDefault()` to both `onClick` and `onSelect`, added `cursor-default` class

### Issue: TrendingUp Import Missing in Stats Components
- **Status:** Fixed
- **Affected files:** `components/dashboard/suppliers-stats.tsx`, `stores-stats.tsx`, `machines-stats.tsx`, `reports-stats.tsx`
- **Root cause:** `TrendingUp` icon used in `StatBox` component but not imported
- **Fix applied:** Added `import { TrendingUp } from "lucide-react"` to all 4 files

### Issue: Dashboard Stats and Charts Loading Too Slowly
- **Status:** Fixed
- **Root cause:** 15 individual API calls (9 stats + 6 charts) on dashboard load
- **Fix applied:**
  - Created `DashboardController::allStats()` with SQL conditional aggregation
  - Created `DashboardController::allCharts()` consolidating all chart data
  - Added `GET /api/dashboard/all-stats` and `GET /api/dashboard/all-charts` routes
  - All 9 stat components accept `preloadedData` prop to skip individual API calls
  - `page.tsx` uses 2 parallel `Promise.all` calls instead of 15 sequential calls

### Issue: Work Order Prices Visible to Employees
- **Status:** Fixed
- **Affected files:** `WorkOrderController.php`, `work-order-invoice-history.tsx`
- **Fix applied:**
  - Backend: `formatWorkOrder()` strips `unitPrice`/`total` from sections for non-admin; `index()` hides `total` column
  - Frontend: Edit modal price fields wrapped in `{!hidePrices && ...}` guards

### Issue: Work Order Module Missing Edit/Delete Actions
- **Status:** Fixed
- **Fix applied:** Added delete confirmation dialog, delete handler, edit button in view modal, full edit sections UI in `work-order-invoice-history.tsx`

### Issue: Password Reset Token Not Verified
- **Status:** Open / Known Placeholder
- **File:** `AuthController::resetPassword()`
- **Risk:** Anyone with a valid email address can reset that user's password

---

## 14. BEFORE YOU EDIT — CHECKLIST

Before changing **ANY** file in this codebase, answer these questions:

- [ ] Have I read this CODEBASE_GUARD.md file?
- [ ] Do I know which DB tables are affected by my change?
- [ ] Do I know which other components/views consume the data I'm changing?
- [ ] Do I know which API endpoints are affected?
- [ ] Have I checked role/permission implications of my change?
- [ ] If changing a form — have I checked both Add and Edit modes?
- [ ] **If changing a price field** — is the 10% rule applied correctly in BOTH `store()` AND `update()`? (Applies to: `ProductMaterialController`, `ProductSizeController`, `MaterialPricingController`)
- [ ] **If changing PDF logic** — is the folder correctly named `storage/app/work_order_pdfs/{slug_client_name}/`?
- [ ] **If changing an API response** — have I checked what the frontend `lib/api.ts` interfaces expect?
- [ ] **If changing work order data** — does `formatWorkOrder()` correctly hide prices for non-admin?
- [ ] **If adding a new size** — does `ProductSizeController::store()` still append the size to all materials?
- [ ] **If changing client balance** — is the `client_balance_logs` entry still being created?
- [ ] **If changing notifications** — is `user_id = null` fan-out behavior still correct?
- [ ] **If modifying production steps** — is sequential enforcement and `lockForUpdate` still in place on **legacy** `completeStep`?
- [ ] **If changing execution tracking** — are `WorkOrderStepGenerator` and `frontend/lib/work-order-steps.ts` kept in sync? Did you run migrations for `steps_progress` / `execution_*` columns?
- [ ] **If changing products / `parts`** — did you update `Product` / `ProductPartSerialized` in `lib/api.ts`, `Product` model `$fillable`/`$casts`, `ProductController` validation, and **both** create + edit flows in `AddProductForm`? Did you avoid storing React local ids? Did you keep **ترتيب مراحل الإنتاج** below the parts card?
- [ ] **If changing product barcodes** — `barcode_value` (6-digit unique) and `manufacturer_code` (unique) migrations and `publicLookupByScan` normalization stay consistent? Regenerate or backfill strategy documented?
- [ ] **If changing public product/work order JSON** — fields are safe to expose without auth (`publicShow*`, `publicLookupByScan`, `publicShowByBarcode`)?
- [ ] **If changing public scan flows** — `WorkOrderItemScanController` payloads stay non-sensitive; `item-barcode-scan.ts` token rules (**PR-/PD-/IS-/ID-/DH-**) match backend; `WorkOrderItemBarcodeService` still assigns unique tokens?
- [ ] **If changing `work_order_items` steps** — `PATCH /work-order-items/{item}/steps/{stepId}/complete`, **`/machine-screen/[code]`** (public scan), and legacy **`/machines/[code]`** UI still aligned?
- [ ] **If changing work order create** — does `delivery_date` validate as `Y-m-d` on the backend? Are `sections` parts plain objects with required numeric fields (no stray spread keys)? Is `client_id` a real integer?
- [ ] **If changing `new-invoice-print-form-cards.tsx` product mode** — does `getCopies()` still return `productCopies`? Does `readQty()` multiply pages by `productCopies`? Does `resolveCutOrBashrLine` for `qas_taarish`/`bashr` receive `productCopies` (not `qty`)? Does `عدد النسخ` appear in every step's `descriptionLines`? Does `productCopies` reset to `1` on "اضافة"?
- [ ] **If changing pricing selectboxes in product mode** — are "البشر"/"القص" still filtered from `slovanOptionsWithPrice` and `rigOptionsWithPrice` only (not from workflow steps)?
- [ ] **If adding a new finish step to product mode** — does `renderDynamicFinishBlock`'s `stepSubtotal` IIFE handle the new `sk` value? Does `buildDynamicProductSections` pass `productCopies` (not `qty`) to the new step's pricing resolver?
- [ ] **If changing manual mode pricing** — are `manualPrintTotal`, `manualSlovanTotal`, `manualRegaTotal`, `manualTajleedTotal`, `manualTaghlefTotal` still inline `const` (not `useState`)? Is `manualGrandTotal` still their sum?
- [ ] Will my change break any other feature listed in this file?
- [ ] Have I run `ReadLints` on modified frontend files?

---

## 15. DEPENDENCY MAP

### Work Orders Feature
```
page.tsx (activeMainTab='operations', activeSubtab='operations-work-orders')
├── AddWorkOrderPanel (add-work-order-panel.tsx)
│   ├── API: clientApi.getAll() → GET /api/clients
│   ├── API: workOrderApi.getAll({client_id}) → GET /api/work-orders
│   ├── API: clientApi.update(id) → PUT /api/clients/{id}
│   ├── stores client in sessionStorage.newInvoiceClient
│   └── navigates to new invoice form
│
page.tsx (activeSubtab='operations-work-orders-invoice-history')
└── WorkOrderInvoiceHistory (work-order-invoice-history.tsx)
    ├── props: hidePrices={isEmployee}, hideEdit={...}, hideDelete={...}
    ├── API: workOrderApi.getAll() → GET /api/work-orders (paginated)
    ├── API: workOrderApi.get(id) → GET /api/work-orders/{id} (view/edit detail)
    ├── API: workOrderApi.startExecution(id) → POST /api/work-orders/{id}/start
    ├── API: workOrderApi.completeExecutionStep(id, stepId) → PATCH .../steps/{stepId}/complete
    ├── API: workOrderApi.update(id) → PUT /api/work-orders/{id} (edit)
    ├── API: workOrderApi.delete(id) → DELETE /api/work-orders/{id} (delete)
    ├── lib: work-order-steps.ts (generateWorkOrderSteps — parity with backend)
    ├── hook: useWorkOrderFormOptions(editOpen) → loads pricing for edit form
    │   ├── productMaterialApi → GET /api/product-materials
    │   ├── productSizeApi → GET /api/product-sizes
    │   ├── materialPricingApi → GET /api/material-pricing
    │   ├── slovanPricingApi → GET /api/slovan-pricing
    │   ├── rigPricingApi → GET /api/rig-pricing
    │   ├── bindingPricingApi → GET /api/binding-pricing
    │   ├── coverPricingApi → GET /api/cover-pricing
    │   ├── coverSizePricingApi → GET /api/cover-size-pricing
    │   └── printerGroupApi → GET /api/printer-groups
    ├── lib: work-order-print.ts (print, PDF, Excel — no API)
    ├── ClientInventoryDialog (client-inventory-dialog.tsx)
    │   └── API: storeContentsApi → GET /api/store-contents/client/{id}
    └── Delete: removes from orders[] state on success
```

### Dashboard Home Loading
```
page.tsx (activeMainTab='home', isAdmin=true)
├── useEffect on mount:
│   └── Promise.all([
│       dashboardApi.getAllCharts(6) → GET /api/dashboard/all-charts?months=6
│       dashboardApi.getAllStats()   → GET /api/dashboard/all-stats
│   ])
│   ├── Charts → sets: chartSalesRevenue, chartRevenueTrend, chartExpensesProfit,
│   │             chartOrdersTrend, chartEmployeesDistribution, chartMachinesStatus
│   └── Stats → sets: allDashboardStats (AllDashboardStats)
│
├── <OperationsStats preloadedData={allDashboardStats?.operations} />
├── <ClientsStats preloadedData={allDashboardStats?.clients} />
├── <TaxStats preloadedData={allDashboardStats?.tax} />
├── <MarketingStats preloadedData={allDashboardStats?.marketing} />
├── <AccountsStats preloadedData={allDashboardStats?.accounts} />
├── <SuppliersStats preloadedData={allDashboardStats?.suppliers} />
├── <StoresStats preloadedData={allDashboardStats?.stores} />
├── <MachinesStats preloadedData={allDashboardStats?.machines} />
├── <ReportsStats preloadedData={allDashboardStats?.reports} />
└── <HomeCharts data={chartSalesRevenue, ...} /> (recharts)
```

### Pricing Forms (10% Rule Chain)
```
ProductItemsManager (type="materials")
├── handleSubmit → productMaterialApi.create({name, price})
│   └── POST /api/product-materials
│       └── ProductMaterialController::store()
│           ├── price = round(price * 1.10, 4) ← 10% APPLIED
│           └── ProductMaterial::create({..., price: finalPrice})
│               └── Side effect: appends size name to ALL materials.selected_sizes
└── Shows: "السعر النهائي سيكون: X ج.م" info message

ProductItemsManager (type="sizes")
├── handleSubmit → productSizeApi.create({name, price, ...})
│   └── POST /api/product-sizes
│       └── ProductSizeController::store()
│           ├── price = round(price * 1.10, 4) ← 10% APPLIED
│           └── ProductSize::create({..., price: finalPrice})
│               └── Side effect: appends new size name to ALL materials.selected_sizes
└── Shows: "السعر النهائي سيكون: X ج.م" info message

MaterialPricingManager
├── handleAdd → materialPricingApi.create({product_material_id, size, price})
│   └── POST /api/material-pricing
│       └── MaterialPricingController::store()
│           ├── finalPrice = round(price * 1.10, 4) ← 10% APPLIED
│           └── MaterialPricing::updateOrCreate(...)
└── Shows: "السعر النهائي سيكون: X ج.م" info message
```

### Employee Auth Flow
```
Login (authApi.login) → POST /api/login
└── Response: { user: {id, name, email, role, position}, token, permissions[] }
    ├── localStorage.setItem('auth_token', token)
    ├── localStorage.setItem('user', JSON.stringify(user))
    └── localStorage.setItem('userPermissions', JSON.stringify(permissions))

page.tsx on mount:
├── reads localStorage.auth_token → sets in apiClient headers via closure
├── reads localStorage.user → parses userRole
└── usePermissions() → reads localStorage.userPermissions
    └── also calls GET /api/user to refresh permissions

On 401 response (any API call):
├── apiClient removes auth_token from localStorage
└── dispatches CustomEvent('auth:unauthorized')
    └── page.tsx listens → redirects to login
```

### Notification System
```
page.tsx (advanced-header.tsx dropdown):
├── On open: notificationApi.getAll() → GET /api/notifications
├── On mark read: notificationApi.markAsRead(id) → PUT /api/notifications/{id}/read
├── On mark all: notificationApi.markAllAsRead() → PUT /api/notifications/read-all
└── On delete: notificationApi.delete(id) → DELETE /api/notifications/{id}

Create notification (admin action):
└── notificationApi.create({user_id?, type, title, message, link})
    └── POST /api/notifications
        └── NotificationController::store()
            ├── if user_id provided → creates 1 row
            └── if user_id null → creates N rows (one per user in users table) ← FAN-OUT
```

### Add / Edit Product (parts)
```
page.tsx (operations-products-add-product)
└── AddProductForm (add-product-form.tsx)
    ├── On mount: Promise.all([ productMaterialApi, productSizeApi, materialPricingApi,
    │       slovanPricingApi, rigPricingApi, productBindingApi, productCoverApi,
    │       bindingPricingApi, coverSizePricingApi, printerGroupApi ])
    ├── machineApi.getAll() → GET /api/machines (physical machines for part step selectors)
    ├── State: parts[], productionStepsOrder, price override
    ├── serializeParts → POST/PUT body field `parts`
    └── productApi.create / productApi.update

page.tsx (ProductsHistory onView)
└── productApi.get(id) → setViewingProduct → **ProductDetailModal** (name, specs, **parts**, QR, barcode)

page.tsx (ProductsHistory onEdit)
└── productApi.get(id) → setEditingProduct → Dialog + AddProductForm(initialProduct, productId)
```

---

## 16. FRONTEND API CLIENT NOTES

All API calls go through `apiClient` in `lib/api.ts`:

```
API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/backend/api'
```

The `/backend/api` path is proxied to `http://127.0.0.1:8000/api` by Next.js `rewrites()` in `next.config.ts`:
```
source: '/backend/:path*'
destination: 'http://127.0.0.1:8000/:path*'
```

- **Auth header:** `Authorization: Bearer {token}` — injected from `localStorage.auth_token`
- **Error 401:** Clears `auth_token`, fires `auth:unauthorized` event
- **Response shape:** All responses wrapped in `{ success: boolean, data?: T, message?: string, errors?: Record<string, string[]> }`
- **The `data` field:** `apiClient` unwraps `response.data || response` — so if backend returns `{success: true, data: {...}}`, the frontend gets `{...}`

### `workOrderApi` Special Methods
- `createWithPdf(formData: FormData)` — uses `postFormData` (no Content-Type header, multipart)
- `openPdfInNewTab(id)` — fetches `GET /api/work-orders/{id}/pdf` with auth header, creates blob URL, opens in new tab (handles CORS/auth for PDF viewing)
- `startExecution(workOrderId)` — `POST /api/work-orders/{id}/start`
- `completeExecutionStep(workOrderId, stepId)` — `PATCH /api/work-orders/{id}/steps/{stepId}/complete` (empty JSON body)
- `getSteps` / `completeStep` — **legacy** production-step pipeline (numeric step id)
- **ApiClient:** includes `patch<T>()` for PATCH requests

---

## 17. CORS CONFIGURATION

The CORS middleware (`app/Http/Middleware/Cors.php`) allows:
- **Allowed origins with credentials:** `http://localhost:3000`, `http://localhost:3001`, `http://127.0.0.1:3000`, `http://127.0.0.1:3001`
- **Other origins:** Allowed without credentials
- **Methods:** GET, POST, PUT, DELETE, PATCH, OPTIONS
- **Headers:** Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN
- **Preflight cache:** 86400 seconds

CSRF is excluded for all `api/*` routes (`VerifyCsrfToken::$except = ['api/*']`).

---

*End of CODEBASE_GUARD.md — Sections 1–17 + `products` / barcodes / public APIs / machines & inventory slots under §3–§4*
