'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { workOrderApi } from '@/lib/api'
import type { WorkOrder } from '@/lib/api'

export interface UseWorkOrderLiveOptions {
  /** Interval while tab is visible (ms). Default 3000 */
  pollIntervalMs?: number
  /** Interval while tab is hidden (ms). Default 12000 */
  pollIntervalHiddenMs?: number
  enabled?: boolean
}

/**
 * يعيد جلب أمر الشغل بشكل دوري لتحديث خطوات التنفيذ والبنود دون إعادة تحميل الصفحة.
 */
export function useWorkOrderLive(
  id: number | null,
  options: UseWorkOrderLiveOptions = {}
): {
  workOrder: WorkOrder | null
  loading: boolean
  error: string | null
  lastUpdatedAt: Date | null
  refresh: () => Promise<void>
} {
  const {
    pollIntervalMs = 1500,
    pollIntervalHiddenMs = 12000,
    enabled = true,
  } = options

  const [workOrder, setWorkOrder] = useState<WorkOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const mounted = useRef(true)

  const refresh = useCallback(async () => {
    if (!id || !Number.isFinite(id) || id < 1 || !enabled) return
    try {
      const res = await workOrderApi.get(id)
      if (!mounted.current) return
      if (res.success && res.data) {
        setWorkOrder((prev) => {
          const next = res.data as WorkOrder
          if (!prev) return next
          const a = stableExecutionFingerprint(prev)
          const b = stableExecutionFingerprint(next)
          if (a === b) return prev
          return next
        })
        setLastUpdatedAt(new Date())
        setError(null)
      } else {
        setError('تعذر تحميل أمر الشغل')
      }
    } catch {
      if (mounted.current) {
        setError('تعذر تحميل أمر الشغل')
      }
    }
  }, [id, enabled])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Initial load
  useEffect(() => {
    if (!enabled || !id || !Number.isFinite(id) || id < 1) {
      setLoading(false)
      if (!id || !Number.isFinite(id) || id < 1) {
        setError('معرّف غير صالح')
      }
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    workOrderApi
      .get(id)
      .then((res) => {
        if (cancelled || !mounted.current) return
        if (res.success && res.data) {
          setWorkOrder(res.data)
          setLastUpdatedAt(new Date())
          setError(null)
        } else {
          setError('تعذر تحميل أمر الشغل')
        }
      })
      .catch(() => {
        if (!cancelled && mounted.current) setError('تعذر تحميل أمر الشغل')
      })
      .finally(() => {
        if (!cancelled && mounted.current) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, enabled])

  // Polling
  useEffect(() => {
    if (!enabled || !id || !Number.isFinite(id) || id < 1 || loading) return

    let timer: ReturnType<typeof setInterval> | null = null

    const tick = () => {
      void refresh()
    }

    const schedule = () => {
      if (timer) clearInterval(timer)
      const ms =
        typeof document !== 'undefined' && document.visibilityState === 'hidden'
          ? pollIntervalHiddenMs
          : pollIntervalMs
      timer = setInterval(tick, ms)
    }

    schedule()

    const onVisibility = () => {
      schedule()
      if (document.visibilityState === 'visible') {
        void refresh()
      }
    }

    const onFocus = () => {
      void refresh()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)

    return () => {
      if (timer) clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
    }
  }, [id, enabled, loading, pollIntervalMs, pollIntervalHiddenMs, refresh])

  return { workOrder, loading, error, lastUpdatedAt, refresh }
}

/** Reduce unnecessary re-renders when nothing execution-related changed */
function stableExecutionFingerprint(wo: WorkOrder): string {
  const items = Array.isArray(wo.work_order_items) ? wo.work_order_items : []
  const itemBits = items.map((it) => {
    const ps = it.process_steps
    const psStr =
      typeof ps === 'string' ? ps : JSON.stringify(ps ?? [])
    const u = it.updated_at ?? ''
    return `${it.id}:${it.item_status}:${it.sort_order ?? 0}:${psStr}:${u}`
  })
  return JSON.stringify({
    ex: wo.execution_status,
    sp: wo.steps_progress,
    ua: wo.updated_at,
    items: itemBits,
  })
}
