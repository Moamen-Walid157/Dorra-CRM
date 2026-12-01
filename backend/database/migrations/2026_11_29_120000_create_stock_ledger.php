<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('stock_movements')) {
            Schema::create('stock_movements', function (Blueprint $table) {
                $table->id();
                $table->string('stock_type', 32);
                $table->unsignedBigInteger('stock_id');
                $table->string('type', 16);
                $table->unsignedInteger('quantity');
                $table->integer('quantity_before');
                $table->integer('quantity_after');
                $table->unsignedBigInteger('work_order_id')->nullable()->index();
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->string('reason', 500);
                $table->timestamp('created_at')->useCurrent();

                $table->index(['stock_type', 'stock_id']);
            });
        }

        if (Schema::hasTable('store_contents') && ! Schema::hasColumn('store_contents', 'min_alert_quantity')) {
            Schema::table('store_contents', function (Blueprint $table) {
                $table->unsignedInteger('min_alert_quantity')->default(0);
            });
        }

        if (Schema::hasTable('work_orders') && ! Schema::hasColumn('work_orders', 'stock_consumed_at')) {
            Schema::table('work_orders', function (Blueprint $table) {
                $table->timestamp('stock_consumed_at')->nullable();
            });
        }

        if (Schema::hasTable('work_orders') && ! Schema::hasColumn('work_orders', 'stock_consumed_legacy')) {
            Schema::table('work_orders', function (Blueprint $table) {
                $table->boolean('stock_consumed_legacy')->default(false);
            });
        }

        if (Schema::hasTable('work_orders') && ! Schema::hasColumn('work_orders', 'page_count')) {
            Schema::table('work_orders', function (Blueprint $table) {
                $table->unsignedInteger('page_count')->nullable();
            });
        }

        if (! Schema::hasTable('work_order_stock_lines')) {
            Schema::create('work_order_stock_lines', function (Blueprint $table) {
                $table->id();
                $table->foreignId('work_order_id')->constrained('work_orders')->cascadeOnDelete();
                $table->string('stock_type', 32);
                $table->unsignedBigInteger('stock_id');
                $table->unsignedInteger('quantity');
                $table->timestamp('returned_at')->nullable();
                $table->timestamps();

                $table->index(['work_order_id', 'stock_type', 'stock_id']);
            });
        }

        if (Schema::hasTable('product_materials') && ! $this->nameIndexExists()) {
            $duplicates = DB::table('product_materials')
                ->selectRaw('LOWER(name) as normalized_name, COUNT(*) as aggregate')
                ->groupBy('normalized_name')
                ->having('aggregate', '>', 1)
                ->exists();

            if (! $duplicates) {
                Schema::table('product_materials', function (Blueprint $table) {
                    $table->unique('name', 'product_materials_name_unique');
                });
            }
        }
    }

    public function down(): void
    {
        if ($this->nameIndexExists()) {
            Schema::table('product_materials', function (Blueprint $table) {
                $table->dropUnique('product_materials_name_unique');
            });
        }

        Schema::dropIfExists('work_order_stock_lines');

        if (Schema::hasTable('work_orders') && Schema::hasColumn('work_orders', 'page_count')) {
            Schema::table('work_orders', function (Blueprint $table) {
                $table->dropColumn('page_count');
            });
        }

        if (Schema::hasTable('work_orders') && Schema::hasColumn('work_orders', 'stock_consumed_legacy')) {
            Schema::table('work_orders', function (Blueprint $table) {
                $table->dropColumn('stock_consumed_legacy');
            });
        }

        if (Schema::hasTable('work_orders') && Schema::hasColumn('work_orders', 'stock_consumed_at')) {
            Schema::table('work_orders', function (Blueprint $table) {
                $table->dropColumn('stock_consumed_at');
            });
        }

        if (Schema::hasTable('store_contents') && Schema::hasColumn('store_contents', 'min_alert_quantity')) {
            Schema::table('store_contents', function (Blueprint $table) {
                $table->dropColumn('min_alert_quantity');
            });
        }

        Schema::dropIfExists('stock_movements');
    }

    private function nameIndexExists(): bool
    {
        if (! Schema::hasTable('product_materials')) {
            return false;
        }

        $connection = Schema::getConnection();
        $driver = $connection->getDriverName();

        if ($driver === 'mysql') {
            $row = $connection->selectOne(
                'SELECT COUNT(*) AS aggregate FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?',
                ['product_materials', 'product_materials_name_unique']
            );

            return (int) ($row->aggregate ?? 0) > 0;
        }

        return false;
    }
};
