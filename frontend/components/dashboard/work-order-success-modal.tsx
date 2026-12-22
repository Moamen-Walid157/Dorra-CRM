"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function WorkOrderSuccessModal({
  open,
  invoiceNumber,
  printing,
}: {
  open: boolean
  invoiceNumber: string
  printing: boolean
}) {
  return (
    <Dialog open={open}>
      <DialogContent
        dir="rtl"
        className="max-w-sm overflow-hidden border-0 p-0 shadow-[0_24px_60px_rgba(22,112,93,0.22)] [&>button]:hidden"
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <div className="bg-gradient-to-b from-emerald-50 via-white to-white px-6 pb-7 pt-8 text-center">
          <div className="wo-success-pop mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-emerald-50 shadow-[0_10px_30px_rgba(16,185,129,0.22)]">
            <svg viewBox="0 0 52 52" className="h-16 w-16" aria-hidden="true">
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
          <DialogHeader className="items-center space-y-2 text-center sm:text-center">
            <DialogTitle className="text-xl font-bold text-slate-900">تم حفظ أمر الشغل</DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              {invoiceNumber ? `رقم الفاتورة ${invoiceNumber}` : "تم إتمام الحفظ بنجاح"}
            </DialogDescription>
          </DialogHeader>
          <p className="mt-4 text-sm font-medium text-emerald-700">
            {printing ? "جاري طباعة إيصال العميل..." : "تم إرسال إيصال العميل للطباعة"}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
