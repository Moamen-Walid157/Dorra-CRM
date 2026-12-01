/** Types for `/public/items/scan-*` and delivery-handoff — mirror backend JSON. */

export interface UnlockedNextItem {
  id: number
  item_name: string
  machine_slot_label: string | null
  machine_name?: string | null
  barcode_start?: string | null
  barcode_done?: string | null
  invoice_number?: string | null
}

export interface DeliveryHandoffPayload {
  /** @deprecated Legacy DH slip; new flow uses PD at مخزن التسليم only. */
  token?: string
  cell_label: string | null
  message: string
}

export interface ProcessStepRow {
  id: string
  title: string
  status: string
  material?: string
  size?: string
  colors?: string
  faces?: string
  print_types?: string[]
  printer_group?: string
  sheet_count?: number
  type?: string
  quantity?: number
}

export interface StepSpecDetailLine {
  label: string
  value: string
}

export interface StepSpecDetailPart {
  label: string
  notes: string | null
  quantity: number | null
  lines: StepSpecDetailLine[]
}

export interface StepSpecDetailsBlock {
  section_title: string
  parts: StepSpecDetailPart[]
}

export interface StepSpecDetails {
  blocks: StepSpecDetailsBlock[]
}

export interface ScanSuccess {
  success: true
  scanType: 'start' | 'done' | 'delivery'
  message: string
  item_id: number
  item_name: string
  item_status: string
  invoice_number: string | null
  machine_slot_label: string | null
  slot_released?: string | null
  unlocked_next?: UnlockedNextItem[]
  delivery_handoff?: DeliveryHandoffPayload
  reminder?: boolean
  process_steps?: ProcessStepRow[]
  current_step?: ProcessStepRow | null
  step_spec_details?: StepSpecDetails | null
}

export interface ScanFailure {
  success: false
  scanType?: 'start' | 'done' | 'delivery'
  message: string
  item_status?: string
}

export type ScanResult = ScanSuccess | ScanFailure

export function scanResultFromApiJson(
  data: Record<string, unknown>,
  scanType: 'start' | 'done' | 'delivery'
): ScanResult {
  if (data.success === true) {
    return { ...data, scanType, success: true } as ScanSuccess
  }
  const message =
    typeof data.message === 'string' && data.message.trim() !== ''
      ? data.message
      : 'فشل المسح'
  return {
    success: false,
    scanType,
    message,
    item_status: typeof data.item_status === 'string' ? data.item_status : undefined,
  }
}
