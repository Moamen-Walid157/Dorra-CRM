'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { ClipboardList, LayoutGrid, Maximize2, MonitorPlay } from 'lucide-react'
import { machineApi } from '@/lib/api'
import type { Machine, MachineWithSlots, MachineQueueItem, MachineSlot } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useMachineEvents, type MachineSseUpdate } from '@/hooks/use-machine-events'
import MachineInventoryGrid from './MachineInventoryGrid'
import MachineQueueList from './MachineQueueList'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import MachineItemDetailPanel from './MachineItemDetailSheet'
import { machineScreenPath } from './MachineScreenView'

// ─── Constants ────────────────────────────────────────────────────────────────

const STEP_CATEGORIES = [
  { key: 'all',    label: 'الكل' },
  { key: 'طباعة',  label: 'ماكينات الطباعة' },
  { key: 'سلوفان', label: 'ماكينات السلوفان' },
  { key: 'ريجة',   label: 'ماكينات الريجة' },
  { key: 'تغليف',  label: 'ماكينات التغليف' },
  { key: 'تجليد',  label: 'ماكينات التجليد' },
]

const STEP_COLORS: Record<string, string> = {
  طباعة:  '#3B82F6',
  سلوفان: '#EC4899',
  ريجة:   '#8B5CF6',
  تغليف:  '#F59E0B',
  تجليد:  '#10B981',
}

const VALID_TYPES = new Set(['طباعة', 'سلوفان', 'ريجة', 'تغليف', 'تجليد'])

// ─── Helper ───────────────────────────────────────────────────────────────────

function getMachineStepType(machine: Machine): string {
  const t = String(machine.step_type ?? '').trim()
  if (VALID_TYPES.has(t)) return t
  // Legacy fallback: name keyword match
  const name = machine.name.toLowerCase()
  if (name.includes('سلوفان')) return 'سلوفان'
  if (name.includes('ريجة'))   return 'ريجة'
  if (name.includes('تغليف'))  return 'تغليف'
  if (name.includes('تجليد'))  return 'تجليد'
  return 'طباعة'
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-slate-200', className)} />
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ItemFilter = 'all' | 'pending' | 'in_progress' | 'completed'

function normalizeSseProcessSteps(
  raw: unknown
): MachineQueueItem['process_steps'] {
  if (raw == null) return null
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed)
        ? (parsed as MachineQueueItem['process_steps'])
        : null
    } catch {
      return null
    }
  }
  return Array.isArray(raw) ? (raw as MachineQueueItem['process_steps']) : null
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface MachineScreensTabProps {
  /**
   * When null/undefined → show all machines (admin mode).
   * When an array of codes → show only machines whose code is in the list (employee mode).
   * An empty array means the employee has no individual machine permissions.
   */
  allowedMachineCodes?: string[] | null
  /** Whether to show the "أوامر الشغل" link button */
  showWorkOrders?: boolean
  /** Whether to show the "فتح شاشة المراقبة" link button */
  showMonitoring?: boolean
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MachineScreensTab({
  allowedMachineCodes,
  showWorkOrders = true,
  showMonitoring = true,
}: MachineScreensTabProps = {}) {
  const [machines, setMachines] = useState<Machine[]>([])
  const [stepFilter, setStepFilter] = useState<string>('all')
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null)
  const [machineDetail, setMachineDetail] = useState<MachineWithSlots | null>(null)
  const [queueItems, setQueueItems] = useState<MachineQueueItem[]>([])
  const [itemFilter, setItemFilter] = useState<ItemFilter>('all')
  const [selectedItem, setSelectedItem] = useState<MachineQueueItem | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [loadingMachines, setLoadingMachines] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [sseConnected, setSseConnected] = useState(false)

  // Load machines
  useEffect(() => {
    setLoadingMachines(true)
    machineApi.getAll()
      .then((res) => { setMachines(res.data ?? []) })
      .catch(() => { setMachines([]) })
      .finally(() => setLoadingMachines(false))
  }, [])

  // Machines visible to this user (permission-filtered)
  const permittedMachines = useMemo(() => {
    if (!allowedMachineCodes) return machines // null → all machines (admin)
    const codeSet = new Set(allowedMachineCodes)
    return machines.filter((m) => codeSet.has(m.code))
  }, [machines, allowedMachineCodes])

  // Further filtered by step-type category pill
  const filteredMachines = useMemo(
    () =>
      stepFilter === 'all'
        ? permittedMachines
        : permittedMachines.filter((m) => getMachineStepType(m) === stepFilter),
    [permittedMachines, stepFilter]
  )

  // Load slots + queue when machine selected
  const selectMachine = useCallback(async (machine: Machine) => {
    setSelectedMachine(machine)
    setSseConnected(false)
    setLoadingDetail(true)
    setMachineDetail(null)
    setQueueItems([])
    setItemFilter('all')
    try {
      const [detailRes, queueRes] = await Promise.all([
        machineApi.getSlotsWithStatus(machine.code),
        machineApi.getMachineQueue(machine.code),
      ])
      setMachineDetail(detailRes.data ?? null)
      setQueueItems(queueRes.data ?? [])
    } catch {
      setMachineDetail(null)
      setQueueItems([])
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  const refreshMachineData = useCallback(async () => {
    if (!selectedMachine) return
    try {
      const [detailRes, queueRes] = await Promise.all([
        machineApi.getSlotsWithStatus(selectedMachine.code),
        machineApi.getMachineQueue(selectedMachine.code),
      ])
      setMachineDetail(detailRes.data ?? null)
      setQueueItems(queueRes.data ?? [])
    } catch {
      // best-effort
    }
  }, [selectedMachine])

  const onSseUpdate = useCallback((update: MachineSseUpdate) => {
    if (update.type !== 'update') return
    const incomingItems = update.items
    if (incomingItems && incomingItems.length > 0) {
      setQueueItems((prev) => {
        const next = [...prev]
        for (const incoming of incomingItems) {
          const status = incoming.item_status as MachineQueueItem['item_status']
          const idx = next.findIndex((q) => q.id === incoming.id)

          // Waiting items never belong in the operator queue — remove if present.
          if (status === 'waiting') {
            if (idx !== -1) next.splice(idx, 1)
            continue
          }

          const steps = normalizeSseProcessSteps(incoming.process_steps)
          if (idx !== -1) {
            const cur = next[idx]
            next[idx] = {
              ...cur,
              item_name: incoming.item_name,
              item_status: status,
              machine_slot_label: incoming.machine_slot_label,
              work_order_id: incoming.work_order_id,
              invoice_number: incoming.invoice_number ?? cur.invoice_number,
              process_steps: steps ?? cur.process_steps,
            }
          } else {
            next.push({
              id: incoming.id,
              item_name: incoming.item_name,
              item_status: status,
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
        return next
      })
    }
    const incomingSlots = update.slots
    if (incomingSlots && incomingSlots.length > 0) {
      setMachineDetail((prev) => {
        if (!prev) return prev
        const updatedSlots = [...prev.slots]
        for (const incoming of incomingSlots) {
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
              item_status:
                (incoming.item_status as MachineSlot['item_status']) ?? cur.item_status,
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
        return { ...prev, slots: updatedSlots, stats: newStats }
      })
    }
  }, [])

  const onSseConnectionChange = useCallback((open: boolean) => {
    setSseConnected(open)
  }, [])

  useMachineEvents({
    machineCode: selectedMachine?.code ?? null,
    enabled: Boolean(selectedMachine),
    onUpdate: onSseUpdate,
    onConnectionChange: onSseConnectionChange,
  })

  function handleItemClick(item: MachineQueueItem) {
    setSelectedItem(item)
    setSheetOpen(true)
  }

  function handleSlotClick(slot: MachineSlot) {
    if (slot.is_free || !slot.item_id) return
    const item = queueItems.find((q) => q.id === slot.item_id)
    if (item) {
      setSelectedItem(item)
      setSheetOpen(true)
    }
  }

  return (
    <div dir="rtl" className="flex flex-col gap-6 p-1">
      {/* Title */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">شاشات الماكينات</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            اختر ماكينة لعرض رف المخزون وقائمة العمل.
          </p>
        </div>
        {(showWorkOrders || showMonitoring) && (
          <div className="flex flex-wrap items-center gap-2 justify-end">
            {showWorkOrders && (
              <button
                type="button"
                onClick={() =>
                  window.open('/machine-screens/work-orders', '_blank', 'noopener,noreferrer')
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50"
              >
                <ClipboardList className="h-4 w-4 ms-1" aria-hidden />
                أوامر الشغل
              </button>
            )}
            {showWorkOrders && (
              <button
                type="button"
                onClick={() =>
                  window.open('/machine-screens/work-orders/board', '_blank', 'noopener,noreferrer')
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50"
              >
                <LayoutGrid className="h-4 w-4 ms-1" aria-hidden />
                لوحة التتبع
              </button>
            )}
            {showMonitoring && (
              <button
                type="button"
                onClick={() =>
                  window.open('/operations-monitoring', '_blank', 'noopener,noreferrer')
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:from-violet-500 hover:to-indigo-500 hover:shadow-lg"
              >
                <MonitorPlay className="h-4 w-4" aria-hidden />
                فتح شاشة المراقبة
              </button>
            )}
          </div>
        )}
      </div>

      {/* Category filter pills */}
      <div className="flex flex-wrap gap-2">
        {STEP_CATEGORIES.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setStepFilter(key)}
            className={cn(
              'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors border',
              stepFilter === key
                ? 'border-transparent text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
            style={
              stepFilter === key
                ? { background: key === 'all' ? '#1E293B' : (STEP_COLORS[key] ?? '#6366F1') }
                : {}
            }
          >
            {label}
          </button>
        ))}
      </div>

      {/* Machine cards */}
      {loadingMachines ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
          {Array.from({ length: 8 }).map((_, i) => <SkeletonBlock key={i} className="h-28" />)}
        </div>
      ) : filteredMachines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-12 text-center text-sm text-slate-400 px-4">
          {permittedMachines.length === 0
            ? (allowedMachineCodes != null
                ? 'لا توجد ماكينات مرخّصة لك في النظام.'
                : 'لا توجد ماكينات نشطة في النظام.')
            : 'لا توجد ماكينات في هذا القسم.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
          {filteredMachines.map((machine) => {
            const stepType = getMachineStepType(machine)
            const color = STEP_COLORS[stepType] ?? '#6366F1'
            const isSelected = selectedMachine?.id === machine.id
            const reserved = machine.reserved_slots_count ?? 0
            const total = machine.sub_inventory_slots_count ?? 25
            const pct = total > 0 ? Math.round((reserved / total) * 100) : 0

            return (
              <div
                key={machine.id}
                className={cn(
                  'relative rounded-xl border-2 bg-white text-right transition-all hover:-translate-y-0.5 hover:shadow-md',
                  isSelected ? 'shadow-md' : 'border-slate-200'
                )}
                style={isSelected ? { borderColor: color } : {}}
              >
                <Link
                  href={machineScreenPath(machine.code)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="فتح ملء الشاشة"
                  className="absolute top-2 end-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Maximize2 className="h-4 w-4" aria-hidden />
                </Link>
                <button
                  type="button"
                  onClick={() => void selectMachine(machine)}
                  className="relative w-full p-3 pt-10 text-right"
                >
                  {/* Color dot */}
                  <div
                    className="absolute top-2.5 start-2.5 h-3 w-3 rounded-full"
                    style={{ background: machine.color ?? color }}
                  />

                  <p className="font-bold text-sm text-slate-900 mb-1 pr-1 leading-tight">{machine.name}</p>

                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold text-white mb-2"
                    style={{ background: color }}
                  >
                    {stepType}
                  </span>

                  <p className="text-[11px] text-slate-500 mb-1.5">
                    محجوز: <strong className="text-slate-700">{reserved}</strong> من {total}
                  </p>

                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Detail panel */}
      {selectedMachine && (
        <div className="border-t border-slate-200 pt-6">
          {loadingDetail ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-3">
                <SkeletonBlock className="h-6 w-48" />
                <SkeletonBlock className="h-48" />
              </div>
              <div className="flex flex-col gap-3">
                <SkeletonBlock className="h-6 w-40" />
                {Array.from({ length: 4 }).map((_, i) => <SkeletonBlock key={i} className="h-16" />)}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Inventory grid */}
              <div className="flex flex-col gap-4">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-base font-bold text-slate-900">
                        {selectedMachine.name} — رف المخزون
                      </h2>
                      {sseConnected ? (
                        <div
                          className="flex items-center gap-1.5"
                          title="متصل بالوقت الفعلي"
                          dir="rtl"
                        >
                          <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                          <span className="text-xs text-gray-400 dark:text-gray-600">مباشر</span>
                        </div>
                      ) : null}
                    </div>
                    <Link
                      href={machineScreenPath(selectedMachine.code)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden />
                      فتح ملء الشاشة
                    </Link>
                  </div>
                  {machineDetail && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {([
                        { label: 'محجوز', value: machineDetail.stats.reserved,     color: '#1E293B' },
                        { label: 'فارغ',  value: machineDetail.stats.free,          color: '#9CA3AF' },
                        { label: 'جاري',  value: machineDetail.stats.in_progress,   color: '#3B82F6' },
                        { label: 'مكتمل', value: machineDetail.stats.completed,     color: '#22C55E' },
                      ] as const).map(({ label, value, color }) => (
                        <span key={label} className="rounded-full px-3 py-0.5 text-xs font-semibold text-white" style={{ background: color }}>
                          {label}: {value}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  {machineDetail ? (
                    <MachineInventoryGrid slots={machineDetail.slots} onSlotClick={handleSlotClick} />
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-6">لا توجد بيانات للرف</p>
                  )}
                </div>
              </div>

              {/* Queue */}
              <div className="flex flex-col gap-4">
                <h2 className="text-base font-bold text-slate-900">قائمة العمل</h2>
                <MachineQueueList
                  items={queueItems}
                  onItemClick={handleItemClick}
                  filter={itemFilter}
                  onFilterChange={setItemFilter}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onOpenChange={(o) => {
          if (!o) setSheetOpen(false)
        }}
      >
        <SheetContent
          side="left"
          sheetAccessibleTitle="تفاصيل البند والمراحل"
          className="w-full max-w-sm overflow-hidden p-0"
          dir="rtl"
        >
          <div className="max-h-[85vh] overflow-y-auto">
            <MachineItemDetailPanel
              embedded
              item={selectedItem}
              open={sheetOpen && !!selectedItem}
              machineStepType={machineDetail?.machine?.step_type ?? null}
              machineCode={selectedMachine?.code ?? null}
              onAdvanced={async () => {
                await refreshMachineData()
                setSelectedItem((current) => {
                  if (!current) return current
                  if (current.item_status === 'pending') return { ...current, item_status: 'in_progress' }
                  if (current.item_status === 'in_progress') return { ...current, item_status: 'completed' }
                  return current
                })
              }}
              onClose={() => {
                setSheetOpen(false)
                void refreshMachineData()
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
