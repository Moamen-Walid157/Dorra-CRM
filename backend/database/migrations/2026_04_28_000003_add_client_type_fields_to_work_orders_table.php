<?php

// Run: php artisan migrate
// Adds payment_type, inventory_source, client_inventory_id, client_inventory_deducted to work_orders.

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->enum('payment_type', ['instant', 'from_balance'])
                  ->default('instant')
                  ->after('status');
            $table->enum('inventory_source', ['company', 'client'])
                  ->default('company')
                  ->after('payment_type');
            $table->unsignedBigInteger('client_inventory_id')
                  ->nullable()
                  ->after('inventory_source');
            $table->integer('client_inventory_deducted')
                  ->nullable()
                  ->after('client_inventory_id');

            $table->foreign('client_inventory_id')
                  ->references('id')->on('client_inventory')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropForeign(['client_inventory_id']);
            $table->dropColumn(['payment_type', 'inventory_source', 'client_inventory_id', 'client_inventory_deducted']);
        });
    }
};
