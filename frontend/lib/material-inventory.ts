import { apiClient } from "@/lib/api"

export interface MaterialStockRow {
  key: string
  id: number | null
  product_material_id: number
  product_size_id: number
  client_id: number
  material_name: string
  material_type: string | null
  weight_grams: number | null
  material_label: string
  size_name: string
  unit: string
  quantity: number
  min_alert_quantity: number
  is_low_stock: boolean
}

export interface MaterialStockCatalog {
  rows: MaterialStockRow[]
  permissions: { add: boolean; edit: boolean }
  legacy_count: number
}

export interface MaterialStockMovement {
  id: number
  label: string
  type: string
  quantity: number
  quantity_before: number
  quantity_after: number
  work_order_id: number | null
  invoice_number: string | null
  user_name: string | null
  reason: string
  created_at: string
}

export interface LegacyStockRow {
  legacy_type: "company_sheet" | "client_inventory"
  legacy_id: number
  name: string
  size_name: string
  product_size_id: number | null
  client_id: number
  client_name: string | null
  quantity: number
  unit: string
}

export type StockAction = "add" | "remove" | "set" | "alert"

export const MATERIAL_STOCK_CHANGED = "dorra-material-stock-changed"

export function materialStockName(row: Pick<MaterialStockRow, "material_name" | "weight_grams">): string {
  return row.weight_grams != null ? `${row.material_name} - ${row.weight_grams} جرام` : row.material_name
}

export function materialStockError(res: { message?: string; errors?: unknown }): string {
  const errors = res.errors
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0]
      if (typeof value === "string") return value
    }
  }
  return res.message || "تعذر تنفيذ العملية، حاول مرة أخرى"
}

export const materialInventoryApi = {
  catalog: (clientId = 0) =>
    apiClient.get<MaterialStockCatalog>(`/material-stocks?client_id=${clientId}`),

  change: async (data: {
    product_material_id: number
    product_size_id: number
    client_id: number
    action: StockAction
    quantity: number
    expected_quantity?: number
    reason?: string
  }) => {
    const res = await apiClient.post<unknown>("/material-stocks/change", data)
    if (res.success && typeof window !== "undefined") {
      window.dispatchEvent(new Event(MATERIAL_STOCK_CHANGED))
    }
    return res
  },

  movements: (clientId = 0, stockId?: number | null) =>
    apiClient.get<MaterialStockMovement[]>(
      `/material-stocks/movements?client_id=${clientId}${stockId ? `&stock_id=${stockId}` : ""}`
    ),

  legacy: () => apiClient.get<LegacyStockRow[]>("/material-stocks/legacy"),

  resolveLegacy: async (data: {
    legacy_type: LegacyStockRow["legacy_type"]
    legacy_id: number
    action: "transfer" | "archive"
    product_material_id?: number
    product_size_id?: number
  }) => {
    const res = await apiClient.post<unknown>("/material-stocks/legacy", data)
    if (res.success && typeof window !== "undefined") {
      window.dispatchEvent(new Event(MATERIAL_STOCK_CHANGED))
    }
    return res
  },
}

export interface StockSection {
  parts?: Array<{ descriptionLines?: Array<{ label: string; value: string }> }>
}

export interface StockRequirement {
  key: string
  product_material_id: number
  product_size_id: number
  client_id: number
  quantity: number
}

export function stockRequirements(
  sections: StockSection[],
  clientId: number,
  allFromClient = false
): StockRequirement[] {
  const merged = new Map<string, StockRequirement>()
  for (const section of sections) {
    for (const part of section.parts ?? []) {
      const lines: Record<string, string> = {}
      for (const line of part.descriptionLines ?? []) {
        lines[line.label] = String(line.value ?? "").trim()
      }
      const materialId = Number(lines.stock_material_id || 0)
      const raw = Number(lines.stock_quantity || 0)
      const quantity = Number.isFinite(raw) ? Math.ceil(raw) : 0
      if (materialId <= 0 || quantity <= 0) continue
      const sizeId = Number(lines.stock_size_id || 0)
      const owner = allFromClient || lines.stock_source === "client" ? clientId : 0
      const key = `${materialId}:${sizeId}:${owner}`
      const previous = merged.get(key)
      if (previous) previous.quantity += quantity
      else merged.set(key, {
        key,
        product_material_id: materialId,
        product_size_id: sizeId,
        client_id: owner,
        quantity,
      })
    }
  }
  return Array.from(merged.values())
}
