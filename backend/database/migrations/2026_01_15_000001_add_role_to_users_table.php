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
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('employee')->after('email');
        });

        // Set existing users with admin permissions to admin role
        $adminUsers = \DB::table('user_permissions')
            ->whereIn('permission', [
                'employees.create',
                'employees.edit',
                'employees.delete',
                'employees.view',
                'operations.edit',
                'clients.edit',
                'tax.edit'
            ])
            ->distinct()
            ->pluck('user_id');

        if ($adminUsers->isNotEmpty()) {
            \DB::table('users')
                ->whereIn('id', $adminUsers)
                ->update(['role' => 'admin']);
        }

        // Set the first user (usually the main admin) to admin role
        $firstUser = \DB::table('users')->orderBy('id', 'asc')->first();
        if ($firstUser) {
            \DB::table('users')
                ->where('id', $firstUser->id)
                ->update(['role' => 'admin']);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role');
        });
    }
};

