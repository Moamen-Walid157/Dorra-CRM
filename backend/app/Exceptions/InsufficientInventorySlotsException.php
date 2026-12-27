<?php

namespace App\Exceptions;

class InsufficientInventorySlotsException extends InsufficientStockException
{
    public function __construct(string $label)
    {
        parent::__construct($label, 0, 1, [[
            'item' => $label,
            'available' => 0,
            'required' => 1,
            'kind' => 'slot',
        ]]);
    }
}
