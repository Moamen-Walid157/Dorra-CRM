<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceGroup;
use Illuminate\Database\Seeder;

class ServiceGroupsAndServicesSeeder extends Seeder
{
    public function run(): void
    {
        $groups = [
            ['name' => 'طباعة ID', 'value' => '28', 'services' => [
                ['name' => 'طباعة وجه واحد', 'value' => '1018'],
                ['name' => 'طباعة وجهين ', 'value' => '1019'],
            ]],
            ['name' => 'قص', 'value' => '30', 'services' => [
                ['name' => 'قص بالنزلة', 'value' => '1014'],
                ['name' => 'قص مفتوح ', 'value' => '1015'],
            ]],
            ['name' => 'ريجة ', 'value' => '32', 'services' => [
                ['name' => '2 ريجة', 'value' => '1027'],
                ['name' => '3 ريجة', 'value' => '1028'],
                ['name' => '4 ريجة', 'value' => '1029'],
                ['name' => 'ريجة 1', 'value' => '1026'],
            ]],
            ['name' => 'اوفست ', 'value' => '35', 'services' => [
                ['name' => 'اوفست ', 'value' => '1036'],
            ]],
            ['name' => 'فرق حساب', 'value' => '36', 'services' => [
                ['name' => 'فرق حساب بالزيادة', 'value' => '1044'],
            ]],
            ['name' => 'شبلونة دهبي ', 'value' => '37', 'services' => [
                ['name' => 'شبلونة كعب فقط', 'value' => '1040'],
                ['name' => 'شبلونة وجه واحد + كعب', 'value' => '1038'],
                ['name' => 'شبلونة وجه واحد بدون كعب ', 'value' => '1043'],
                ['name' => 'شبلونة وجهين بدون كعب ', 'value' => '1041'],
                ['name' => 'شبلونة وجهين+ كعب', 'value' => '1039'],
            ]],
            ['name' => 'تغليف حراري', 'value' => '39', 'services' => [
                ['name' => 'تغليف حراري a3', 'value' => '1045'],
                ['name' => 'تغليف حراري a4', 'value' => '1046'],
            ]],
            ['name' => 'تصميم', 'value' => '40', 'services' => []],
            ['name' => 'تكعيب', 'value' => '41', 'services' => []],
            ['name' => 'اوبر', 'value' => '42', 'services' => []],
            ['name' => 'علب كروت فاضية', 'value' => '43', 'services' => []],
            ['name' => 'خامة بدون طباعة ', 'value' => '44', 'services' => []],
            ['name' => 'جيب فولدر', 'value' => '45', 'services' => []],
            ['name' => 'خدمة مقدمة للعميل', 'value' => '46', 'services' => []],
            ['name' => 'فلاير a4', 'value' => '47', 'services' => []],
            ['name' => 'برشور a4 ', 'value' => '48', 'services' => []],
            ['name' => 'رول اب', 'value' => '49', 'services' => []],
            ['name' => 'خدمة شحن', 'value' => '50', 'services' => []],
            ['name' => 'البوم', 'value' => '51', 'services' => []],
            ['name' => 'رترو', 'value' => '52', 'services' => []],
            ['name' => 'كلاسيك', 'value' => '53', 'services' => []],
            ['name' => 'فريم ', 'value' => '55', 'services' => []],
            ['name' => 'العيسوي هارد كفر', 'value' => '56', 'services' => []],
            ['name' => 'طباعة ملابس ربع جاير - 200 جرام', 'value' => '57', 'services' => []],
            ['name' => 'طباعة ملابس ربع 70% - 200 جرام', 'value' => '58', 'services' => []],
            ['name' => 'طباعة ملابس ربع جاير 250', 'value' => '59', 'services' => []],
            ['name' => 'طباعة ملابس ربع 70% 250', 'value' => '60', 'services' => []],
            ['name' => 'طباعة ملابس 130جرام جاير ', 'value' => '61', 'services' => []],
            ['name' => 'طباعة ملابس 130 جرام 70%', 'value' => '62', 'services' => []],
            ['name' => 'بلاطة', 'value' => '63', 'services' => []],
            ['name' => 'طباعة ملابس 200جرام جاير ', 'value' => '64', 'services' => []],
            ['name' => 'تعبئة', 'value' => '65', 'services' => []],
            ['name' => 'طباعة خارجية', 'value' => '66', 'services' => []],
            ['name' => 'طباعة صورة 200 جرام بدون سلوفان', 'value' => '67', 'services' => []],
            ['name' => 'طباعة صورة بسلوفان 200 جرام', 'value' => '68', 'services' => []],
            ['name' => 'طباعة صورة بدون بسلوفان 250 ', 'value' => '69', 'services' => []],
            ['name' => 'طباعة صورة بسلوفان 250 جرام', 'value' => '70', 'services' => []],
            ['name' => 'طباعة استيكر ', 'value' => '71', 'services' => []],
            ['name' => 'استيكر تشريح سادة', 'value' => '72', 'services' => []],
            ['name' => 'استيكر تشريح', 'value' => '73', 'services' => []],
            ['name' => 'طباعة الوان kyocera', 'value' => '74', 'services' => []],
            ['name' => '90 جرام', 'value' => '75', 'services' => []],
            ['name' => 'ضريبة', 'value' => '76', 'services' => []],
            ['name' => 'طباعة صور 150جرام جاير', 'value' => '77', 'services' => []],
            ['name' => 'طباعة 200جرام ', 'value' => '78', 'services' => []],
            ['name' => 'طباعة 250 جرام ', 'value' => '79', 'services' => []],
        ];

        foreach ($groups as $i => $g) {
            $group = ServiceGroup::firstOrCreate(
                ['value' => $g['value']],
                ['name' => $g['name'], 'sort_order' => $i]
            );
            foreach ($g['services'] ?? [] as $j => $s) {
                Service::firstOrCreate(
                    ['service_group_id' => $group->id, 'value' => $s['value']],
                    ['name' => $s['name'], 'sort_order' => $j]
                );
            }
        }
    }
}
