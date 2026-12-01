# Finance treasury module

Cash, bank, wallet, and custody safes for Dorra CRM. The ledger is append-only. Balances change only through a posted transaction.

## Setup

```bash
cd backend
php artisan migrate
php artisan db:seed --class=FinanceModuleSeeder
```

The seeder creates the `finance` and `finance_manager` roles, default expense categories (rent, utilities, maintenance, materials, transport, salaries, marketing, taxes, misc), settings, and a main safe with two sub safes when none exist.

Assign a role from Finance → Settings, or attach the role in the users table pivot `role_user`. A finance user must also be linked in `safe_user` to each safe they operate. A finance manager has `finance.safes.view_all` and sees every safe. An admin bypasses permission checks.

## Permissions

Keys are `finance.<resource>.<action>` with actions `view`, `create`, `update`, `delete`, `approve`, `export`.

| Role | Can | Cannot |
| --- | --- | --- |
| Finance | Create receipts, payments, expenses, transfers, and closings on assigned safes | Delete, approve, edit posted rows, open settings, see other safes |
| Finance Manager | Everything, including approve, reverse, safes, limits, export, settings | Approve their own payment or expense |
| Admin | Full access | — |

Backend middleware `finance.permission` is the source of truth. The sidebar hides treasury items the user cannot view.

## Business rules

- Sub safes have exactly one parent. Moving a safe under itself or under a descendant is rejected.
- A safe with children, a non-zero balance, or any transaction is deactivated, not deleted.
- A main safe card separates its own balance from the same-currency rollup of descendants.
- A transfer writes `transfer_out` and `transfer_in` in one database transaction. A two-step transfer holds the amount in transit until the receiver confirms.
- Outgoing amounts that would go negative are rejected unless `allow_negative` is set. Incoming amounts above `max_balance_limit` are blocked or warned according to `max_balance_mode`.
- Payments and expenses at or above `approval_threshold` stay `pending_approval` until another finance manager posts them.
- Posted ledger rows cannot be updated or deleted. A reversal is a new row linked by `reversal_of_id` and requires a reason.
- Closing a day locks that date for the safe. A shortage or overage posts an adjustment that needs manager approval when the closer cannot self-approve. Reopen is a logged manager action.
- A receipt allocates across finance invoices and work orders. Partial payment sets `partial`, a full allocation sets `paid`, and the remainder becomes `clients.finance_credit`.
- Supplier bills increase the payable balance. Supplier payments decrease it.
- Job profit is work-order revenue minus posted expenses and payments linked to that order.
- Cheque clearance posts into the chosen safe. Due dates within seven days appear on the dashboard.
- Every finance mutation writes `finance_audit_logs` (user, IP, action, old and new JSON). The log has no update or delete API.
- Write endpoints accept `Idempotency-Key` and are limited to 40 requests per minute per user.
- Amounts are `DECIMAL(18,2)` and calculated with `App\Services\Finance\Money` (bcmath, no floats).

## API

Authenticated routes live under `/api/finance`. List endpoints accept `page`, `per_page`, `sort`, `direction`, and resource filters. Reports accept `export=csv` (Excel-compatible UTF-8 CSV) or `export=pdf`.

## Extend

New money movement should call `SafeLedger::post` inside a DB transaction. Do not write `safes.current_balance` directly. New permissions go in `App\Support\FinancePermissions` and the seeder; the staff list is explicit so a new key is not granted to cashiers by accident.

Recurring expenses are stored (`is_recurring`) and are not auto-posted yet.
