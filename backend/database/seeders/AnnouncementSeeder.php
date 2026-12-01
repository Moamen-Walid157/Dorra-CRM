<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\PublicAnnouncement;
use App\Models\User;

class AnnouncementSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $admin = User::where('email', 'admin@example.com')->first();
        
        if (!$admin) {
            return;
        }

        // Create sample announcements
        PublicAnnouncement::create([
            'title' => 'مرحباً بكم في نظام دورا برنت',
            'content' => 'نرحب بجميع الموظفين في نظام إدارة دورا برنت الجديد. يمكنكم الآن الوصول إلى جميع الخدمات الإلكترونية بكل سهولة.',
            'type' => 'success',
            'is_active' => true,
            'created_by' => $admin->id,
        ]);

        PublicAnnouncement::create([
            'title' => 'تحديث النظام القادم',
            'content' => 'سيتم إجراء تحديث للنظام يوم الخميس القادم من الساعة 12 ظهراً حتى 2 ظهراً. قد يكون النظام غير متاح خلال هذه الفترة.',
            'type' => 'warning',
            'is_active' => true,
            'created_by' => $admin->id,
        ]);

        PublicAnnouncement::create([
            'title' => 'معلومة مهمة',
            'content' => 'يرجى من جميع الموظفين تحديث بياناتهم الشخصية في النظام لضمان دقة المعلومات.',
            'type' => 'info',
            'is_active' => true,
            'created_by' => $admin->id,
        ]);
    }
}

