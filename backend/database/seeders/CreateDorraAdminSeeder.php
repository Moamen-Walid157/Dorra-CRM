<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\UserPermission;
use Illuminate\Support\Facades\Hash;

class CreateDorraAdminSeeder extends Seeder
{
    public function run(): void
    {
        // Valid email (Laravel login); same account as manual admin creation
        $email = 'Dorra@26.local';

        $user = User::firstOrCreate(
            ['email' => $email],
            [
                'name' => 'Dorra Admin',
                'password' => Hash::make('151673'),
                'role' => 'admin',
            ]
        );

        if (!$user->wasRecentlyCreated) {
            $user->update([
                'name' => 'Dorra Admin',
                'password' => Hash::make('151673'),
                'role' => 'admin',
            ]);
        }

        UserPermission::where('user_id', $user->id)->delete();

        /** Full super-admin list (matches CreateMo157AdminSeeder + HR tabs). */
        $allPermissions = [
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
            'operations.view',
            'operations.create',
            'operations.edit',
            'operations.delete',
            'operations.workOrders.add',
            'operations.workOrders.edit',
            'operations.workOrders.delete',
            'operations.generalSettings.add',
            'operations.generalSettings.edit',
            'operations.generalSettings.delete',
            'operations.preProduction.add',
            'operations.preProduction.edit',
            'operations.preProduction.delete',
            'operations.products.addProduct.add',
            'operations.products.addProduct.edit',
            'operations.products.addProduct.delete',
            'operations.products.history.add',
            'operations.products.history.edit',
            'operations.products.history.delete',
            'operations.products.specifications.add',
            'operations.products.specifications.edit',
            'operations.products.specifications.delete',
            'operations.products.materials.add',
            'operations.products.materials.edit',
            'operations.products.materials.delete',
            'operations.products.sizes.add',
            'operations.products.sizes.edit',
            'operations.products.sizes.delete',
            'operations.products.covers.add',
            'operations.products.covers.edit',
            'operations.products.covers.delete',
            'operations.products.binding.add',
            'operations.products.binding.edit',
            'operations.products.binding.delete',
            'operations.products.printerGroups.add',
            'operations.products.printerGroups.edit',
            'operations.products.printerGroups.delete',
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
            'marketing.view',
            'accounts.view',
            'finance.view',
            'suppliers.view',
            'stores.view',
            'machines.view',
        ];

        foreach ($allPermissions as $permission) {
            UserPermission::create([
                'user_id' => $user->id,
                'permission' => $permission,
            ]);
        }

        $this->command->info("Super admin: {$email} / 151673 — permissions: ".count($allPermissions));
    }
}
