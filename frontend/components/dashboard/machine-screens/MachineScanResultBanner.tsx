'use client'

import React from 'react'
import { cn } from '@/lib/utils'
import type { ScanResult } from '@/lib/machine-scan-types'

export function MachineScanResultBanner({
  scanning,
  result,
  onDismiss,
}: {
  scanning: boolean
  result: ScanResult | null
  onDismiss: () => void
}) {
  if (scanning) {
    return (
      <div className="flex items-center justify-center gap-3 bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        جاري معالجة الباركود...
      </div>
    )
  }

  if (!result) return null

  if (result.success) {
    const isDone = result.scanType === 'done'
    const isDelivery = result.scanType === 'delivery'
    return (
      <div
        dir="rtl"
        className={cn(
          'flex flex-wrap items-start justify-between gap-3 px-4 py-3 sm:px-6',
          isDelivery || isDone ? 'bg-emerald-600' : 'bg-blue-600'
        )}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xl font-bold text-white">{isDelivery || isDone ? '✓' : '▶'}</span>
          <div>
            <p className="font-bold text-white leading-tight">{result.message}</p>
            {!isDelivery && (
              <p className="text-xs text-white/80 mt-0.5">
                {result.item_name}
                {result.invoice_number ? ` — ${result.invoice_number}` : ''}
                {result.machine_slot_label ? ` — رف: ${result.machine_slot_label}` : ''}
              </p>
            )}
            {isDone && result.delivery_handoff && (
              <p className="mt-2 max-w-xl text-xs font-semibold leading-snug text-white border-t border-white/25 pt-2">
                {result.delivery_handoff.message}
              </p>
            )}
          </div>
          {result.slot_released && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold text-white">
              حُرّر: {result.slot_released}
            </span>
          )}
          {result.unlocked_next && result.unlocked_next.length > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-900">
              فُتح التالي: {result.unlocked_next.map((n) => n.item_name).join('، ')}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-white/70 hover:bg-white/20 hover:text-white"
        >
          إغلاق
        </button>
      </div>
    )
  }

  return (
    <div dir="rtl" className="flex flex-wrap items-center justify-between gap-3 bg-red-600 px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="text-xl font-bold text-white">✗</span>
        <div>
          <p className="font-bold text-white leading-tight">{result.message}</p>
          {result.item_status && (
            <p className="text-xs text-white/80 mt-0.5">الحالة: {result.item_status}</p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-white/70 hover:bg-white/20 hover:text-white"
      >
        إغلاق
      </button>
    </div>
  )
}
