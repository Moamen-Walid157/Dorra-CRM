<?php

// Run: php artisan migrate
// Creates client_inventory table for contract clients' raw material stock.

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_inventory', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->string('item_name');
            $table->string('item_type')->nullable();
            $table->integer('quantity')->default(0);
            $table->integer('min_alert_quantity')->default(50);
            $table->string('unit')->default('ورقة');
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_inventory');
    }
};
