"use client"

import { Package } from "lucide-react"

export function MainInventoryScreen() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6" dir="rtl">
      <div className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-sm text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
          <Package className="h-6 w-6 text-muted-foreground" />
        </div>
        <div className="text-lg font-bold text-foreground">شاشة المخزون</div>
        <div className="mt-1 text-sm text-muted-foreground">
          هذه الشاشة قيد التطوير.
        </div>
      </div>
    </div>
  )
}

