<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\UserPermission;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Create admin user
        $admin = User::create([
            'name' => 'Admin',
            'email' => 'admin@example.com',
            'password' => Hash::make('password'),
        ]);

        // Assign all permissions to admin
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

        foreach ($allPermissions as $permission) {
            UserPermission::create([
                'user_id' => $admin->id,
                'permission' => $permission,
            ]);
        }
    }
}

