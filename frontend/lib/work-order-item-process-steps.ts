import type { ProcessStep } from '@/lib/api'

/**
 * work_order_items.process_steps may be a JSON string, a single object, or array.
 * Steps may use `title` instead of `name`. Always returns a plain array safe for .map().
 */
export function normalizeWorkOrderItemProcessSteps(raw: unknown): ProcessStep[] {
  const result: ProcessStep[] = []
  try {
    let list: unknown[] = []
    if (raw == null) return result

    if (typeof raw === 'string') {
      const t = raw.trim()
      if (!t) return result
      const parsed: unknown = JSON.parse(t)
      if (Array.isArray(parsed)) list = parsed.slice()
      else if (parsed !== null && typeof parsed === 'object') list = [parsed]
    } else if (Array.isArray(raw)) {
      list = raw.slice()
    } else if (typeof raw === 'object') {
      list = [raw]
    } else {
      return result
    }

    for (let idx = 0; idx < list.length; idx++) {
      const step = list[idx]
      if (typeof step === 'string') {
        result.push({
          id: `s-${idx}`,
          name: step,
          order: idx,
          status: 'pending',
          completed_at: null,
          completed_by: null,
        })
        continue
      }
      if (step === null || typeof step !== 'object') continue
      const s = step as Record<string, unknown>
      const id = String(s.id ?? `s-${idx}`)
      const name = String(s.name ?? s.title ?? id)
      const st = s.status
      const status: ProcessStep['status'] =
        st === 'completed' || st === 'available' || st === 'pending' ? st : 'pending'
      result.push({
        id,
        name,
        order: typeof s.order === 'number' && Number.isFinite(s.order) ? s.order : idx,
        status,
        completed_at: typeof s.completed_at === 'string' ? s.completed_at : null,
        completed_by: typeof s.completed_by === 'string' ? s.completed_by : null,
      })
    }
  } catch {
    // invalid JSON or unexpected shape
  }
  return result
}
