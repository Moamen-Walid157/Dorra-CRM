'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  machineApi,
  mainInventoryApi,
  workOrderProcessStepLabel,
  workOrderProcessStepUiStatus,
} from '@/lib/api'
import type {
  Machine,
  MachineQueueItem,
  MachineSlot,
  MachineWithSlots,
  MainInventoryData,
  MainInventorySlot,
} from '@/lib/api'
import type { MachineSseUpdate } from '@/hooks/use-machine-events'
import { useAllMachineEvents } from '@/hooks/use-all-machine-events'
import MachineInventoryGrid from './MachineInventoryGrid'
import MachineItemDetailPanel from './MachineItemDetailSheet'
import { WorkOrderNewsBar } from '@/components/dashboard/work-order-news-bar'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import {
  Activity,
  ChevronLeft,
  LayoutGrid,
  Loader2,
  MonitorDot,
  Package,
  RefreshCw,
  Radio,
} from 'lucide-react'

const VALID_TYPES = new Set(['طباعة', 'سلوفان', 'ريجة', 'تغليف', 'تجليد'])

const STEP_COLORS: Record<string, string> = {
  طباعة: '#3B82F6',
  سلوفان: '#EC4899',
  ريجة: '#8B5CF6',
  تغليف: '#F59E0B',
  تجليد: '#10B981',
}

function getMachineStepType(machine: Machine): string {
  const t = String(machine.step_type ?? '').trim()
  if (VALID_TYPES.has(t)) return t
  const name = machine.name.toLowerCase()
  if (name.includes('سلوفان')) return 'سلوفان'
  if (name.includes('ريجة')) return 'ريجة'
  if (name.includes('تغليف')) return 'تغليف'
  if (name.includes('تجليد')) return 'تجليد'
  return 'طباعة'
}

interface MachineRow {
  machine: Machine
  withSlots: MachineWithSlots | null
  queue: MachineQueueItem[]
}

/** API may send `reserved_slots` (legacy) or only `slots` with `is_reserved` (current backend). */
function mainInventoryReservedList(d: MainInventoryData): MainInventorySlot[] {
  const legacy = d.reserved_slots
  if (legacy && legacy.length > 0) return legacy
  return (d.slots ?? []).filter((s) => s.is_reserved)
}

function normalizeSseProcessSteps(raw: unknown): MachineQueueItem['process_steps'] {
  if (raw == null) return null
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as MachineQueueItem['process_steps']) : null
    } catch {
      return null
    }
  }
  return Array.isArray(raw) ? (raw as MachineQueueItem['process_steps']) : null
}

function mergeRowWithSse(row: MachineRow, update: MachineSseUpdate): MachineRow {
  let queue = row.queue
  let withSlots = row.withSlots

  if (update.items && update.items.length > 0) {
    const next = [...queue]
    for (const incoming of update.items) {
      const idx = next.findIndex((q) => q.id === incoming.id)
      const steps = normalizeSseProcessSteps(incoming.process_steps)
      if (idx !== -1) {
        const cur = next[idx]
        next[idx] = {
          ...cur,
          item_name: incoming.item_name,
          item_status: incoming.item_status as MachineQueueItem['item_status'],
          machine_slot_label: incoming.machine_slot_label,
          work_order_id: incoming.work_order_id,
          invoice_number: incoming.invoice_number ?? cur.invoice_number,
          process_steps: steps ?? cur.process_steps,
        }
      } else {
        next.push({
          id: incoming.id,
          item_name: incoming.item_name,
          item_status: incoming.item_status as MachineQueueItem['item_status'],
          quantity: 1,
          machine_slot_label: incoming.machine_slot_label,
          work_order_id: incoming.work_order_id,
          invoice_number: incoming.invoice_number,
          client_name: null,
          main_slot_label: null,
          process_steps: steps,
          sort_order: 0,
        })
      }
    }
    queue = next
  }

  if (update.slots && update.slots.length > 0 && withSlots) {
    const updatedSlots = [...withSlots.slots]
    for (const incoming of update.slots) {
      const idx = updatedSlots.findIndex((s) => s.id === incoming.id)
      if (idx === -1) continue
      const cur = updatedSlots[idx]
      if (incoming.is_free) {
        updatedSlots[idx] = {
          ...cur,
          is_free: true,
          item_id: null,
          item_name: null,
          item_status: null,
          work_order_id: null,
          invoice_number: null,
        }
      } else {
        updatedSlots[idx] = {
          ...cur,
          is_free: false,
          item_id: incoming.work_order_item_id ?? cur.item_id,
          item_name: incoming.item_name ?? cur.item_name,
          item_status: (incoming.item_status as MachineSlot['item_status']) ?? cur.item_status,
          work_order_id: incoming.work_order_id ?? cur.work_order_id,
          invoice_number: incoming.invoice_number ?? cur.invoice_number,
        }
      }
    }
    const newStats = {
      total: updatedSlots.length,
      free: updatedSlots.filter((s) => s.is_free).length,
      reserved: updatedSlots.filter((s) => !s.is_free).length,
      pending: updatedSlots.filter((s) => s.item_status === 'pending').length,
      in_progress: updatedSlots.filter((s) => s.item_status === 'in_progress').length,
      completed: updatedSlots.filter((s) => s.item_status === 'completed').length,
    }
    withSlots = { ...withSlots, slots: updatedSlots, stats: newStats }
  }

  return { ...row, queue, withSlots }
}

function ProcessStepStrip({ steps }: { steps: MachineQueueItem['process_steps'] }) {
  if (!steps?.length) return null
  return (
    <div className="mt-1.5 flex flex-wrap justify-end gap-1">
      {steps.map((step, idx) => {
        const label = workOrderProcessStepLabel(step)
        const u = workOrderProcessStepUiStatus(step)
        const cls =
          u === 'completed'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : u === 'available'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-slate-200 bg-slate-100 text-slate-600'
        return (
          <span
            key={idx}
            className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-bold', cls)}
          >
            {label}
          </span>
        )
      })}
    </div>
  )
}

function MainInventoryStrip({
  data,
  loadingInitial,
}: {
  data: MainInventoryData | null
  loadingInitial: boolean
}) {
  if (loadingInitial && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <LayoutGrid className="h-5 w-5 text-indigo-600" />
            المخزن الرئيسي (التجميع النهائي)
          </h2>
        </div>
        <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <span className="text-sm font-medium">جاري تحميل المخزن الرئيسي…</span>
        </div>
      </div>
    )
  }

  const d = data ?? {
    slots: [],
    reserved_slots: [],
    available_count: 0,
    total_count: 0,
  }
  const reserved = mainInventoryReservedList(d)

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <LayoutGrid className="h-5 w-5 text-indigo-600" />
          المخزن الرئيسي (التجميع النهائي)
        </h2>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">
            متاح: {d.available_count}
          </span>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 font-semibold text-violet-800">
            محجوز: {reserved.length}
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
            إجمالي الخانات: {d.total_count}
          </span>
        </div>
      </div>

      {reserved.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-10 text-center">
          <Package className="mx-auto mb-3 h-12 w-12 text-slate-400" />
          <p className="text-lg font-bold text-slate-800">لا توجد خانات محجوزة حالياً</p>
          <p className="mt-1 text-sm text-slate-500">
            المخزن الرئيسي فارغ من الطلبات المحجوزة — يمكن متابعة الماكينات أدناه
          </p>
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 pt-1 [scrollbar-width:thin]">
          {reserved.map((slot) => (
            <MainSlotMini key={slot.id} slot={slot} />
          ))}
        </div>
      )}
    </div>
  )
}

function MainSlotMini({ slot }: { slot: MainInventorySlot }) {
  const wo = slot.work_order
  const breakdown = slot.machine_breakdown ?? []
  const totalItems =
    slot.total_items ?? breakdown.reduce((s, b) => s + b.total, 0)
  const totalDone =
    slot.completed_items ?? breakdown.reduce((s, b) => s + b.completed, 0)
  const progress = totalItems > 0 ? Math.round((totalDone / totalItems) * 100) : 0
  const ready = totalItems > 0 && totalDone === totalItems

  return (
    <div
      className={cn(
        'min-w-[260px] max-w-[280px] shrink-0 rounded-2xl border bg-white p-4 shadow-md transition-transform hover:-translate-y-0.5',
        ready ? 'border-emerald-200 ring-1 ring-emerald-100' : 'border-indigo-100'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-2xl font-bold text-indigo-700">{slot.slot_label}</p>
          {wo?.invoice_number && (
            <span className="mt-1 inline-block rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
              {wo.invoice_number}
            </span>
          )}
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold',
            ready ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
          )}
        >
          {ready ? 'جاهز' : 'قيد التنفيذ'}
        </span>
      </div>
      {totalItems > 0 && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[10px] text-slate-500">
            <span>
              {totalDone}/{totalItems} عنصر
            </span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                ready ? 'bg-emerald-500' : 'bg-gradient-to-l from-amber-400 to-indigo-500'
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
      {breakdown.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {breakdown.map((b, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-800"
              style={{
                borderColor: `${b.machine_color}55`,
                backgroundColor: `${b.machine_color}18`,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: b.machine_color }} />
              {b.machine_name}: {b.completed}/{b.total}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

type QueueTab = 'in_progress' | 'completed'

function MachineMonitoringCard({
  row,
  onQueueItemClick,
}: {
  row: MachineRow
  onQueueItemClick: (item: MachineQueueItem, machineStepType: string | null) => void
}) {
  const { machine, withSlots, queue } = row
  const stepType = getMachineStepType(machine)
  const accent = STEP_COLORS[stepType] ?? '#6366F1'
  const stats = withSlots?.stats
  const [queueTab, setQueueTab] = useState<QueueTab>('in_progress')

  const queueActive = useMemo(
    () => queue.filter((q) => q.item_status !== 'completed').length,
    [queue]
  )

  const filteredQueue = useMemo(() => {
    if (queueTab === 'completed') return queue.filter((q) => q.item_status === 'completed')
    return queue.filter((q) => q.item_status !== 'completed')
  }, [queue, queueTab])

  const countInProgress = useMemo(
    () => queue.filter((q) => q.item_status !== 'completed').length,
    [queue]
  )
  const countCompleted = useMemo(
    () => queue.filter((q) => q.item_status === 'completed').length,
    [queue]
  )

  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg"
      style={{ boxShadow: `0 1px 0 0 ${accent}33, 0 12px 40px -24px ${accent}55` }}
    >
      <div
        className="absolute inset-x-0 top-0 h-1 opacity-90"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full ring-2 ring-slate-200"
              style={{ background: machine.color || accent }}
            />
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900">{machine.name}</h3>
              <span
                className="mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ background: accent }}
              >
                {stepType}
              </span>
            </div>
          </div>
          {stats && (
            <div className="flex flex-wrap justify-end gap-1 text-[10px] font-bold">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                محجوز {stats.reserved}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                فارغ {stats.free}
              </span>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                جاري {stats.in_progress}
              </span>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800">
                مكتمل {stats.completed}
              </span>
            </div>
          )}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          في الطابور النشط: <strong className="text-slate-800">{queueActive}</strong> — إجمالي السجلات:{' '}
          <strong className="text-slate-800">{queue.length}</strong>
        </p>
      </div>

      <div className="grid gap-0 lg:grid-cols-2">
        <div className="border-b border-slate-100 p-3 lg:border-b-0 lg:border-e lg:border-slate-100">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            رف المخزون الفرعي
          </p>
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2">
            {withSlots ? (
              <MachineInventoryGrid
                slots={withSlots.slots}
                onSlotClick={(slot) => {
                  if (slot.is_free || !slot.item_id) return
                  const found = queue.find((q) => q.id === slot.item_id)
                  if (found) onQueueItemClick(found, getMachineStepType(machine))
                }}
              />
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">لا توجد بيانات</p>
            )}
          </div>
        </div>
        <div className="flex max-h-[420px] flex-col overflow-hidden p-3">
          <p className="mb-2 shrink-0 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            الطابور والمراحل
          </p>
          <div className="mb-2 flex shrink-0 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setQueueTab('in_progress')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition-colors',
                queueTab === 'in_progress'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <span>جاري التنفيذ</span>
              <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-700">
                {countInProgress}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('completed')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition-colors',
                queueTab === 'completed'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <span>مكتمل</span>
              <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-700">
                {countCompleted}
              </span>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
            {queue.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">القائمة فارغة</p>
            ) : filteredQueue.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                لا توجد عناصر في هذا التبويب
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredQueue.map((item) => {
                  const st = item.item_status
                  const bar =
                    st === 'completed'
                      ? '#22C55E'
                      : st === 'in_progress'
                        ? '#F59E0B'
                        : st === 'pending'
                          ? '#EF4444'
                          : '#64748B'
                  const badge =
                    st === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : st === 'in_progress'
                        ? 'bg-amber-100 text-amber-900'
                        : st === 'pending'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-200 text-slate-700'
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onQueueItemClick(item, getMachineStepType(machine))}
                      className={cn(
                        'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-right shadow-sm transition-all duration-200 hover:border-indigo-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40',
                        st === 'waiting' && 'opacity-80'
                      )}
                      style={{ borderRightWidth: 3, borderRightColor: bar }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 text-right">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.item_name}</p>
                          <div className="mt-1 flex flex-wrap items-center justify-end gap-1">
                            {item.invoice_number && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                                {item.invoice_number}
                              </span>
                            )}
                            {item.machine_slot_label && (
                              <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-800">
                                {item.machine_slot_label}
                              </span>
                            )}
                            {item.main_slot_label && (
                              <span className="rounded border border-cyan-200 bg-cyan-50 px-1.5 py-0.5 text-[10px] text-cyan-900">
                                رف {item.main_slot_label}
                              </span>
                            )}
                          </div>
                          <ProcessStepStrip steps={item.process_steps} />
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', badge)}>
                            {st === 'waiting'
                              ? 'انتظار'
                              : st === 'pending'
                                ? 'لم يبدأ'
                                : st === 'in_progress'
                                  ? 'جاري'
                                  : 'مكتمل'}
                          </span>
                          <ChevronLeft className="h-4 w-4 text-slate-300" aria-hidden />
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function OperationsMonitoringView() {
  const router = useRouter()
  const [authChecked, setAuthChecked] = useState(false)
  const [forbidden, setForbidden] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [rows, setRows] = useState<MachineRow[]>([])
  const [mainInv, setMainInv] = useState<MainInventoryData | null>(null)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [detailItem, setDetailItem] = useState<MachineQueueItem | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailMachineStepType, setDetailMachineStepType] = useState<string | null>(null)

  const openQueueItemDetail = useCallback((item: MachineQueueItem, machineStepType: string | null) => {
    setDetailItem(item)
    setDetailMachineStepType(machineStepType)
    setDetailOpen(true)
  }, [])

  useEffect(() => {
    if (!detailOpen || detailItem == null) return
    const id = detailItem.id
    for (const r of rows) {
      const u = r.queue.find((q) => q.id === id)
      if (u) {
        setDetailItem(u)
        return
      }
    }
  }, [rows, detailOpen, detailItem?.id])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const token = localStorage.getItem('auth_token')
    if (!token) {
      router.replace('/')
      setAuthChecked(true)
      return
    }
    try {
      const raw = localStorage.getItem('user')
      const u = raw ? (JSON.parse(raw) as { role?: string | null }) : null
      const isAdmin = (u?.role ?? '').toLowerCase() === 'admin'
      if (!isAdmin) {
        // Allow employees with the screens.operations_monitoring permission
        const permsRaw = localStorage.getItem('userPermissions')
        const perms: string[] = permsRaw ? JSON.parse(permsRaw) : []
        if (!Array.isArray(perms) || !perms.includes('screens.operations_monitoring')) {
          setForbidden(true)
        }
      }
    } catch {
      setForbidden(true)
    } finally {
      setAuthChecked(true)
    }
  }, [router])

  const fetchAll = useCallback(
    async (silent: boolean) => {
      if (!authChecked || forbidden) return
      if (!silent) setLoading(true)
      else setRefreshing(true)
      try {
        const [machRes, mainRes] = await Promise.all([
          machineApi.getAll(),
          mainInventoryApi.get(),
        ])
        const machines = (machRes.data ?? []).filter((m) => m.is_active)
        const pairResults = await Promise.all(
          machines.map(async (m) => {
            try {
              const [d, q] = await Promise.all([
                machineApi.getSlotsWithStatus(m.code),
                machineApi.getMachineQueue(m.code),
              ])
              return {
                machine: m,
                withSlots: d.data ?? null,
                queue: q.data ?? [],
              } satisfies MachineRow
            } catch {
              return { machine: m, withSlots: null, queue: [] } satisfies MachineRow
            }
          })
        )
        pairResults.sort((a, b) => a.machine.name.localeCompare(b.machine.name, 'ar'))
        setRows(pairResults)
        if (mainRes.success && mainRes.data) {
          setMainInv(mainRes.data)
        } else {
          setMainInv({
            slots: [],
            reserved_slots: [],
            available_count: 0,
            total_count: 0,
          })
        }
        setLastSync(new Date())
        document.title = 'شاشة المراقبة الشاملة — Dorra'
      } catch {
        if (!silent) setRows([])
      } finally {
        if (!silent) setLoading(false)
        else setRefreshing(false)
      }
    },
    [authChecked, forbidden]
  )

  useEffect(() => {
    if (!authChecked || forbidden) return
    void fetchAll(false)
  }, [authChecked, forbidden, fetchAll])

  useEffect(() => {
    if (!authChecked || forbidden) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void fetchAll(true)
    }, 5000)
    return () => clearInterval(id)
  }, [authChecked, forbidden, fetchAll])

  const sseCodes = useMemo(() => rows.map((r) => r.machine.code), [rows])

  const onSse = useCallback((code: string, update: MachineSseUpdate) => {
    setRows((prev) => prev.map((r) => (r.machine.code === code ? mergeRowWithSse(r, update) : r)))
  }, [])

  const { connectedByCode } = useAllMachineEvents(
    sseCodes,
    Boolean(authChecked && !forbidden && rows.length > 0),
    onSse
  )

  const sseConnectedCount = useMemo(
    () => sseCodes.filter((c) => connectedByCode[c]).length,
    [sseCodes, connectedByCode]
  )

  const kpis = useMemo(() => {
    let slotsReserved = 0
    let slotsBusy = 0
    let queueTotal = 0
    let inProgress = 0
    for (const r of rows) {
      queueTotal += r.queue.length
      inProgress += r.queue.filter((q) => q.item_status === 'in_progress').length
      if (r.withSlots) {
        slotsReserved += r.withSlots.stats.reserved
        slotsBusy += r.withSlots.stats.in_progress + r.withSlots.stats.pending
      }
    }
    const mainReserved = mainInv ? mainInventoryReservedList(mainInv).length : 0
    return { slotsReserved, slotsBusy, queueTotal, inProgress, mainReserved, machineCount: rows.length }
  }, [rows, mainInv])

  if (!authChecked) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen w-full items-center justify-center bg-slate-50 p-8 text-slate-600"
      >
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <span className="mr-2 text-sm">جاري التحقق…</span>
      </div>
    )
  }

  if (forbidden) {
    return (
      <div dir="rtl" className="flex min-h-[50vh] w-full items-center justify-center bg-slate-50 p-8">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <p className="text-lg font-semibold text-slate-900">غير مصرح</p>
          <p className="mt-2 text-sm text-slate-600">ليس لديك صلاحية لعرض شاشة المراقبة. تواصل مع المسؤول لمنحك الوصول.</p>
          <Link
            href="/"
            className="mt-6 inline-block text-sm font-semibold text-indigo-600 hover:underline"
          >
            العودة للوحة التحكم
          </Link>
        </div>
      </div>
    )
  }

  const inventoryStillLoading = loading && mainInv === null

  return (
    <div dir="rtl" className="min-h-screen w-full bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1920px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-md shadow-indigo-500/20">
              <MonitorDot className="h-6 w-6 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">شاشة المراقبة الشاملة</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                مخازن الماكينات والمخزن الرئيسي — تحديث مباشر ومجمع
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
              <Radio
                className={cn(
                  'h-3.5 w-3.5',
                  sseConnectedCount > 0 ? 'text-emerald-600' : 'text-slate-400'
                )}
              />
              <span>
                SSE: {sseConnectedCount}/{rows.length || 0}
              </span>
            </div>
            {lastSync && (
              <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 sm:flex">
                <Activity className="h-3.5 w-3.5 text-indigo-600" />
                آخر مزامنة: {lastSync.toLocaleTimeString('ar-EG')}
              </div>
            )}
            <button
              type="button"
              onClick={() => void fetchAll(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
              تحديث
            </button>
            <Link
              href="/"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              ← لوحة التحكم
            </Link>
          </div>
        </div>

        <div className="mx-auto grid w-full max-w-[1920px] grid-cols-2 gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:grid-cols-3 lg:grid-cols-6 lg:px-8">
          {[
            { label: 'ماكينات', value: kpis.machineCount, color: 'text-violet-700' },
            { label: 'خانات محجوزة', value: kpis.slotsReserved, color: 'text-cyan-700' },
            { label: 'خانات بنشاط', value: kpis.slotsBusy, color: 'text-amber-700' },
            { label: 'بنود الطابور', value: kpis.queueTotal, color: 'text-slate-800' },
            { label: 'جاري التنفيذ', value: kpis.inProgress, color: 'text-emerald-700' },
            { label: 'مخزن رئيسي', value: kpis.mainReserved, color: 'text-pink-700' },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center shadow-sm"
            >
              <p className={cn('text-xl font-black tabular-nums', k.color)}>{k.value}</p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{k.label}</p>
            </div>
          ))}
        </div>
      </header>

      <WorkOrderNewsBar />

      <main className="mx-auto w-full max-w-[1920px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <MainInventoryStrip data={mainInv} loadingInitial={inventoryStillLoading} />
        </section>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-600">
            <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
            <p className="text-sm font-medium">جاري تحميل جميع الماكينات…</p>
          </div>
        ) : (
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              مخازن الماكينات
            </h2>
            {rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center text-slate-500 shadow-sm">
                لا توجد ماكينات نشطة
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3">
                {rows.map((row) => (
                  <div key={row.machine.id} className="relative">
                    {connectedByCode[row.machine.code] && (
                      <span className="absolute end-3 top-3 z-10 flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 shadow-sm">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                        مباشر
                      </span>
                    )}
                    <MachineMonitoringCard row={row} onQueueItemClick={openQueueItemDetail} />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <Sheet
        open={detailOpen}
        onOpenChange={(o) => {
          if (!o) setDetailOpen(false)
        }}
      >
        <SheetContent
          side="left"
          sheetAccessibleTitle="تفاصيل البند والمراحل"
          className="w-full max-w-sm overflow-hidden border-slate-200 bg-white p-0 sm:max-w-md data-[state=closed]:duration-300 data-[state=open]:duration-500"
          dir="rtl"
        >
          <div className="max-h-[90vh] overflow-y-auto">
            <MachineItemDetailPanel
              embedded
              item={detailItem}
              open={detailOpen && !!detailItem}
              machineStepType={detailMachineStepType}
              onAdvanced={async () => {
                await fetchAll(true)
                setDetailItem((current) => {
                  if (!current) return current
                  if (current.item_status === 'pending') return { ...current, item_status: 'in_progress' }
                  if (current.item_status === 'in_progress') return { ...current, item_status: 'completed' }
                  return current
                })
              }}
              onClose={() => {
                setDetailOpen(false)
                setDetailMachineStepType(null)
                void fetchAll(true)
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
