export interface StockShortage {
  item: string
  available: number
  required: number
  kind?: "slot"
}

export interface StockConfirmation {
  id: number
  shortages: StockShortage[]
  resolve: (confirmed: boolean) => void
}

let queue: StockConfirmation[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function subscribeStockConfirmation(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function currentStockConfirmation(): StockConfirmation | null {
  return queue[0] ?? null
}

export function confirmInsufficientStock(shortages: StockShortage[]): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false)
  return new Promise((resolve) => {
    queue = [...queue, { id: nextId++, shortages, resolve }]
    emit()
  })
}

export function resolveStockConfirmation(id: number, confirmed: boolean) {
  const current = queue.find((q) => q.id === id)
  if (!current) return
  queue = queue.filter((q) => q.id !== id)
  emit()
  current.resolve(confirmed)
}

export function isWorkOrderEndpoint(endpoint: string): boolean {
  return /^\/?work-orders(?:\/|\?|$)/.test(endpoint)
}

export function shortagesFromResponse(data: any): StockShortage[] | null {
  if (!data || data.success !== false || data.error_code !== "insufficient_stock") return null
  if (Array.isArray(data.shortages) && data.shortages.length > 0) return data.shortages
  return [{
    item: typeof data.item === "string" ? data.item : "خامة",
    available: Number(data.available ?? 0),
    required: Number(data.required ?? 0),
  }]
}

export function withStockOverride(endpoint: string, shortages: StockShortage[] = []): string {
  const flag = shortages.some((s) => s.kind === "slot")
    ? "allow_missing_inventory_slots=1"
    : "allow_insufficient_stock=1"
  return `${endpoint}${endpoint.includes("?") ? "&" : "?"}${flag}`
}
