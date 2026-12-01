<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SharsharaPricing extends Model
{
    use HasFactory;

    protected $table = 'sharshara_pricing';

    protected $fillable = [
        'type',
        'book_count',
        'size',
        'quantity_from',
        'quantity_to',
        'price',
    ];

    protected $casts = [
        'quantity_from' => 'decimal:2',
        'quantity_to' => 'decimal:2',
        'price' => 'decimal:2',
    ];

    /** النوع ثابت: 22 تذاكر، 23 ايصالات، 25 فواتير، 26 أوامر شغل، 24 روشتات */
    public static function typeLabels(): array
    {
        return [
            '22' => 'تذاكر',
            '23' => 'ايصالات',
            '25' => 'فواتير',
            '26' => 'أوامر شغل',
            '24' => 'روشتات',
        ];
    }
}
