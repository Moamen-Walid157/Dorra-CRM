"use client"

import { ShieldOff } from "lucide-react"

interface AccessDeniedProps {
  message?: string
}

export function AccessDenied({ message }: AccessDeniedProps) {
  return (
    <div
      dir="rtl"
      className="flex flex-col items-center justify-center h-full min-h-[400px] gap-3 text-center p-8"
    >
      <ShieldOff className="h-12 w-12 text-muted-foreground/40" />
      <h2 className="text-lg font-semibold text-foreground">غير مصرح</h2>
      <p className="text-sm text-muted-foreground max-w-xs">
        {message ?? "ليس لديك الصلاحية اللازمة لعرض هذه الصفحة. تواصل مع المسؤول لمنحك الوصول."}
      </p>
    </div>
  )
}
