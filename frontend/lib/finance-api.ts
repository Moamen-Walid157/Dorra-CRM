import { API_BASE_URL } from "@/lib/api"

export type FinanceResult<T> = {
  success: boolean
  data?: T
  message?: string
  error_code?: string
  errors?: Record<string, string[]>
}

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extra,
  }
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("auth_token")
    if (token) headers.Authorization = `Bearer ${token}`
  }
  return headers
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `fin-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function financeRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; idempotencyKey?: string } = {}
): Promise<FinanceResult<T>> {
  const headers = authHeaders(
    options.body !== undefined ? { "Content-Type": "application/json" } : undefined
  ) as Record<string, string>
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey
  const response = await fetch(`${API_BASE_URL}/finance${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.success === false) {
    return {
      success: false,
      message: payload.message || "تعذر تنفيذ العملية",
      error_code: payload.error_code,
      errors: payload.errors,
    }
  }
  return { success: true, data: payload.data as T, message: payload.message }
}

export async function financeDownload(path: string, filename: string) {
  const response = await fetch(`${API_BASE_URL}/finance${path}`, { headers: authHeaders() })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload.message || "تعذر التصدير")
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function formatMoney(value?: string | number | null, currency = "EGP") {
  const amount = Number(value || 0)
  try {
    return new Intl.NumberFormat("ar-EG", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

export function toast(message: string, type: "success" | "error" | "warning" = "success") {
  const show = (window as unknown as { showToast?: (m: string, t: string) => void }).showToast
  if (show) show(message, type)
}
