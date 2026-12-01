'use client'

import type { MutableRefObject, RefObject } from 'react'
import type { DeliveryHandoffPayload } from '@/lib/machine-scan-types'

export function MachineDeliveryHandoffOverlay({
  payload,
  countdown,
  onClose,
  scanInputRef,
  deliveryModalAutoCloseRef,
}: {
  payload: DeliveryHandoffPayload
  countdown: number
  onClose: () => void
  scanInputRef: RefObject<HTMLInputElement | null>
  deliveryModalAutoCloseRef: MutableRefObject<ReturnType<typeof setInterval> | null>
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-handoff-title"
    >
      <div className="max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-xl" dir="rtl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="delivery-handoff-title" className="text-lg font-bold text-emerald-900">
            اكتمل الإنتاج ✓
          </h2>
          <div className="flex shrink-0 flex-col items-center gap-0.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
              style={{
                background: `conic-gradient(#10b981 ${(countdown / 5) * 360}deg, #e2e8f0 0deg)`,
              }}
            >
              <span className="tabular-nums text-slate-900">{countdown}</span>
            </div>
            <span className="text-[9px] text-slate-400">ثانية</span>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{payload.message}</p>
        <p className="mt-2 text-xs text-slate-500">
          في مخزن التسليم امسح <span className="font-semibold">نفس باركود الإتمام (PD)</span> من بطاقة أمر
          الشغل لتأكيد التسليم وتحرير الخانة.
        </p>
        <button
          type="button"
          className="mt-6 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 active:bg-emerald-800"
          onClick={() => {
            if (deliveryModalAutoCloseRef.current) {
              clearInterval(deliveryModalAutoCloseRef.current)
              deliveryModalAutoCloseRef.current = null
            }
            onClose()
            scanInputRef.current?.focus()
          }}
        >
          حسناً — إغلاق ({countdown}s)
        </button>
      </div>
    </div>
  )
}
