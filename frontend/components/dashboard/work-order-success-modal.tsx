"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export type WorkOrderSaveStepState = "wait" | "run" | "done" | "fail" | "skip"

export interface WorkOrderSaveStep {
  key: string
  label: string
  state: WorkOrderSaveStepState
}

export function WorkOrderSuccessModal({
  open,
  invoiceNumber,
  saved,
  percent,
  currentLabel,
  steps,
}: {
  open: boolean
  invoiceNumber: string
  saved: boolean
  percent: number
  currentLabel: string
  steps: WorkOrderSaveStep[]
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)))

  return (
    <Dialog open={open}>
      <DialogContent
        dir="rtl"
        className="max-w-md overflow-hidden border-0 p-0 shadow-[0_24px_60px_rgba(22,112,93,0.22)] [&>button]:hidden"
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <div className="bg-gradient-to-b from-emerald-50 via-white to-white px-6 pb-7 pt-8 text-center">
          {saved ? (
            <div className="wo-success-pop mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 shadow-[0_10px_30px_rgba(16,185,129,0.22)]">
              <svg viewBox="0 0 52 52" className="h-14 w-14" aria-hidden="true">
                <circle
                  className="wo-success-circle"
                  cx="26"
                  cy="26"
                  r="24"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                />
                <path
                  className="wo-success-check"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 27.2 22.2 34.2 37.5 18.5"
                />
              </svg>
            </div>
          ) : (
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50">
              <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-emerald-600 border-t-transparent" />
            </div>
          )}
          <DialogHeader className="items-center space-y-2 text-center sm:text-center">
            <DialogTitle className="text-xl font-bold text-slate-900">
              {saved ? "تم حفظ أمر الشغل" : "جاري حفظ أمر الشغل"}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              {invoiceNumber ? `رقم الفاتورة ${invoiceNumber}` : currentLabel || "جاري تجهيز الحفظ"}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-5 text-right">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs font-medium text-slate-600">
              <span>{currentLabel}</span>
              <span className="tabular-nums text-emerald-700">{clamped}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-[width] duration-200"
                style={{ width: `${clamped}%` }}
              />
            </div>
            <ul className="mt-4 space-y-2">
              {steps
                .filter((step) => step.state !== "skip")
                .map((step) => (
                  <li key={step.key} className="flex items-center justify-between gap-3 text-sm">
                    <span
                      className={
                        step.state === "run"
                          ? "font-semibold text-emerald-800"
                          : step.state === "done"
                            ? "text-slate-700"
                            : step.state === "fail"
                              ? "text-amber-700"
                              : "text-slate-400"
                      }
                    >
                      {step.label}
                    </span>
                    <span className="text-xs font-medium">
                      {step.state === "done"
                        ? "تم"
                        : step.state === "run"
                          ? "جاري"
                          : step.state === "fail"
                            ? "تعذر"
                            : "انتظار"}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
