"use client"

import { cn } from "@/lib/utils"
import type { InventoryStand, InventoryStandCell } from "@/lib/types/inventory-stands"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StandGrid } from "@/components/inventory/StandGrid"

export function StandCard({
  stand,
  highlightCellId,
  onAdminReleaseCell,
}: {
  stand: InventoryStand
  highlightCellId?: number
  onAdminReleaseCell?: (cell: InventoryStandCell) => void
}) {
  const isMain = stand.type === "main"
  const reserved = stand.stats?.reserved ?? 0
  const free = stand.stats?.free ?? 0
  const total = stand.stats?.total ?? (stand.rows * stand.columns)

  return (
    <Card className={cn("border-2", isMain ? "border-blue-200" : "border-emerald-200")}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-right">{stand.name}</CardTitle>
            <div className="mt-1 text-xs text-muted-foreground text-right">
              {isMain ? "رئيسي" : `ماكينة: ${stand.machine_name ?? "—"}`}
            </div>
          </div>
          <span
            className={cn(
              "px-2.5 py-1 rounded-full text-xs font-semibold",
              isMain ? "bg-blue-100 text-blue-800" : "bg-emerald-100 text-emerald-800"
            )}
          >
            {isMain ? "رف رئيسي" : "رف ماكينة"}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-muted text-muted-foreground">
            {reserved} محجوز
          </span>
          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            {free} فارغ
          </span>
          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-muted/50 text-muted-foreground">
            {total} إجمالي
          </span>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <StandGrid
          stand={stand}
          highlightCellId={highlightCellId}
          onCellClick={
            onAdminReleaseCell
              ? (cell) => cell.status === "reserved" && onAdminReleaseCell(cell)
              : undefined
          }
        />
      </CardContent>
    </Card>
  )
}

