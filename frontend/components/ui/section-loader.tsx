"use client"

import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

type SectionLoaderVariant = "panel" | "compact" | "table" | "field"

export type SectionLoaderProps = {
  /** Short status text under/beside the spinner */
  label?: string
  variant?: SectionLoaderVariant
  /** Skeleton row count for `table` variant */
  rows?: number
  className?: string
}

/**
 * Premium in-panel loading state (replaces bare "جاري التحميل..." text).
 */
export function SectionLoader({
  label = "جاري التحميل",
  variant = "panel",
  rows = 5,
  className,
}: SectionLoaderProps) {
  if (variant === "field") {
    return (
      <div
        className={cn(
          "h-11 rounded-xl border border-slate-200 bg-slate-50/90 flex items-center justify-center gap-2 text-slate-500 shadow-inner",
          className
        )}
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600" />
        <span className="text-xs font-medium">{label}</span>
      </div>
    )
  }

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex items-center justify-center gap-2.5 text-slate-500",
          className
        )}
        role="status"
        aria-live="polite"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-slate-200/70 animate-ping opacity-40" />
          <Loader2 className="relative h-4 w-4 animate-spin text-slate-600" />
        </span>
        <span className="text-sm font-medium tracking-wide">{label}</span>
      </div>
    )
  }

  if (variant === "table") {
    return (
      <div className={cn("space-y-3 px-4 py-5", className)} role="status" aria-live="polite">
        <div className="flex items-center gap-2.5 mb-1">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
          <span className="text-xs font-medium text-slate-500">{label}</span>
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-9 flex-1 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg hidden sm:block" />
            <Skeleton className="h-9 w-16 rounded-lg hidden md:block" />
          </div>
        ))}
      </div>
    )
  }

  // panel (default)
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 py-14 text-center",
        className
      )}
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200/80 shadow-inner" />
        <span className="absolute -inset-1 rounded-2xl border border-slate-200/80 animate-pulse" />
        <Loader2 className="relative h-6 w-6 animate-spin text-slate-700" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-slate-700 tracking-wide">{label}</p>
        <div className="mx-auto flex items-center justify-center gap-1.5 pt-0.5" aria-hidden>
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" />
        </div>
      </div>
    </div>
  )
}
