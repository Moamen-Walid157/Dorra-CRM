<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PriceListData extends Model
{
    use HasFactory;

    protected $table = 'price_list_data';

    protected $fillable = ['price_list_id', 'category', 'data'];

    protected $casts = ['data' => 'array'];

    public function priceList(): BelongsTo
    {
        return $this->belongsTo(PriceList::class, 'price_list_id');
    }
}
