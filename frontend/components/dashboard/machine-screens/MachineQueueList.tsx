'use client'

import React from 'react'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MachineQueueItem } from '@/lib/api'

type ItemFilter = 'all' | 'pending' | 'in_progress' | 'completed'

interface MachineQueueListProps {
  items: MachineQueueItem[]
  onItemClick: (item: MachineQueueItem) => void
  filter: ItemFilter
  onFilterChange: (f: ItemFilter) => void
}

const STATUS_CONFIG: Record<
  'waiting' | 'pending' | 'in_progress' | 'completed',
  { borderColor: string; badgeBg: string; badgeText: string; label: string }
> = {
  waiting:     { borderColor: '#E5E7EB', badgeBg: '#F9FAFB', badgeText: '#6B7280', label: 'في الانتظار' },
  pending:     { borderColor: '#EF4444', badgeBg: '#FEE2E2', badgeText: '#B91C1C', label: 'لم يبدأ' },
  in_progress: { borderColor: '#F59E0B', badgeBg: '#FEF3C7', badgeText: '#B45309', label: 'جاري التنفيذ' },
  completed:   { borderColor: '#22C55E', badgeBg: '#DCFCE7', badgeText: '#15803D', label: 'مكتمل' },
}

const FILTER_TABS: { key: ItemFilter; label: string }[] = [
  { key: 'all',         label: 'الكل' },
  { key: 'pending',     label: 'لم يبدأ' },
  { key: 'in_progress', label: 'جاري التنفيذ' },
  { key: 'completed',   label: 'مكتمل' },
]

function statusConfig(status: MachineQueueItem['item_status']) {
  return STATUS_CONFIG[status] ?? STATUS_CONFIG.waiting
}

export default function MachineQueueList({
  items,
  onItemClick,
  filter,
  onFilterChange,
}: MachineQueueListProps) {
  const counts: Record<ItemFilter, number> = {
    all:         items.length,
    pending:     items.filter((i) => i.item_status === 'pending').length,
    in_progress: items.filter((i) => i.item_status === 'in_progress').length,
    completed:   items.filter((i) => i.item_status === 'completed').length,
  }

  const visible =
    filter === 'all' ? items : items.filter((i) => i.item_status === filter)

  return (
    <div dir="rtl" className="flex flex-col gap-3">
      {/* Filter tabs */}
      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => onFilterChange(key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors',
              filter === key
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}
          >
            {label}
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                filter === key ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-500'
              )}
            >
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      {/* Items */}
      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-sm text-slate-400">
          لا توجد عناصر في هذه الحالة
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((item) => {
            const cfg = statusConfig(item.item_status)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onItemClick(item)}
                className={cn(
                  'w-full text-right rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm hover:shadow-md hover:border-slate-300 transition-all',
                  item.item_status === 'waiting' && 'opacity-70'
                )}
                style={{ borderRightWidth: '4px', borderRightColor: cfg.borderColor }}
              >
                <div className="flex items-start justify-between gap-2">
                  {/* Left side: name + meta */}
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <span className="font-medium text-sm text-slate-800 truncate">{item.item_name}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Invoice */}
                      {item.invoice_number && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-600">
                          {item.invoice_number}
                        </span>
                      )}
                      {/* Client */}
                      {item.client_name && (
                        <span className="text-[10px] text-slate-400 truncate max-w-[100px]">
                          {item.client_name}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      {/* Machine slot */}
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                          item.machine_slot_label
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'border border-dashed border-slate-300 text-slate-400'
                        )}
                      >
                        {item.machine_slot_label ? `📦 ${item.machine_slot_label}` : 'بدون خانة'}
                      </span>
                      {/* Main slot */}
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                          item.main_slot_label
                            ? 'bg-green-50 text-green-700 border border-green-200'
                            : 'border border-dashed border-slate-300 text-slate-400'
                        )}
                      >
                        {item.main_slot_label ? `🏬 ${item.main_slot_label}` : 'بدون رف'}
                      </span>
                    </div>
                  </div>

                  {/* Right side: status + arrow */}
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{ background: cfg.badgeBg, color: cfg.badgeText }}
                    >
                      {cfg.label}
                    </span>
                    <ChevronLeft className="h-4 w-4 text-slate-300" />
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
