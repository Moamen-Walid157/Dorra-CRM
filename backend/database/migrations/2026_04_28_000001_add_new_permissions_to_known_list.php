<?php

use Illuminate\Database\Migrations\Migration;

/**
 * Documentation migration — no schema changes.
 *
 * Registers the new permission string keys added in this release.
 * Permissions are free-form strings stored in user_permissions and
 * employee_permissions tables, so no ALTER TABLE is required.
 *
 * New permission keys:
 *
 *  inventory.delivery_stand
 *      Controls access to the final delivery inventory tab / مخزن التسليم screen.
 *
 *  clients.contract_school_followup
 *      Controls ability to approve / cancel work orders for contract and school
 *      clients, and to manage cases where client balance is insufficient.
 *
 *  screens.work_orders_tracking
 *      Controls access to /machine-screens/work-orders (work order tracking list).
 *
 *  screens.machines_tracking
 *      Controls access to all machine operator screens (/machine-screen/*).
 *      Acts as a wildcard: an employee with this permission can open ANY machine
 *      screen without needing individual screens.machine.{code} permissions.
 *
 *  screens.operations_monitoring
 *      Controls access to /operations-monitoring (floor monitoring dashboard).
 *
 *  screens.machine.{machine.code}  — dynamic, one per machine
 *      Controls access to a specific machine screen /machine-screen/{code}.
 *      The {code} is the stable machine code (not the numeric id).
 *      These are not seeded here because machines are user-created at runtime.
 */
return new class extends Migration
{
    public function up(): void
    {
        // No schema change needed — permission values are free-form strings.
    }

    public function down(): void
    {
        // No schema change was made; nothing to reverse.
    }
};
