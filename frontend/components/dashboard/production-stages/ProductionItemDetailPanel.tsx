"use client"

import { cn } from "@/lib/utils"
import type { InventoryStandCell } from "@/lib/types/inventory-stands"
import type { WorkOrder, WorkOrderItem } from "@/lib/api"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Check, X } from "lucide-react"

export interface ProductionItemDetailPanelProps {
  item: WorkOrderItem & {
    work_order: WorkOrder & { main_stand_cell: InventoryStandCell | null }
    stand_cell: InventoryStandCell | null
  }
  printerGroupName: string
  onClose: () => void
}

function formatArDate(dateStr?: string | null) {
  if (!dateStr) return "—"
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString("ar-EG", { day: "2-digit", month: "2-digit", year: "numeric" })
}

function woStatusBadge(status?: string | null) {
  const s = (status || "draft").toLowerCase()
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "مسودة", cls: "bg-amber-100 text-amber-800" },
    confirmed: { label: "مؤكد", cls: "bg-blue-100 text-blue-800" },
    completed: { label: "مكتمل", cls: "bg-green-100 text-green-800" },
  }
  return map[s] ?? { label: status || "—", cls: "bg-muted text-muted-foreground" }
}

function itemStatusChip(status: WorkOrderItem["item_status"]) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: "في الانتظار", cls: "bg-muted text-muted-foreground border-border" },
    in_progress: { label: "قيد التنفيذ", cls: "bg-blue-100 text-blue-800 border-blue-200" },
    completed: { label: "مكتمل", cls: "bg-green-100 text-green-800 border-green-200" },
  }
  return map[status] ?? { label: status, cls: "bg-muted text-muted-foreground border-border" }
}

function StandMiniGrid({
  highlight,
  highlightColor,
  title,
  footer,
}: {
  title: string
  highlight: { row: string; col: string } | null
  highlightColor: "machine" | "main"
  footer: React.ReactNode
}) {
  const rows = ["A", "B", "C", "D", "E"]
  const cols = ["1", "2", "3", "4", "5"]
  const bg = highlightColor === "machine" ? "bg-[#185FA5]" : "bg-[#1D9E75]"
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-sm font-bold text-right mb-3">{title}</div>
      <div className="grid grid-cols-[28px_repeat(5,minmax(0,1fr))] rounded-lg overflow-hidden border">
        <div className="bg-muted/30 border-b border-l p-1" />
        {cols.map((c) => (
          <div key={c} className="bg-muted/30 border-b border-l last:border-l-0 p-1 text-center text-[11px] font-semibold text-muted-foreground">
            {c}
          </div>
        ))}
        {rows.map((r) => (
          <div key={r} className="contents">
            <div className="bg-muted/30 border-b border-l p-1 text-center text-[11px] font-semibold text-muted-foreground">
              {r}
            </div>
            {cols.map((c) => {
              const isH = highlight?.row === r && highlight?.col === c
              return (
                <div
                  key={`${r}${c}`}
                  className={cn(
                    "h-8 w-full flex items-center justify-center border-b border-l last:border-l-0 text-[11px] rounded-[4px]",
                    "bg-white dark:bg-gray-900 border-dashed text-muted-foreground",
                    isH && cn(bg, "text-white border-transparent font-medium")
                  )}
                >
                  {isH ? `${r}${c}` : ""}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 text-sm text-right">{footer}</div>
    </div>
  )
}

export function ProductionItemDetailPanel({ item, printerGroupName, onClose }: ProductionItemDetailPanelProps) {
  const wo = item.work_order
  const woStatus = woStatusBadge(wo.status)
  const chip = itemStatusChip(item.item_status)

  const machineHighlight = item.stand_cell ? { row: item.stand_cell.row_label, col: item.stand_cell.col_label } : null
  const mainHighlight = wo.main_stand_cell ? { row: wo.main_stand_cell.row_label, col: wo.main_stand_cell.col_label } : null

  const steps = Array.isArray(item.process_steps) ? item.process_steps : []
  const stepStatus = (s: any): "pending" | "in_progress" | "completed" => {
    const v = (s?.status || s?.state || "").toLowerCase()
    if (v === "completed") return "completed"
    if (v === "in_progress") return "in_progress"
    return "pending"
  }
  const stepTitle = (s: any) => String(s?.title || s?.name || s || "—")

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-3xl max-h-[90vh] overflow-y-auto bg-background">
        <DialogHeader className="flex flex-row-reverse items-center justify-between gap-3">
          <DialogTitle className="text-right">تفاصيل عنصر الإنتاج</DialogTitle>
          <button
            type="button"
            className="rounded-lg border px-3 py-2 text-sm hover:bg-muted/30 transition-colors"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </button>
        </DialogHeader>

        <div className="space-y-6">
          {/* Section A — Work Order Header */}
          <div className="rounded-xl border bg-card p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge className="bg-muted text-foreground">
                رقم الأمر {wo.invoice_number}
              </Badge>
              <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold", woStatus.cls)}>
                {woStatus.label}
              </span>
            </div>
            <div className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{wo.client?.name ?? "—"}</span>
              {" · "}
              التسليم: {formatArDate(wo.delivery_date)}
            </div>
            <div className="text-xs text-muted-foreground">
              حالة التنفيذ: {wo.execution_status ?? "—"}
            </div>
          </div>

          {/* Section B — Item details */}
          <div className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm text-muted-foreground">عنصر ({printerGroupName})</div>
                <div className="text-lg font-bold text-foreground">{item.item_name}</div>
              </div>
              <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold border", chip.cls)}>
                {chip.label}
              </span>
            </div>
            <div className="text-sm">
              <span className="text-muted-foreground">الكمية:</span>{" "}
              <span className="font-bold">{item.quantity}</span>
            </div>
            {item.machine_slot_label ? (
              <div className="text-sm text-muted-foreground">
                الموقع في الماكينة: <span className="font-semibold text-foreground">{item.machine_slot_label}</span>
              </div>
            ) : null}

            <div>
              <div className="text-sm font-semibold text-muted-foreground mb-2">خطوات التنفيذ</div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {steps.length === 0 ? (
                  <span className="text-sm text-muted-foreground">—</span>
                ) : (
                  steps.map((s, idx) => {
                    const st = stepStatus(s)
                    const dotCls =
                      st === "completed"
                        ? "bg-green-500 text-white"
                        : st === "in_progress"
                          ? "bg-blue-500 text-white"
                          : "bg-transparent border border-muted-foreground text-muted-foreground"
                    return (
                      <div key={idx} className="flex items-center gap-2">
                        <div className="flex items-center gap-2">
                          <div className={cn("h-5 w-5 rounded-full flex items-center justify-center text-[10px]", dotCls)}>
                            {st === "completed" ? <Check className="w-3 h-3" /> : null}
                          </div>
                          <span className="text-xs font-medium whitespace-nowrap">{stepTitle(s)}</span>
                        </div>
                        {idx < steps.length - 1 ? <div className="h-px w-6 bg-border" /> : null}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {/* Section C — Stand visualization */}
          <div className="rounded-xl border bg-card p-4">
            <div className="text-sm font-bold text-right mb-3">مواقع الحجز في الرفوف</div>
            <div className="flex flex-col sm:flex-row gap-4">
              <StandMiniGrid
                title={`${printerGroupName} Stand`}
                highlight={machineHighlight}
                highlightColor="machine"
                footer={
                  item.stand_cell ? (
                    <div>
                      موقع العنصر:{" "}
                      <span className="font-bold text-foreground">
                        {item.stand_cell.row_label}
                        {item.stand_cell.col_label}
                      </span>
                    </div>
                  ) : (
                    <span className="inline-flex rounded-full bg-amber-50 text-amber-900 px-3 py-1 text-xs font-semibold">
                      لم يُحجز مكان في رف الماكينة
                    </span>
                  )
                }
              />

              <StandMiniGrid
                title="الرف الرئيسي"
                highlight={mainHighlight}
                highlightColor="main"
                footer={
                  wo.main_stand_cell ? (
                    <div>
                      المكان النهائي:{" "}
                      <span className="font-bold text-foreground">
                        {wo.main_stand_cell.row_label}
                        {wo.main_stand_cell.col_label}
                      </span>
                    </div>
                  ) : (
                    <span className="inline-flex rounded-full bg-amber-50 text-amber-900 px-3 py-1 text-xs font-semibold">
                      لم يُحجز مكان في الرف الرئيسي
                    </span>
                  )
                }
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

