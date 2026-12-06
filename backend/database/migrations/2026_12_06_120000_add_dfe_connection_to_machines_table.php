<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * HP Production Pro (DFE) connection for digital presses.
 * Mirrors the Dorra printer hot-folder flow: copy PDF to Jobs share, drop JDF into JDF folder.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            $table->boolean('print_connection_enabled')->default(false)->after('price');
            $table->string('dfe_host', 120)->nullable()->after('print_connection_enabled');
            $table->string('share_host', 120)->nullable()->after('dfe_host');
            $table->string('jobs_share_name', 80)->nullable()->after('share_host');
            $table->string('asset_folder', 80)->nullable()->after('jobs_share_name');
            $table->string('jdf_folder', 80)->nullable()->after('asset_folder');
            $table->unsignedSmallInteger('jmf_port')->nullable()->after('jdf_folder');
        });
    }

    public function down(): void
    {
        Schema::table('machines', function (Blueprint $table) {
            $table->dropColumn([
                'print_connection_enabled',
                'dfe_host',
                'share_host',
                'jobs_share_name',
                'asset_folder',
                'jdf_folder',
                'jmf_port',
            ]);
        });
    }
};
