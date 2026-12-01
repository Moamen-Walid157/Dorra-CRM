<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryStandResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $cells = $this->whenLoaded('cells');

        $total = is_iterable($cells) ? count($cells) : (int) ($this->rows * $this->columns);
        $reserved = is_iterable($cells) ? collect($cells)->where('status', 'reserved')->count() : 0;
        $free = $total - $reserved;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'type' => $this->type,
            'machine_name' => $this->machine_name,
            'rows' => (int) $this->rows,
            'columns' => (int) $this->columns,
            'cells' => collect($cells ?? [])->map(fn ($c) => [
                'id' => $c->id,
                'stand_id' => $c->stand_id,
                'row_label' => $c->row_label,
                'col_label' => $c->col_label,
                'status' => $c->status,
                'reserved_for' => $c->reserved_for,
                'work_order_id' => $c->work_order_id,
                'work_order_item_ref' => $c->work_order_item_ref,
                'client_name' => $c->client_name,
                'reserved_at' => $c->reserved_at ? $c->reserved_at->toISOString() : null,
            ])->values(),
            'stats' => [
                'total' => $total,
                'free' => $free,
                'reserved' => $reserved,
            ],
        ];
    }
}

