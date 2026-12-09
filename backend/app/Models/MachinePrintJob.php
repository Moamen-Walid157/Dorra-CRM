<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MachinePrintJob extends Model
{
    protected $table = 'machine_print_jobs';

    public const STATUS_SUBMITTED = 'submitted';

    public const STATUS_RIPPING = 'ripping';

    public const STATUS_PRINTING = 'printing';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_ABORTED = 'aborted';

    public const STATUS_FAILED = 'failed';

    protected $fillable = [
        'work_order_id',
        'machine_id',
        'submitted_by',
        'dfe_job_id',
        'job_name',
        'original_filename',
        'copies',
        'faces',
        'colors',
        'submit_mode',
        'status',
        'estimated_impressions',
        'impressions',
        'sheets',
        'ink_impressions',
        'asset_unc',
        'jdf_unc',
        'audit_xml',
        'printed_at',
        'completed_at',
    ];

    protected $casts = [
        'copies' => 'integer',
        'estimated_impressions' => 'integer',
        'impressions' => 'integer',
        'sheets' => 'integer',
        'ink_impressions' => 'array',
        'printed_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class);
    }

    public function machine(): BelongsTo
    {
        return $this->belongsTo(Machine::class);
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }
}
