<?php

namespace Database\Seeders;

use App\Models\TelegramSetting;
use Illuminate\Database\Seeder;

class TelegramSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $features = [
            [
                'key'         => 'balance_check',
                'enabled'     => true,
                'description' => 'يتيح للعميل الاستعلام عن رصيده المتبقي عبر البوت',
            ],
            [
                'key'         => 'payment_history',
                'enabled'     => true,
                'description' => 'يتيح للعميل عرض آخر عمليات الدفع والخصم من رصيده',
            ],
            [
                'key'         => 'work_order_check',
                'enabled'     => true,
                'description' => 'يتيح للعميل الاستعلام عن حالة طلب بإدخال رقم الأمر',
            ],
            [
                'key'         => 'offers',
                'enabled'     => true,
                'description' => 'يعرض للعميل العروض والخصومات المتاحة حالياً',
            ],
            [
                'key'         => 'products_list',
                'enabled'     => true,
                'description' => 'يعرض للعميل قائمة المنتجات المتاحة مع وصفها',
            ],
        ];

        foreach ($features as $feature) {
            TelegramSetting::updateOrCreate(
                ['key' => $feature['key']],
                $feature
            );
        }
    }
}
