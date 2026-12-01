<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaterialPricing extends Model
{
    use HasFactory;

    protected $table = 'material_pricing';

    protected $fillable = [
        'product_material_id',
        'size',
        'price',
    ];

    protected $casts = [
        'price' => 'decimal:2',
    ];

    public function productMaterial(): BelongsTo
    {
        return $this->belongsTo(ProductMaterial::class, 'product_material_id');
    }
}
