'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { mainInventoryApi, type MainInventorySlot } from '@/lib/api'
import { fetchPublicScanPost } from '@/lib/public-scan-api'
import {
  isWorkOrderItemBarcodeToken,
  parseDeliveryHandoffToken,
  workOrderItemBarcodeIsStart,
} from '@/lib/item-barcode-scan'
import { Loader2, RefreshCw, Unlock } from 'lucide-react'

const COLS = 5

// ── colour logic ──────────────────────────────────────────────────────────────
function slotState(slot: MainInventorySlot): 'free' | 'complete' | 'partial' | 'waiting' {
  if (!slot.is_reserved) return 'free'
  const total     = slot.total_items     ?? 0
  const completed = slot.completed_items ?? 0
  if (total === 0)          return 'waiting'
  if (completed === total)  return 'complete'
  if (completed > 0)        return 'partial'
  return 'waiting'
}

const STATE_STYLE: Record<
  ReturnType<typeof slotState>,
  { bg: string; border: string; text: string; badge: string; label: string }
> = {
  free:     { bg: '#F9FAFB', border: '#E5E7EB', text: '#9CA3AF', badge: '',        label: 'فارغ'       },
  waiting:  { bg: '#FEE2E2', border: '#EF4444', text: '#B91C1C', badge: '#EF4444', label: 'لم يكتمل'   },
  partial:  { bg: '#FEF3C7', border: '#F59E0B', text: '#B45309', badge: '#F59E0B', label: 'جاري'       },
  complete: { bg: '#DCFCE7', border: '#22C55E', text: '#15803D', badge: '#22C55E', label: 'مكتمل ✓'    },
}

/** Strip leading zeros: "MAIN-007" → "7" */
function shortLabel(label: string) {
  const parts = label.split('-')
  if (parts.length >= 2) return parts[parts.length - 1].replace(/^0+/, '') || '0'
  return label
}

// ── Slot cell ─────────────────────────────────────────────────────────────────
function SlotCell({
  slot,
  onClick,
}: {
  slot: MainInventorySlot
  onClick: () => void
}) {
  const state = slotState(slot)
  const s     = STATE_STYLE[state]
  const total = slot.total_items ?? 0
  const done  = slot.completed_items ?? 0

  return (
    <button
      type="button"
      onClick={onClick}
      title={
        slot.is_reserved
          ? `${slot.work_order_number ?? ''}${slot.client_name ? ' — ' + slot.client_name : ''}`
          : slot.slot_label
      }
      style={{
        flex: '1 1 0',
        minWidth: 0,
        minHeight: '72px',
        borderRadius: '8px',
        border: `2px solid ${s.border}`,
        background: s.bg,
        color: s.text,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '3px',
        padding: '6px 4px',
        cursor: slot.is_reserved ? 'pointer' : 'default',
        transition: 'opacity .12s, transform .1s',
        textAlign: 'center',
      }}
    >
      {/* Slot number */}
      <span style={{ fontSize: '13px', fontWeight: 700 }}>
        {shortLabel(slot.slot_label)}
      </span>

      {/* Work order number */}
      {slot.is_reserved && slot.work_order_number && (
        <span
          style={{
            fontSize: '9px',
            fontWeight: 700,
            background: s.badge,
            color: '#fff',
            borderRadius: '10px',
            padding: '1px 6px',
            lineHeight: 1.6,
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {slot.work_order_number.replace('WO-', '')}
        </span>
      )}

      {/* Progress */}
      {slot.is_reserved && total > 0 && (
        <span style={{ fontSize: '8px', opacity: 0.8 }}>
          {done}/{total}
        </span>
      )}
    </button>
  )
}

// ── Detail panel ──────────────────────────────────────────────────────────────
function SlotDetailPanel({
  slot,
  onRelease,
  onClose,
}: {
  slot: MainInventorySlot
  onRelease: () => void
  onClose: () => void
}) {
  const [releasing, setReleasing] = useState(false)
  const [error, setError]         = useState<string | null>(null)

  const state = slotState(slot)
  const s     = STATE_STYLE[state]

  async function handleRelease() {
    setReleasing(true)
    setError(null)
    try {
      const res = await mainInventoryApi.release(slot.id)
      if (!res.success) { setError(res.message ?? 'فشل تحرير الخانة'); return }
      onRelease()
    } catch {
      setError('حدث خطأ في الاتصال')
    } finally {
      setReleasing(false)
    }
  }

  const wo    = slot.work_order
  const total = slot.total_items ?? 0
  const done  = slot.completed_items ?? 0
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div
      dir="rtl"
      className="rounded-xl border border-slate-200 bg-white shadow-md p-5 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-400 font-medium">خانة {slot.slot_label}</p>
          <p className="text-base font-bold text-slate-900 mt-0.5">
            {slot.work_order_number ?? '—'}
          </p>
        </div>
        <span
          className="rounded-full px-3 py-1 text-xs font-semibold"
          style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}` }}
        >
          {s.label}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 text-lg leading-none"
        >
          ✕
        </button>
      </div>

      {/* Work order meta */}
      {wo && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-sm">
          <Row label="أمر الشغل"    value={wo.invoice_number} />
          {slot.client_name && <Row label="العميل"      value={slot.client_name} />}
          {wo.delivery_date && <Row label="تاريخ التسليم" value={new Date(wo.delivery_date).toLocaleDateString('ar-EG')} />}
          <Row label="الحالة" value={wo.status === 'completed' ? 'مكتمل' : wo.status === 'confirmed' ? 'مؤكد' : wo.status} />
        </div>
      )}

      {/* Progress bar */}
      {total > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-500">
            <span>تقدم التنفيذ</span>
            <span>{done} / {total} ({pct}%)</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${pct}%`,
                background: pct === 100 ? '#22C55E' : pct > 0 ? '#F59E0B' : '#EF4444',
              }}
            />
          </div>
        </div>
      )}

      {/* Machine breakdown */}
      {(slot.machine_breakdown ?? []).length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-500">تفصيل الماكينات</p>
          {slot.machine_breakdown!.map((m) => (
            <div
              key={m.machine_id}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs"
            >
              <span className="font-medium text-slate-700">{m.machine_name}</span>
              <span className={m.completed === m.total ? 'text-green-700 font-semibold' : 'text-amber-600'}>
                {m.completed}/{m.total}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      {slot.is_reserved && (
        <div className="pt-1">
          {error && <p className="text-xs text-red-600 mb-2">{error}</p>}
          <button
            type="button"
            disabled={releasing}
            onClick={() => void handleRelease()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-900 disabled:opacity-60 transition-colors"
          >
            <Unlock className="h-4 w-4 shrink-0" aria-hidden />
            {releasing ? 'جاري التحرير...' : 'تحرير الخانة (تم التسليم)'}
          </button>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800 text-right">{value}</span>
    </div>
  )
}

// ── Legend ────────────────────────────────────────────────────────────────────
const LEGEND = [
  { color: '#E5E7EB', label: 'فارغ',     dashed: true  },
  { color: '#EF4444', label: 'لم يكتمل',  dashed: false },
  { color: '#F59E0B', label: 'جاري',      dashed: false },
  { color: '#22C55E', label: 'مكتمل',     dashed: false },
]

// ── Main component ────────────────────────────────────────────────────────────
export default function DeliveryStoreTab() {
  const [slots,    setSlots]    = useState<MainInventorySlot[]>([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  const [selected, setSelected] = useState<MainInventorySlot | null>(null)
  const [scanBuffer, setScanBuffer] = useState('')
  const scanBufferRef = useRef('')
  const [scanFlash, setScanFlash] = useState<{ message: string; ok: boolean } | null>(null)
  const scanInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent === true
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      const res = await mainInventoryApi.get()
      if (!res.success || !res.data) {
        if (!silent) setError(res.message ?? 'فشل تحميل البيانات')
        return
      }
      setSlots(res.data.slots ?? res.data.reserved_slots ?? [])
    } catch {
      if (!silent) setError('حدث خطأ في تحميل البيانات')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    scanInputRef.current?.focus()
  }, [loading, error])

  const processDeliveryScan = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim()

      if (isWorkOrderItemBarcodeToken(trimmed)) {
        if (workOrderItemBarcodeIsStart(trimmed)) {
          setScanFlash({
            message: 'هذا باركود البدء (PR) — في مخزن التسليم امسح باركود الإتمام (PD) فقط.',
            ok: false,
          })
          setTimeout(() => setScanFlash(null), 8000)
          return
        }
        try {
          const { json } = await fetchPublicScanPost(
            `/public/work-orders/delivery-handoff-by-done/${encodeURIComponent(trimmed)}`
          )
          const data = json as {
            success?: boolean
            message?: string
            work_order_id?: number
          } | null
          if (data?.success) {
            setScanFlash({ message: data.message ?? 'تم التسليم', ok: true })
            if (typeof data.work_order_id === 'number') {
              setSelected((prev) =>
                prev?.work_order_id === data.work_order_id ? null : prev
              )
            }
            await load({ silent: true })
            await new Promise((r) => setTimeout(r, 80))
            await load({ silent: true })
          } else {
            setScanFlash({ message: data?.message ?? 'فشل المسح', ok: false })
          }
        } catch {
          setScanFlash({ message: 'خطأ في الاتصال', ok: false })
        }
        setTimeout(() => setScanFlash(null), 10000)
        return
      }

      const dh = parseDeliveryHandoffToken(raw)
      if (!dh) {
        setScanFlash({
          message: 'باركود غير صالح — امسح باركود الإتمام (PD) أو باركود التسليم القديم DH-',
          ok: false,
        })
        setTimeout(() => setScanFlash(null), 8000)
        return
      }
      try {
        const { json } = await fetchPublicScanPost(`/public/work-orders/delivery-handoff/${encodeURIComponent(dh)}`)
        const data = json as {
          success?: boolean
          message?: string
          work_order_id?: number
        } | null
        if (data?.success) {
          setScanFlash({ message: data.message ?? 'تم التسليم', ok: true })
          if (typeof data.work_order_id === 'number') {
            setSelected((prev) =>
              prev?.work_order_id === data.work_order_id ? null : prev
            )
          }
          await load({ silent: true })
          await new Promise((r) => setTimeout(r, 80))
          await load({ silent: true })
        } else {
          setScanFlash({ message: data?.message ?? 'فشل المسح', ok: false })
        }
      } catch {
        setScanFlash({ message: 'خطأ في الاتصال', ok: false })
      }
      setTimeout(() => setScanFlash(null), 10000)
    },
    [load]
  )

  // ── Global keyboard capture for barcode scanners ──────────────────────────
  // Scanners act as HID keyboards; this ensures DH scans work regardless of
  // which element has focus (e.g., after clicking a slot cell).
  useEffect(() => {
    let scannerBuffer = ''
    let lastKeyAt = 0
    let flushTimer: ReturnType<typeof setTimeout> | null = null

    const onGlobalKey = (e: KeyboardEvent) => {
      const target = e.target
      if (target === scanInputRef.current) {
        return
      }

      const now = Date.now()
      const gap = now - lastKeyAt
      lastKeyAt = now

      if (gap > 400) scannerBuffer = ''  // fresh start after long pause

      if (e.key === 'Enter') {
        if (flushTimer) { clearTimeout(flushTimer); flushTimer = null }
        const token = scannerBuffer.trim()
        scannerBuffer = ''
        if (token) void processDeliveryScan(token)
        return
      }

      if (e.key.length === 1) scannerBuffer += e.key

      // Fallback flush for scanners that don't send Enter
      if (flushTimer) clearTimeout(flushTimer)
      flushTimer = setTimeout(() => {
        flushTimer = null
        const token = scannerBuffer.trim()
        scannerBuffer = ''
        if (token.length >= 4) void processDeliveryScan(token)
      }, 300)
    }

    document.addEventListener('keydown', onGlobalKey)
    return () => {
      document.removeEventListener('keydown', onGlobalKey)
      if (flushTimer) clearTimeout(flushTimer)
    }
  }, [processDeliveryScan])

  // Build rows of COLS
  const rows: MainInventorySlot[][] = []
  for (let i = 0; i < slots.length; i += COLS) rows.push(slots.slice(i, i + COLS))

  const reserved  = slots.filter((s) => s.is_reserved).length
  const free      = slots.length - reserved
  const completed = slots.filter((s) => slotState(s) === 'complete').length

  return (
    <div dir="rtl" className="flex flex-col gap-6 p-1">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">مخزن التسليم</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            عند اكتمال كل مراحل أمر الشغل، امسح هنا <span className="font-semibold text-slate-700">باركود الإتمام (PD)</span> نفسه لتأكيد التسليم (لا يُطبع باركود منفصل).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={scanInputRef}
            type="text"
            aria-label="باركود التسليم PD أو DH"
            className="sr-only"
            autoComplete="off"
            value={scanBuffer}
            onChange={(e) => {
              const v = e.target.value
              scanBufferRef.current = v
              setScanBuffer(v)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                const v = scanBufferRef.current.trim()
                scanBufferRef.current = ''
                setScanBuffer('')
                if (v) void processDeliveryScan(v)
              }
            }}
          />
          <button
            type="button"
            onClick={() => scanInputRef.current?.focus()}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            مسح PD (تسليم)
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            تحديث
          </button>
        </div>
      </div>

      {scanFlash && (
        <div
          role="status"
          aria-live="polite"
          className={`sticky top-0 z-20 rounded-xl border-2 px-4 py-3 text-center text-base font-bold text-white shadow-lg ${
            scanFlash.ok
              ? 'border-emerald-500 bg-emerald-600'
              : 'border-red-400 bg-red-700'
          }`}
        >
          {scanFlash.message}
        </div>
      )}

      {/* Stats pills */}
      {!loading && (
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'إجمالي الخانات', value: slots.length, color: '#1E293B' },
            { label: 'مشغولة',         value: reserved,      color: '#F59E0B' },
            { label: 'فارغة',          value: free,           color: '#9CA3AF' },
            { label: 'مكتملة',         value: completed,      color: '#22C55E' },
          ].map(({ label, value, color }) => (
            <span
              key={label}
              className="rounded-full px-3 py-1 text-xs font-semibold text-white"
              style={{ background: color }}
            >
              {label}: {value}
            </span>
          ))}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="text-sm">جاري تحميل مخزن التسليم...</span>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-center text-sm font-semibold text-red-700">
          {error}
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 block mx-auto rounded-lg bg-red-700 px-4 py-2 text-xs text-white hover:bg-red-800"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Grid + Detail */}
      {!loading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
          {/* Grid */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            {rows.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-8">لا توجد خانات مسجّلة</p>
            ) : (
              <div className="flex flex-col gap-2">
                {rows.map((row, ri) => (
                  <div key={ri} className="flex gap-2">
                    {row.map((slot) => (
                      <SlotCell
                        key={slot.id}
                        slot={slot}
                        onClick={() => slot.is_reserved ? setSelected(slot) : undefined}
                      />
                    ))}
                    {/* Padding cells for last short row */}
                    {row.length < COLS &&
                      Array.from({ length: COLS - row.length }).map((_, pi) => (
                        <div key={pi} style={{ flex: '1 1 0', minWidth: 0 }} />
                      ))}
                  </div>
                ))}
              </div>
            )}

            {/* Legend */}
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
              {LEGEND.map(({ color, label, dashed }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div
                    style={{
                      width: 12, height: 12, borderRadius: 3,
                      border: `1.5px ${dashed ? 'dashed' : 'solid'} ${color}`,
                      background: dashed ? 'transparent' : color + '40',
                    }}
                  />
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Detail panel */}
          {selected ? (
            <SlotDetailPanel
              slot={selected}
              onRelease={() => {
                setSelected(null)
                void load()
              }}
              onClose={() => setSelected(null)}
            />
          ) : (
            <div className="hidden lg:flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-400">
              اضغط على خانة مشغولة لعرض التفاصيل
            </div>
          )}
        </div>
      )}
    </div>
  )
}
