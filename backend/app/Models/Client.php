<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Client extends Model
{
    use HasFactory;

    /** تنبيهات أوامر الشغل عبر Telegram للعميل */
    public const TELEGRAM_NOTIFY_DETAILED = 'detailed';

    public const TELEGRAM_NOTIFY_START_END = 'start_end';

    public const TELEGRAM_NOTIFY_OFF = 'off';

    protected $fillable = [
        'code',
        'name',
        'email',
        'phone',
        'mobile',
        'telegram_chat_id',
        'telegram_notify_mode',
        'company',
        'address',
        'city',
        'country',
        'client_segment_id',
        'discount_percentage',
        'has_contract',
        'client_type',
        'commerce_type',
        'price_list',
        'price_list_items',
        'student_faculty_id',
        'classification',
        'degree',
        'how_know_us_id',
        'balance',
        'balance_credit_limit',
        'expire_balance_date',
        'credit_limit',
        'finance_credit',
        'seller',
    ];

    protected $casts = [
        'has_contract' => 'boolean',
        'discount_percentage' => 'decimal:2',
        'balance' => 'decimal:2',
        'balance_credit_limit' => 'decimal:2',
        'credit_limit' => 'decimal:2',
        'finance_credit' => 'decimal:2',
        'expire_balance_date' => 'date',
        'price_list_items' => 'array',
    ];

    /**
     * Whether automated work-order Telegram messages should be sent for this lifecycle stage.
     *
     * Stages used by WorkOrderTelegramNotifier: started, in_progress, completed, delivered.
     */
    public function shouldReceiveTelegramWorkOrderStage(string $stage): bool
    {
        $mode = $this->telegram_notify_mode ?? self::TELEGRAM_NOTIFY_DETAILED;

        return match ($mode) {
            self::TELEGRAM_NOTIFY_OFF => false,
            // start_end: only started / completed (ready for pickup) / delivered — no per-item messages
            self::TELEGRAM_NOTIFY_START_END => ! str_starts_with($stage, 'item_'),
            default => true,
        };
    }

    /**
     * Keep has_contract in sync with press clients (legacy column).
     */
    protected static function booted(): void
    {
        static::saving(function (Client $client) {
            if ($client->isDirty('commerce_type') || $client->isDirty('client_type') || ! $client->exists) {
                $client->has_contract = ($client->commerce_type ?? 'individual') === 'press';
                if (! $client->client_type) {
                    $client->client_type = 'normal';
                }
            }
        });
    }

    public function getIsContractAttribute(): bool
    {
        return $this->is_press;
    }

    public function getIsSchoolAttribute(): bool
    {
        return false;
    }

    public function getIsNormalAttribute(): bool
    {
        return $this->is_individual;
    }

    public function getIsIndividualAttribute(): bool
    {
        return ($this->commerce_type ?? 'individual') !== 'press';
    }

    public function getIsPressAttribute(): bool
    {
        return ($this->commerce_type ?? 'individual') === 'press';
    }

    public function profileChangeLogs(): HasMany
    {
        return $this->hasMany(ClientProfileChangeLog::class);
    }

    public function clientSegment()
    {
        return $this->belongsTo(ClientSegment::class, 'client_segment_id');
    }

    public function studentFaculty()
    {
        return $this->belongsTo(StudentFaculty::class, 'student_faculty_id');
    }

    public function howKnowUs()
    {
        return $this->belongsTo(HowKnowUs::class, 'how_know_us_id');
    }

    /**
     * Get the contracts for the client.
     */
    public function contracts()
    {
        return $this->hasMany(Contract::class);
    }

    /**
     * Get the payments for the client.
     */
    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Get the balance activity logs for the client.
     */
    public function balanceLogs()
    {
        return $this->hasMany(ClientBalanceLog::class)->orderByDesc('created_at');
    }

    /**
     * Get the client's personal inventory items (for contract clients).
     */
    public function clientInventory(): HasMany
    {
        return $this->hasMany(ClientInventory::class);
    }
}

