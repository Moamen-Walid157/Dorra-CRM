<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MachinePrintJob extends Model
{
    protected $table = 'machine_print_jobs';

    public const STATUS_QUEUED = 'queued';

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
        'machine_counter_before',
        'machine_counter_after',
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
        'machine_counter_before' => 'integer',
        'machine_counter_after' => 'integer',
        'sheets' => 'integer',
        'ink_impressions' => 'array',
        'printed_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    /** Consumed clicks from press meter: after − before (when both known). */
    public function meterDelta(): ?int
    {
        if ($this->machine_counter_before === null || $this->machine_counter_after === null) {
            return null;
        }
        $delta = (int) $this->machine_counter_after - (int) $this->machine_counter_before;

        return $delta >= 0 ? $delta : null;
    }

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
