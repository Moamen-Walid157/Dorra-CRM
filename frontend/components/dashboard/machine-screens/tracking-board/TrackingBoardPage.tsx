'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  ChevronDown,
  FileText,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react'
import { apiClient } from '@/lib/api'
import type { MachineQueueItem } from '@/lib/api'
import { cn } from '@/lib/utils'
import { usePageAuth } from '@/hooks/use-page-auth'
import { AccessDenied } from '@/components/ui/access-denied'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import MachineItemDetailPanel from '@/components/dashboard/machine-screens/MachineItemDetailSheet'
import { loadWorkOrderPreview } from './pdf-preview'
import {
  BOARD_STATUS_LABELS,
  CIRCLE_LABELS,
  type BoardStatus,
  type CircleState,
  type TrackingBoardList,
  type TrackingOrderSummary,
  type TrackingOrderTree,
  type TrackingPart,
  type TrackingProduct,
  type TrackingStage,
} from './types'

const LIST_REFRESH_MS = 15_000

const CIRCLE_CLASS: Record<CircleState, string> = {
  done: 'bg-emerald-500 border-emerald-600 text-white',
  running: 'bg-amber-400 border-amber-500 text-amber-950',
  ready: 'bg-red-500 border-red-600 text-white',
  not_reached: 'bg-slate-200 border-slate-300 text-slate-500',
}

const STATUS_CLASS: Record<BoardStatus, string> = {
  not_started: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-100 text-amber-800',
  overdue: 'bg-red-100 text-red-800',
  completed: 'bg-emerald-100 text-emerald-800',
}

const SHEET_STATUS_CLASS: Record<CircleState, string> = {
  done: 'bg-emerald-100 text-emerald-800',
  running: 'bg-amber-100 text-amber-800',
  ready: 'bg-red-100 text-red-800',
  not_reached: 'bg-slate-100 text-slate-600',
}

function parseOpenIds(raw: string | null): number[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isInteger(id) && id > 0)
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('ar-EG')
}

const LANE_GRID = 'grid grid-cols-1 gap-3 md:grid-cols-[15.5rem_minmax(0,1fr)] md:items-center md:gap-4'

function StageLane({
  stages,
  onOpen,
  hideStageLabels = false,
}: {
  stages: TrackingStage[]
  onOpen: (stage: TrackingStage, stageNumber: number) => void
  hideStageLabels?: boolean
}) {
  if (stages.length === 0) return null

  return (
    <div className="flex min-w-0 items-start overflow-x-auto py-1">
      {stages.map((stage, index) => (
        <React.Fragment key={`${stage.item_id}-${stage.label}`}>
          {index > 0 ? (
            <div
              className={cn(
                'mt-[1.15rem] h-0.5 w-5 shrink-0 sm:w-7',
                stages[index - 1].state === 'done' ? 'bg-emerald-400' : 'bg-slate-200'
              )}
            />
          ) : null}
          <button
            type="button"
            onClick={() => onOpen(stage, index + 1)}
            className="flex w-[5.4rem] shrink-0 flex-col items-center gap-1.5 text-center"
            title={`${stage.label} — ${CIRCLE_LABELS[stage.state]}`}
            aria-label={`${stage.label} — ${CIRCLE_LABELS[stage.state]}`}
          >
            <span
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm',
                CIRCLE_CLASS[stage.state]
              )}
            >
              {index + 1}
            </span>
            {!hideStageLabels ? (
              <span className="line-clamp-2 text-[11px] leading-tight text-slate-600">{stage.label}</span>
            ) : null}
          </button>
        </React.Fragment>
      ))}
    </div>
  )
}

function StageTrack({
  stages,
  onOpen,
  hideStageLabels = false,
}: {
  stages: TrackingStage[]
  onOpen: (stage: TrackingStage, stageNumber: number) => void
  hideStageLabels?: boolean
}) {
  if (stages.length === 0) return null
  return (
    <div className="min-w-0">
      <div className="inline-flex max-w-full rounded-xl bg-slate-50 px-3 py-1.5">
        <StageLane stages={stages} onOpen={onOpen} hideStageLabels={hideStageLabels} />
      </div>
    </div>
  )
}

function ProductPreview({ orderId, hasPdf }: { orderId: number; hasPdf: boolean }) {
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = boxRef.current
    if (!node || !hasPdf) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '120px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasPdf])

  useEffect(() => {
    if (!hasPdf || !visible) {
      return
    }
    let cancelled = false
    void loadWorkOrderPreview(orderId).then((url) => {
      if (!cancelled) setSrc(url)
    })
    return () => {
      cancelled = true
    }
  }, [orderId, hasPdf, visible])

  return (
    <div
      ref={boxRef}
      className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <FileText className="h-6 w-6 text-slate-400" />
      )}
    </div>
  )
}

function ProductBlock({
  product,
  orderId,
  hasPdf,
  onOpen,
}: {
  product: TrackingProduct
  orderId: number
  hasPdf: boolean
  onOpen: (stage: TrackingStage, stageNumber: number) => void
}) {
  const singleLane = product.parts.length === 1 && !product.parts[0]?.label
  const extraLanes = [
    ...(!singleLane
      ? product.parts.map((part: TrackingPart) => ({
          key: part.key,
          label: part.label || 'جزء',
          stages: part.stages,
        }))
      : []),
    ...(product.assembly.length > 0 ? [{ key: 'assembly', label: 'التجميع', stages: product.assembly }] : []),
    ...(product.quality.length > 0 ? [{ key: 'quality', label: 'رقابة الجودة', stages: product.quality }] : []),
  ]

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className={LANE_GRID}>
        <div className="flex min-w-0 items-center gap-3">
          <ProductPreview orderId={orderId} hasPdf={hasPdf} />
          <div className="min-w-0">
            <div className="break-words font-bold leading-snug text-slate-900" title={product.name}>{product.name}</div>
            {product.file_label && product.file_label !== product.name ? (
              <div className="mt-0.5 truncate text-xs text-slate-500">{product.file_label}</div>
            ) : null}
            <div className="mt-1 text-xs text-slate-500">الكمية: {product.quantity}</div>
          </div>
        </div>
        {singleLane ? (
          <StageTrack stages={product.parts[0]?.stages ?? []} onOpen={onOpen} />
        ) : (
          <div className="hidden md:block" />
        )}
      </div>
      {extraLanes.length > 0 ? (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          {extraLanes.map((lane) => (
            <div key={lane.key} className={LANE_GRID}>
              <div className="text-sm font-semibold text-slate-700">{lane.label}</div>
              <StageTrack stages={lane.stages} onOpen={onOpen} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default function TrackingBoardPage() {
  const { isAdmin, hasPermission, ready } = usePageAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const search = searchParams.get('search') ?? ''
  const status = searchParams.get('status') ?? ''
  const hideDone = searchParams.get('hide_done') === '1'
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1)
  const closedIds = useMemo(() => parseOpenIds(searchParams.get('closed')), [searchParams])

  const [searchDraft, setSearchDraft] = useState(search)
  const [list, setList] = useState<TrackingOrderSummary[]>([])
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, per_page: 30, total: 0 })
  const [trees, setTrees] = useState<Record<number, TrackingOrderTree>>({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [selected, setSelected] = useState<MachineQueueItem | null>(null)
  const [selectedState, setSelectedState] = useState<CircleState | null>(null)
  const [selectedStageNumber, setSelectedStageNumber] = useState<number | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const listRef = useRef(list)
  const listInFlight = useRef(false)
  const requestSeq = useRef(0)
  const refreshingRef = useRef(false)
  const canView = isAdmin || hasPermission('screens.work_orders_tracking')
  listRef.current = list

  useEffect(() => {
    setSearchDraft(search)
  }, [search])

  const replaceQuery = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === '') next.delete(key)
        else next.set(key, value)
      }
      const query = next.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    },
    [pathname, router, searchParams]
  )

  const applyTrees = useCallback((rows: TrackingOrderTree[] | undefined) => {
    if (!rows?.length) return
    setTrees((current) => {
      const next = { ...current }
      for (const tree of rows) {
        next[tree.id] = tree
      }
      return next
    })
  }, [])

  const loadList = useCallback(async (silent: boolean) => {
    if (silent && (listInFlight.current || refreshingRef.current)) return false
    const seq = ++requestSeq.current
    listInFlight.current = true
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('per_page', '30')
    params.set('with_trees', '1')
    if (search) params.set('search', search)
    if (status) params.set('status', status)
    if (hideDone) params.set('hide_done', '1')

    try {
      const res = await apiClient.get<TrackingBoardList>(`/work-orders/tracking-board?${params.toString()}`)
      if (seq !== requestSeq.current) return false
      if (!res.success || !res.data) {
        if (!silent || listRef.current.length === 0) {
          setRefreshError(res.message || 'تعذر تحميل لوحة التتبع')
        } else {
          setRefreshError('تعذر تحديث القائمة، تظهر آخر بيانات')
        }
        return false
      }
      setList(res.data.items ?? [])
      applyTrees(res.data.trees)
      setPagination(res.data.pagination)
      setRefreshError(null)
      return true
    } catch {
      if (seq !== requestSeq.current) return false
      setRefreshError(silent && listRef.current.length > 0 ? 'تعذر تحديث القائمة، تظهر آخر بيانات' : 'تعذر تحميل لوحة التتبع')
      return false
    } finally {
      if (seq === requestSeq.current) listInFlight.current = false
    }
  }, [applyTrees, hideDone, page, search, status])

  const refreshNow = useCallback(async () => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    setRefreshing(true)
    setRefreshError(null)
    const started = Date.now()
    try {
      const ok = await loadList(false)
      if (ok) {
        setRefreshedAt(new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }))
      }
    } finally {
      const elapsed = Date.now() - started
      if (elapsed < 450) {
        await new Promise((resolve) => window.setTimeout(resolve, 450 - elapsed))
      }
      refreshingRef.current = false
      setRefreshing(false)
    }
  }, [loadList])

  useEffect(() => {
    if (!ready || !canView) return
    if (listRef.current.length === 0) setLoading(true)
    void loadList(listRef.current.length > 0).finally(() => {
      setLoading(false)
    })
  }, [ready, canView, loadList])

  useEffect(() => {
    if (!ready || !canView) return

    const tick = () => {
      if (document.hidden || refreshingRef.current) return
      void loadList(true)
    }

    const listTimer = window.setInterval(tick, LIST_REFRESH_MS)

    const onVisible = () => {
      if (!document.hidden) tick()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.clearInterval(listTimer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ready, canView, loadList])

  const openStage = (stage: TrackingStage, stageNumber: number) => {
    setSelected(stage.detail)
    setSelectedState(stage.state)
    setSelectedStageNumber(stageNumber)
    setSheetOpen(true)
  }

  const toggleOrder = (id: number) => {
    const next = closedIds.includes(id) ? closedIds.filter((value) => value !== id) : [...closedIds, id]
    replaceQuery({ closed: next.length ? next.join(',') : null, open: null })
  }

  if (ready && !canView) {
    return <AccessDenied message="ليس لديك صلاحية لعرض هذه الشاشة" />
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-sm text-slate-500">شاشات الماكينات</span>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">لوحة تتبع أوامر الشغل</h1>
            </div>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={() => {
                  void refreshNow()
                }}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-70"
              >
                <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
                {refreshing ? 'جاري التحديث…' : 'تحديث'}
              </button>
              {refreshedAt && !refreshing ? (
                <span className="text-[11px] text-slate-500">آخر تحديث {refreshedAt}</span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {(Object.keys(CIRCLE_LABELS) as CircleState[]).map((state) => (
              <span key={state} className="inline-flex items-center gap-1.5">
                <span className={cn('h-3.5 w-3.5 rounded-full border', CIRCLE_CLASS[state])} />
                {CIRCLE_LABELS[state]}
              </span>
            ))}
          </div>

          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              replaceQuery({ search: searchDraft.trim() || null, page: null })
            }}
          >
            <label className="relative min-w-[12rem] flex-1">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="بحث برقم الأمر أو العميل"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-9 pl-3 text-sm outline-none focus:border-slate-400"
              />
            </label>
            <select
              value={status}
              onChange={(event) => replaceQuery({ status: event.target.value || null, page: null })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">كل الحالات</option>
              <option value="not_started">لم يبدأ</option>
              <option value="in_progress">جاري</option>
              <option value="completed">مكتمل</option>
            </select>
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={hideDone}
                onChange={(event) => replaceQuery({ hide_done: event.target.checked ? '1' : null, page: null })}
              />
              إخفاء المكتمل والمسلّم
            </label>
            <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              بحث
            </button>
          </form>

          {refreshError ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{refreshError}</p>
          ) : null}
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:px-8">
        {loading && list.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            جاري التحميل…
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center text-slate-500">
            لا توجد أوامر مطابقة
          </div>
        ) : (
          list.map((order) => {
            const open = !closedIds.includes(order.id)
            const tree = trees[order.id]
            return (
              <article key={order.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => toggleOrder(order.id)}
                  className="flex w-full items-start gap-3 px-4 py-3 text-right hover:bg-slate-50"
                >
                  <ChevronDown className={cn('mt-1 h-5 w-5 shrink-0 text-slate-500 transition', open && 'rotate-180')} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {order.invoice_number || `#${order.id}`}
                      </span>
                      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_CLASS[order.board_status])}>
                        {BOARD_STATUS_LABELS[order.board_status]}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{order.client_name}</span>
                      <span>موعد التسليم: {formatDate(order.delivery_date)}</span>
                      <span>
                        {order.stages_done}/{order.stages_total} مرحلة
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.max(0, Math.min(100, order.progress_pct))}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-bold text-slate-700">{order.progress_pct}%</span>
                    </div>
                  </div>
                </button>

                {open ? (
                  <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 p-3 sm:p-4">
                    {!tree ? (
                      <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        جاري تحميل المنتجات…
                      </div>
                    ) : tree.products.length === 0 && !tree.delivery ? (
                      <p className="py-4 text-center text-sm text-slate-500">لا توجد مراحل على هذا الأمر</p>
                    ) : (
                      <>
                        {tree.products.map((product) => (
                          <ProductBlock
                            key={product.key}
                            product={product}
                            orderId={order.id}
                            hasPdf={order.has_pdf}
                            onOpen={openStage}
                          />
                        ))}
                        {tree.delivery ? (
                          <div className={cn('rounded-xl border border-slate-200 bg-white p-3 sm:p-4', LANE_GRID)}>
                            <div className="text-sm font-semibold text-slate-700">التسليم</div>
                            <StageTrack stages={[tree.delivery]} onOpen={openStage} hideStageLabels />
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
              </article>
            )
          })
        )}

        {pagination.last_page > 1 ? (
          <div className="flex items-center justify-center gap-2 py-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => replaceQuery({ page: String(page - 1) })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
            >
              السابق
            </button>
            <span className="text-sm text-slate-600">
              {pagination.current_page} / {pagination.last_page}
            </span>
            <button
              type="button"
              disabled={page >= pagination.last_page}
              onClick={() => replaceQuery({ page: String(page + 1) })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
            >
              التالي
            </button>
          </div>
        ) : null}
      </main>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="left" className="w-full p-0 sm:max-w-md" sheetAccessibleTitle="تفاصيل المرحلة">
          <MachineItemDetailPanel
            item={selected}
            open={sheetOpen}
            embedded
            statusLabel={selectedState ? CIRCLE_LABELS[selectedState] : null}
            statusClassName={selectedState ? SHEET_STATUS_CLASS[selectedState] : null}
            stageNumber={selectedStageNumber}
            onAdvanced={async () => {
              await loadList(false)
              setSelected((current) => {
                if (!current) return current
                if (current.item_status === 'pending') return { ...current, item_status: 'in_progress' }
                if (current.item_status === 'in_progress') return { ...current, item_status: 'completed' }
                return current
              })
              setSelectedState((current) => (current === 'ready' ? 'running' : current === 'running' ? 'done' : current))
            }}
            onClose={() => setSheetOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  )
}
