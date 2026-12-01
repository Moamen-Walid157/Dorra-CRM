<?php

namespace App\Exceptions;

use RuntimeException;

class InsufficientStockException extends RuntimeException
{
    public function __construct(
        public readonly string $itemName,
        public readonly int $available,
        public readonly int $required,
    ) {
        parent::__construct("المخزون غير كافٍ: {$itemName}. المتاح {$available}، المطلوب {$required}.");
    }
}
