<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PriceList extends Model
{
    use HasFactory;

    protected $table = 'price_lists';

    protected $fillable = ['title', 'type', 'items_overrides'];

    /** @var array<string, string> itemKey => price (قائمة الاسعار فقط - لا يؤثر على السعر الأساسي) */
    protected $casts = ['items_overrides' => 'array'];

    public function dataRows(): HasMany
    {
        return $this->hasMany(PriceListData::class, 'price_list_id');
    }
}
