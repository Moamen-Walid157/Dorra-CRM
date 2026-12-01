/**
 * Shared helpers for browser fetch() → Laravel public scan routes
 * (no apiClient), with safe JSON parsing so HTML error pages never throw.
 */
import { getPublicFetchApiBase } from '@/lib/api'

export function parsePublicApiJson(raw: string): Record<string, unknown> | null {
  const t = raw.trim()
  if (!t) return null
  try {
    const v = JSON.parse(t) as unknown
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      return v as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

const JSON_HEADERS = {
  Accept: 'application/json',
} as const

export interface PublicScanPostResult {
  ok: boolean
  status: number
  json: Record<string, unknown> | null
  rawText: string
}

/** POST to `path` under public API base — `path` must start with `/` (may include query). */
export async function fetchPublicScanPost(path: string): Promise<PublicScanPostResult> {
  const base = getPublicFetchApiBase().replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  const res = await fetch(`${base}${p}`, { method: 'POST', headers: JSON_HEADERS })
  const rawText = await res.text()
  const json = parsePublicApiJson(rawText)
  return { ok: res.ok, status: res.status, json, rawText }
}
