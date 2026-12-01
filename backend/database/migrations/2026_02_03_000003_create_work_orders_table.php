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
        Schema::create('work_orders', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_number', 64)->unique();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->date('delivery_date')->nullable();
            $table->unsignedSmallInteger('delivery_after_minutes')->nullable();
            $table->text('notes')->nullable();
            $table->boolean('without_files')->default(false);
            $table->string('print_option', 32)->nullable(); // print-paper | binding-cover
            $table->string('service_option', 32)->nullable(); // services | binding | slovan
            $table->json('sections'); // PreProductionSection[]: sectionTitle, parts[]
            $table->decimal('total', 15, 2)->default(0);
            $table->string('status', 32)->default('draft'); // draft | confirmed | completed | cancelled
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('work_orders');
    }
};
