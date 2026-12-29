'use client'

import React, { useMemo } from 'react'
import type { MachineSlot } from '@/lib/api'

interface MachineInventoryGridProps {
  slots: MachineSlot[]
  onSlotClick?: (slot: MachineSlot) => void
}

const COLS_PER_ROW = 5

interface CellStyle {
  bg: string
  border: string
  borderStyle: string
  text: string
}

function getCellStyle(slot: MachineSlot): CellStyle {
  if (slot.is_free) {
    return { bg: 'transparent', border: '#D1D5DB', borderStyle: 'dashed', text: '#9CA3AF' }
  }
  if (slot.item_status === 'completed') {
    return { bg: '#DCFCE7', border: '#22C55E', borderStyle: 'solid', text: '#15803D' }
  }
  if (slot.item_status === 'in_progress') {
    return { bg: '#FEF3C7', border: '#F59E0B', borderStyle: 'solid', text: '#B45309' }
  }
  if (slot.item_status === 'pending') {
    return { bg: '#FEE2E2', border: '#EF4444', borderStyle: 'solid', text: '#B91C1C' }
  }
  // waiting or other reserved
  return { bg: '#F3F4F6', border: '#9CA3AF', borderStyle: 'solid', text: '#6B7280' }
}

/** Strip leading machine-code prefix and zeros: "PRINT-007" → "7", "A1" → "A1" */
function shortLabel(label: string): string {
  const parts = label.split('-')
  if (parts.length >= 2) {
    const n = parts[parts.length - 1].replace(/^0+/, '') || '0'
    return n
  }
  return label
}

const LEGEND_ITEMS = [
  { color: '#D1D5DB', label: 'فارغ',        dashed: true  },
  { color: '#EF4444', label: 'لم يبدأ',      dashed: false },
  { color: '#F59E0B', label: 'جاري التنفيذ', dashed: false },
  { color: '#22C55E', label: 'مكتمل',        dashed: false },
]

export default function MachineInventoryGrid({ slots, onSlotClick }: MachineInventoryGridProps) {
  const sorted = useMemo(
    () => [...slots].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    [slots]
  )

  const rows = useMemo(() => {
    const result: MachineSlot[][] = []
    for (let i = 0; i < sorted.length; i += COLS_PER_ROW) {
      result.push(sorted.slice(i, i + COLS_PER_ROW))
    }
    return result
  }, [sorted])

  if (sorted.length === 0) {
    return (
      <p style={{ textAlign: 'center', color: '#9CA3AF', fontSize: 13, padding: '24px 0' }}>
        لا توجد خانات مسجّلة لهذه الماكينة
      </p>
    )
  }

  return (
    <div dir="rtl">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '12px' }}>
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} style={{ display: 'flex', gap: '4px' }}>
            {row.map((slot) => {
              const style  = getCellStyle(slot)
              const isClickable = Boolean(onSlotClick && !slot.is_free)
              const tip = !slot.is_free
                ? `${slot.item_name ?? ''}${slot.invoice_number ? ' — ' + slot.invoice_number : ''}`
                : slot.label

              return (
                <div
                  key={slot.id}
                  onClick={() => { if (slot && onSlotClick) onSlotClick(slot) }}
                  title={tip}
                  style={{
                    flex: '1 1 0',
                    minWidth: 0,
                    minHeight: '56px',
                    borderRadius: '6px',
                    border: `1px ${style.borderStyle} ${style.border}`,
                    background: style.bg,
                    color: style.text,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: isClickable ? 'pointer' : 'default',
                    padding: '4px 2px',
                    textAlign: 'center',
                    gap: '2px',
                    transition: 'opacity .12s',
                  }}
                >
                  <span>{shortLabel(slot.label)}</span>
                  {!slot.is_free && (
                    <span style={{ fontSize: '9px', fontWeight: 400, opacity: 0.8 }}>
                      {slot.item_status === 'completed'
                        ? '✓'
                        : slot.item_status === 'in_progress'
                        ? 'جاري'
                        : slot.item_status === 'pending'
                        ? 'معلّق'
                        : ''}
                    </span>
                  )}
                  {slot.invoice_number && (
                    <span style={{ fontSize: '8px', opacity: 0.7 }}>
                      {slot.invoice_number.replace('WO-', '')}
                    </span>
                  )}
                  {slot.item_name && (
                    <span style={{ fontSize: '8px', fontWeight: 400, opacity: 0.85, lineHeight: 1.2 }}>
                      {slot.item_name}
                    </span>
                  )}
                </div>
              )
            })}
            {/* Pad last row so cells stay same width */}
            {row.length < COLS_PER_ROW &&
              Array.from({ length: COLS_PER_ROW - row.length }).map((_, i) => (
                <div key={`pad-${i}`} style={{ flex: '1 1 0', minWidth: 0 }} />
              ))}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '11px' }}>
        {LEGEND_ITEMS.map(({ color, label, dashed }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                border: `1px ${dashed ? 'dashed' : 'solid'} ${color}`,
                background: dashed ? 'transparent' : color + '33',
              }}
            />
            <span style={{ color: '#6B7280' }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
