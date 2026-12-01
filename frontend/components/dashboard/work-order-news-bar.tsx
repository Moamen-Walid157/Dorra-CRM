'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  workOrderApi,
  type WorkOrder,
  type WorkOrderProductionStep,
  type WorkOrderStepProgress,
} from '@/lib/api'
import type { WorkOrderItem } from '@/lib/api'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { ClipboardList, Loader2, Sparkles } from 'lucide-react'

function isActivePipelineOrder(wo: WorkOrder): boolean {
  if (wo.status === 'cancelled' || wo.status === 'completed') return false
  const ps = wo.production_status
  if (ps === 'not_started' || ps === 'in_progress') return true
  const ex = wo.execution_status
  if (ex === 'in_progress') return true
  if (ex === 'not_started' && (wo.status === 'confirmed' || wo.status === 'draft')) return true
  return false
}

/** Unified step for the flow graph (matches real execution / process_steps). */
type TrackingGraphStep = {
  id: string
  label: string
  order: number
  uiStatus: 'completed' | 'active' | 'pending'
  /** Raw status from API before sequential pipeline normalization */
  rawStatus?: string
}

function uiStatusLabel(s: TrackingGraphStep['uiStatus']): string {
  if (s === 'completed') return 'مكتمل'
  if (s === 'active') return 'جاري التنفيذ'
  return 'في الانتظار'
}

/**
 * Pipeline steps are sequential: only the first not-yet-completed step may be "active".
 * The API often marks several steps as in_progress; we correct that for display.
 */
function normalizeSequentialGraph(steps: TrackingGraphStep[]): TrackingGraphStep[] {
  const sorted = [...steps].sort((a, b) => a.order - b.order)
  const n = sorted.length
  let firstIncomplete = -1
  for (let i = 0; i < n; i++) {
    const raw = (sorted[i].rawStatus ?? '').toLowerCase()
    if (raw === 'completed') continue
    firstIncomplete = i
    break
  }
  if (firstIncomplete === -1) {
    return sorted.map((s) => ({ ...s, uiStatus: 'completed' as const }))
  }
  return sorted.map((s, i) => {
    const raw = (s.rawStatus ?? '').toLowerCase()
    if (raw === 'completed') return { ...s, uiStatus: 'completed' as const }
    if (i < firstIncomplete) return { ...s, uiStatus: 'completed' as const }
    if (i === firstIncomplete) {
      if (raw === 'in_progress' || raw === 'available') return { ...s, uiStatus: 'active' as const }
      return { ...s, uiStatus: 'pending' as const }
    }
    return { ...s, uiStatus: 'pending' as const }
  })
}

function flatStepsProgressToGraph(steps: WorkOrderStepProgress[]): TrackingGraphStep[] {
  const mapped = steps.map((p, i) => {
    const pAny = p as WorkOrderStepProgress & { completed_at?: string | null }
    const done =
      p.status === 'completed' ||
      (p.completedAt != null && String(p.completedAt).trim() !== '') ||
      (pAny.completed_at != null && String(pAny.completed_at).trim() !== '')
    const rawStatus = done ? 'completed' : p.status
    return {
      id: String(p.id),
      label: p.title,
      order: i,
      uiStatus: 'pending' as const,
      rawStatus,
    }
  })
  return normalizeSequentialGraph(mapped)
}

function productionApiStepsToGraph(steps: WorkOrderProductionStep[]): TrackingGraphStep[] {
  const mapped = [...steps]
    .sort((a, b) => a.step_order - b.step_order)
    .map((s, i) => {
      const rawStatus =
        s.status === 'completed' || (s.completed_at != null && String(s.completed_at).trim() !== '')
          ? 'completed'
          : s.status === 'active'
            ? 'in_progress'
            : 'pending'
      return {
        id: String(s.id),
        label: s.step_name,
        order: i,
        uiStatus: 'pending' as const,
        rawStatus,
      }
    })
  return normalizeSequentialGraph(mapped)
}

type StepsProgressRow = {
  id?: string
  item_id?: number
  item_name?: string
  title?: string
  status?: string
  steps?: unknown
}

function stepsProgressHasNestedProcessSteps(sp: unknown): sp is StepsProgressRow[] {
  if (!Array.isArray(sp) || sp.length === 0) return false
  const first = sp[0] as StepsProgressRow
  return Array.isArray(first?.steps) && first.steps.length > 0
}

function resolveItemRowStatus(row: StepsProgressRow, detail: WorkOrder): string | undefined {
  const id = row.item_id
  if (id != null && detail.work_order_items?.length) {
    const it = detail.work_order_items.find((w: WorkOrderItem) => w.id === id)
    if (it?.item_status) return it.item_status
  }
  return row.status
}

function itemRowStatusLabel(status: string | undefined): string {
  if (!status) return '—'
  if (status === 'completed') return 'مكتمل'
  if (status === 'in_progress') return 'جاري التنفيذ'
  if (status === 'waiting') return 'في الانتظار'
  if (status === 'pending') return 'لم يبدأ'
  return status
}

/** e.g. "اسم المنتج — الطباعة" → "الطباعة" */
function shortSectionLabel(raw: string | undefined): string {
  if (!raw || !String(raw).trim()) return 'بند'
  const t = String(raw).trim()
  const parts = t.split(/[—–\-]\s*/u).map((s) => s.trim()).filter(Boolean)
  if (parts.length >= 2) return parts[parts.length - 1] ?? t
  return t
}

function itemStatusToSquareUi(status: string | undefined): 'completed' | 'active' | 'pending' {
  const s = (status ?? '').toLowerCase()
  if (s === 'completed') return 'completed'
  if (s === 'in_progress') return 'active'
  return 'pending'
}

/** One square per بند — grid wraps; no horizontal scroll. */
function ItemTrackingSquaresRow({
  rows,
  detail,
}: {
  rows: StepsProgressRow[]
  detail: WorkOrder
}) {
  return (
    <div
      className="grid w-full gap-2 py-2 sm:gap-3"
      dir="rtl"
      style={{
        gridTemplateColumns: 'repeat(auto-fit, minmax(5rem, 1fr))',
      }}
    >
      {rows.map((row) => {
        const resolved = resolveItemRowStatus(row, detail)
        const ui = itemStatusToSquareUi(resolved)
        const label = shortSectionLabel(row.title ?? row.item_name)
        const key = String(row.id ?? row.item_id ?? label)
        return (
          <div key={key} className="flex min-w-0 flex-col items-center gap-1.5">
            <div
              className={cn(
                'flex aspect-square w-full max-w-[6.5rem] items-center justify-center justify-self-center rounded-2xl border-2 p-2 text-center shadow-sm transition-all',
                ui === 'completed' &&
                  'border-emerald-500 bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-emerald-500/20',
                ui === 'active' &&
                  'border-amber-500 bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-amber-500/25 ring-2 ring-amber-200/70',
                ui === 'pending' && 'border-slate-200 bg-slate-50 text-slate-800'
              )}
            >
              <span className="line-clamp-4 text-[11px] font-bold leading-snug sm:text-xs">{label}</span>
            </div>
            <span
              className={cn(
                'w-full max-w-[6.5rem] truncate text-center text-[9px] font-bold sm:text-[10px]',
                ui === 'completed' && 'text-emerald-700',
                ui === 'active' && 'text-amber-900',
                ui === 'pending' && 'text-slate-600'
              )}
              title={itemRowStatusLabel(resolved)}
            >
              {itemRowStatusLabel(resolved)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function StepsFlowGraph({ steps }: { steps: TrackingGraphStep[] }) {
  const sorted = useMemo(
    () => [...steps].sort((a, b) => a.order - b.order),
    [steps]
  )

  if (sorted.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-slate-500">لا توجد خطوات لعرضها.</p>
    )
  }

  return (
    <div className="relative py-2" dir="rtl">
      <div
        className="grid w-full gap-3"
        style={{
          gridTemplateColumns: 'repeat(auto-fit, minmax(4.5rem, 1fr))',
        }}
      >
        {sorted.map((step, index) => (
          <div key={step.id} className="flex min-w-0 flex-col items-center gap-2">
            <div
              className={cn(
                'relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 text-sm font-black shadow-md transition-all',
                step.uiStatus === 'completed' &&
                  'border-emerald-500 bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-emerald-500/25',
                step.uiStatus === 'active' &&
                  'border-amber-500 bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-amber-500/30 ring-4 ring-amber-200/80',
                step.uiStatus === 'pending' &&
                  'border-slate-200 bg-slate-50 text-slate-500'
              )}
            >
              {index + 1}
              {step.uiStatus === 'active' && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500" />
                </span>
              )}
            </div>
            <p className="line-clamp-2 text-center text-[11px] font-bold leading-tight text-slate-800 sm:text-xs">
              {step.label}
            </p>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold',
                step.uiStatus === 'completed' && 'bg-emerald-100 text-emerald-800',
                step.uiStatus === 'active' && 'bg-amber-100 text-amber-900',
                step.uiStatus === 'pending' && 'bg-slate-100 text-slate-600'
              )}
            >
              {uiStatusLabel(step.uiStatus)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function TrackingContent({
  detail,
  fallbackSteps,
  loading,
}: {
  detail: WorkOrder | null
  fallbackSteps: WorkOrderProductionStep[]
  loading: boolean
}) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-slate-500">
        <Loader2 className="h-10 w-10 animate-spin text-violet-500" />
        <p className="text-sm">جاري تحميل مسار التتبّع…</p>
      </div>
    )
  }

  if (!detail) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">تعذر تحميل بيانات أمر الشغل.</p>
    )
  }

  const sp = detail.steps_progress as unknown

  if (stepsProgressHasNestedProcessSteps(sp)) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-700">تنفيذ سير العمل: </span>
          {detail.execution_status === 'completed'
            ? 'مكتمل'
            : detail.execution_status === 'in_progress'
              ? 'جاري التنفيذ'
              : 'لم يبدأ'}
          {detail.execution_started_at && (
            <span className="mr-2">
              · بدء التنفيذ: {new Date(detail.execution_started_at).toLocaleString('ar-EG')}
            </span>
          )}
        </div>
        <ItemTrackingSquaresRow rows={sp} detail={detail} />
      </div>
    )
  }

  if (Array.isArray(sp) && sp.length > 0) {
    const flat = sp as WorkOrderStepProgress[]
    const hasTitles = flat.some((x) => x && typeof x.title === 'string')
    if (hasTitles) {
      return (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            مسار التنفيذ المسجّل على أمر الشغل (خطوات سير العمل).
          </p>
          <StepsFlowGraph steps={flatStepsProgressToGraph(flat)} />
        </div>
      )
    }
  }

  if (fallbackSteps.length > 0) {
    return (
      <div className="space-y-3">
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          عرض مراحل الإنتاج الافتراضية من النظام. لمسار المسح والماكينات الدقيق، ابدأ تنفيذ أمر الشغل أو
          سجّل بنود الإنتاج.
        </p>
        <StepsFlowGraph steps={productionApiStepsToGraph(fallbackSteps)} />
      </div>
    )
  }

  return (
    <p className="py-8 text-center text-sm text-slate-500">
      لا يوجد مسار تتبّع مسجّل بعد. يظهر المسار هنا بعد بدء تنفيذ أمر الشغل وتفعيل خطوات البنود.
    </p>
  )
}

export function WorkOrderNewsBar() {
  const [allowed, setAllowed] = useState(false)
  const [orders, setOrders] = useState<WorkOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selected, setSelected] = useState<WorkOrder | null>(null)
  const [detailWo, setDetailWo] = useState<WorkOrder | null>(null)
  const [fallbackSteps, setFallbackSteps] = useState<WorkOrderProductionStep[]>([])
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem('user')
      const u = raw ? (JSON.parse(raw) as { role?: string }) : null
      setAllowed((u?.role ?? '').toLowerCase() === 'admin')
    } catch {
      setAllowed(false)
    }
  }, [])

  const loadOrders = useCallback(async () => {
    const res = await workOrderApi.getAll({ per_page: 100, page: 1 })
    if (res.success && res.data?.items) {
      setOrders(res.data.items.filter(isActivePipelineOrder))
    } else {
      setOrders([])
    }
  }, [])

  useEffect(() => {
    if (!allowed) return
    setLoading(true)
    void loadOrders().finally(() => setLoading(false))
    const id = setInterval(() => void loadOrders(), 60000)
    return () => clearInterval(id)
  }, [allowed, loadOrders])

  const openGraph = useCallback(async (wo: WorkOrder) => {
    setSelected(wo)
    setDetailWo(null)
    setFallbackSteps([])
    setDialogOpen(true)
    setDetailLoading(true)
    try {
      const detailRes = await workOrderApi.get(wo.id)
      if (detailRes.success && detailRes.data) {
        const d = detailRes.data
        setDetailWo(d)
        const sp = d.steps_progress
        const hasNested = stepsProgressHasNestedProcessSteps(sp)
        const hasFlat =
          Array.isArray(sp) &&
          sp.length > 0 &&
          (sp as WorkOrderStepProgress[]).some((x) => x && typeof x.title === 'string')
        if (!hasNested && !hasFlat) {
          const gs = await workOrderApi.getSteps(wo.id)
          if (gs.success && gs.data?.length) {
            setFallbackSteps(gs.data)
          }
        }
      } else {
        const gs = await workOrderApi.getSteps(wo.id)
        if (gs.success && gs.data) setFallbackSteps(gs.data ?? [])
      }
    } catch {
      const gs = await workOrderApi.getSteps(wo.id)
      if (gs.success && gs.data) setFallbackSteps(gs.data ?? [])
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const chips = useMemo(() => {
    if (orders.length === 0) return null
    const makeRow = (dupKey: string) =>
      orders.map((o) => (
        <button
          key={`${dupKey}-${o.id}`}
          type="button"
          onClick={() => void openGraph(o)}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-violet-200/80 bg-white px-4 py-1.5 text-sm font-bold text-violet-900 shadow-sm transition hover:border-violet-400 hover:bg-violet-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/50"
        >
          <span className="font-mono tracking-tight">
            {o.invoice_number}
            {o.barcode_value ? (
              <span className="mr-1.5 text-[11px] font-semibold text-violet-600/80">
                · {o.barcode_value}
              </span>
            ) : null}
          </span>
          {o.production_status === 'in_progress' || o.execution_status === 'in_progress' ? (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              جاري
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
              معلّق
            </span>
          )}
        </button>
      ))
    return [...makeRow('a'), ...makeRow('b')]
  }, [orders, openGraph])

  if (!allowed) return null

  return (
    <>
      <div className="border-b border-[#e2d8f0] bg-gradient-to-l from-[#f5f0fc] via-white to-[#eef8f5]">
        <div className="flex items-center gap-3 px-4 py-2 sm:px-6">
          <div className="flex shrink-0 items-center gap-2 text-violet-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-teal-500 text-white shadow-md">
              <ClipboardList className="h-4 w-4" aria-hidden />
            </span>
            <span className="hidden text-xs font-bold sm:inline sm:max-w-[140px] sm:leading-tight">
              أوامر الشغل النشطة
            </span>
          </div>
          <div className="min-h-[40px] min-w-0 flex-1 overflow-hidden">
            {loading ? (
              <div className="flex items-center gap-2 py-1 text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-xs">جاري التحميل…</span>
              </div>
            ) : orders.length === 0 ? (
              <p className="py-1 text-xs text-slate-500">لا توجد أوامر شغل معلّقة أو قيد التنفيذ حالياً.</p>
            ) : (
              <div className="relative overflow-hidden" dir="ltr">
                <div
                  className="wo-news-marquee-track gap-3 py-0.5"
                  style={
                    {
                      '--wo-news-duration': `${Math.max(40, Math.min(160, orders.length * 12))}s`,
                    } as React.CSSProperties
                  }
                >
                  {chips}
                </div>
              </div>
            )}
          </div>
          <Sparkles className="hidden h-4 w-4 shrink-0 text-teal-600/80 sm:block" aria-hidden />
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          className="max-h-[90vh] max-w-lg overflow-y-auto border-violet-100 bg-white p-0 sm:max-w-2xl"
          dir="rtl"
        >
          <DialogHeader className="border-b border-slate-100 bg-gradient-to-l from-violet-50 to-teal-50/50 px-6 py-4 text-right">
            <DialogTitle className="text-lg font-bold text-slate-900">
              مسار التتبّع — سير التنفيذ
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              {selected ? (
                <>
                  أمر الشغل{' '}
                  <span className="font-mono font-bold text-violet-800">{selected.invoice_number}</span>
                  — خطوات حقيقية من حالة التنفيذ والبنود (وليس مجرد مراحل افتراضية).
                </>
              ) : (
                'تفاصيل المسار'
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="px-4 pb-6 pt-2 sm:px-6">
            <TrackingContent detail={detailWo} fallbackSteps={fallbackSteps} loading={detailLoading} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
