<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive treasury module. Does not change the meaning of clients.balance
 * (prepaid contract credit) or the existing finance_* CRUD tables.
 */
return new class extends Migration
{
    public function up(): void
    {
        // MySQL commits each CREATE. A later failure leaves tables without a migrations row.
        if (Schema::hasTable('roles') && ! Schema::hasTable('finance_settings')) {
            $this->dropModuleTables();
        }

        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('description')->nullable();
            $table->timestamps();
        });

        Schema::create('role_permissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $table->string('permission');
            $table->timestamps();
            $table->unique(['role_id', 'permission']);
        });

        Schema::create('role_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['role_id', 'user_id']);
        });

        Schema::create('finance_sequences', function (Blueprint $table) {
            $table->id();
            $table->string('sequence_key')->unique();
            $table->unsignedInteger('last_number')->default(0);
            $table->timestamps();
        });

        Schema::create('finance_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->nullable()->constrained('finance_categories')->nullOnDelete();
            $table->string('name_ar');
            $table->string('name_en')->nullable();
            $table->string('code')->nullable();
            $table->string('kind')->default('expense');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('safes', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name_ar');
            $table->string('name_en')->nullable();
            $table->string('type');
            $table->foreignId('parent_id')->nullable()->constrained('safes')->restrictOnDelete();
            $table->string('currency', 3)->default('EGP');
            $table->string('safe_kind')->default('cash');
            $table->unsignedBigInteger('branch_id')->nullable()->index();
            $table->foreignId('responsible_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('opening_balance', 18, 2)->default(0);
            $table->decimal('current_balance', 18, 2)->default(0);
            $table->unsignedInteger('balance_version')->default(0);
            $table->decimal('min_balance_alert', 18, 2)->nullable();
            $table->decimal('max_balance_limit', 18, 2)->nullable();
            $table->boolean('allow_negative')->default(false);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['parent_id', 'is_active']);
        });

        Schema::create('safe_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('safe_id')->constrained('safes')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['safe_id', 'user_id']);
        });

        Schema::create('safe_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('transaction_no')->unique();
            $table->foreignId('safe_id')->constrained('safes')->restrictOnDelete();
            $table->string('type');
            $table->string('direction');
            $table->decimal('amount', 18, 2);
            $table->string('currency', 3)->default('EGP');
            $table->decimal('exchange_rate', 18, 6)->default(1);
            $table->decimal('balance_before', 18, 2);
            $table->decimal('balance_after', 18, 2);
            $table->date('transaction_date');
            $table->text('description')->nullable();
            $table->foreignId('category_id')->nullable()->constrained('finance_categories')->nullOnDelete();
            $table->string('reference_type')->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->string('payment_method')->nullable();
            $table->string('counterparty_type')->nullable();
            $table->unsignedBigInteger('counterparty_id')->nullable();
            $table->string('counterparty_name')->nullable();
            $table->json('attachments')->nullable();
            $table->string('status')->default('draft');
            $table->text('rejection_reason')->nullable();
            $table->text('reversal_reason')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('reversed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reversed_at')->nullable();
            $table->foreignId('reversal_of_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->timestamps();
            $table->index(['safe_id', 'transaction_date']);
            $table->index(['reference_type', 'reference_id']);
            $table->index('status');
        });

        Schema::create('safe_transfers', function (Blueprint $table) {
            $table->id();
            $table->string('transfer_no')->unique();
            $table->foreignId('from_safe_id')->constrained('safes')->restrictOnDelete();
            $table->foreignId('to_safe_id')->constrained('safes')->restrictOnDelete();
            $table->decimal('amount', 18, 2);
            $table->string('currency', 3)->default('EGP');
            $table->decimal('exchange_rate', 18, 6)->default(1);
            $table->decimal('destination_amount', 18, 2);
            $table->string('destination_currency', 3)->default('EGP');
            $table->text('notes')->nullable();
            $table->string('status')->default('posted');
            $table->boolean('requires_confirmation')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('received_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('received_at')->nullable();
            $table->text('rejected_reason')->nullable();
            $table->foreignId('out_transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->foreignId('in_transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->timestamps();
            $table->index(['from_safe_id', 'status']);
            $table->index(['to_safe_id', 'status']);
        });

        Schema::create('safe_closings', function (Blueprint $table) {
            $table->id();
            $table->string('closing_no')->unique();
            $table->foreignId('safe_id')->constrained('safes')->restrictOnDelete();
            $table->date('business_date');
            $table->string('shift_label')->default('');
            $table->decimal('expected_balance', 18, 2);
            $table->decimal('actual_balance', 18, 2);
            $table->decimal('difference', 18, 2);
            $table->text('reason')->nullable();
            $table->json('denominations')->nullable();
            $table->string('status')->default('closed');
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('adjustment_transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->foreignId('reopened_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reopened_at')->nullable();
            $table->text('reopen_reason')->nullable();
            $table->timestamps();
            $table->unique(['safe_id', 'business_date', 'shift_label']);
            $table->index(['safe_id', 'status']);
        });

        Schema::create('finance_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('receipt_no')->unique();
            $table->foreignId('safe_id')->nullable()->constrained('safes')->restrictOnDelete();
            $table->unsignedBigInteger('client_id')->nullable()->index();
            $table->decimal('amount', 18, 2);
            $table->decimal('credit_amount', 18, 2)->default(0);
            $table->string('funding')->default('cash');
            $table->string('currency', 3)->default('EGP');
            $table->decimal('exchange_rate', 18, 6)->default(1);
            $table->date('receipt_date');
            $table->string('payment_method')->default('cash');
            $table->text('description')->nullable();
            $table->string('status')->default('posted');
            $table->json('attachments')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['client_id', 'receipt_date']);
            $table->index('status');
        });

        Schema::create('finance_receipt_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('receipt_id')->constrained('finance_receipts')->cascadeOnDelete();
            $table->string('allocatable_type');
            $table->unsignedBigInteger('allocatable_id');
            $table->decimal('amount', 18, 2);
            $table->timestamp('reversed_at')->nullable();
            $table->timestamps();
            $table->index(['allocatable_type', 'allocatable_id'], 'fra_allocatable_idx');
        });

        Schema::create('finance_supplier_bills', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('vendor_id')->nullable()->index();
            $table->string('bill_number');
            $table->date('bill_date');
            $table->date('due_date')->nullable();
            $table->decimal('total', 18, 2);
            $table->decimal('paid_amount', 18, 2)->default(0);
            $table->string('currency', 3)->default('EGP');
            $table->string('status')->default('unpaid');
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('finance_payments', function (Blueprint $table) {
            $table->id();
            $table->string('payment_no')->unique();
            $table->foreignId('safe_id')->nullable()->constrained('safes')->restrictOnDelete();
            $table->string('payee_type');
            $table->unsignedBigInteger('payee_id')->nullable();
            $table->string('payee_name')->nullable();
            $table->unsignedBigInteger('vendor_id')->nullable()->index();
            $table->unsignedBigInteger('employee_id')->nullable()->index();
            $table->unsignedBigInteger('client_id')->nullable()->index();
            $table->unsignedBigInteger('work_order_id')->nullable()->index();
            $table->foreignId('supplier_bill_id')->nullable()->constrained('finance_supplier_bills')->nullOnDelete();
            $table->foreignId('category_id')->nullable()->constrained('finance_categories')->nullOnDelete();
            $table->decimal('amount', 18, 2);
            $table->string('currency', 3)->default('EGP');
            $table->decimal('exchange_rate', 18, 6)->default(1);
            $table->date('payment_date');
            $table->string('payment_method')->default('cash');
            $table->text('description')->nullable();
            $table->string('status')->default('posted');
            $table->json('attachments')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['payment_date', 'status']);
        });

        Schema::create('finance_expenses', function (Blueprint $table) {
            $table->id();
            $table->string('expense_no')->unique();
            $table->foreignId('safe_id')->nullable()->constrained('safes')->restrictOnDelete();
            $table->foreignId('category_id')->constrained('finance_categories')->restrictOnDelete();
            $table->decimal('amount', 18, 2);
            $table->string('currency', 3)->default('EGP');
            $table->date('expense_date');
            $table->text('description')->nullable();
            $table->json('attachments')->nullable();
            $table->string('cost_center_type')->nullable();
            $table->unsignedBigInteger('cost_center_id')->nullable();
            $table->unsignedBigInteger('department_id')->nullable()->index();
            $table->unsignedBigInteger('work_order_id')->nullable()->index();
            $table->boolean('is_recurring')->default(false);
            $table->string('recurrence_rule')->nullable();
            $table->string('status')->default('posted');
            $table->foreignId('transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['expense_date', 'status']);
            $table->index(['cost_center_type', 'cost_center_id']);
        });

        Schema::create('finance_cheques', function (Blueprint $table) {
            $table->id();
            $table->string('cheque_no');
            $table->string('direction');
            $table->string('bank_name');
            $table->string('bank_branch')->nullable();
            $table->date('due_date');
            $table->decimal('amount', 18, 2);
            $table->string('currency', 3)->default('EGP');
            $table->string('status')->default('pending');
            $table->foreignId('safe_id')->nullable()->constrained('safes')->nullOnDelete();
            $table->unsignedBigInteger('client_id')->nullable()->index();
            $table->unsignedBigInteger('vendor_id')->nullable()->index();
            $table->foreignId('transaction_id')->nullable()->constrained('safe_transactions')->nullOnDelete();
            $table->timestamp('reminder_sent_at')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['due_date', 'status']);
            $table->index('cheque_no');
        });

        Schema::create('finance_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->json('value')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('finance_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('ip', 45)->nullable();
            $table->string('action');
            $table->string('entity_type');
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['entity_type', 'entity_id']);
            $table->index('created_at');
        });

        Schema::create('finance_idempotency_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('idempotency_key', 80);
            $table->string('endpoint');
            $table->unsignedSmallInteger('response_status');
            $table->longText('response_body');
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['user_id', 'idempotency_key']);
        });

        $this->addIntegrationColumns();

        if (class_exists(\Database\Seeders\FinanceModuleSeeder::class)) {
            (new \Database\Seeders\FinanceModuleSeeder())->run();
        }
    }

    public function down(): void
    {
        $this->dropModuleTables();

        $this->dropColumnIfExists('clients', 'credit_limit');
        $this->dropColumnIfExists('clients', 'finance_credit');
        $this->dropColumnIfExists('finance_invoices', 'client_id');
        $this->dropColumnIfExists('finance_invoices', 'paid_amount');
        $this->dropColumnIfExists('finance_invoices', 'payment_status');
        $this->dropColumnIfExists('work_orders', 'finance_paid_amount');
        $this->dropColumnIfExists('work_orders', 'finance_payment_status');
    }

    private function dropModuleTables(): void
    {
        Schema::dropIfExists('finance_idempotency_keys');
        Schema::dropIfExists('finance_audit_logs');
        Schema::dropIfExists('finance_settings');
        Schema::dropIfExists('finance_cheques');
        Schema::dropIfExists('finance_expenses');
        Schema::dropIfExists('finance_payments');
        Schema::dropIfExists('finance_supplier_bills');
        Schema::dropIfExists('finance_receipt_allocations');
        Schema::dropIfExists('finance_receipts');
        Schema::dropIfExists('safe_closings');
        Schema::dropIfExists('safe_transfers');
        Schema::dropIfExists('safe_transactions');
        Schema::dropIfExists('safe_user');
        Schema::dropIfExists('safes');
        Schema::dropIfExists('finance_categories');
        Schema::dropIfExists('finance_sequences');
        Schema::dropIfExists('role_user');
        Schema::dropIfExists('role_permissions');
        Schema::dropIfExists('roles');
    }

    private function addIntegrationColumns(): void
    {
        if (Schema::hasTable('clients')) {
            Schema::table('clients', function (Blueprint $table) {
                if (! Schema::hasColumn('clients', 'credit_limit')) {
                    $table->decimal('credit_limit', 18, 2)->nullable();
                }
                if (! Schema::hasColumn('clients', 'finance_credit')) {
                    $table->decimal('finance_credit', 18, 2)->default(0);
                }
            });
        }

        if (Schema::hasTable('finance_invoices')) {
            Schema::table('finance_invoices', function (Blueprint $table) {
                if (! Schema::hasColumn('finance_invoices', 'client_id')) {
                    $table->unsignedBigInteger('client_id')->nullable()->index();
                }
                if (! Schema::hasColumn('finance_invoices', 'paid_amount')) {
                    $table->decimal('paid_amount', 18, 2)->default(0);
                }
                if (! Schema::hasColumn('finance_invoices', 'payment_status')) {
                    $table->string('payment_status')->default('unpaid');
                }
            });
        }

        if (Schema::hasTable('work_orders')) {
            Schema::table('work_orders', function (Blueprint $table) {
                if (! Schema::hasColumn('work_orders', 'finance_paid_amount')) {
                    $table->decimal('finance_paid_amount', 18, 2)->default(0);
                }
                if (! Schema::hasColumn('work_orders', 'finance_payment_status')) {
                    $table->string('finance_payment_status')->default('unpaid');
                }
            });
        }
    }

    private function dropColumnIfExists(string $table, string $column): void
    {
        if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
            return;
        }
        Schema::table($table, function (Blueprint $blueprint) use ($column) {
            $blueprint->dropColumn($column);
        });
    }
};
