"use client"

import { useCallback, useMemo, useState } from "react"
import { MapPin, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import type { WorkOrder, WorkOrderItem } from "@/lib/api"
import type { InventoryStand } from "@/lib/types/inventory-stands"
import { inventoryStandApi } from "@/lib/api"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { StandGrid } from "@/components/inventory/StandGrid"

type Placement = {
  key: string
  standId: number | null
  label: string
  cellId: number | null
  cellLabel: string | null
  tone: "main" | "machine" | "empty"
}

function cellText(cell: { row_label?: string; col_label?: string } | null | undefined) {
  if (!cell?.row_label || !cell?.col_label) return null
  return `${cell.row_label}${cell.col_label}`
}

export function WorkOrderPlacementBadge({ workOrder }: { workOrder: WorkOrder }) {
  const items = (workOrder.work_order_items || []) as WorkOrderItem[]

  const placements = useMemo<Placement[]>(() => {
    const list: Placement[] = []

    const mainCellLabel = cellText(workOrder.main_stand_cell)
    list.push({
      key: "main",
      standId: workOrder.main_stand_cell?.stand_id ?? null,
      label: "الرف الرئيسي",
      cellId: workOrder.main_stand_cell?.id ?? null,
      cellLabel: mainCellLabel,
      tone: mainCellLabel ? "main" : "empty",
    })

    const byStand = new Map<number, { standId: number; cellId: number; cellLabel: string; machineName: string }>()
    for (const it of items) {
      const standId = it.stand_id ?? it.stand_cell?.stand_id ?? null
      const cellId = it.cell_id ?? it.stand_cell?.id ?? null
      const cellLabel = cellText(it.stand_cell)
      if (!standId || !cellId || !cellLabel) continue

      const machineName = (it as unknown as { printer_group_name?: string }).printer_group_name ?? "ماكينة"
      if (!byStand.has(standId)) byStand.set(standId, { standId, cellId, cellLabel, machineName })
    }

    for (const v of byStand.values()) {
      list.push({
        key: `stand_${v.standId}`,
        standId: v.standId,
        label: v.machineName,
        cellId: v.cellId,
        cellLabel: v.cellLabel,
        tone: "machine",
      })
    }

    const hasAny = list.some((p) => p.cellLabel)
    if (!hasAny) {
      return [
        {
          key: "empty",
          standId: null,
          label: "لم يُحجز مكان بعد",
          cellId: null,
          cellLabel: null,
          tone: "empty",
        },
      ]
    }

    return list.filter((p) => p.cellLabel)
  }, [items, workOrder.main_stand_cell])

  const [openKey, setOpenKey] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [stand, setStand] = useState<InventoryStand | null>(null)
  const [highlightCellId, setHighlightCellId] = useState<number | undefined>(undefined)

  const loadStand = useCallback(async (standId: number, cellId?: number) => {
    setLoading(true)
    try {
      const s = await inventoryStandApi.get(standId)
      setStand(s)
      setHighlightCellId(cellId)
    } finally {
      setLoading(false)
    }
  }, [])

  if (placements.length === 1 && placements[0]?.tone === "empty") {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
        <MapPin className="w-3.5 h-3.5" />
        لم يُحجز مكان بعد
      </span>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {placements.map((p) => {
        const pillCls =
          p.tone === "main"
            ? "bg-blue-100 text-blue-800 border-blue-200"
            : "bg-teal-100 text-teal-800 border-teal-200"

        const canOpen = !!p.standId && !!p.cellId
        const trigger = (
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
              pillCls,
              canOpen ? "hover:opacity-90 transition-opacity" : "cursor-default"
            )}
            onClick={() => {
              if (!canOpen) return
              setOpenKey((k) => (k === p.key ? null : p.key))
              if (p.standId) void loadStand(p.standId, p.cellId ?? undefined)
            }}
          >
            <MapPin className="w-3.5 h-3.5" />
            {p.label}: {p.cellLabel}
          </button>
        )

        if (!canOpen) return <span key={p.key}>{trigger}</span>

        return (
          <Popover key={p.key} open={openKey === p.key} onOpenChange={(o) => setOpenKey(o ? p.key : null)}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            <PopoverContent dir="rtl" className="w-[360px] sm:w-[420px] p-3">
              {loading || !stand ? (
                <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  جاري تحميل الرف...
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-sm font-bold text-right">{stand.name}</div>
                  <StandGrid stand={stand} highlightCellId={highlightCellId} compact />
                </div>
              )}
            </PopoverContent>
          </Popover>
        )
      })}
    </div>
  )
}

