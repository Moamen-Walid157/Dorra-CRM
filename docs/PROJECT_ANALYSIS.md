# Dorra CRM — Complete Project Analysis

This document provides a full analysis of the Dorra-CRM project: every file, route, component, database table, and configuration that was reviewed.

**Companion:** `CODEBASE_GUARD.md` — operational guardrails, side effects, and checklists before edits (especially work orders, pricing 10% rules, and **product `parts`**).

---

## 1. PROJECT OVERVIEW

### What This Project Is and What It Does

**Dorra-CRM** is a **Customer Relationship Management (CRM) and Operations Dashboard** for a printing/production business (Dorra). It is a full-stack application that:

- Manages **clients** (contacts, segments, contracts, balance, price lists).
- Handles **work orders** (invoices) with sections (printing specs, services, ready products), delivery dates, and optional inventory deduction from company or client store; **section-based execution tracking** in invoice history (`steps_progress`, «بدأ التنفيذ», square steps) plus **legacy** fixed production-step flow.
- Handles **production stages (مراحل الانتاج)**: work orders auto-generate **queue rows** in `work_order_items` based on the selected **printer group** (“ماكينة الطباعة”) inside sections; the UI shows a live-ish queue per printer group tab (refresh/poll).
- Tracks **products** (specifications, materials, sizes, covers, binding, slovan, rig, printer groups, **`parts` JSON** — per-part مواصفات + الفنش with physical **machines**), `production_steps_order`, and product history.
- Manages **employees** (profiles, attendance, requests, regulations, rewards, sanctions, reports).
- Provides **operations** (tasks), **tax** (declarations), **payments**, **finance** (customers, vendors, bank accounts, cash, chart of accounts, VAT, invoices), **company settings**.
- Supports **price lists** (empty/special), **store contents** (inventory by client or company), **service groups and services** with pricing.
- Offers **public announcements**, **public form submissions** (e.g. job applications), and **notifications**.
- Exposes **public, no-auth JSON** for **products** and **work orders** (by numeric id, **6-digit product token**, **manufacturer/vendor code**, or work-order barcode **WR** + **5 digits**) to power **shareable pages**: `/products/[id]`, `/work-order/view/[id]`, and the unified scanner **`/discover`** (wand / keyboard wedge friendly).
- Supports **public POST scan APIs** for production execution: **PR-…** / **PD-…** (and legacy **IS-…** / **ID-…**) on each **`work_order_item`**, optional work-order-level **`execution_barcode_start` / `execution_barcode_done`**, and **DH-…** delivery-handoff tokens — implemented in **`WorkOrderItemScanController`** and wired from **`/discover`**, **`/machine-screen/[code]`**, and delivery UI (**`DeliveryStoreTab`**).
- Tracks **physical machines** (`machines` with `code`, colors, optional `printer_group_id`), **per-machine inventory slots** and **main warehouse slots** (`machine_inventory_slots`, `main_inventory_slots`), **work order item process steps** completable via `PATCH /api/work-order-items/{item}/steps/{stepId}/complete`, and a **main inventory** dashboard (`/main-inventory`, `GET /api/main-inventory`).
- Includes **work order steps** simulation (warehouse/inventory flow) and **new invoice** flow (pre-production sections, services, ready products, client pricing overrides).

The system is **Arabic-first** (RTL UI, Arabic labels) and uses **role-based access**: **admin** vs **employee**, with granular **permissions** (e.g. `clients.view`, `operations.workOrders.add`, `employees.attendance`).

### Who Uses It

- **Admins**: Full access to dashboard tabs (employees, operations, clients, finance, company info, etc.), client data, work orders, products, pricing, price lists, store contents, finance, and settings.
- **Employees**: Limited dashboard (Employee Dashboard) with permissions such as attendance, requests, tasks, and optionally restricted views (e.g. prices hidden for employees on new invoice page).

### Core Purpose and Main Features Summary

- **Client management**: CRUD clients, segments, purchasing power, student faculties, “how know us”, contracts, balance and balance logs, price list and price_list_items per client.
- **Work orders (invoices)**: Create/list/update/delete work orders; unique **`barcode_value`** (**WR** + five digits) assigned on create; **per-item** **`barcode_start` / `barcode_done`** and optional **work-order** **`execution_barcode_*`** for wand flows (`WorkOrderItemBarcodeService`); sections (pre-production, services, ready products, additional parts); total; optional inventory deduction; **store subtraction** (`POST /api/store-contents/subtract`); client balance deduction on create; execution status and step progress in history UI (`execution_status`, `steps_progress`); legacy `work_order_production_steps` API and `/work-order/[id]/process` page; authenticated **invoice detail** at `/work-order/[id]` (URL segment = invoice number); **dual operator UIs**: authenticated **`/machines/[code]`** (API-driven step completion) and **`/machine-screen/[code]`** (scan-first + **`/operations-monitoring`** floor view).
- **Products**: CRUD products (name, specifications, materials, sizes, covers, binding, slovan, rig, printer group, min quantity, unit, status, total_price, can_edit_price, notes, **`parts`**, **`production_steps_order`** drag-and-drop, auto **`barcode_value`** (unique **6-digit** token for CODE128/scanners), optional unique **`manufacturer_code`** for vendor barcodes); product history; **view** uses **`ProductDetailModal`** (QR + barcode, parts read-only) from `page.tsx`.
- **Pricing and settings**: Material pricing, general print/copy/scan/print-cut/coverage/cutter-plotter pricing, product sizes, covers, binding, slovan/rig/sharshara/double-face types and pricing, cover size pricing, card/folder/services/folder-pocket/cover/stands-machines/roll-up-stands/waste pricing, book/binding cube/paper count/ring count settings, roll sizes, material/stand size settings, printer groups.
- **Operations**: Price lists (CRUD + getData/putAllData), service groups and services, service settings history.
- **Store**: Store contents (by client or company), inventory types, low-stock alarms.
- **HR**: Employees, attendance, attendance settings, employee requests, regulations, rewards, sanctions, waste records, departments, employee/operation reports, notifications.
- **Finance**: Customers, vendors, bank accounts, cash transactions, chart of accounts, VAT tax records, invoices, tax rates, company settings.
- **Auth**: Register, login, logout, profile update, change password, request/reset password; Sanctum token-based API auth.
- **Public**: Announcements (read), form submissions (submit, my submissions, admin list/status/delete), search.

### Tech Stack

**Backend**

- **PHP** 8.1+
- **Laravel** 10.x (framework)
- **Laravel Sanctum** 3.2 (API token authentication)
- **MySQL** (default DB; config supports sqlite, pgsql, sqlsrv)
- **Composer** (dependency management)
- **Laravel Tinker**, **Laravel Sail**, **Pint**, **PHPUnit**, **Faker**, **Mockery**, **Spatie Laravel Ignition**, **Nunomaduro Collision** (dev)

**Frontend**

- **Node.js** (runtime)
- **Next.js** **16.1.x** (App Router)
- **React** **19.2.x**
- **TypeScript** 5
- **Tailwind CSS** 4 (`@tailwindcss/postcss`)
- **Radix UI** (Avatar, Checkbox, Dialog, **Dropdown Menu**, Popover, Select, Separator, Tabs, Tooltip, Slot)
- **Shadcn-style UI** under `components/ui/` (Button, Card, **Sheet**, Dialog, **Chart** wrapper, Toast, Skeleton, Badge, Label, Input, Textarea, Checkbox, searchable selects, etc.)
- **Lucide React** (icons)
- **class-variance-authority**, **clsx**, **tailwind-merge** (styling/utils)
- **date-fns** (dates)
- **Recharts** **3.6.x** (charts)
- **jsPDF** **4.x**, **html2canvas** (print/export)
- **jsbarcode**, **qrcode** (product / work-order / item labels and public pages)
- **qz-tray** (optional thermal/office printing via **`lib/qz-tray-print.ts`**)
- **@dnd-kit** (core, sortable, utilities — e.g. production step ordering)
- **pdfjs-dist** (PDF)
- **xlsx** (Excel)
- **ESLint** 10, **eslint-config-next** (linting)

### Project Folder Structure

```
Dorra-CRM/
├── backend/                    # Laravel API
│   ├── app/
│   │   ├── Console/
│   │   │   └── Kernel.php
│   │   ├── Exceptions/
│   │   │   └── Handler.php
│   │   ├── Http/
│   │   │   ├── Controllers/    # All API controllers
│   │   │   └── Middleware/
│   │   ├── Models/             # Eloquent models
│   │   └── Providers/
│   ├── bootstrap/
│   ├── config/
│   ├── database/
│   │   ├── migrations/
│   │   └── seeders/
│   ├── public/
│   ├── resources/              # Laravel views/css/js (minimal)
│   ├── routes/
│   │   ├── api.php             # All API routes
│   │   ├── web.php
│   │   ├── channels.php
│   │   └── console.php
│   ├── storage/
│   ├── tests/
│   ├── .env, .env.example
│   ├── artisan
│   ├── composer.json
│   ├── phpunit.xml
│   └── vite.config.js
│
├── frontend/                   # Next.js app
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx            # Main dashboard (tab-based; primary app shell)
│   │   ├── globals.css
│   │   ├── discover/
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx       # Public scanner: product (token / manufacturer), WR+5-digit work order, PR-/PD- item scan
│   │   ├── operations-monitoring/
│   │   │   └── page.tsx       # Auth: floor monitoring (all machines + main inventory; SSE)
│   │   ├── machine-screen/
│   │   │   └── [code]/
│   │   │       └── page.tsx   # Auth: full-screen operator UI (public scan API + grid)
│   │   ├── main-inventory/
│   │   │   └── page.tsx       # Auth: main warehouse reserved slots (GET /main-inventory)
│   │   ├── products/
│   │   │   └── [id]/
│   │   │       ├── page.tsx
│   │   │       └── product-public-view.tsx   # Public product card (fetches public API)
│   │   ├── machines/
│   │   │   └── [code]/
│   │   │       └── page.tsx   # Machine operator queue UI (auth; API step completion)
│   │   └── work-order/
│   │       ├── new/
│   │       │   └── page.tsx    # New work order (invoice) form
│   │       ├── view/
│   │       │   ├── work-order-public-view.tsx
│   │       │   └── [id]/
│   │       │       └── page.tsx   # Public work order view by numeric id
│   │       ├── [id]/
│   │       │   ├── page.tsx    # Auth: work order detail by invoice_number
│   │       │   └── process/
│   │       │       └── page.tsx    # Legacy production steps UI
│   │       └── steps/
│   │           └── page.tsx    # Work order steps simulation (local only)
│   ├── components/
│   │   ├── auth/               # LoginForm, etc.
│   │   ├── dashboard/          # Tables, forms, managers, machine-screens/, DeliveryStoreTab, …
│   │   └── ui/                 # shadcn-style: Dialog, Sheet, Button, Chart, Toast, …
│   ├── hooks/
│   │   ├── use-permissions.tsx
│   │   ├── use-material-sizes.ts
│   │   ├── use-work-order-form-options.ts
│   │   ├── use-inventory-stands.ts
│   │   ├── use-machine-events.ts
│   │   └── use-all-machine-events.ts
│   ├── lib/
│   │   ├── api.ts              # API client + all endpoint wrappers
│   │   ├── work-order-steps.ts # Section-based execution step list (mirror backend)
│   │   ├── work-order-print.ts
│   │   ├── item-barcode-scan.ts, work-order-item-barcodes.ts
│   │   ├── qz-tray-print.ts, qz-server-verify.ts
│   │   ├── low-stock-alarm.ts
│   │   ├── material-sizes.ts
│   │   ├── export.ts
│   │   └── utils.ts
│   ├── package.json
│   └── next config (Tailwind/PostCSS)
│
├── CODEBASE_GUARD.md          # Guardrails + side effects (read before edits)
└── PROJECT_ANALYSIS.md          # This file
```

### How to Run the Project

**Backend (Laravel)**

- Install dependencies: `composer install`
- Copy `.env.example` to `.env`, set `APP_KEY`, `DB_*`, etc.
- Run migrations: `php artisan migrate`
- (Optional) Seed: `php artisan db:seed`
- Start server: `php artisan serve` (default http://localhost:8000)

**Frontend (Next.js)**

- Install dependencies: `npm install` (in `frontend/`)
- Set `NEXT_PUBLIC_API_URL` if needed (default `http://localhost:8000/api`)
- Dev: `npm run dev` (e.g. http://localhost:3000)
- Build: `npm run build`
- Production: `npm start`

**Full stack**

- Backend: `php artisan serve` (port 8000)
- Frontend: `npm run dev` (port 3000)
- Frontend calls `NEXT_PUBLIC_API_URL` (e.g. `http://localhost:8000/api`)

### Environment Variables

**Backend (.env / .env.example)**

| Variable | Purpose |
|----------|---------|
| `APP_NAME` | Application name |
| `APP_ENV` | Environment (local, production, etc.) |
| `APP_KEY` | Laravel encryption key |
| `APP_DEBUG` | Enable debug mode |
| `APP_URL` | Base URL of the app |
| `DB_CONNECTION` | Database driver (mysql, sqlite, pgsql, sqlsrv) |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Database connection |
| `LOG_*` | Logging channel and level |
| `BROADCAST_DRIVER`, `CACHE_DRIVER`, `FILESYSTEM_DISK`, `QUEUE_CONNECTION`, `SESSION_DRIVER`, `SESSION_LIFETIME` | Laravel services |
| `REDIS_*`, `MEMCACHED_HOST` | Cache/queue backends |
| `MAIL_*` | Mail configuration |
| `AWS_*` | S3/filesystem |
| `PUSHER_*`, `VITE_PUSHER_*` | Broadcasting |
| `SANCTUM_STATEFUL_DOMAINS` | Sanctum stateful domains (see config/sanctum.php) |

**Frontend**

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | Backend API base URL (e.g. `http://localhost:8000/api` or `/backend/api` via rewrite) |
| `BACKEND_URL` | Used by `next.config.ts` rewrites (default `http://127.0.0.1:8000`) |
| `NEXT_PUBLIC_QZ_PRINTER_NAME`, `NEXT_PUBLIC_QZ_BROWSER_FALLBACK` | Optional QZ Tray defaults (see `lib/qz-tray-print.ts`, `work-order-item-barcodes.ts`) |

---

## 2. DATABASE SCHEMA

The schema is defined by Laravel migrations. Below are the main tables and columns. (Some columns were added in later migrations; only the final structure is summarized.)

### users

- **Purpose**: Authentication and user identity; links to employees and permissions.
- **Columns**: `id` (PK), `name`, `email` (unique), `email_verified_at` (nullable), `password`, `remember_token`, `timestamps`. Later: `phone`, `role` (e.g. admin, employee).
- **Relations**: HasMany UserPermission, HasMany Employee.
- **Indexes**: Unique on `email`.

### user_permissions

- **Purpose**: Granular permissions per user (e.g. `employees.overview`, `clients.view`).
- **Columns**: `id`, `user_id` (FK users), `permission` (string), `timestamps`.
- **Relations**: BelongsTo User.

### password_reset_tokens

- **Purpose**: Password reset tokens (Laravel default).
- **Columns**: `email`, `token`, `created_at`.

### personal_access_tokens

- **Purpose**: Sanctum API tokens.
- **Columns**: `id`, `tokenable_type`, `tokenable_id`, `name`, `token` (hash), `abilities`, `last_used_at`, `expires_at`, `timestamps`.

### employees

- **Purpose**: Employee records (HR); may be linked to a user.
- **Columns**: `id`, `full_name`, `email` (unique), `phone`, `department`, `position`, `start_date`, `salary`, `timestamps`. Later: `user_id` (FK users, nullable).
- **Relations**: BelongsTo User (optional).

### employee_permissions

- **Purpose**: Permissions attached to employee (if used).
- **Columns**: `id`, `employee_id` (FK), `permission`, `timestamps`.

### clients

- **Purpose**: Customers: contact info, segment, contract flag, price list, balance, student/faculty, classification, how know us.
- **Columns**: `id`, `name`, `email`, `phone`, `company`, `address`, `city`, `country`, `timestamps`. Later: `code`, `mobile`, `client_segment_id`, `discount_percentage`, `has_contract`, `price_list`, `price_list_items` (JSON), `student_faculty_id`, `classification`, `degree`, `how_know_us_id`, `balance`, `expire_balance_date`, `seller`.
- **Relations**: BelongsTo ClientSegment, StudentFaculty, HowKnowUs; HasMany Contract, Payment, ClientBalanceLog.
- **Casts**: `has_contract` (bool), `discount_percentage` (decimal), `balance` (decimal), `expire_balance_date` (date), `price_list_items` (array).

### client_balance_logs

- **Purpose**: Audit log of client balance changes (work order deduction, manual edit).
- **Columns**: `id`, `client_id` (FK clients), `amount_delta`, `balance_after`, `reason`, `reference_type`, `reference_id`, `notes`, `created_by` (FK users), `timestamps`.
- **Relations**: BelongsTo Client, User (creator).

### client_segments

- **Purpose**: Client segmentation (e.g. by category).
- **Columns**: `id`, `name`, `category`, `timestamps`.

### client_purchasing_power

- **Purpose**: Purchasing power tiers.
- **Columns**: `id`, `name`, `min_amount`, `max_amount`, etc., `timestamps`.

### student_faculties

- **Purpose**: Faculties (e.g. for students).
- **Columns**: `id`, `name`, `timestamps`.

### how_know_us

- **Purpose**: “How did you hear about us” options.
- **Columns**: `id`, `method`, `timestamps`.

### contracts

- **Purpose**: Contracts linked to clients.
- **Columns**: `id`, `client_id`, `contract_number`, `title`, `description`, `start_date`, `end_date`, `value`, `status`, `timestamps`.

### tax_declarations

- **Purpose**: Tax declarations.
- **Columns**: `id`, `declaration_number`, `tax_type`, `filing_date`, `period_start`, `period_end`, `taxable_amount`, `tax_amount`, `status`, `notes`, `timestamps`.

### payments

- **Purpose**: Payments (linked to client/contract).
- **Columns**: `id`, `payment_number`, `client_id`, `contract_id`, `amount`, `payment_date`, `payment_method`, `status`, `notes`, `timestamps`.

### operations

- **Purpose**: Operations/tasks.
- **Columns**: `id`, `title`, `description`, `responsible` (or user_id), `due_date`, `priority`, `status`, `timestamps`.

### attendances

- **Purpose**: Employee attendance records.
- **Columns**: `id`, `employee_id`, `user_id`, `date`, `check_in`, `check_out`, etc., `timestamps`.

### attendance_settings

- **Purpose**: Global attendance rules (e.g. late threshold).
- **Columns**: `id`, key/value or structured fields, `timestamps`.

### employee_requests

- **Purpose**: Employee requests (leave, etc.) with status.
- **Columns**: `id`, `employee_id`, `type`, `start_date`, `end_date`, `status`, etc., `timestamps`.

### regulations, rewards, sanctions

- **Purpose**: HR regulations, rewards, sanctions.
- **Columns**: `id`, descriptive fields, `timestamps`.

### waste_records

- **Purpose**: Waste tracking.
- **Columns**: `id`, relevant fields, `timestamps`.

### public_announcements

- **Purpose**: Announcements (type: info/success/warning/important, is_active).
- **Columns**: `id`, `title`, `content`, `type`, `is_active`, `created_by`, `timestamps`.

### departments

- **Purpose**: Departments.
- **Columns**: `id`, `name`, etc., `timestamps`.

### employee_reports, operation_reports

- **Purpose**: Reports for employees and operations.
- **Columns**: `id`, related IDs, content/status, `timestamps`.

### notifications

- **Purpose**: In-app notifications (read flag, etc.).
- **Columns**: `id`, `user_id`, `title`, `body`, `read_at`, `timestamps`.

### public_form_submissions

- **Purpose**: Public form submissions (e.g. job applications) with status (pending, approved, rejected).
- **Columns**: `id`, form data, `status`, `user_id` or identifier, `timestamps`.

### finance_* (customers, vendors, bank_accounts, cash_transactions, chart_of_accounts, vat_tax_records, invoices)

- **Purpose**: Finance module (customers, vendors, accounts, transactions, chart of accounts, VAT, invoices).
- **Columns**: Per-migration; e.g. invoices have `currency` and other invoice-specific fields.

### tax_rates

- **Purpose**: VAT/discount rates.
- **Columns**: `id`, `name`, `rate`, `type`, `timestamps`.

### company_settings

- **Purpose**: Single-row or key-value company info (name, logo, tax number, etc.).
- **Columns**: As defined in migration.

### work_orders

- **Purpose**: Invoices / work orders; sections (JSON), total, client balance deduction, optional inventory deduction.
- **Columns**: `id`, `invoice_number` (unique), **`barcode_value`** (unique, nullable; format **WR** + **5 digits** — assigned on create via `WorkOrderController`), **`execution_barcode_start`**, **`execution_barcode_done`** (nullable unique strings for work-order-level PR/PD scan — `2026_04_12_000001_add_execution_barcodes_to_work_orders_table.php`), `client_id` (FK clients), `created_by` (FK users), `delivery_date`, `delivery_after_minutes`, `notes`, `pdf_file_path` (nullable), `without_files`, `print_option`, `service_option`, `sections` (JSON), `inventory_deduction` (JSON, nullable), `total`, `status` (draft/confirmed/completed/cancelled), `timestamps`. Later migrations: `price_list_id` (nullable FK) if present; **execution tracking**: `steps_progress` (JSON nullable — array of `{ id, title, status: pending|available|completed, completedAt }`), `execution_status` (default `not_started`: `not_started` | `in_progress` | `completed`), `execution_started_at` (nullable timestamp). Migration file: `2026_03_26_000001_add_execution_fields_to_work_orders_table.php`. Invoice barcode: `2026_04_05_000001_add_barcode_value_to_work_orders_table.php`.
- **Relations**: BelongsTo Client, User (creator); hasMany `work_order_production_steps` (legacy fixed pipeline).
- **Relations (production stages)**: hasMany `work_order_items` (production queue rows).
- **Casts**: `sections`, `inventory_deduction`, `steps_progress` (array), `total` (decimal), `without_files` (bool), `delivery_date` (date), `execution_started_at` (datetime).

#### Execution tracking (تتبع التنفيذ)

- **Behavior**: Steps are generated dynamically from non-empty `sections` (each section with at least one part becomes one step; title = `sectionTitle`). First step is always «بدأ التنفيذ» (`id: start`). `print_option` / `service_option` are form metadata, not execution steps.
- **Backend**: `App\Support\WorkOrderStepGenerator`, `App\Services\WorkOrderExecutionService` (`initializeWorkOrderSteps`, `completeWorkOrderStep`). Endpoints: `POST /api/work-orders/{id}/start`, `PATCH /api/work-orders/{id}/steps/{stepId}/complete` (string step id). `GET /api/work-orders` and `GET /api/work-orders/{id}` expose `steps_progress`, `execution_status`, `execution_started_at` when DB columns exist; controller uses `Schema::hasColumns` for backward compatibility before migrate.
- **Frontend**: `WorkOrderInvoiceHistory` view modal — start button, square step row, status column in table; `lib/work-order-steps.ts` mirrors generator; `workOrderApi.startExecution`, `completeExecutionStep`, `apiClient.patch`.
- **Legacy**: Table `work_order_production_steps` + `GET /api/work-orders/{id}/steps` + `PUT .../steps/{stepId}/complete` + `app/work-order/[id]/process/page.tsx` remain separate from section-based execution.

#### Production stages queue (مراحل الانتاج)

- **Storage**: `work_order_items` is the source of truth for queue rows.
- **Matching**:
  - `printer_group_id` (FK → `printer_groups`) determines which printer-group tab the item appears under.
  - `machine_id` (FK → `machines`, nullable) is optional; some items are “group-only” and have `machine_id = NULL`.
- **Auto-sync**:
  - On create (`WorkOrderController@store`) and on update when `sections` are provided (`WorkOrderController@update`), the backend auto-creates missing `work_order_items` from `work_orders.sections`.
  - One-time backfill command: `php artisan work-orders:sync-production-stages`.
- **Per-item barcodes:** `barcode_start`, `barcode_done`, `unlocked_by_item_id` (`2026_04_08_000001_add_barcodes_to_work_order_items_table.php`); tokens allocated by **`WorkOrderItemBarcodeService`** (PR-/PD- style; legacy IS-/ID- still accepted by scan API).
- **Per-item steps:** `process_steps` (JSON) is advanced by **`PATCH /api/work-order-items/{item}/steps/{stepId}/complete`** (`WorkOrderItemController`) and/or **public POST** **`/api/public/items/scan-start|scan-done/{token}`** (`WorkOrderItemScanController`) — used by **`/machines/[code]`**, **`/machine-screen/[code]`**, and **`/discover`**.
- **`item_status`:** may include **`waiting`** when a queue row is blocked until a prior stage completes (scan API returns a clear Arabic message).

### products

- **Purpose**: Product catalog. Top-level arrays store **resolved display names** (or mixed IDs/strings for binding/covers) for backward compatibility and listing. **`parts`** stores **per-part** structured detail: each “جزء” has its own مواصفات المنتج (خامة، مقاس، مجموعة طابعات، أوجه، ألوان)، أنواع طباعة حرة، والفنش (سلوفان/ريجة/تجليد/غلاف) من جداول التسعير **مع** `machine_id` لكل خطوة (ماكينة فعلية من جدول `machines` — ليس `printer_groups`).
- **Columns**: `id`, `name`, `specifications`, `materials`, `sizes`, `covers`, `binding`, `printer_group`, `min_quantity`, `product_unit`, `status`, `timestamps`. Later: `total_price`, `can_edit_price`, `slovan`, `rig` (JSON arrays of strings), `notes`, `production_steps_order` (JSON array of step keys: طباعة، تجليد، غلاف، سلوفان، ريجة), **`parts`** (JSON nullable), **`barcode_value`** (unique string; **6-digit** token for internal labels — `Product::generateUniqueBarcodeToken()`), **`manufacturer_code`** (nullable, unique — vendor / external barcode string, normalized on lookup).
- **Migration for `parts`**: `backend/database/migrations/2026_04_02_000002_add_parts_to_products_table.php` — `json('parts')->nullable()->after('production_steps_order')`.
- **Barcode migrations**: `2026_04_03_000001_add_barcode_to_products_table.php`, follow-ups `2026_04_05_*` (six-digit tokens, `manufacturer_code`).
- **Casts** (`App\Models\Product`): `specifications`, `materials`, `sizes`, `covers`, `binding`, `slovan`, `rig`, `production_steps_order`, **`parts`** → `array`; `min_quantity` int; `total_price` decimal; `can_edit_price` bool.

#### `parts` JSON shape (stored — no React local ids)

Each element is one **ProductPartSerialized** (see `frontend/lib/api.ts`). Typical fields:

| Field | Meaning |
|-------|---------|
| `description` | Part name (e.g. الغلاف الخارجي) |
| `print_types` | `string[]` — free-text print type labels only |
| `material_name`, `size_name`, `printer_group_name` | Resolved names from dropdowns at save time |
| `print_faces`, `print_colors`, `slovan_faces` | String codes/labels from SearchableSelect |
| `slovan`, `rig`, `binding`, `cover` | Each `{ value: string, machine_id: number \| null }` — `value` is display label from pricing rows where applicable |

**Backend validation** (`ProductController@store` / `@update`): `'parts' => 'nullable|array'`, `'parts.*' => 'array'` (nested structure validated loosely; frontend owns shape).

**Submit payload compatibility**: The form still sends **aggregated** top-level `materials`, `sizes`, `slovan`, `rig`, `binding`, `covers`, `printerGroup` derived from all parts so existing `ProductController::getItemNames` / total logic remains meaningful.

#### Physical machines vs printer groups (terminology)

- **`printer_groups`**: Pricing “ماكينة الطباعة” in product specs — **price per click**, name string on product.
- **`machines`**: Real equipment (HP, Canon, …). **`machineApi.getAll()`** → `GET /api/machines`. Used in each part next to سلوفان/ريجة/تجليد/غلاف for **`machine_id`** on serialized steps.

### product_specifications, product_materials, product_sizes, product_covers, product_binding

- **Purpose**: Master data for product options (name, price, etc.). product_materials has material_type, weight_grams, printing details; product_sizes has material size fields and farkh_type.
- **Columns**: `id`, `name`, `price` (where applicable), type/size/category fields, `timestamps`.

### printer_groups

- **Purpose**: Printer groups with price (pricing “ماكينة الطباعة” / per-click); used for production queue tabs via `work_order_items.printer_group_id`.
- **Columns**: `id`, `name`, `price`, `timestamps`.

### machines, machine_inventory_slots, main_inventory_slots

- **`machines`**: Physical equipment (`name`, **`code`** (URL/operator screen), optional **`color`**, **`description`**, **`is_active`**, optional **`printer_group_id`**, optional **`step_type`** e.g. طباعة/سلوفان/ريجة/تغليف/تجليد, optional **`price`**). API: `GET/POST /api/machines`, `GET /api/machines/{code}/queue`, `GET /api/machines/{code}/work-orders`, `PUT/DELETE` by id. Migrations from `2026_03_27_000001` onward.
- **`machine_inventory_slots`**: Per-machine labeled slots; `is_reserved`, optional `work_order_id`, `work_order_item_id`, `work_order_number`, timestamps — used when reserving a machine slot for a queue item.
- **`main_inventory_slots`**: Warehouse “main” slots (same reservation pattern, no `machine_id`). **`GET /api/main-inventory`** returns reserved slots (with work order + aggregated `work_order_items` breakdown) and available/total counts (`MainInventoryController`).

### inventory_stands, inventory_stand_cells

- **Purpose**: Stand/cell layout for inventory UI (`InventoryStandController`: list stand, release cell). Migrations `2026_04_01_000001`, `2026_04_01_000002`.

### roll_sizes, material_size_settings, stand_size_settings

- **Purpose**: Roll sizes; material/stand size settings by category or roll_up_type.
- **Columns**: As in migrations.

### slovan_types, rig_types, sharshara_types, double_face_types

- **Purpose**: Types for slovan, rig, sharshara, double face.
- **Columns**: `id`, `name`, `timestamps`.

### material_pricing, general_print_pricing, general_copy_pricing, general_scan_pricing, general_print_cut_pricing, general_coverage_pricing, general_cutter_plotter_pricing

- **Purpose**: Pricing tables for materials and general printing services.
- **Columns**: `id`, pricing dimensions (size, type, etc.), `price`, `timestamps`.

### slovan_pricing, slovan_pricing_settings, rig_pricing, sharshara_pricing, double_face_pricing

- **Purpose**: Pricing for slovan, rig, sharshara, double face (with type/size labels and price).
- **Columns**: `id`, type/size fields, `price`, `timestamps`.

### binding_cube_settings, binding_paper_count_settings, binding_ring_count_settings, binding_pricing, book_count_settings

- **Purpose**: Binding and book count settings and pricing.
- **Columns**: `id`, type/size/count fields, `price` where applicable, `timestamps`.

### cover_size_pricing

- **Purpose**: Cover size → price.
- **Columns**: `id`, `size_label`, `price`, `timestamps`.

### price_lists

- **Purpose**: Price list headers (empty or special); optional items_overrides (JSON).
- **Columns**: `id`, `name`, `type`, `items_overrides` (JSON), `timestamps`.

### price_list_data

- **Purpose**: Price list rows (key/value or item overrides).
- **Columns**: `id`, `price_list_id`, item key, price/value, `timestamps`.

### card_pricing, folder_pricing, services_pricing, folder_pocket_pricing, cover_pricing, stands_machines_pricing, roll_up_stands_pricing, waste_pricing

- **Purpose**: Pricing for cards, folders, services, pocket, cover, stands, waste.
- **Columns**: `id`, name/type/size fields, `price`, `timestamps`.

### store_contents

- **Purpose**: Inventory rows (product size, quantity); store_type (company/client) and client_id for client-specific store.
- **Columns**: `id`, `product_size_id`, `quantity`, `farkh_type`, `store_type`, `client_id`, `timestamps`.
- **API**: `GET /store-contents`, `GET /store-contents/client/{clientId}`, `POST /store-contents/add`, **`POST /store-contents/subtract`** (authenticated quantity reduction).

### inventory_types

- **Purpose**: Types of inventory.
- **Columns**: `id`, `name`, `timestamps`.

### service_groups

- **Purpose**: Service groups (e.g. طباعة ID, قص).
- **Columns**: `id`, `name`, `value` (code), `timestamps`.

### services

- **Purpose**: Services under a group (name, value, price).
- **Columns**: `id`, `service_group_id`, `name`, `value`, `price`, `timestamps`.

### service_settings_history

- **Purpose**: History of service setting changes.
- **Columns**: `id`, reference to service/group, snapshot or change, `timestamps`.

### failed_jobs

- **Purpose**: Laravel failed queue jobs.
- **Columns**: `id`, `uuid`, `connection`, `queue`, `payload`, `exception`, `failed_at`.

### migrations

- **Purpose**: Laravel migrations tracking table.

---

## 3. BACKEND ANALYSIS

### Routes (routes/api.php)

All API routes are under the `api` prefix (e.g. `/api/login`). CORS is handled by middleware and an OPTIONS catch-all.

**Public (no auth):**

- `POST /register` — AuthController@register
- `POST /login` — AuthController@login
- `GET /announcements` — PublicAnnouncementController@index
- `POST /request-password-reset` — AuthController@requestPasswordReset
- `POST /reset-password` — AuthController@resetPassword
- **`GET /public/products/{id}`** — ProductController@publicShow (sanitized product JSON for share pages)
- **`GET /public/products/by-token/{token}`** — ProductController@publicShowByToken (`token` = **6 digits**)
- **`GET /public/products/lookup`** — ProductController@publicLookupByScan (query: internal digits and/or **manufacturer** code — used by `/discover`)
- **`GET /public/work-orders/{id}`** — WorkOrderController@publicShow (numeric id)
- **`GET /public/work-orders/by-barcode/{code}`** — WorkOrderController@publicShowByBarcode (`code` = **WR** + **5 digits**, case-insensitive)
- **`POST /public/items/scan-start/{token}`**, **`POST /public/items/scan-done/{token}`** — WorkOrderItemScanController (PR-/PD- per item or `execution_barcode_*` on work order; optional `machine_code` query)
- **`GET /public/items/by-barcode/{token}`** — lookup barcode metadata (no prices)
- **`POST /public/work-orders/delivery-handoff/{token}`**, **`POST /public/work-orders/delivery-handoff-by-done/{token}`** — delivery store handoff (**DH-** tokens / done token)
- `OPTIONS {any}` — CORS preflight response

**Protected (auth:sanctum):**

- **Auth**: GET /user, POST /logout, PUT /profile, POST /change-password
- **Admin announcements**: GET/POST /admin/announcements, GET/PUT/DELETE /admin/announcements/{id}
- **Employees**: GET/POST /employees, GET/PUT/DELETE /employees/{id}
- **Operations**: GET/POST /operations, GET/PUT/DELETE /operations/{id}
- **Clients**: GET/POST /clients, GET /clients/{id}/balance-logs, GET/PUT/DELETE /clients/{id}
- **Contracts**: GET/POST /contracts, GET/PUT/DELETE /contracts/{id}
- **Tax**: GET/POST /tax, GET/PUT/DELETE /tax/{id}
- **Payments**: GET/POST /payments, GET/PUT/DELETE /payments/{id}
- **Employee stats**: GET /employee-stats, GET /employee-stats/attendance, GET /employee-stats/recent-attendance
- **Attendances**: GET/POST /attendances, GET/PUT/DELETE /attendances/{id}
- **Employee requests**: GET/POST /employee-requests, GET /employee-requests/{id}, PUT /employee-requests/{id}/status, DELETE /employee-requests/{id}
- **Regulations, Rewards, Sanctions, Waste records**: GET/POST resource, GET/PUT/DELETE /{id} (Sanctions: standard CRUD; Waste: waste-records)
- **Attendance settings**: GET/POST /attendance-settings, GET/PUT/DELETE /{id}
- **Departments**: CRUD /departments
- **Employee reports, Operation reports**: CRUD under /employee-reports, /operation-reports
- **Notifications**: GET/POST /notifications, PUT /notifications/{id}/read, PUT /notifications/read-all, DELETE /notifications/{id}
- **Search**: GET /search — SearchController@search
- **Form submissions**: GET /form-submissions/my-submissions, POST /form-submissions, GET /form-submissions/pending-count; GET /form-submissions, GET/PUT/DELETE /form-submissions/{id}, PUT /form-submissions/{id}/status
- **Finance**: CRUD for /finance/customers, /finance/vendors, /finance/bank-accounts, /finance/cash-transactions, /finance/chart-of-accounts, /finance/vat-tax-records, /finance/invoices
- **Tax rates**: CRUD /tax-rates
- **Company settings**: GET/PUT /company-settings
- **Work orders**: CRUD /work-orders; **section-based execution:** `POST /work-orders/{id}/start`, `PATCH /work-orders/{id}/steps/{stepId}/complete` (string `stepId`); **legacy production steps:** `GET /work-orders/{id}/steps`, `PUT /work-orders/{id}/steps/{stepId}/complete` (numeric `stepId`); **production sync:** `POST /work-orders/{workOrder}/register-production`; **items:** `GET /work-orders/{workOrderId}/items`, `GET /work-orders/{workOrderId}/items/by-machine/{machineId}`, **`PATCH /work-order-items/{item}/steps/{stepId}/complete`** (per-item process pipeline)
- **Products**: CRUD /products
- **Product specifications, materials, sizes, covers, binding**: CRUD under product-specifications, product-materials, product-sizes, product-covers, product-binding
- **Material pricing, general print/copy/scan/print-cut/coverage/cutter-plotter pricing**: CRUD under respective prefixes
- **Store contents**: GET /store-contents/client/{clientId}, GET /store-contents, POST /store-contents/add, **POST /store-contents/subtract**
- **Machines**: GET/POST /machines, GET /machines/{code}/queue, GET /machines/{code}/work-orders, PUT/DELETE /machines/{machine}
- **Inventory stands**: GET /inventory-stands, GET /inventory-stands/{id}, POST /inventory-stands/{id}/release-cell/{cellId}
- **Main inventory**: GET /main-inventory
- **Inventory types**: GET/POST /inventory-types, PUT/DELETE /inventory-types/{id}
- **Printer groups**: CRUD /printer-groups
- **Production stages**: `GET /printer-groups/{printerGroup}/production-work-orders` (queue per group), `POST /printer-groups/{printerGroup}/backfill-items` (legacy repair)
- **Roll sizes**: CRUD /roll-sizes
- **Material size settings**: GET/PUT /material-size-settings/{category}
- **Stand size settings**: GET/PUT /stand-size-settings/{rollUpType}
- **Slovan types, Rig types, Sharshara types, Double face types**: CRUD under slovan-types, rig-types, sharshara-types, double-face-types
- **Slovan pricing**: CRUD /slovan-pricing; GET/PUT /slovan-pricing/settings
- **Rig pricing, Sharshara pricing, Double face pricing**: CRUD
- **Binding cube settings**: GET/PUT /binding-cube-settings
- **Binding paper count / ring count settings**: CRUD under binding-paper-count-settings, binding-ring-count-settings
- **Binding pricing, Cover size pricing, Book count settings**: CRUD
- **Price lists**: CRUD /price-lists; GET/PUT /price-lists/{id}/data
- **Card, Folder, Services, Folder pocket, Cover, Stands machines, Roll-up stands, Waste pricing**: CRUD under respective prefixes
- **Service groups**: GET/POST /service-groups, PUT/DELETE /service-groups/{id}
- **Services**: GET/POST /services, PUT/DELETE /services/{id}
- **Service settings history**: GET /service-settings-history, DELETE /service-settings-history/{id}
- **Client segments, Client purchasing power, Student faculties, How know us**: CRUD under client-segments, client-purchasing-power, student-faculties, how-know-us

### Controllers (summary)

Each controller follows a similar pattern unless noted.

- **AuthController**: register (validate → create user → createToken → return user+token+permissions); login (validate → attempt → createToken → return user+token+permissions); user (return request user + permissions); logout (delete current token); updateProfile (validate name/email/phone → update); changePassword (validate → check current password → update); resetPassword (validate email+password+token → update password); requestPasswordReset (validate email → return success; no email sent in code).
- **ClientController**: index (Client::with segment/faculty/howKnowUs, order by id desc); store (validate full client payload including price_list_items → create, return with relations); show (find with relations, 404 if missing); update (validate → update; if balance changed, create ClientBalanceLog “manual”); balanceLogs (ClientBalanceLog for client, with creator, limit 100); destroy (delete).
- **WorkOrderController**: index (select subset including **`barcode_value`**, with client+creator + productionSteps, filter by client_id/status, paginate; execution columns via `Schema::hasColumns`); **store** validates `client_id`, **`delivery_date`** (`nullable|date_format:Y-m-d` when present), `sections` … optional `work_order_items` / deductions; assigns **`barcode_value`** (`allocateWorkOrderBarcode` → **WR** + five digits); sets default `execution_status` / `steps_progress` when columns exist; show (formatWorkOrder); update; destroy; **start** / **completeExecutionStep** (section-based); **publicShow** / **publicShowByBarcode** (no auth). Legacy: **steps**, **completeStep** for `work_order_production_steps`. Private: deductInventory, formatWorkOrder, hasExecutionColumns. **Frontend** (`work-order/new`): normalizes sections for API, `client_id` as integer, optional fields omitted when empty.
- **WorkOrderItemScanController**: public **scan-start**, **scan-done**, **delivery-handoff**, **lookupBarcode** — never returns prices or client PII; coordinates with **`WorkOrderInventoryService`** / slot release where applicable.
- **WorkOrderItemBarcodeService**: assigns **`barcode_start`**, **`barcode_done`** on items and **`execution_barcode_*`** on work orders when missing.
- **ProductController**: index (Product order by created_at); store (validate name/specs/…/**production_steps_order**/**parts**/**manufacturerCode**; auto-assign unique **`barcode_value`** 6-digit token; compute totalPrice via calculateTotalPrice or request; getItemNames …); show; update (manufacturer code unique per product); destroy. **Public:** `publicShow`, `publicShowByToken`, `publicLookupByScan` (no auth — keep payloads non-sensitive). Private: calculateTotalPrice, getItemNames, manufacturer code normalization.
- **MachineController**: index/store/update/destroy; **queue** and **workOrders** by machine `code` (operator views).
- **WorkOrderItemController**: index, byMachine, **completeStep** (PATCH per `process_steps` entry).
- **MainInventoryController**: **index** — reserved main slots + stats.
- **InventoryStandController**: index, show, **releaseCell**.
- **EmployeeController, OperationController, ContractController, TaxController, PaymentController**: Standard index (list), store (validate → create), show (find), update (validate → update), destroy (delete). Tax uses TaxDeclaration model; Payment uses Payment model with client/contract relations.
- **AttendanceController, EmployeeRequestController, RegulationController, RewardController, SanctionController, WasteRecordController, AttendanceSettingController, DepartmentController, EmployeeReportController, OperationReportController**: CRUD pattern; EmployeeRequest has updateStatus.
- **NotificationController**: index, store, markAsRead({id}), markAllAsRead, destroy.
- **SearchController**: search (query across entities as implemented).
- **PublicAnnouncementController**: index (public list); adminIndex, store, show, update, destroy (admin).
- **PublicFormSubmissionController**: mySubmissions, store, pendingCount; index, show, updateStatus, destroy (admin).
- **Finance* controllers**: CRUD for respective finance_* models.
- **TaxRateController, CompanySettingController**: CRUD or show/update only (company-settings: show + update).
- **ProductSpecificationController, ProductMaterialController, ProductSizeController, ProductCoverController, ProductBindingController, PrinterGroupController, RollSizeController, MaterialSizeSettingController, StandSizeSettingController**: CRUD or get/update by key (e.g. material-size-settings/{category}, stand-size-settings/{rollUpType}).
- **SlovanTypeController, RigTypeController, SharsharaTypeController, DoubleFaceTypeController**: CRUD.
- **SlovanPricingController**: CRUD + getSettings/updateSettings.
- **MaterialPricingController, GeneralPrintPricingController, GeneralCopyPricingController, GeneralScanPricingController, GeneralPrintCutPricingController, GeneralCoveragePricingController, GeneralCutterPlotterPricingController**: CRUD.
- **BindingCubeSettingController**: show + update (single resource).
- **BindingPaperCountSettingController, BindingRingCountSettingController, BindingPricingController, BookCountSettingController, CoverSizePricingController**: CRUD.
- **PriceListController**: CRUD + getData(price_list id), putAllData(price_list id).
- **CardPricingController, FolderPricingController, ServicesPricingController, FolderPocketPricingController, CoverPricingController, StandsMachinesPricingController, RollUpStandsPricingController, WastePricingController**: CRUD.
- **ServiceGroupController, ServiceController**: CRUD (services: no get/{id} in route list; adjust if present).
- **ServiceSettingsHistoryController**: index, destroy.
- **ClientSegmentController, ClientPurchasingPowerController, StudentFacultyController, HowKnowUsController**: CRUD.
- **StoreContentController**: byClient(clientId), index, add, **subtract**.
- **InventoryTypeController**: index, store, update, delete.
- **EmployeeStatsController**: index, attendanceStats, recentAttendance.

### Middleware

- **Kernel (app/Http/Kernel.php)**: Global: TrustProxies, Cors, PreventRequestsDuringMaintenance, ValidatePostSize, TrimStrings, ConvertEmptyStringsToNull. API group: ThrottleRequests:api, SubstituteBindings. Web: EncryptCookies, AddQueuedCookiesToResponse, StartSession, ShareErrorsFromSession, VerifyCsrfToken, SubstituteBindings. Aliases: auth (Authenticate), auth.basic, auth.session, cache.headers, can, guest, password.confirm, signed, throttle, verified.
- **Authenticate**: Extends Laravel Authenticate; redirectTo returns null for JSON (API returns 401).
- **Cors**: Allows origins from list (localhost:3000, 3001, 127.0.0.1:3000, 3001); sets Access-Control-Allow-*; for OPTIONS returns 200 with CORS headers; credentials true only for allowed origins.
- **EncryptCookies, TrimStrings, TrustProxies, TrustHosts, PreventRequestsDuringMaintenance, ValidateSignature, VerifyCsrfToken**: Laravel defaults.

### Scheduled Jobs / Cron

- **app/Console/Kernel.php**: schedule() is empty (no cron jobs defined). Commands loaded from Console/Commands and routes/console.php.

### External APIs / Services

- No external third-party APIs are used in the reviewed backend code. Mail is configured (MAIL_*) but requestPasswordReset does not send email in the current implementation.

### Database Connection

- **config/database.php**: Default connection from `DB_CONNECTION` (env). MySQL: host, port, database, username, password, charset utf8mb4, collation utf8mb4_unicode_ci, strict mode. No custom pooling (Laravel default PDO).

---

## 4. FRONTEND ANALYSIS

### Pages

**Layout (app/layout.tsx)**

- Root layout: HTML lang="ar" dir="rtl", Inter variable font, globals.css. Metadata: title “لوحة التحكم - التنقل الهرمي”, description. Renders `children` only (no shared nav; **`PermissionProvider` wraps the main dashboard inside `app/page.tsx`**, not the root layout).

**Additional Next.js routes (outside the tabbed dashboard)**

- **`/discover`**: Public scanner — single input; **WR** + 5 digits → public work order API; **PR-/PD-** (or legacy IS-/ID-) → **`POST /public/items/scan-start|scan-done`**; short numeric / manufacturer-like codes → `GET /public/products/lookup` or by-token route; uses `product-public-view` / `work-order-public-view` / inline item scan result; may trigger **`printItemBarcodes`** after done scans.
- **`/products/[id]`**: Public product detail (same APIs).
- **`/work-order/view/[id]`**: Public work order by numeric id.
- **`/work-order/[id]`**: Authenticated detail when `[id]` is **invoice_number** (resolves to numeric id client-side).
- **`/machines/[code]`**: Authenticated operator queue — **`workOrderItemApi`** step completion, polling UI (legacy-style).
- **`/machine-screen/[code]`**: Authenticated **full-screen** operator UI — **`MachineScreenView`** (inventory grid, queue list, Radix **Sheet** detail, public scan endpoints + optional QZ print).
- **`/operations-monitoring`**: Authenticated **floor dashboard** — **`OperationsMonitoringView`**, **`useAllMachineEvents`** (SSE), main inventory snapshot.
- **`/main-inventory`**: Main warehouse slot board (`mainInventoryApi`).

**Main dashboard (app/page.tsx)**

- **Route**: `/` (root).
- **Renders**: `PermissionProvider` wraps this page’s tree. If not authenticated: LoginForm. If authenticated and role employee: EmployeeDashboard. Else: main dashboard with AdvancedHeader, AdvancedSidebar, AdvancedMainTabs; content area switches by main tab (home, employees, operations, clients, tax, marketing, accounts, finance, suppliers, stores, machines, **machine-screens**, reports, company-info). Some main tabs are hidden for admin (HIDDEN_MAIN_TAB_IDS: tax, marketing, accounts, suppliers, stores, machines, reports). Each main tab has nested subtabs (AdvancedPageNestedTabs); content is composed of stats (EmployeeStats, OperationsStats, ClientsStats, etc.), charts (PremiumSalesRevenueChart, etc.), and many managers (AddEmployeeForm, EditEmployeeDialog, ClientDataManager, AddWorkOrderPanel, WorkOrderInvoiceHistory, AddProductForm, ProductsHistory, ProductItemsManager, PrinterGroupsManager, PrintingMaterialsManager, MaterialPricingManager, MaterialSizesManager, BindingPricingTab, CoverSizePricingTab, SlovanTypesManager, SlovanPricingTab, RigTypesManager, RigPricingTab, CustomerSegmentsManager, CustomerPurchasingPowerManager, StudentFacultiesManager, HowKnowUsManager, SheetConversionCalculator, InventoryTypesManager, InventoryDangerCards, ServiceSettingsManager, OperationsPriceListsManager, **`MachineScreensTab`**, etc.). Tables use AdvancedDataTable; modals use EditDialog, DeleteDialog. IntroOverlay and ToastContainer are present. getRequiredPermission(mainTab, subtabId) maps to permission strings or arrays (any of array grants access).
- **Data**: All data is fetched per component via lib/api (authApi.getUser, clientApi.getAll, workOrderApi.getAll, productApi.getAll, etc.). No single global data store; each section loads its own data (useState + useEffect or equivalent).
- **State**: Large local state in page.tsx (selected main tab, nested tab, selected rows, dialogs, form data, etc.). Last active tabs stored in localStorage (lastActiveMainTab, lastActiveSubtab, lastActiveNestedSubtab).
- **Child components**: As listed above; they receive callbacks and data via props or load data themselves via api.

**New work order (app/work-order/new/page.tsx)**

- **Route**: `/work-order/new`.
- **Renders**: Client info card (from sessionStorage STORAGE_KEY newInvoiceClient), pricing source (base vs client prices), tabs: Print (NewInvoicePrintForm), Services (service rows: group, service, unit price, quantity, file), Ready products (SearchableMultiSelect + selected products table with quantity, unit price, notes, expandable product details), delivery datetime (required), notes, “without files” checkbox, save button, and summary (sections, grand total, client balance impact if contract client). If no client in session, redirects to `/`.
- **Data**: Client from sessionStorage. Client details (balance, has_contract) from clientApi.getById. Products from productApi.getAll. Service groups from serviceGroupsApi.getAll. Price list overrides from client when “اسعار العميل” selected. workOrderApi.create on save.
- **State**: client, printOption, serviceOption, apiServiceGroups, deliveryDate, deliveryTargetTs, clientDetails, countdownRemainingMs, invoiceNotes, withoutFiles, preProductionSections, inventoryDeduction, additionalParts, serviceItems, selectedProducts, productsList, productsLoading, loadingProductIds, expandedProductIds, hidePrices (from user.role — passed to `NewInvoicePrintForm` as prop), expandedSummarySections, useClientPrices, priceListOverrides, clientPricesLoading, saving. **Inside `NewInvoicePrintForm`:** `productCopies` (product mode copies multiplier, default `1`).
- **Flow**: On save: validate sections and delivery → workOrderApi.create → toast → clear session client, set lastActiveMainTab to operations, lastActiveSubtab work-orders, lastActiveNestedSubtab invoice-history → router.push('/').

**Work order steps (app/work-order/steps/page.tsx)**

- **Route**: `/work-order/steps`.
- **Renders**: Simulation UI: steps (reserve B4, slovan employee view A1/C3, collect slovan, material employee view A3/B2, collect materials, final assembly B4). Control panel: Play/Pause, Reset, step pills (click to advance). Warehouse grid (inventoryLocations) with highlight/collect/completed states and employee view filter (slovan/material/all). Step detail modal (machine, duration, requirements, instructions, final location). Collection status cards (slovan count, material count, completed steps, total). No backend calls; all data is local (stepDetails, inventoryLocations, simulationSteps).

**Work order process — legacy production steps (app/work-order/[id]/process/page.tsx)**

- **Route**: `/work-order/[id]/process`.
- **Renders**: Uses `workOrderApi.getSteps` / `completeStep` against `work_order_production_steps` (fixed named stages). Separate from dashboard section-based execution in `WorkOrderInvoiceHistory`.

### Components (selected)

- **AdvancedHeader**: Top bar (title, user menu, etc.).
- **AdvancedSidebar**: Side navigation; items filtered by getRequiredPermission and user permissions (usePermissions).
- **AdvancedMainTabs**: Main tab list (home, employees, operations, clients, …).
- **AdvancedPageNestedTabs**: Nested tabs per main section (e.g. work-orders, add-work-order, invoice-history under operations).
- **AdvancedFormSection, AdvancedDataTable**: Reusable form block and data table (columns, actions, selection).
- **AddEmployeeForm, EditEmployeeDialog**: Create/edit employee (employeeApi, permissions).
- **EditDialog, DeleteDialog**: Generic edit/delete modals.
- **ClientDataManager**: Client CRUD and list; uses AdvancedDataTable; opens ClientInventoryDialog for store. clientApi, clientSegment, studentFaculty, howKnowUs.
- **ClientInventoryDialog**: Store contents for a client (store contents by client, inventory types).
- **AddWorkOrderPanel**: Entry point to add work order: client selection (SearchableSelect), then stores client in sessionStorage and routes to /work-order/new.
- **WorkOrderInvoiceHistory**: List work orders (workOrderApi.getAll with pagination/filters), view detail, print; execution tracker in view modal (`startExecution`, `completeExecutionStep`); table column الحالة with execution badges and step count; opens ClientInventoryDialog where relevant.
- **NewInvoicePrintForm / NewInvoicePrintFormCards** (`new-invoice-print-form-cards.tsx`): Pre-production sections with two inner modes:
  - **Product Mode (وضع المنتج):** Selects a product from catalog; renders dynamic step groups (طباعة، سلوفان، ريجة، تجليد، قص، بشر) per part and assembly. `productCopies` state (default `1`, reset on "اضافة") multiplies all step totals. Bottom of form has `عدد نسخ المنتج` input. Step-level subtotals displayed in real time (hidden when `hidePrices`). Pricing dropdowns filter out "البشر"/"القص" options.
  - **Manual Mode (الوضع اليدوي):** Free-form entry of paper specs, printing, slovan, rega, tajleed, etc. `أوجه الطباعة=2` halves actual sheet count and doubles machine click. `أوجه السلوفان=2` doubles slovan total. Inline subtotals and grand total shown per filled step (hidden when `hidePrices`).
  - **Summary cards:** After "اضافة" shows `quantity × unitPrice [× copies نسخة] = total` breakdown per part, with `(وجهين)` annotation for double-sided steps. Hidden when `hidePrices`.
  - Accepts `hidePrices?: boolean` prop (passed from `page.tsx`). Emits `onPreProductionChange`, `onInventoryDeduction`. Supports `priceListOverrides` for client pricing.
- **AddProductForm** (`components/dashboard/add-product-form.tsx`): Single component for **create** and **edit** (used from `page.tsx` — add panel passes `onSubmit` only; edit dialog passes `initialProduct`, `productId`). **Layout order:** (1) البيانات الأساسية — name, **auto total** (sum of per-part pricing + manual override), notes; (2) **أجزاء المنتج** — one or more **ProductPartCard** blocks; (3) **ترتيب مراحل الإنتاج** — `ProductionStepsArrangement` **below** parts (step visibility flags derived: any part with slovan/rig/binding/cover selection). **Per part:** nested **مواصفات المنتج** (خامة، مقاس، ماكينة الطباعة = `printer_groups` name، أوجه، ألوان) with **per-part** `productMaterialApi.get(id)` for faces/colors; **أنواع الطباعة** (repeatable text rows, local ids stripped on save); **الفنش - الغلاف** — SearchableSelects from `slovanPricing`, `rigPricing`, `binding`+`bindingPricing`, `cover`+`coverSizePricing`, each paired with **`MachineSelect`** (shadcn-style `Select` = native `select` in `components/ui/select`) for **`machine_id`** via `machineApi.getAll()`. Helpers: `createEmptyPart`, `createEmptyPrintType`, `serializeParts`, `deserializeParts` (catalog-aware). **Types:** `ProductPart`, `ProductPartSerialized`, etc. in `lib/api.ts`. **Reset on successful create:** `parts` → `[createEmptyPart()]`, `production_steps_order` → `["طباعة"]`.
- **ProductsHistory**: List products (productApi.getAll), edit/delete (productApi.update, delete). **Product view** uses **`ProductDetailModal`** from `product-detail-modal.tsx` (invoked in `page.tsx`): read-only parts, **CODE128** (`jsbarcode`) + **QR** (`qrcode`) from public URLs / product id, optional manufacturer code display.
- **ProductItemsManager**: Manages product specifications/materials/sizes/covers/binding (productSpecificationApi, productMaterialApi, etc.).
- **PrinterGroupsManager, PrintingMaterialsManager, MaterialPricingManager, MaterialSizesManager, SizeCheckboxesManager**: CRUD for printer groups, product materials, material pricing, material sizes, size checkboxes.
- **BindingPricingTab, CoverSizePricingTab, SlovanTypesManager, SlovanPricingTab, RigTypesManager, RigPricingTab**: CRUD for binding pricing, cover size pricing, slovan types/pricing, rig types/pricing.
- **CustomerSegmentsManager, CustomerPurchasingPowerManager, StudentFacultiesManager, HowKnowUsManager**: CRUD for client segments, purchasing power, student faculties, how know us.
- **InventoryTypesManager, InventoryDangerCards**: Inventory types CRUD; low-stock or danger alerts (uses low-stock alarm logic).
- **ServiceSettingsManager**: Service groups and services CRUD; service settings history.
- **OperationsPriceListsManager**: Price lists CRUD and price list data (getData/putAllData); empty/special list managers.
- **SheetConversionCalculator**: Sheet conversion utility UI.
- **EmployeeStats, OperationsStats, ClientsStats, TaxStats, MarketingStats, AccountsStats, SuppliersStats, StoresStats, MachinesStats, ReportsStats**: Stat cards/charts for each area.
- **Premium* charts**: Recharts-based charts (sales revenue, revenue trend, expenses/profit, orders trend, employees distribution, machines status).
- **IntroOverlay**: First-time or onboarding overlay.
- **ToastContainer**: Global toast UI; (window as any).showToast used across app.
- **LoginForm**: Email/password login; authApi.login; on success stores token and user in localStorage and refreshes.
- **EmployeeDashboard**: Simplified dashboard for employee role (attendance, requests, tasks, etc.).
- **SearchableSelect, SearchableMultiSelect**: Dropdowns with search (single/multi select).
- **DualListBox**: Two lists for permission or option assignment.
- **`MachineScreensTab` / `MachineScreenView` / `OperationsMonitoringView`** (`components/dashboard/machine-screens/`): machine URLs, monitoring board, PR/PD scan integration, **`MachineItemDetailSheet`** (Sheet), shared **`MachineInventoryGrid`** / **`MachineQueueList`**.
- **`DeliveryStoreTab`**: delivery handoff flows calling public **`delivery-handoff`** APIs.

Props/state for each component are as used in app/page.tsx and work-order pages: e.g. ClientDataManager receives or uses clientApi and permission checks; NewInvoicePrintForm receives variant (print-paper | binding-cover), clientId, onPreProductionChange, onInventoryDeduction, priceListOverrides.

### Lib

- **api.ts**: ApiClient class (base URL from NEXT_PUBLIC_API_URL, often `/backend/api` behind Next rewrite), get/post/put/**patch**/delete with JSON and Bearer token from localStorage; on 401 clears token and dispatches auth:unauthorized. Exposes authApi, …, productApi, … **`machineApi`** (`getAll`, queue/work-orders by **`code`**), **`mainInventoryApi`** (`GET /main-inventory`), **`workOrderApi.getItems`** / **`workOrderItemApi`** step completion helpers, productSpecificationApi, productMaterialApi, productSizeApi, productCoverApi, productBindingApi, printerGroupApi, slovanPricingApi, rigPricingApi, bindingPricingApi, coverSizePricingApi, materialPricingApi, serviceGroupsApi, etc. **Product-related types:** `Product` includes optional **`parts`**, **`barcode_value`**, **`manufacturer_code`**; **`CreateProductData` / `UpdateProductData`** may include **`manufacturerCode`**; local React keys on parts must **never** be persisted. **`getPublicFetchApiBase()`** builds absolute API URLs for public `fetch` from client components when the rewrite is unavailable.
- **work-order-steps.ts**: `generateWorkOrderSteps(workOrder)` — mirrors backend section-based step list for UI/fallback.
- **item-barcode-scan.ts**: `isWorkOrderItemBarcodeToken`, `workOrderItemBarcodeIsStart`, `parseDeliveryHandoffToken` — **must stay aligned** with backend token rules.
- **work-order-item-barcodes.ts**: CODE128 label HTML and optional **QZ Tray** printing (`printItemBarcodes`).
- **qz-tray-print.ts** / **qz-server-verify.ts**: QZ Tray connection / signing helpers.
- **work-order-print.ts**: Print work order (e.g. using jsPDF/html2canvas or similar).
- **low-stock-alarm.ts**: Low stock threshold checks for store contents.
- **material-sizes.ts**: Material size helpers.
- **export.ts**: Export helpers (e.g. Excel/PDF).
- **utils.ts**: cn and other utilities.

### State and Auth Flow

- **Auth**: Token and user stored in localStorage (auth_token, user, userPermissions). Login/register set these; logout clears them. 401 from API clears token and fires auth:unauthorized; app can redirect to login or show LoginForm.
- **Permissions**: usePermissions() (from `hooks/use-permissions.tsx`) provides hasPermission(permission). Sidebar and nested tabs filter by getRequiredPermission(mainTab, subtabId). Employee role can hide prices (e.g. new invoice page).
- **Live machine boards**: `useMachineEvents` / `useAllMachineEvents` subscribe to server-sent events for queue updates (operations monitoring / machine screens).
- **Data flow**: No global store; each component fetches via api.ts and keeps local state. Refetch after create/update/delete as needed (callback or useEffect dependency).

---

## Summary

Dorra-CRM is a Laravel (Sanctum) + Next.js (TypeScript) CRM and operations dashboard for a printing business. The backend exposes a large REST API (auth, clients, work orders, products, pricing, HR, finance, store, services, price lists) plus **public** product/work-order JSON and **public POST scan** endpoints (**PR-/PD-** per `work_order_item`, optional work-order **`execution_barcode_*`**, **DH-** delivery) for warehouse floors — see **`WorkOrderItemScanController`**. Work orders carry **`barcode_value` (WR + five digits)**; queue rows carry **`barcode_start` / `barcode_done`**; products carry **`barcode_value` (6-digit)** and optional **`manufacturer_code`**. Work orders support **section-based execution tracking** (`steps_progress` / `execution_status`) in the invoice history UI, alongside **legacy** fixed production steps and **per-item** `work_order_items` (`process_steps` + scan APIs); create payload should use **date-only** `delivery_date`, clean `sections` parts, and avoid invalid nested keys. **Products** support **`parts`** (JSON): per-part مواصفات + فنش + machine assignments, with **ترتيب مراحل الإنتاج** (dnd-kit) below the parts list; top-level aggregates remain for compatibility. See **`CODEBASE_GUARD.md`** for invariant checks before changing pricing, work orders, product forms, or public APIs. The frontend is primarily a tabbed dashboard on **`/`** (~15.5k lines) with a **`machine-screens`** tab, plus routes for **new invoice**, **`/discover`**, **public product/work-order views**, **`/machines/[code]`**, **`/machine-screen/[code]`**, **`/operations-monitoring`**, **main inventory**, **invoice detail**, legacy **process** page, and local **steps simulation**. Optional **QZ Tray** printing labels item barcodes from **`work-order-item-barcodes.ts`**. Authenticated API calls use `lib/api.ts` with Bearer tokens; public flows use `fetch` to `/public/*` with no auth. Database schema is defined by Laravel migrations (including **machines** with optional **`step_type`**, **machine/main inventory slots**, invoice and execution barcodes).
