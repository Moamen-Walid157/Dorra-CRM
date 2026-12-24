const LOCAL_AGENT_URL = "http://127.0.0.1:17891"

export type StagedPdfFile = {
  token: string
  name: string
  size: number
}

export function stagedPdfUrl(token: string): string {
  const host = typeof window !== "undefined" ? window.location.hostname : "127.0.0.1"
  const protocol = typeof window !== "undefined" ? window.location.protocol : "http:"
  return `${protocol}//${host}:8000/api/work-orders/pdf-staging/${encodeURIComponent(token)}`
}

export function stagedPdfHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {}
  const token = localStorage.getItem("auth_token")
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function agentSupportsFilePick(): Promise<boolean> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 1500)
  try {
    const response = await fetch(`${LOCAL_AGENT_URL}/health`, { signal: controller.signal })
    if (!response.ok) return false
    const payload = (await response.json()) as { file_pick?: boolean }
    return payload.file_pick === true
  } catch {
    return false
  } finally {
    window.clearTimeout(timeout)
  }
}

async function refreshLocalAgent(): Promise<void> {
  const token = localStorage.getItem("auth_token")
  if (!token) return
  const base = `${window.location.protocol}//${window.location.hostname}:8000/api`
  try {
    await fetch(`${base}/cashier-print/refresh-local-agent`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    })
  } catch {
    // The picker falls back to the browser if the local agent stays unavailable.
  }
}

async function agentNeedsRefresh(): Promise<boolean> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 1500)
  try {
    const response = await fetch(`${LOCAL_AGENT_URL}/health`, { signal: controller.signal })
    if (!response.ok) return true
    const payload = (await response.json()) as { file_pick?: boolean; agent_rev?: number }
    return payload.file_pick !== true || Number(payload.agent_rev ?? 0) < 2
  } catch {
    return true
  } finally {
    window.clearTimeout(timeout)
  }
}

async function ensureLocalFileAgent(): Promise<boolean> {
  if (await agentSupportsFilePick()) {
    if (await agentNeedsRefresh()) void refreshLocalAgent()
    return true
  }
  await refreshLocalAgent()
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    if (await agentSupportsFilePick()) return true
    await new Promise((resolve) => window.setTimeout(resolve, 400))
  }
  return false
}

export async function pickLocalPdfs(folder: boolean): Promise<StagedPdfFile[] | "fallback" | "cancelled"> {
  if (!(await ensureLocalFileAgent())) return "fallback"

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 30 * 60 * 1000)
  try {
    const response = await fetch(`${LOCAL_AGENT_URL}${folder ? "/pick-pdf-folder" : "/pick-pdfs"}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      signal: controller.signal,
    })
    const payload = (await response.json()) as {
      success?: boolean
      cancelled?: boolean
      message?: string
      files?: StagedPdfFile[] | StagedPdfFile
    }
    if (!response.ok || payload.success === false) {
      throw new Error(payload.message || "تعذر تجهيز ملفات PDF")
    }
    if (payload.cancelled) return "cancelled"
    const files = Array.isArray(payload.files) ? payload.files : payload.files ? [payload.files] : []
    return files.filter((file) => file?.token && file?.name)
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("انتهت مهلة تجهيز الملف")
    }
    throw error instanceof Error ? error : new Error("تعذر تجهيز ملفات PDF")
  } finally {
    window.clearTimeout(timeout)
  }
}
