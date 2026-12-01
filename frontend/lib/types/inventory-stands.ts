export type StandType = 'main' | 'machine'
export type CellStatus = 'free' | 'reserved'
export type ReservedFor = 'final_product' | 'item' | null

export interface InventoryStandCell {
  id: number
  stand_id: number
  row_label: string
  col_label: string
  status: CellStatus
  reserved_for: ReservedFor
  work_order_id: number | null
  work_order_item_ref: string | null
  client_name: string | null
  reserved_at: string | null
}

export interface InventoryStand {
  id: number
  name: string
  type: StandType
  machine_name: string | null
  rows: number
  columns: number
  cells: InventoryStandCell[]
  stats: { total: number; free: number; reserved: number }
}

