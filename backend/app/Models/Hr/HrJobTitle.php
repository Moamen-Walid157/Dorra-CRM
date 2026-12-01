<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrJobTitle extends Model
{
    use HasFactory;

    protected $table = 'hr_job_titles';

    protected $fillable = ['title_name', 'grade_level', 'description'];

    public function positions()
    {
        return $this->hasMany(HrEmployeePosition::class, 'job_title_id');
    }
}
