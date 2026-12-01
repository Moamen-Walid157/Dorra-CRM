<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('machine_inventory_slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('machine_id')->constrained('machines')->cascadeOnDelete();
            $table->string('slot_label');
            $table->boolean('is_reserved')->default(false);
            $table->foreignId('work_order_id')->nullable()->constrained('work_orders')->nullOnDelete();
            $table->unsignedBigInteger('work_order_item_id')->nullable()->index();
            $table->string('work_order_number')->nullable();
            $table->timestamp('reserved_at')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->timestamps();

            $table->index(['machine_id', 'is_reserved']);
        });

        Schema::create('main_inventory_slots', function (Blueprint $table) {
            $table->id();
            $table->string('slot_label');
            $table->boolean('is_reserved')->default(false);
            $table->foreignId('work_order_id')->nullable()->constrained('work_orders')->nullOnDelete();
            $table->string('work_order_number')->nullable();
            $table->timestamp('reserved_at')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->timestamps();

            $table->index('is_reserved');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('main_inventory_slots');
        Schema::dropIfExists('machine_inventory_slots');
    }
};
