<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('finance_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_number');
            $table->string('from_name');
            $table->text('from_address')->nullable();
            $table->string('from_phone')->nullable();
            $table->string('from_email')->nullable();
            $table->string('from_tax_id')->nullable();
            $table->string('to_name');
            $table->text('to_address')->nullable();
            $table->string('to_phone')->nullable();
            $table->string('to_email')->nullable();
            $table->string('to_tax_id')->nullable();
            $table->date('date');
            $table->date('due_date')->nullable();
            $table->json('items'); // Array of invoice items
            $table->decimal('subtotal', 15, 2)->default(0);
            $table->decimal('tax', 15, 2)->default(0);
            $table->decimal('discount', 15, 2)->default(0);
            $table->decimal('total', 15, 2)->default(0);
            $table->enum('status', ['draft', 'sent', 'paid', 'overdue', 'cancelled'])->default('draft');
            $table->text('notes')->nullable();
            $table->text('legal_points')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('finance_invoices');
    }
};

