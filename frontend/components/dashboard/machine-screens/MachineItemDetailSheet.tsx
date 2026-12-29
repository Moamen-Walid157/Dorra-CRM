'use client'

import React, { useState } from 'react'
import type { MachineQueueItem } from '@/lib/api'
import { workOrderItemApi } from '@/lib/api'
import { hideWorkOrderDescriptionLine } from '@/lib/work-order-description-filters'
import { cn } from '@/lib/utils'
import { Loader2, X, ScanLine, CheckCircle2 } from 'lucide-react'

// ── Hidden / backend-only label identifiers ──────────────────────────────────
const HIDDEN_LABELS = new Set([
  'machine_id',
  'printer_group_id',
  'product_id',
  'part_index',
  'pipeline_stage',
  'is_assembly',
  'stock_material_id',
  'stock_size_id',
  'stock_quantity',
  'stock_source',
  'stock_base_quantity',
  'stock_base_parts',
  'stock_base_copies',
  'unitPrice',
  'unit_price',
  'سعر الوحدة',
  'السعر',
  'الإجمالي',
  'total',
  'price',
  'سعر',
  'إجمالي',
  'تسعير',
  'كلكة',
])

function isPriceLabel(label: string): boolean {
  return /^سعر |^إجمالي |^تسعير |^سعر$|^إجمالي$|كلكة.*\(للنسخة\)|للنسخة من الجدول/.test(
    label
  )
}

function isPriceValue(value: string): boolean {
  return (
    /ج\.?\s*م|جنيه|EGP|\bج\s*م\b/u.test(value) ||
    /^[\d٠-٩,.\s]+(ج|EGP|ل\.?س)/u.test(value)
  )
}

/**
 * In product-selector work orders, item_name is composite:
 *   "كتاب — طباعة غلاف — الطباعة"  →  step = "الطباعة"
 * In manual work orders it is already the step name:
 *   "الطباعة"  →  step = "الطباعة"
 */
function extractStepName(itemName: string): string {
  const segments = itemName
    .split(/\s*[—–-]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
  return segments[segments.length - 1] ?? itemName.trim()
}

/**
 * Return only the description lines that belong to the step that was scanned.
 *
 * Two-level filter:
 *  1. Find the right BLOCK (invoice section) — exact on section_title, then substring.
 *  2. Within that block, keep only the PART whose label matches the scanned step name.
 *     This prevents cross-step contamination in product-selector work orders where one
 *     section block contains parts for ALL steps (الطباعة + السلوفان + القص…).
 *
 * Strips all price and internal-metadata lines.
 */
function getStepDetails(
  item: MachineQueueItem
): Array<{ label: string; value: string }> {
  const blocks = item.step_spec_details?.blocks
  if (!blocks || blocks.length === 0) return []

  // ── 1. Find the matching block ───────────────────────────────────────────
  const section =
    blocks.find((b) => b.section_title === item.item_name) ??
    blocks.find(
      (b) =>
        b.section_title.includes(item.item_name) ||
        item.item_name.includes(b.section_title)
    )

  if (!section) return []

  // ── 2. Filter parts to only the current step's part ─────────────────────
  const stepName = extractStepName(item.item_name)
  const stepLower = stepName.toLowerCase()

  // Exact label match first, then substring fallback
  let matchingParts = section.parts.filter(
    (p) => p.label.trim().toLowerCase() === stepLower
  )
  if (matchingParts.length === 0) {
    matchingParts = section.parts.filter((p) => {
      const pl = p.label.trim().toLowerCase()
      return pl.includes(stepLower) || stepLower.includes(pl)
    })
  }
  // Ultimate fallback: single-part sections where block = step (manual WO style)
  const partsToFlatten = matchingParts.length > 0 ? matchingParts : section.parts

  // ── 3. Flatten lines and strip prices / metadata ─────────────────────────
  return partsToFlatten
    .flatMap((part) => part.lines ?? [])
    .filter((line) => {
      if (!line.label || !line.value) return false
      const label = line.label.trim()
      const labelLower = label.toLowerCase()
      const base = label.replace(/[:：]\s*$/, '').trim()
      const baseLower = base.toLowerCase()
      if (hideWorkOrderDescriptionLine(line.label)) return false
      if (HIDDEN_LABELS.has(label)) return false
      if (HIDDEN_LABELS.has(labelLower)) return false
      if (HIDDEN_LABELS.has(base)) return false
      if (HIDDEN_LABELS.has(baseLower)) return false
      if (isPriceLabel(label)) return false
      if (isPriceValue(line.value.trim())) return false
      return true
    })
}

// ── StatusBadge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const config = {
    pending: {
      label: 'لم يبدأ',
      cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    },
    in_progress: {
      label: 'جارٍ التنفيذ',
      cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    },
    completed: {
      label: 'مكتمل',
      cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    },
    waiting: {
      label: 'في الانتظار',
      cls: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
    },
  } as const
  const c =
    config[status as keyof typeof config] ?? {
      label: status,
      cls: 'bg-gray-100 text-gray-500',
    }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${c.cls}`}
    >
      {c.label}
    </span>
  )
}

// ── DetailCard ───────────────────────────────────────────────────────────────
function DetailCard({
  label,
  value,
  fullWidth = false,
  accent = false,
}: {
  label: string
  value: string
  fullWidth?: boolean
  accent?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-xl p-3 flex flex-col gap-0.5',
        fullWidth && 'col-span-2',
        accent
          ? 'bg-primary/10 border border-primary/20'
          : 'bg-muted/50 border border-border/40'
      )}
    >
      <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide leading-none">
        {label}
      </span>
      <span className="text-sm font-semibold text-foreground mt-1 leading-tight">
        {value}
      </span>
    </div>
  )
}

// ── Props ────────────────────────────────────────────────────────────────────
export interface MachineItemDetailPanelProps {
  item: MachineQueueItem | null
  /** When false, render nothing (parent may still animate width). */
  open: boolean
  onClose: () => void
  /** Server is refreshing item / step data after a scan. */
  detailRefreshing?: boolean
  /**
   * From machine settings (`machines.step_type`).
   * Kept for API compatibility — filtering is now done by item.item_name.
   */
  machineStepType?: string | null
  /**
   * true = part of machine page layout (narrow column + close control).
   * false = floating panel card.
   */
  embedded?: boolean
  /** Board circle label. When set, replaces the machine-queue status wording. */
  statusLabel?: string | null
  statusClassName?: string | null
  /** Circle number on the tracking board. */
  stageNumber?: number | null
  /** Machine screen code, sent with the manual advance request when known. */
  machineCode?: string | null
  /** Called after a successful manual advance so the parent can refresh. */
  onAdvanced?: () => void | Promise<void>
}

export default function MachineItemDetailPanel({
  item,
  open,
  onClose,
  embedded = true,
  detailRefreshing = false,
  statusLabel = null,
  statusClassName = null,
  stageNumber = null,
  machineCode = null,
  onAdvanced,
}: MachineItemDetailPanelProps) {
  const [advancing, setAdvancing] = useState(false)
  const [advanceError, setAdvanceError] = useState<string | null>(null)

  if (!open || !item) return null

  const canAdvance = item.item_status === 'pending' || item.item_status === 'in_progress'

  const advanceManually = async () => {
    if (!canAdvance || advancing) return
    setAdvancing(true)
    setAdvanceError(null)
    try {
      const res = await workOrderItemApi.manualAdvance(item.id, machineCode)
      if (!res.success) {
        setAdvanceError(res.message || 'تعذر تقديم المرحلة')
        return
      }
      await onAdvanced?.()
    } catch {
      setAdvanceError('تعذر تقديم المرحلة')
    } finally {
      setAdvancing(false)
    }
  }

  const stepDetails = getStepDetails(item)
  // Quantity card is full-width when step detail count is even — keeps grid balanced
  const quantityFullWidth = stepDetails.length % 2 === 0

  const shellCls = embedded
    ? 'flex h-full min-h-0 flex-col bg-white'
    : 'max-h-[85vh] w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col'

  return (
    <div className={cn(shellCls, 'relative')} dir="rtl">

      {/* ── Zone 1: Header (fixed, ~80-100px) ─────────────────────────────── */}
      <div className="shrink-0 border-b border-border/50">
        {embedded && (
          <div className="flex items-center justify-between px-4 pt-2 pb-0">
            <p className="text-xs font-semibold text-slate-500">تفاصيل المرحلة</p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              aria-label="إغلاق اللوحة"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="flex items-start justify-between gap-3 p-4 pt-2 pb-3">
          <div className="flex flex-col gap-1.5 min-w-0">
            <h2 className="text-xl font-bold tracking-tight text-foreground leading-snug">
              {item.item_name}
            </h2>
            <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
              {item.invoice_number && (
                <span className="font-mono">{item.invoice_number}</span>
              )}
              {item.client_name && (
                <>
                  <span className="opacity-40">•</span>
                  <span>{item.client_name}</span>
                </>
              )}
            </div>
          </div>
          <div className="shrink-0 mt-0.5">
            {statusLabel ? (
              <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', statusClassName)}>
                {statusLabel}
              </span>
            ) : (
              <StatusBadge status={item.item_status} />
            )}
          </div>
        </div>
      </div>

      {/* ── Zone 2: Detail cards grid (flex-1, no scroll) ─────────────────── */}
      <div className="flex-1 overflow-hidden p-4 relative">
        {detailRefreshing && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[2px] z-10 rounded-lg">
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>جارٍ التحديث…</span>
            </div>
          </div>
        )}

        {stepDetails.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
            {!detailRefreshing && 'لا توجد تفاصيل لهذه المرحلة'}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {stepDetails.map((line, i) => (
              <DetailCard key={i} label={line.label} value={line.value} />
            ))}

            {/* Quantity — always shown, full-width when even count keeps grid balanced */}
            <DetailCard
              label="الكمية"
              value={String(item.quantity)}
              fullWidth={quantityFullWidth}
              accent
            />

            {/* Machine slot — only when assigned */}
            {item.machine_slot_label && (
              <DetailCard
                label="الخانة"
                value={item.machine_slot_label}
                accent
              />
            )}
          </div>
        )}
      </div>

      {/* ── Zone 3: Action bar (fixed, ~56px) ─────────────────────────────── */}
      <div className="shrink-0 border-t border-border/50 p-4 flex flex-col gap-2 bg-muted/20">
        <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {(item.item_status === 'pending' || item.item_status === 'in_progress') && (
            <>
              <ScanLine className="h-3.5 w-3.5 text-green-500 shrink-0" />
              <span>
                امسح{' '}
                <span className="font-mono font-bold text-green-600 dark:text-green-400">
                  {item.item_status === 'pending' ? 'PR-…' : 'PD-…'}
                </span>{' '}
                {item.item_status === 'pending' ? 'لبدء المرحلة' : 'بعد انتهاء المرحلة'}
              </span>
            </>
          )}
          {item.item_status === 'completed' && (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
              <span className="text-green-600 dark:text-green-400 font-medium">
                تمّت هذه المرحلة
              </span>
            </>
          )}
          {item.item_status === 'waiting' && (
            <span className="text-slate-400">في انتظار المرحلة السابقة</span>
          )}
        </div>
        <span className="text-xs font-mono text-muted-foreground/60 shrink-0">
          مرحلة {stageNumber ?? item.sort_order + 1}
        </span>
        </div>
        {canAdvance ? (
          <button
            type="button"
            onClick={() => {
              void advanceManually()
            }}
            disabled={advancing}
            className="inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {advancing ? 'جاري التقديم…' : item.item_status === 'pending' ? 'تقدم يدوي — ابدأ المرحلة' : 'تقدم يدوي — أنهِ المرحلة'}
          </button>
        ) : null}
        {advanceError ? <p className="text-xs text-red-600">{advanceError}</p> : null}
      </div>
    </div>
  )
}
