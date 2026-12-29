import type { MachineQueueItem } from '@/lib/api'

export type CircleState = 'done' | 'running' | 'ready' | 'not_reached'
export type BoardStatus = 'not_started' | 'in_progress' | 'overdue' | 'completed'

export interface TrackingStage {
  item_id: number
  label: string
  state: CircleState
  item_status: MachineQueueItem['item_status']
  pipeline_stage: number | null
  sort_order: number
  machine_name: string | null
  machine_color: string | null
  detail: MachineQueueItem
}

export interface TrackingPart {
  key: string
  part_index: number | null
  label: string | null
  stages: TrackingStage[]
}

export interface TrackingProduct {
  key: string
  product_id: number | null
  name: string
  quantity: number
  file_label: string | null
  parts: TrackingPart[]
  assembly: TrackingStage[]
  quality: TrackingStage[]
}

export interface TrackingOrderSummary {
  id: number
  invoice_number: string | null
  barcode_value: string | null
  client_name: string
  delivery_date: string | null
  status: string
  execution_status: string
  execution_started_at: string | null
  created_at: string | null
  has_pdf: boolean
  board_status: BoardStatus
  stages_total: number
  stages_done: number
  progress_pct: number
}

export interface TrackingOrderTree extends TrackingOrderSummary {
  products: TrackingProduct[]
  delivery: TrackingStage | null
  delivered_at: string | null
  updated_at: string
}

export interface TrackingBoardList {
  items: TrackingOrderSummary[]
  trees?: TrackingOrderTree[]
  pagination: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export const CIRCLE_LABELS: Record<CircleState, string> = {
  done: 'خلصت',
  running: 'جاري التنفيذ',
  ready: 'جاهزة ومستنية',
  not_reached: 'لسه ما جاش دورها',
}

export const BOARD_STATUS_LABELS: Record<BoardStatus, string> = {
  not_started: 'لم يبدأ',
  in_progress: 'جاري',
  overdue: 'متأخر',
  completed: 'مكتمل',
}
