<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/** @property int $client_id 0 = company store, else client id */

class StoreContent extends Model
{
    use HasFactory;

    protected $table = 'store_contents';

    protected $fillable = [
        'store_type',
        'client_id',
        'farkh_type',
        'product_size_id',
        'quantity',
        'min_alert_quantity',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'min_alert_quantity' => 'integer',
    ];

    protected $appends = ['is_low_stock'];

    public function getIsLowStockAttribute(): bool
    {
        return (int) $this->quantity <= (int) ($this->min_alert_quantity ?? 0);
    }

    public function productSize()
    {
        return $this->belongsTo(ProductSize::class, 'product_size_id');
    }

    public function client()
    {
        return $this->belongsTo(Client::class, 'client_id');
    }
}
