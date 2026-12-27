"use client"

import { useState } from "react"
import { workOrderApi, stockFailureText, type WorkOrder } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StockMovementsTable } from "@/components/dashboard/stock-movements-table"

interface WorkOrderFlowBarProps {
  order: WorkOrder
  onChanged: (order: WorkOrder) => void
}

interface OrderMaterialLine {
  stock_type?: string
  product_material_id?: number
  product_size_id?: number
  client_id?: number
  quantity?: number
  label?: string
  farkh_type?: string
}

function materialLines(order: WorkOrder): OrderMaterialLine[] {
  const raw = order.inventory_deduction as unknown
  return Array.isArray(raw)
    ? (raw as OrderMaterialLine[]).filter((line) => line?.stock_type === "material")
    : []
}

export function WorkOrderFlowBar({ order, onChanged }: WorkOrderFlowBarProps) {
  const [wasteIndex, setWasteIndex] = useState(0)
  const materials = materialLines(order)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [total, setTotal] = useState(String(order.total ?? ""))
  const [wasteQty, setWasteQty] = useState("5")
  const [creditAmount, setCreditAmount] = useState(String(order.total ?? ""))
  const [creditReason, setCreditReason] = useState("")
  const balance = order.client?.balance

  const run = async (action: () => Promise<{ success: boolean; data?: WorkOrder; message?: string; item?: string; available?: number; required?: number }>) => {
    setBusy(true)
    setError(null)
    setMessage(null)
    const res = await action()
    setBusy(false)
    if (!res.success || !res.data) {
      setError(stockFailureText(res))
      return
    }
    onChanged(res.data)
    setMessage(res.message ?? "تم")
  }

  const confirm = () => run(async () => {
    const res = await workOrderApi.update(order.id, { status: "confirmed" })
    return { ...res, data: res.data }
  })

  const cancel = () => run(async () => {
    const res = await workOrderApi.update(order.id, { status: "cancelled", reason: "إلغاء قبل بدء الإنتاج" })
    return res
  })

  const saveTotal = () => run(async () => {
    const amount = Number(total)
    const res = await workOrderApi.update(order.id, {
      sections: [{
        sectionTitle: "طباعة",
        parts: [{ label: "تعديل الإجمالي", quantity: 1, unitPrice: amount, total: amount }],
      }],
    })
    return res
  })

  const start = () => run(() => workOrderApi.startExecution(order.id))

  const completeWithWaste = async () => {
    setBusy(true)
    setError(null)
    const fresh = await workOrderApi.get(order.id)
    let current = fresh.success && fresh.data ? fresh.data : order
    const steps = Array.isArray(current.steps_progress) ? current.steps_progress : []
    const pending = steps.filter((step) => step.status !== "completed")
    const targets = pending.length > 0 ? pending : [{ id: "start", title: "", status: "available" }]
    for (let index = 0; index < targets.length; index += 1) {
      const step = targets[index]
      const currentMaterials = materialLines(current)
      const selectedMaterial = currentMaterials[wasteIndex] ?? currentMaterials[0]
      const deduction = selectedMaterial ?? (Array.isArray(current.inventory_deduction) ? current.inventory_deduction[0] : current.inventory_deduction)
      const last = index === targets.length - 1
      const waste = last && deduction && Number(wasteQty) > 0
        ? [{
            farkh_type: String((deduction as { farkh_type?: string }).farkh_type ?? ""),
            product_size_id: Number((deduction as { product_size_id?: number }).product_size_id ?? 0),
            quantity: Number(wasteQty),
            reason: "هالك",
            ...(selectedMaterial
              ? {
                  stock_type: "material",
                  product_material_id: Number(selectedMaterial.product_material_id),
                  client_id: Number(selectedMaterial.client_id ?? 0),
                }
              : {}),
          }]
        : undefined
      const res = await workOrderApi.completeExecutionStep(current.id, String(step.id), waste)
      if (!res.success || !res.data) {
        setBusy(false)
        setError(stockFailureText(res))
        return
      }
      current = res.data
    }
    setBusy(false)
    onChanged(current)
    setMessage("تم الإتمام")
  }

  const credit = async () => {
    setBusy(true)
    setError(null)
    const res = await workOrderApi.balanceCredit(order.id, Number(creditAmount), creditReason)
    setBusy(false)
    if (!res.success) {
      setError(res.message || "تعذر إضافة الرصيد")
      return
    }
    const fresh = await workOrderApi.get(order.id)
    if (fresh.success && fresh.data) onChanged(fresh.data)
    setMessage(res.message ?? "تمت إضافة الرصيد")
  }

  return (
    <div className="mx-4 md:mx-6 mb-4 rounded-xl border border-border bg-card p-4 space-y-3" data-testid="flow-bar">
      <p className="text-sm font-semibold">إجراءات أمر الشغل</p>
      <p data-testid="flow-snapshot" className="text-sm text-slate-700">
        الحالة {order.status} / الإنتاج {order.production_status ?? "—"} / الرصيد {balance ?? "—"} / الإجمالي {order.total}
      </p>
      {materials.length > 0 && (
        <div className="rounded-lg border p-3 text-sm" data-testid="order-material-stock">
          <p className="mb-1 font-semibold">خامات أمر الشغل</p>
          <ul className="space-y-1">
            {materials.map((line, i) => (
              <li key={i}>
                {line.label || "خامة"} — {line.quantity} — {Number(line.client_id) > 0 ? "مخزون العميل" : "مخزون الشركة"}
              </li>
            ))}
          </ul>
          {(order.status === "draft" || order.status === "pending") && (
            <p className="mt-1 text-xs text-muted-foreground">تُخصم هذه الكميات عند تأكيد أمر الشغل.</p>
          )}
        </div>
      )}
      {balance != null && balance < 0 && (
        <p data-testid="balance-warning" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          تنبيه: رصيد العميل سالب ({balance.toFixed(2)}).
        </p>
      )}
      {message && <p className="text-sm text-emerald-700">{message}</p>}
      {error && <p data-testid="flow-error" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {(order.status === "draft" || order.status === "pending") && (
          <Button type="button" disabled={busy} onClick={() => void confirm()}>تأكيد</Button>
        )}
        {order.status !== "completed" && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void cancel()}>إلغاء</Button>
        )}
        {order.status === "confirmed" && (
          <Button type="button" disabled={busy} onClick={() => void start()}>بدء التنفيذ</Button>
        )}
        {order.status === "in_production" && (
          <Button type="button" disabled={busy} onClick={() => void completeWithWaste()}>إتمام مع هالك</Button>
        )}
      </div>
      {order.status === "pending" && (
        <div className="flex flex-wrap items-end gap-2">
          <Input className="w-32" type="number" value={total} onChange={(e) => setTotal(e.target.value)} />
          <Button type="button" variant="outline" disabled={busy} onClick={() => void saveTotal()}>حفظ الإجمالي</Button>
        </div>
      )}
      {order.status === "in_production" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>كمية الهالك عند الإتمام</span>
          <Input aria-label="كمية الهالك" className="w-24" type="number" min={0} value={wasteQty} onChange={(e) => setWasteQty(e.target.value)} />
          {materials.length > 0 && (
            <select
              aria-label="خامة الهالك"
              className="h-10 rounded-md border bg-background px-2 text-sm"
              value={wasteIndex}
              onChange={(e) => setWasteIndex(Number(e.target.value))}
            >
              {materials.map((line, i) => (
                <option key={i} value={i}>
                  {line.label || "خامة"} — {Number(line.client_id) > 0 ? "مخزون العميل" : "مخزون الشركة"}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Input className="w-28" type="number" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} />
        <Input className="min-w-[160px]" placeholder="سبب إضافة الرصيد" value={creditReason} onChange={(e) => setCreditReason(e.target.value)} />
        <Button type="button" variant="outline" disabled={busy} onClick={() => void credit()}>
          إضافة رصيد المدير
        </Button>
      </div>
      <StockMovementsTable
        workOrderId={order.id}
        title="حركات مخزون أمر الشغل"
        refreshKey={`${order.status}-${order.production_status}-${order.total}`}
      />
    </div>
  )
}
