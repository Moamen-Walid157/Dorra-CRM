<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Get admin user (assuming first user or email admin@example.com)
        $adminUser = DB::table('users')->where('email', 'admin@example.com')->first();
        
        if ($adminUser) {
            // Delete old permissions
            DB::table('user_permissions')->where('user_id', $adminUser->id)->delete();
            
            // Add all new granular permissions
            $allPermissions = [
                // Employee Tab Permissions - Granular control for each tab
                'employees.overview',
                'employees.attendance',
                'employees.create',
                'employees.view',
                'employees.edit',
                'employees.delete',
                'employees.tasks',
                'employees.communication',
                'employees.requests',
                'employees.dues',
                'employees.regulations',
                'employees.reports',
                'employees.performance',
                
                // Operations Permissions
                'operations.view',
                'operations.create',
                'operations.edit',
                'operations.delete',
                
                // Reports Permissions
                'reports.view',
                'reports.create',
                
                // Clients Permissions
                'clients.view',
                'clients.create',
                'clients.edit',
                'clients.delete',
                'contracts.view',
                'contracts.create',
                
                // Tax Permissions
                'tax.view',
                'tax.create',
                'tax.edit',
                'payments.view',
                'payments.create',
            ];

            $timestamp = now();
            $permissionsData = [];
            
            foreach ($allPermissions as $permission) {
                $permissionsData[] = [
                    'user_id' => $adminUser->id,
                    'permission' => $permission,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ];
            }
            
            DB::table('user_permissions')->insert($permissionsData);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Optionally restore old permissions
        $adminUser = DB::table('users')->where('email', 'admin@example.com')->first();
        
        if ($adminUser) {
            DB::table('user_permissions')->where('user_id', $adminUser->id)->delete();
            
            $oldPermissions = [
                'employees.view',
                'employees.create',
                'employees.edit',
                'employees.delete',
                'operations.view',
                'operations.create',
                'operations.edit',
                'operations.delete',
                'reports.view',
                'reports.create',
                'clients.view',
                'clients.create',
                'clients.edit',
                'clients.delete',
                'contracts.view',
                'contracts.create',
                'tax.view',
                'tax.create',
                'tax.edit',
                'payments.view',
                'payments.create',
            ];
            
            $timestamp = now();
            $permissionsData = [];
            
            foreach ($oldPermissions as $permission) {
                $permissionsData[] = [
                    'user_id' => $adminUser->id,
                    'permission' => $permission,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ];
            }
            
            DB::table('user_permissions')->insert($permissionsData);
        }
    }
};

