"use client"

import { useMemo, useState } from "react"
import { RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"
import type { InventoryStand, InventoryStandCell } from "@/lib/types/inventory-stands"
import { useInventoryStands } from "@/hooks/use-inventory-stands"
import { inventoryStandApi } from "@/lib/api"
import { StandCard } from "@/components/inventory/StandCard"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SectionLoader } from "@/components/ui/section-loader"

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="rounded-xl">
      <CardContent className="p-5">
        <div className="text-xs font-semibold text-muted-foreground">{label}</div>
        <div className="mt-2 text-2xl font-bold text-foreground">{value}</div>
      </CardContent>
    </Card>
  )
}

export function InventoryStandsManager() {
  const { stands, loading, error, reload } = useInventoryStands()
  const [selectedCell, setSelectedCell] = useState<{
    stand: InventoryStand
    cell: InventoryStandCell
  } | null>(null)
  const [releasing, setReleasing] = useState(false)

  const totals = useMemo(() => {
    const totalStands = stands.length
    const totalCells = stands.reduce((s, st) => s + (st.stats?.total ?? st.rows * st.columns), 0)
    const reserved = stands.reduce((s, st) => s + (st.stats?.reserved ?? 0), 0)
    const free = stands.reduce((s, st) => s + (st.stats?.free ?? 0), 0)
    return { totalStands, totalCells, reserved, free }
  }, [stands])

  const onConfirmRelease = async () => {
    if (!selectedCell) return
    setReleasing(true)
    try {
      await inventoryStandApi.releaseCell(selectedCell.stand.id, selectedCell.cell.id)
      ;(window as unknown as { showToast?: (m: string, t: string) => void }).showToast?.(
        "تم تحرير المكان بنجاح",
        "success"
      )
      setSelectedCell(null)
      await reload()
    } catch {
      ;(window as unknown as { showToast?: (m: string, t: string) => void }).showToast?.(
        "فشل تحرير المكان",
        "error"
      )
    } finally {
      setReleasing(false)
    }
  }

  if (loading) {
    return (
      <div dir="rtl" className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xl font-bold text-foreground">إدارة الرفوف والمخازن</div>
            <SectionLoader variant="compact" className="mt-1" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl border bg-muted/30 animate-pulse" />
          ))}
        </div>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-[360px] rounded-xl border bg-muted/30 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div dir="rtl" className="space-y-4">
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-right">
          <div className="font-bold">فشل تحميل الرفوف</div>
          <div className="text-sm text-muted-foreground mt-1">{error}</div>
        </div>
        <Button type="button" variant="outline" onClick={() => void reload()}>
          إعادة المحاولة
        </Button>
      </div>
    )
  }

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xl font-bold text-foreground">إدارة الرفوف والمخازن</div>
          <div className="text-sm text-muted-foreground mt-0.5">عرض الحجز والتحرير للأماكن</div>
        </div>
        <Button type="button" variant="outline" onClick={() => void reload()} className="gap-2">
          <RefreshCw className="w-4 h-4" />
          تحديث
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard label="إجمالي الرفوف" value={String(totals.totalStands)} />
        <MetricCard label="إجمالي الأماكن" value={String(totals.totalCells)} />
        <MetricCard label="محجوز" value={String(totals.reserved)} />
        <MetricCard label="فارغ" value={String(totals.free)} />
      </div>

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
        {stands.map((stand) => (
          <StandCard
            key={stand.id}
            stand={stand}
            onAdminReleaseCell={(cell) => setSelectedCell({ stand, cell })}
          />
        ))}
      </div>

      <Dialog open={!!selectedCell} onOpenChange={(o) => !o && !releasing && setSelectedCell(null)}>
        <DialogContent dir="rtl" className="text-right">
          <DialogHeader>
            <DialogTitle>تأكيد تحرير المكان</DialogTitle>
          </DialogHeader>
          {selectedCell ? (
            <div className="text-sm text-muted-foreground">
              هل تريد تحرير المكان{" "}
              <span className="font-bold text-foreground">
                {selectedCell.cell.row_label}
                {selectedCell.cell.col_label}
              </span>{" "}
              في{" "}
              <span className="font-bold text-foreground">{selectedCell.stand.name}</span>؟
            </div>
          ) : null}
          <DialogFooter className={cn("gap-2", "sm:flex-row-reverse")}>
            <Button type="button" variant="outline" disabled={releasing} onClick={() => setSelectedCell(null)}>
              إلغاء
            </Button>
            <Button type="button" disabled={releasing} onClick={() => void onConfirmRelease()}>
              {releasing ? "جاري التحرير..." : "تأكيد التحرير"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

