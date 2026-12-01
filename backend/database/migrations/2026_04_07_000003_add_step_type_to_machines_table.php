<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            if (!Schema::hasColumn('machines', 'step_type')) {
                $table->string('step_type', 20)->nullable()->after('is_active')
                    ->comment('طباعة | سلوفان | ريجة | تغليف | تجليد');
            }
        });
    }

    public function down(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            if (Schema::hasColumn('machines', 'step_type')) {
                $table->dropColumn('step_type');
            }
        });
    }
};
