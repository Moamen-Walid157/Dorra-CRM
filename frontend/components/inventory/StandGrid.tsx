"use client"

import { cn } from "@/lib/utils"
import type { InventoryStand, InventoryStandCell } from "@/lib/types/inventory-stands"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

interface StandGridProps {
  stand: InventoryStand
  highlightCellId?: number
  onCellClick?: (cell: InventoryStandCell) => void
  compact?: boolean
}

function cellLabel(cell: InventoryStandCell) {
  return `${cell.row_label}${cell.col_label}`
}

export function StandGrid({ stand, highlightCellId, onCellClick, compact = false }: StandGridProps) {
  const rows = ["A", "B", "C", "D", "E"]
  const cols = ["1", "2", "3", "4", "5"]

  const cellByKey = new Map<string, InventoryStandCell>()
  for (const c of stand.cells || []) {
    cellByKey.set(`${c.row_label}_${c.col_label}`, c)
  }

  return (
    <TooltipProvider>
      <div className={cn("rounded-xl border overflow-hidden", compact ? "text-[11px]" : "text-xs")}>
        <div className="grid grid-cols-[36px_repeat(5,minmax(0,1fr))]">
          <div className="bg-muted/30 border-b border-r p-2" />
          {cols.map((c) => (
            <div key={c} className="bg-muted/30 border-b border-r last:border-r-0 p-2 text-center font-semibold text-muted-foreground">
              {c}
            </div>
          ))}

          {rows.map((r) => (
            <div key={r} className="contents">
              <div className="bg-muted/30 border-b border-r p-2 text-center font-semibold text-muted-foreground">
                {r}
              </div>
              {cols.map((c) => {
                const cell = cellByKey.get(`${r}_${c}`)
                if (!cell) {
                  return (
                    <div key={`${r}${c}`} className="border-b border-r last:border-r-0 p-2 bg-background" />
                  )
                }

                const isFree = cell.status === "free"
                const isFinal = cell.status === "reserved" && cell.reserved_for === "final_product"
                const isItem = cell.status === "reserved" && cell.reserved_for === "item"
                const isHighlight = highlightCellId != null && cell.id === highlightCellId

                const base = cn(
                  "relative flex items-center justify-center border-b border-r last:border-r-0",
                  compact ? "h-8" : "h-10",
                  isFree && "bg-background border-dashed border-gray-200 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer",
                  isFinal && "bg-[#1D9E75] text-[#E1F5EE] border-transparent",
                  isItem && "bg-[#185FA5] text-[#E6F1FB] border-transparent",
                  isHighlight && "z-10 animate-[standPulse_0.6s_ease-in-out_2] [@keyframes_standPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}]"
                )

                const content = (
                  <button
                    type="button"
                    className={cn(base, "w-full")}
                    onClick={() => onCellClick?.(cell)}
                    disabled={!onCellClick}
                  >
                    {cell.status === "reserved" ? (
                      <span className={cn("font-bold", compact ? "text-[11px]" : "text-xs")}>{cellLabel(cell)}</span>
                    ) : (
                      <span className="text-muted-foreground">{cellLabel(cell)}</span>
                    )}
                  </button>
                )

                if (compact || cell.status !== "reserved") {
                  return <div key={cell.id}>{content}</div>
                }

                return (
                  <Tooltip key={cell.id}>
                    <TooltipTrigger asChild>{content}</TooltipTrigger>
                    <TooltipContent side="top" align="center">
                      <div className="space-y-1 text-right">
                        <div>أمر شغل: {cell.work_order_id ?? "—"}</div>
                        <div>عميل: {cell.client_name ?? "—"}</div>
                        <div>{cell.work_order_item_ref || "منتج نهائي"}</div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </TooltipProvider>
  )
}

