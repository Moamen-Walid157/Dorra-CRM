<?php

namespace App\Exceptions;

use RuntimeException;

class InsufficientStockException extends RuntimeException
{
    public static ?self $last = null;

    public function __construct(
        public readonly string $itemName,
        public readonly int $available,
        public readonly int $required,
        public readonly array $shortages = [],
    ) {
        parent::__construct("المخزون غير كافٍ: {$itemName}. المتاح {$available}، المطلوب {$required}.");
        self::$last = $this;
    }
}
