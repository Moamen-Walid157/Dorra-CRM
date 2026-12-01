<?php

namespace Database\Seeders;

use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\Role;
use App\Models\RolePermission;
use App\Models\Safe;
use App\Support\FinancePermissions;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;

class FinanceModuleSeeder extends Seeder
{
    public function run(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('safes')) {
            return;
        }

        $this->role('finance', 'أمين خزينة', 'تسجيل القبض والصرف على الخزائن المخصصة دون اعتماد أو إعدادات', FinancePermissions::staff());
        $this->role('finance_manager', 'مدير مالي', 'اعتماد، عكس، كل الخزائن، التصدير والإعدادات', FinancePermissions::manager());

        $categories = [
            ['إيجار', 'Rent', 'RENT'],
            ['مرافق', 'Utilities', 'UTIL'],
            ['صيانة', 'Maintenance', 'MAINT'],
            ['خامات', 'Raw materials', 'MAT'],
            ['نقل', 'Transportation', 'TRANS'],
            ['رواتب', 'Salaries', 'SAL'],
            ['تسويق', 'Marketing', 'MKT'],
            ['ضرائب ورسوم', 'Taxes and fees', 'TAX'],
            ['متنوعة', 'Miscellaneous', 'MISC'],
        ];
        foreach ($categories as [$ar, $en, $code]) {
            FinanceCategory::firstOrCreate(
                ['code' => $code],
                ['name_ar' => $ar, 'name_en' => $en, 'kind' => 'expense', 'is_active' => true]
            );
        }

        $defaults = [
            'approval_threshold' => '5000.00',
            'pending_transfer_hours' => 24,
            'default_currency' => 'EGP',
            'max_balance_mode' => 'block',
            'credit_limit_mode' => 'block',
        ];
        foreach ($defaults as $key => $value) {
            FinanceSetting::firstOrCreate(['key' => $key], ['value' => ['v' => $value]]);
        }

        if (Safe::query()->exists()) {
            return;
        }

        $main = Safe::create([
            'code' => 'SF-MAIN-001',
            'name_ar' => 'الخزينة الرئيسية',
            'name_en' => 'Main Safe',
            'type' => 'main',
            'currency' => 'EGP',
            'safe_kind' => 'cash',
            'opening_balance' => 0,
            'current_balance' => 0,
            'is_active' => true,
            'allow_negative' => false,
        ]);
        Safe::create([
            'code' => 'SF-SUB-001',
            'name_ar' => 'درج الاستقبال',
            'name_en' => 'Reception Drawer',
            'type' => 'sub',
            'parent_id' => $main->id,
            'currency' => 'EGP',
            'safe_kind' => 'cash',
            'opening_balance' => 0,
            'current_balance' => 0,
            'is_active' => true,
        ]);
        Safe::create([
            'code' => 'SF-SUB-002',
            'name_ar' => 'عهدة المبيعات',
            'name_en' => 'Sales Custody',
            'type' => 'sub',
            'parent_id' => $main->id,
            'currency' => 'EGP',
            'safe_kind' => 'custody',
            'opening_balance' => 0,
            'current_balance' => 0,
            'is_active' => true,
        ]);
    }

    private function role(string $slug, string $name, string $description, array $permissions): void
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $name, 'description' => $description]);
        $role->fill(['name' => $name, 'description' => $description])->save();
        foreach ($permissions as $permission) {
            RolePermission::firstOrCreate(['role_id' => $role->id, 'permission' => $permission]);
        }
    }
}
