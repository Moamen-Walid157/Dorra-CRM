'use client'

import React, { useState, useEffect, useCallback } from 'react'
import type { RefObject } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { apiClient, machineApi, workOrderItemApi } from '@/lib/api'
import type { MachineWithSlots, MachineQueueItem, MachineSlot } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useMachineEvents, type MachineSseUpdate } from '@/hooks/use-machine-events'
import { useMachineBarcodeScan } from '@/hooks/use-machine-barcode-scan'
import type { ScanSuccess } from '@/lib/machine-scan-types'
import MachineInventoryGrid from './MachineInventoryGrid'
import MachineQueueList from './MachineQueueList'
import MachineItemDetailPanel from './MachineItemDetailSheet'
import { MachineScanResultBanner } from './MachineScanResultBanner'
import { MachineDeliveryHandoffOverlay } from './MachineDeliveryHandoffOverlay'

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

// ─────────────────────────────────────────────────────────────────────────────

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-slate-200', className)} />
}


export interface MachineScreenViewProps {
  machineCode: string
}

/** Standalone full-width machine operator view — `/machine-screen/[code]`. */
export default function MachineScreenView({ machineCode }: MachineScreenViewProps) {
  const router = useRouter()
  const [authChecked, setAuthChecked] = useState(false)
  const [forbidden, setForbidden] = useState(false)
  const [machineDetail, setMachineDetail] = useState<MachineWithSlots | null>(null)
  const [queueItems, setQueueItems] = useState<MachineQueueItem[]>([])
  const [itemFilter, setItemFilter] = useState<ItemFilter>('all')
  const [selectedItem, setSelectedItem] = useState<MachineQueueItem | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [itemDetailRefreshing, setItemDetailRefreshing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sseConnected, setSseConnected] = useState(false)
  const [manualAdvancing, setManualAdvancing] = useState(false)
  const [manualAdvanceError, setManualAdvanceError] = useState<string | null>(null)

  // ── Auth check ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return
    const token = localStorage.getItem('auth_token')
    if (!token) { router.replace('/'); setAuthChecked(true); return }
    try {
      const raw = localStorage.getItem('user')
      const u = raw ? (JSON.parse(raw) as { role?: string | null }) : null
      const isAdmin = (u?.role ?? '').toLowerCase() === 'admin'
      if (!isAdmin) {
        // Allow employees who have the wildcard or the specific machine permission
        try {
          const stored = localStorage.getItem('userPermissions')
          const perms: string[] = stored ? JSON.parse(stored) : []
          const allowed =
            perms.includes('screens.machines_tracking') ||
            perms.includes(`screens.machine.${machineCode}`)
          if (!allowed) setForbidden(true)
        } catch {
          setForbidden(true)
        }
      }
    } catch {
      setForbidden(true)
    } finally {
      setAuthChecked(true)
    }
  }, [router, machineCode])

  // ── Data loading ───────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!machineCode || forbidden || !authChecked) return
    setLoading(true)
    setLoadError(null)
    try {
      const [detailRes, queueRes] = await Promise.all([
        machineApi.getSlotsWithStatus(machineCode),
        machineApi.getMachineQueue(machineCode),
      ])
      if (!detailRes.success || !detailRes.data) {
        setLoadError(detailRes.message || 'تعذر تحميل بيانات الماكينة')
        setMachineDetail(null); setQueueItems([]); return
      }
      setMachineDetail(detailRes.data)
      setQueueItems(queueRes.data ?? [])
      const name = detailRes.data.machine?.name ?? machineCode
      document.title = `${name} — شاشة ماكينة`
    } catch {
      setLoadError('حدث خطأ أثناء تحميل البيانات')
      setMachineDetail(null); setQueueItems([])
    } finally {
      setLoading(false)
    }
  }, [machineCode, forbidden, authChecked])

  // Silent background refresh (no loading spinner) — cache-bust so POST scan + GET always sees fresh rows
  const refreshMachineData = useCallback(async () => {
    if (!machineCode || forbidden || !authChecked) return
    try {
      const bust = `${Date.now()}`
      const enc = encodeURIComponent(machineCode)
      const [detailRes, queueRes] = await Promise.all([
        apiClient.get<MachineWithSlots>(`/machines/${enc}/slots?_=${bust}`),
        apiClient.get<MachineQueueItem[]>(`/machines/${enc}/machine-queue?_=${bust}`),
      ])
      if (detailRes.success && detailRes.data) setMachineDetail(detailRes.data)
      if (queueRes.success) setQueueItems(queueRes.data ?? [])
    } catch { /* best-effort */ }
  }, [machineCode, forbidden, authChecked])

  const advanceSelectedManually = useCallback(async () => {
    if (!selectedItem || manualAdvancing) return
    if (selectedItem.item_status !== 'pending' && selectedItem.item_status !== 'in_progress') return
    setManualAdvancing(true)
    setManualAdvanceError(null)
    try {
      const res = await workOrderItemApi.manualAdvance(selectedItem.id, machineCode)
      if (!res.success) {
        setManualAdvanceError(res.message || 'تعذر تقديم المرحلة')
        return
      }
      await refreshMachineData()
      setSelectedItem((current) => {
        if (!current || current.id !== selectedItem.id) return current
        if (current.item_status === 'pending') return { ...current, item_status: 'in_progress' }
        if (current.item_status === 'in_progress') return { ...current, item_status: 'completed' }
        return current
      })
    } catch {
      setManualAdvanceError('تعذر تقديم المرحلة')
    } finally {
      setManualAdvancing(false)
    }
  }, [machineCode, manualAdvancing, refreshMachineData, selectedItem])

  const tokenMatchesQueueItem = useCallback(
    (token: string, q: MachineQueueItem) => {
      const u = token.trim().toUpperCase()
      const norm = (x: string | null | undefined) => (x && String(x).trim().toUpperCase()) || ''
      return (
        norm(q.barcode_start) === u ||
        norm(q.barcode_done) === u ||
        norm(q.work_order_execution_barcode_start) === u ||
        norm(q.work_order_execution_barcode_done) === u
      )
    },
    []
  )

  const onBeforePrScan = useCallback(
    (token: string) => {
      const found = queueItems.find((q) => tokenMatchesQueueItem(token, q))
      if (found) {
        setSelectedItem(found)
        setSheetOpen(true)
        setItemDetailRefreshing(true)
      }
    },
    [queueItems, tokenMatchesQueueItem]
  )

  const onPrScanSuccess = useCallback(
    async (s: ScanSuccess, { scanInputRef }: { scanInputRef: RefObject<HTMLInputElement | null> }) => {
      const queueRes = await machineApi.getMachineQueue(machineCode)
      const list = queueRes.data ?? []
      setQueueItems(list)
      const found = list.find((q) => q.id === s.item_id)
      if (found) {
        const mergedSteps =
          Array.isArray(s.process_steps) && s.process_steps.length > 0
            ? (s.process_steps as unknown as MachineQueueItem['process_steps'])
            : found.process_steps
        setSelectedItem({
          ...found,
          process_steps: mergedSteps,
          step_spec_details: s.step_spec_details ?? undefined,
        })
        setSheetOpen(true)
      }
      scanInputRef.current?.focus()
    },
    [machineCode]
  )

  const onPrScanFinished = useCallback(() => {
    setItemDetailRefreshing(false)
  }, [])

  const {
    scanInputRef,
    scanBuffer,
    setScanBuffer,
    handleScanChange,
    handleScanKeyDown,
    scanning,
    scanResult,
    setScanResult,
    deliveryHandoffModal,
    setDeliveryHandoffModal,
    deliveryModalCountdown,
    deliveryModalAutoCloseRef,
  } = useMachineBarcodeScan({
    machineCode,
    enabled: authChecked && !forbidden,
    refreshData: refreshMachineData,
    onPrScanSuccess,
    onBeforePrScan,
    onPrScanFinished,
  })

  const onSseUpdate = useCallback((update: MachineSseUpdate) => {
    if (update.type !== 'update') return
    const incomingItems = update.items
    if (incomingItems && incomingItems.length > 0) {
      setQueueItems((prev) => {
        const next = [...prev]
        for (const incoming of incomingItems) {
          const status = incoming.item_status as MachineQueueItem['item_status']
          const idx = next.findIndex((q) => q.id === incoming.id)

          // Waiting items must never appear in the queue — remove if present, skip if not.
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

  useMachineEvents({
    machineCode: authChecked && !forbidden ? machineCode : null,
    enabled: Boolean(machineCode && authChecked && !forbidden),
    onUpdate: onSseUpdate,
    onConnectionChange: setSseConnected,
  })

  useEffect(() => {
    if (!authChecked || forbidden) return
    void loadData()
  }, [authChecked, forbidden, loadData])

  // ── Auto-poll every 5 s (tab must be visible) ─────────────────────────────
  useEffect(() => {
    if (!authChecked || forbidden) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void refreshMachineData()
    }, 5000)
    return () => clearInterval(id)
  }, [authChecked, forbidden, refreshMachineData])

  // ── Slot / item click ──────────────────────────────────────────────────────
  function handleItemClick(item: MachineQueueItem) {
    setSelectedItem(item); setSheetOpen(true)
  }
  function handleSlotClick(slot: MachineSlot) {
    if (slot.is_free || !slot.item_id) return
    const item = queueItems.find((q) => q.id === slot.item_id)
    if (item) { setSelectedItem(item); setSheetOpen(true) }
  }

  // ── Guards ─────────────────────────────────────────────────────────────────
  if (!authChecked) {
    return (
      <div dir="rtl" className="flex min-h-screen w-full items-center justify-center bg-slate-50 p-8">
        <p className="text-sm text-slate-500">جاري التحقق...</p>
      </div>
    )
  }
  if (forbidden) {
    return (
      <div dir="rtl" className="flex min-h-[50vh] w-full items-center justify-center p-8">
        <div className="max-w-md rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
          <p className="text-lg font-semibold text-slate-900">غير مصرح</p>
          <p className="mt-2 text-sm text-slate-600">هذه الشاشة للمشرفين فقط.</p>
          <Link href="/" className="mt-6 inline-block text-sm font-semibold text-sky-600 hover:underline">
            العودة للوحة التحكم
          </Link>
        </div>
      </div>
    )
  }

  const displayName = machineDetail?.machine?.name ?? machineCode

  return (
    <div dir="rtl" className="flex min-h-screen w-full flex-col bg-slate-50">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 flex w-full flex-col border-b border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <Link href="/" className="text-sm font-semibold text-slate-600 transition-colors hover:text-slate-900">
            ← العودة
          </Link>
          <h1 className="flex-1 text-center text-lg font-bold text-slate-900">
            {displayName}
            <span className="mr-2 text-sm font-normal text-slate-500">— شاشة المشغّل</span>
          </h1>
          {/* Live polling (2s interval) — indicator reflects connection status */}
          <span
            className={cn(
              'hidden shrink-0 items-center gap-1.5 text-xs font-medium sm:flex',
              sseConnected ? 'text-emerald-600' : 'text-amber-600'
            )}
            title={sseConnected ? 'تحديث مباشر متصل' : 'جاري إعادة الاتصال بالتحديث المباشر…'}
          >
            <span
              className={cn(
                'inline-block h-2 w-2 rounded-full',
                sseConnected ? 'animate-pulse bg-emerald-500' : 'bg-amber-400'
              )}
            />
            {sseConnected ? 'مباشر' : 'مزامنة…'}
          </span>
        </div>

        {/* ── Scan result banner (replaces header row when active) ─────────── */}
        {(scanning || scanResult) && (
          <MachineScanResultBanner
            scanning={scanning}
            result={scanResult}
            onDismiss={() => setScanResult(null)}
          />
        )}
        {deliveryHandoffModal && (
          <MachineDeliveryHandoffOverlay
            payload={deliveryHandoffModal}
            countdown={deliveryModalCountdown}
            scanInputRef={scanInputRef}
            deliveryModalAutoCloseRef={deliveryModalAutoCloseRef}
            onClose={() => setDeliveryHandoffModal(null)}
          />
        )}
      </header>

      {/* ── Barcode scanner input (visible for manual entry + captures USB HID scanner keystrokes) ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 sm:px-6">
        <span className="shrink-0 text-xs font-medium text-slate-500">مسح الباركود:</span>
        <input
          ref={scanInputRef}
          type="text"
          dir="ltr"
          aria-label="مدخل الباركود"
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono tracking-wider text-slate-800 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={scanBuffer}
          placeholder="PR-... أو PD-..."
          onChange={handleScanChange}
          onKeyDown={handleScanKeyDown}
          tabIndex={0}
        />
        <span className="text-[10px] text-slate-400 hidden sm:inline">ماسح USB يعمل تلقائياً</span>
        <button
          type="button"
          disabled={!selectedItem || (selectedItem.item_status !== 'pending' && selectedItem.item_status !== 'in_progress') || manualAdvancing}
          onClick={() => {
            void advanceSelectedManually()
          }}
          className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
          title={selectedItem ? 'تقديم الأيتم المختار من غير باركود' : 'اختار أيتم من القائمة الأول'}
        >
          {manualAdvancing ? 'جاري التقديم…' : 'تقدم يدوي'}
        </button>
      </div>
      {manualAdvanceError ? (
        <p className="border-b border-red-100 bg-red-50 px-4 py-1.5 text-xs text-red-700 sm:px-6">{manualAdvanceError}</p>
      ) : null}

      {/* ── Main row: content shrinks when detail panel is open (inline, no overlay) ─ */}
      <div className="flex min-h-0 w-full flex-1 overflow-hidden">
        <main
          className={cn(
            'min-w-0 flex-1 overflow-y-auto px-4 py-6 transition-[padding] duration-0 ease-out sm:px-6 lg:px-10 xl:px-12',
            sheetOpen && 'xl:pr-6'
          )}
        >
        {loading ? (
          <div className="mx-auto grid w-full max-w-none grid-cols-1 gap-8 xl:grid-cols-2">
            <div className="flex flex-col gap-3">
              <SkeletonBlock className="h-8 w-64" />
              <SkeletonBlock className="min-h-[280px] w-full" />
            </div>
            <div className="flex flex-col gap-3">
              <SkeletonBlock className="h-8 w-48" />
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-16 w-full" />
              ))}
            </div>
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-lg rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-800">
            <p className="font-semibold">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          <div className="mx-auto grid w-full max-w-none grid-cols-1 gap-8 xl:gap-10 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            {/* Left: inventory grid */}
            <div className="flex min-w-0 flex-col gap-4">
              {machineDetail && (
                <div className="flex flex-wrap gap-2">
                  {([
                    { label: 'محجوز',  value: machineDetail.stats.reserved,    color: '#1E293B' },
                    { label: 'فارغ',   value: machineDetail.stats.free,         color: '#9CA3AF' },
                    { label: 'جاري',   value: machineDetail.stats.in_progress,  color: '#F59E0B' },
                    { label: 'مكتمل',  value: machineDetail.stats.completed,    color: '#22C55E' },
                  ] as const).map(({ label, value, color }) => (
                    <span key={label} className="rounded-full px-3 py-0.5 text-xs font-semibold text-white" style={{ background: color }}>
                      {label}: {value}
                    </span>
                  ))}
                </div>
              )}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                {machineDetail
                  ? <MachineInventoryGrid slots={machineDetail.slots} onSlotClick={handleSlotClick} />
                  : <p className="py-8 text-center text-sm text-slate-400">لا توجد بيانات للرف</p>
                }
              </div>

              {/* Scan hint */}
              <p className="text-center text-xs text-slate-400">
                امسح باركود المنتج (PD) بعد انتهاء المرحلة — ماسح USB يعمل تلقائياً
              </p>
            </div>

            {/* Right: queue */}
            <div className="flex min-w-0 flex-col gap-4">
              <h2 className="text-base font-bold text-slate-900">قائمة العمل</h2>
              <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm sm:p-4">
                <MachineQueueList
                  items={queueItems}
                  onItemClick={handleItemClick}
                  filter={itemFilter}
                  onFilterChange={setItemFilter}
                />
              </div>
            </div>
          </div>
        )}
        </main>

        <aside
          className={cn(
            'sticky top-0 flex h-auto min-h-0 shrink-0 overflow-hidden border-slate-200 bg-white transition-[width,opacity,box-shadow] duration-0 ease-out',
            sheetOpen && selectedItem
              ? 'w-[min(24rem,calc(100vw-1.5rem))] border-s opacity-100 shadow-[-6px_0_20px_-6px_rgba(15,23,42,0.12)]'
              : 'w-0 border-0 opacity-0 pointer-events-none shadow-none'
          )}
          aria-hidden={!sheetOpen || !selectedItem}
        >
          <div className="relative h-full min-h-[50vh] w-[min(24rem,calc(100vw-1.5rem))] max-h-[calc(100vh-8rem)] lg:max-h-[calc(100vh-6rem)]">
            <MachineItemDetailPanel
              embedded
              item={selectedItem}
              open={sheetOpen && !!selectedItem}
              detailRefreshing={itemDetailRefreshing}
              machineStepType={machineDetail?.machine?.step_type ?? null}
              machineCode={machineCode}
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
                scanInputRef.current?.focus()
              }}
            />
          </div>
        </aside>
      </div>
    </div>
  )
}

/** URL path segment for a machine code (use in Link href). */
export function machineScreenPath(code: string): string {
  return `/machine-screen/${encodeURIComponent(code)}`
}
