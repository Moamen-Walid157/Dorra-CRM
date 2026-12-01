<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('work_orders', 'pending_reason')) {
                $table->string('pending_reason', 32)->nullable()->after('status');
            }
            if (! Schema::hasColumn('work_orders', 'pending_note')) {
                $table->text('pending_note')->nullable()->after('pending_reason');
            }
            if (! Schema::hasColumn('work_orders', 'assigned_to')) {
                $table->foreignId('assigned_to')->nullable()->after('pending_note')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('work_orders', 'pending_since')) {
                $table->timestamp('pending_since')->nullable()->after('assigned_to');
            }
            if (! Schema::hasColumn('work_orders', 'price_profile')) {
                $table->string('price_profile', 64)->nullable()->after('total');
            }
        });

        // Map existing pending school orders without rewriting other rows.
        if (Schema::hasColumn('work_orders', 'pending_reason')) {
            DB::table('work_orders')
                ->where('status', 'pending')
                ->whereNull('pending_reason')
                ->orderBy('id')
                ->chunkById(200, function ($rows) {
                    foreach ($rows as $row) {
                        $clientType = DB::table('clients')->where('id', $row->client_id)->value('client_type');
                        $reason = $clientType === 'school' ? 'school_approval' : 'needs_review';
                        DB::table('work_orders')->where('id', $row->id)->update([
                            'pending_reason' => $reason,
                            'pending_since' => $row->created_at ?? now(),
                        ]);
                    }
                });
        }

        Schema::create('order_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_order_id')->constrained('work_orders')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 32);
            $table->text('note')->nullable();
            $table->json('meta')->nullable();
            $table->timestamps();
            $table->index(['work_order_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_actions');
        Schema::table('work_orders', function (Blueprint $table) {
            foreach (['price_profile', 'pending_since', 'assigned_to', 'pending_note', 'pending_reason'] as $col) {
                if (Schema::hasColumn('work_orders', $col)) {
                    if ($col === 'assigned_to') {
                        $table->dropConstrainedForeignId('assigned_to');
                    } else {
                        $table->dropColumn($col);
                    }
                }
            }
        });
    }
};
