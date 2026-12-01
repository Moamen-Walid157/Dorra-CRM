<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('work_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_order_id')->constrained('work_orders')->cascadeOnDelete();
            $table->foreignId('machine_id')->constrained('machines');
            $table->string('item_name');
            $table->integer('quantity')->default(1);
            $table->json('process_steps');
            // [{"id":"step_1","name":"الطباعة","order":1,"status":"pending","completed_at":null,"completed_by":null}, ...]
            $table->string('item_status')->default('pending');
            // pending | in_progress | completed
            $table->foreignId('machine_slot_id')->nullable()->constrained('machine_inventory_slots')->nullOnDelete();
            $table->string('machine_slot_label')->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamps();

            $table->index(['work_order_id', 'machine_id']);
            $table->index('item_status');
        });

        Schema::table('machine_inventory_slots', function (Blueprint $table) {
            $table->foreign('work_order_item_id')
                  ->references('id')
                  ->on('work_order_items')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('machine_inventory_slots', function (Blueprint $table) {
            $table->dropForeign(['work_order_item_id']);
        });
        Schema::dropIfExists('work_order_items');
    }
};
