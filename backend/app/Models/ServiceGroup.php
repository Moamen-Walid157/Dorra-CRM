<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ServiceGroup extends Model
{
    protected $fillable = ['name', 'value', 'sort_order'];

    public function services(): HasMany
    {
        return $this->hasMany(Service::class, 'service_group_id')->orderBy('sort_order')->orderBy('name');
    }
}
