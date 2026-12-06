<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Optional local/mapped Jobs path when UNC \\host\Jobs is blocked for the PHP process. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            $table->string('jobs_root', 260)->nullable()->after('jmf_port');
        });
    }

    public function down(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            $table->dropColumn('jobs_root');
        });
    }
};
