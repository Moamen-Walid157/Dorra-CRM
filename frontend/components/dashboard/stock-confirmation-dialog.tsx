"use client"

import { useSyncExternalStore } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  currentStockConfirmation,
  resolveStockConfirmation,
  subscribeStockConfirmation,
} from "@/lib/stock-confirmation"

export function StockConfirmationDialog() {
  const current = useSyncExternalStore(subscribeStockConfirmation, currentStockConfirmation, () => null)
  if (!current) return null

  const finish = (confirmed: boolean) => resolveStockConfirmation(current.id, confirmed)
  const slots = current.shortages.some((s) => s.kind === "slot")

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) finish(false)
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[200] bg-black/70" />
        <DialogPrimitive.Content
          dir="rtl"
          className="fixed left-1/2 top-1/2 z-[201] grid max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border bg-background p-6 text-right shadow-lg"
          onPointerDownOutside={(e) => e.preventDefault()}
          data-testid="stock-confirmation-dialog"
        >
          <DialogPrimitive.Title className="flex items-center gap-2 text-lg font-semibold text-amber-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            تنبيه: المخزون غير كافٍ
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-muted-foreground">
            {slots
              ? "لا توجد خانات تخزين متاحة لأمر الشغل. هل تريد إتمام أمر الشغل دون تخصيص خانة؟"
              : "الكمية المتاحة من الخامات لا تكفي لتنفيذ أمر الشغل. هل تريد إتمام أمر الشغل رغم نقص المخزون؟"}
          </DialogPrimitive.Description>

          <div className="space-y-2">
            {current.shortages.map((s, index) => (
              <div key={`${s.item}-${index}`} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                <p className="font-semibold">{s.item}</p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  <span>المتاح: <strong>{s.available}</strong></span>
                  <span>المطلوب: <strong>{s.required}</strong></span>
                  <span>الناقص: <strong>{s.required - s.available}</strong></span>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            {slots
              ? "عند الإتمام سيبدأ تنفيذ أمر الشغل، وسيتم استخدام الخانات المتاحة فقط."
              : "عند الإتمام سيتم خصم الكمية كاملة، ويظهر العجز كرصيد سالب في المخزون حتى تتم إضافة الخامات أو تسوية الجرد."}
          </p>

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => finish(true)}>
              إتمام أمر الشغل
            </Button>
            <Button type="button" variant="outline" onClick={() => finish(false)}>
              رجوع
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
