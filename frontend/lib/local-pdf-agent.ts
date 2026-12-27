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

type AgentHealth = { supported: boolean; needsRefresh: boolean }

let agentState: "unknown" | "available" | "unavailable" = "unknown"
let preparePromise: Promise<boolean> | null = null
let lastPreparedAt = 0
let activePickers = 0

async function checkAgentHealth(timeoutMs = 1500): Promise<AgentHealth> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${LOCAL_AGENT_URL}/health`, { signal: controller.signal, cache: "no-store" })
    if (!response.ok) return { supported: false, needsRefresh: true }
    const payload = (await response.json()) as { file_pick?: boolean; agent_rev?: number }
    const supported = payload.file_pick === true
    return { supported, needsRefresh: !supported || Number(payload.agent_rev ?? 0) < 2 }
  } catch {
    return { supported: false, needsRefresh: true }
  } finally {
    window.clearTimeout(timeout)
  }
}

async function refreshLocalAgent(): Promise<void> {
  const token = localStorage.getItem("auth_token")
  if (!token) return
  const base = `${window.location.protocol}//${window.location.hostname}:8000/api`
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 10000)
  try {
    await fetch(`${base}/cashier-print/refresh-local-agent`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: controller.signal,
    })
  } catch {
    // The picker falls back to the browser if the local agent stays unavailable.
  } finally {
    window.clearTimeout(timeout)
  }
}

async function ensureLocalFileAgent(): Promise<boolean> {
  const health = await checkAgentHealth()
  if (health.supported) {
    if (health.needsRefresh) void refreshLocalAgent()
    return true
  }
  await refreshLocalAgent()
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    if ((await checkAgentHealth()).supported) return true
    await new Promise((resolve) => window.setTimeout(resolve, 400))
  }
  return false
}

/** Prepare the local agent before the user clicks an upload button. */
export function prepareLocalPdfAgent(): Promise<boolean> {
  if (preparePromise) return preparePromise
  lastPreparedAt = Date.now()
  preparePromise = ensureLocalFileAgent()
    .then((supported) => {
      agentState = supported ? "available" : "unavailable"
      return supported
    })
    .finally(() => {
      preparePromise = null
      lastPreparedAt = Date.now()
    })
  return preparePromise
}

/** Keep the cached availability current while the work-order form is open. */
export function watchLocalPdfAgent(): () => void {
  let stopped = false
  void prepareLocalPdfAgent()

  const refresh = async () => {
    if (stopped || preparePromise || activePickers > 0 || document.visibilityState === "hidden") return
    const health = await checkAgentHealth()
    if (stopped || preparePromise || activePickers > 0) return
    if (health.supported) {
      agentState = "available"
    } else if (agentState === "unavailable" && Date.now() - lastPreparedAt > 60000) {
      void prepareLocalPdfAgent()
    }
  }

  const timer = window.setInterval(() => void refresh(), 15000)
  window.addEventListener("focus", refresh)
  return () => {
    stopped = true
    window.clearInterval(timer)
    window.removeEventListener("focus", refresh)
  }
}

/** True when the browser picker should open synchronously during the click. */
export function shouldUseBrowserPdfPicker(): boolean {
  if (agentState !== "unavailable") return false
  if (!preparePromise && Date.now() - lastPreparedAt > 30000) void prepareLocalPdfAgent()
  return true
}

export async function pickLocalPdfs(folder: boolean): Promise<StagedPdfFile[] | "fallback" | "cancelled"> {
  activePickers++
  try {
    return await pickLocalPdfsInternal(folder)
  } finally {
    activePickers--
  }
}

async function pickLocalPdfsInternal(folder: boolean): Promise<StagedPdfFile[] | "fallback" | "cancelled"> {
  if (agentState !== "available") {
    if (agentState === "unavailable") return "fallback"
    const health = await checkAgentHealth(700)
    if (!health.supported) {
      void prepareLocalPdfAgent()
      return "fallback"
    }
    agentState = "available"
  }

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 30 * 60 * 1000)
  try {
    let response: Response
    try {
      response = await fetch(`${LOCAL_AGENT_URL}${folder ? "/pick-pdf-folder" : "/pick-pdfs"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: controller.signal,
      })
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw error
      agentState = "unavailable"
      void prepareLocalPdfAgent()
      return "fallback"
    }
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
