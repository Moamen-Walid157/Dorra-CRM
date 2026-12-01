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

export function WorkOrderFlowBar({ order, onChanged }: WorkOrderFlowBarProps) {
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
      const deduction = Array.isArray(current.inventory_deduction) ? current.inventory_deduction[0] : current.inventory_deduction
      const last = index === targets.length - 1
      const waste = last && deduction && Number(wasteQty) > 0
        ? [{
            farkh_type: String((deduction as { farkh_type?: string }).farkh_type ?? ""),
            product_size_id: Number((deduction as { product_size_id?: number }).product_size_id ?? 0),
            quantity: Number(wasteQty),
            reason: "هالك",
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
        <Input className="w-24" type="number" min={1} value={wasteQty} onChange={(e) => setWasteQty(e.target.value)} />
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
