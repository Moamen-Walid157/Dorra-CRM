<?php

use App\Models\WorkOrder;
use App\Services\WorkOrderItemIdentityService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            if (! Schema::hasColumn('work_order_items', 'product_id')) {
                $table->unsignedBigInteger('product_id')->nullable()->after('sort_order');
            }
            if (! Schema::hasColumn('work_order_items', 'product_line')) {
                $table->unsignedSmallInteger('product_line')->nullable()->after('product_id');
            }
            if (! Schema::hasColumn('work_order_items', 'part_index')) {
                $table->unsignedSmallInteger('part_index')->nullable()->after('product_line');
            }
            if (! Schema::hasColumn('work_order_items', 'part_label')) {
                $table->string('part_label')->nullable()->after('part_index');
            }
            if (! Schema::hasColumn('work_order_items', 'stage_label')) {
                $table->string('stage_label')->nullable()->after('part_label');
            }
            if (! Schema::hasColumn('work_order_items', 'pipeline_stage')) {
                $table->unsignedSmallInteger('pipeline_stage')->nullable()->after('stage_label');
            }
            if (! Schema::hasColumn('work_order_items', 'is_assembly')) {
                $table->boolean('is_assembly')->default(false)->after('pipeline_stage');
            }
            if (! Schema::hasColumn('work_order_items', 'is_section_header')) {
                $table->boolean('is_section_header')->default(false)->after('is_assembly');
            }
        });

        try {
            Schema::table('work_order_items', function (Blueprint $table) {
                $table->index('product_id', 'work_order_items_product_id_index');
            });
        } catch (\Throwable) {
            // Index already exists from a partial run.
        }

        $service = app(WorkOrderItemIdentityService::class);
        WorkOrder::query()->orderBy('id')->chunkById(100, function ($orders) use ($service) {
            foreach ($orders as $order) {
                $service->syncWorkOrder($order);
            }
        });
    }

    public function down(): void
    {
        try {
            Schema::table('work_order_items', function (Blueprint $table) {
                $table->dropIndex('work_order_items_product_id_index');
            });
        } catch (\Throwable) {
            // Index was never created.
        }

        Schema::table('work_order_items', function (Blueprint $table) {
            $columns = array_values(array_filter(
                ['product_id', 'product_line', 'part_index', 'part_label', 'stage_label', 'pipeline_stage', 'is_assembly', 'is_section_header'],
                fn (string $column) => Schema::hasColumn('work_order_items', $column)
            ));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
