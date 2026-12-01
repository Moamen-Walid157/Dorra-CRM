'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ar } from 'date-fns/locale'
import { workOrderApi } from '@/lib/api'
import type { WorkOrder } from '@/lib/api'
import { cn } from '@/lib/utils'
import { computeWorkOrderStepsProgress } from './WorkOrderLiveProcessMap'
import { usePageAuth } from '@/hooks/use-page-auth'
import { AccessDenied } from '@/components/ui/access-denied'

type WorkOrderCardStatus = 'not_started' | 'in_progress' | 'overdue' | 'completed'

function getWorkOrderCardStatus(order: WorkOrder, now: Date): WorkOrderCardStatus {
  const execStatus = order.execution_status
  const orderStatus = order.status

  if (execStatus === 'completed' || orderStatus === 'completed') {
    return 'completed'
  }

  if (!execStatus || execStatus === 'not_started') {
    return 'not_started'
  }

  if (execStatus === 'in_progress') {
    const startedAt = order.execution_started_at ? new Date(order.execution_started_at) : null

    if (startedAt) {
      const minutesElapsed = (now.getTime() - startedAt.getTime()) / 1000 / 60
      if (minutesElapsed >= 60) {
        return 'overdue'
      }
    }
    return 'in_progress'
  }

  return 'not_started'
}

const STATUS_SORT_ORDER: Record<WorkOrderCardStatus, number> = {
  overdue: 0,
  in_progress: 1,
  not_started: 2,
  completed: 3,
}

function sortKeyStartedOrCreated(wo: WorkOrder): number {
  const s = wo.execution_started_at
  if (s) {
    const t = new Date(s).getTime()
    if (!Number.isNaN(t)) return t
  }
  const c = wo.created_at ? new Date(wo.created_at).getTime() : 0
  return Number.isNaN(c) ? 0 : c
}

const statusStyles: Record<
  WorkOrderCardStatus,
  {
    border: string
    bg: string
    badge: string
    badgeText: string
    icon: React.ReactNode
  }
> = {
  not_started: {
    border: 'border-r-4 border-gray-800 dark:border-gray-200',
    bg: 'bg-gray-50 dark:bg-gray-900/30',
    badge: 'bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900',
    badgeText: 'لم يبدأ',
    icon: <Clock className="h-3 w-3" />,
  },
  in_progress: {
    border: 'border-r-4 border-yellow-500',
    bg: 'bg-yellow-50 dark:bg-yellow-900/20',
    badge: 'bg-yellow-500 text-white',
    badgeText: 'جارٍ التنفيذ',
    icon: <Loader2 className="h-3 w-3 animate-spin" />,
  },
  overdue: {
    border: 'border-r-4 border-red-600',
    bg: 'bg-red-50 dark:bg-red-900/20',
    badge: 'bg-red-600 text-white',
    badgeText: 'متأخر',
    icon: <AlertTriangle className="h-3 w-3" />,
  },
  completed: {
    border: 'border-r-4 border-green-600',
    bg: 'bg-green-50 dark:bg-green-900/20',
    badge: 'bg-green-600 text-white',
    badgeText: 'مكتمل',
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
}

export default function MachineScreensWorkOrdersPage() {
  const { isAdmin, hasPermission, ready } = usePageAuth()

  const [workOrderRows, setWorkOrderRows] = useState<WorkOrder[]>([])
  const [workOrdersLoading, setWorkOrdersLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [manualRefreshSpin, setManualRefreshSpin] = useState(false)

  const fetchWorkOrders = useCallback(async () => {
    try {
      const res = await workOrderApi.getAll({ per_page: 100, page: 1 })
      setWorkOrderRows(res.data?.items ?? [])
    } catch {
      setWorkOrderRows([])
    } finally {
      setLastUpdated(new Date())
    }
  }, [])

  useEffect(() => {
    setWorkOrdersLoading(true)
    void fetchWorkOrders().finally(() => setWorkOrdersLoading(false))
  }, [fetchWorkOrders])

  useEffect(() => {
    const interval = setInterval(() => {
      void fetchWorkOrders()
    }, 30_000)
    return () => clearInterval(interval)
  }, [fetchWorkOrders])

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(tick)
  }, [])

  const handleManualRefresh = () => {
    setManualRefreshSpin(true)
    const start = Date.now()
    setWorkOrdersLoading(true)
    void fetchWorkOrders()
      .catch(() => {})
      .finally(() => {
        setWorkOrdersLoading(false)
        const elapsed = Date.now() - start
        const rest = Math.max(0, 1000 - elapsed)
        window.setTimeout(() => setManualRefreshSpin(false), rest)
      })
  }

  function openLiveChart(id: number) {
    window.open(`/machine-screens/work-orders/${id}`, '_blank', 'noopener,noreferrer')
  }

  const sortedRows = React.useMemo(() => {
    const list = [...workOrderRows]
    list.sort((a, b) => {
      const sa = STATUS_SORT_ORDER[getWorkOrderCardStatus(a, now)]
      const sb = STATUS_SORT_ORDER[getWorkOrderCardStatus(b, now)]
      if (sa !== sb) return sa - sb
      return sortKeyStartedOrCreated(a) - sortKeyStartedOrCreated(b)
    })
    return list
  }, [workOrderRows, now])

  if (ready && !isAdmin && !hasPermission('screens.work_orders_tracking')) {
    return <AccessDenied message="ليس لديك صلاحية لعرض هذه الشاشة" />
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-slate-500">شاشات الماكينات</span>
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">أوامر الشغل</h1>
            {lastUpdated ? (
              <p className="text-[11px] text-slate-500" suppressHydrationWarning>
                آخر تحديث: {formatDistanceToNow(lastUpdated, { locale: ar, addSuffix: true })}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50"
            title="تحديث القائمة"
            aria-label="تحديث القائمة"
          >
            <RefreshCw
              className={cn('h-4 w-4', manualRefreshSpin && 'animate-spin')}
              aria-hidden
            />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
        <p className="mb-4 text-center text-xs text-slate-500 sm:text-sm">
          اضغط على بطاقة لفتح مسار الإنتاج المباشر في نافذة ملء الشاشة.
        </p>
        {workOrdersLoading && workOrderRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-500">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-600" aria-hidden />
            <p className="text-sm font-medium">جاري تحميل أوامر الشغل…</p>
          </div>
        ) : workOrderRows.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">لا توجد أوامر شغل لعرضها.</p>
        ) : (
          <div
            className="grid gap-3 sm:grid-cols-2"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}
          >
            {sortedRows.map((wo) => {
              const { pct, total, done } = computeWorkOrderStepsProgress(wo)
              const name =
                wo.client?.name?.trim() || wo.client?.company?.trim() || '—'
              const cardStatus = getWorkOrderCardStatus(wo, now)
              const style = statusStyles[cardStatus]
              return (
                <button
                  key={wo.id}
                  type="button"
                  onClick={() => openLiveChart(wo.id)}
                  className={cn(
                    'rounded-xl p-4 text-right shadow-sm transition hover:shadow-md',
                    'border border-slate-200/80',
                    style.border,
                    style.bg
                  )}
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="inline-flex flex-col items-start gap-0.5 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                      <span>{wo.invoice_number}</span>
                      {wo.barcode_value ? (
                        <span className="text-[10px] font-semibold text-slate-300">{wo.barcode_value}</span>
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                        style.badge
                      )}
                    >
                      {style.icon}
                      {style.badgeText}
                    </span>
                  </div>
                  <p className="mb-1 line-clamp-2 text-sm font-semibold text-slate-900">{name}</p>
                  <p className="mb-2 text-xs text-slate-500">
                    المراحل:{' '}
                    <strong className="text-slate-800">{total > 0 ? `${done} / ${total}` : '—'}</strong>
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100/90">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                    <span className="w-10 text-xs font-bold tabular-nums text-slate-700">
                      {total > 0 ? `${pct}%` : '—'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
