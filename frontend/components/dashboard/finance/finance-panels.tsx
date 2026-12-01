"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { financeDownload, financeRequest, formatMoney, newIdempotencyKey, toast } from "@/lib/finance-api"
import { AgingCards, Field, SafeSelect, StatementTable, useSafes } from "./finance-ui"

export function ClientFinancePanel({ clientId }: { clientId: number }) {
  const { safes } = useSafes()
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [statement, setStatement] = useState<Record<string, unknown> | null>(null)
  const [amount, setAmount] = useState("")
  const [safeId, setSafeId] = useState("")

  const load = () => {
    financeRequest<Record<string, unknown>>(`/customer-accounts/${clientId}`).then((res) => {
      if (res.success) setData(res.data || null)
    })
  }
  useEffect(() => { load() }, [clientId])

  const aging = (data?.aging || {}) as { buckets?: Record<string, string> }

  return (
    <div className="space-y-3 rounded-xl border border-[#e2d8f0] bg-[#f7f3fb] p-4">
      <h4 className="font-semibold text-[#4e2775]">الحساب المالي</h4>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <p>رصيد التعاقد المسبق: {formatMoney(data?.prepaid_balance as string)}</p>
        <p>رصيد دائن: {formatMoney(data?.finance_credit as string)}</p>
        <p>المديونية: {formatMoney(data?.outstanding as string)}</p>
        <p>الحد الائتماني: {data?.credit_limit == null ? "بدون حد" : formatMoney(data.credit_limit as string)}</p>
      </div>
      <AgingCards buckets={aging.buckets} />
      <div className="grid gap-2 md:grid-cols-3">
        <SafeSelect label="الخزينة" value={safeId} onChange={setSafeId} safes={safes} />
        <Field label="مبلغ القبض" value={amount} onChange={setAmount} />
        <div className="flex items-end gap-2">
          <Button size="sm" disabled={!safeId || !amount} onClick={async () => {
            const res = await financeRequest("/receipts", { method: "POST", idempotencyKey: newIdempotencyKey(), body: { safe_id: Number(safeId), client_id: clientId, amount } })
            if (!res.success) toast(res.message || "فشل القبض", "error")
            else { toast("تم تسجيل القبض"); setAmount(""); load() }
          }}>تسجيل قبض</Button>
          <Button size="sm" variant="outline" onClick={async () => {
            const res = await financeRequest<Record<string, unknown>>(`/customer-accounts/${clientId}/statement`)
            if (!res.success) toast(res.message || "تعذر الكشف", "error")
            else setStatement(res.data || null)
          }}>كشف الحساب</Button>
          <Button size="sm" variant="outline" onClick={() => financeDownload(`/customer-accounts/${clientId}/statement?export=pdf`, `client-${clientId}.pdf`).catch((e) => toast(e.message, "error"))}>PDF</Button>
        </div>
      </div>
      {statement && <StatementTable lines={statement.lines as { date?: string; label?: string; debit?: string; credit?: string; balance?: string }[]} />}
    </div>
  )
}

export function SupplierFinancePanel({ vendorId }: { vendorId: number }) {
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  useEffect(() => {
    financeRequest<Record<string, unknown>>(`/supplier-accounts/${vendorId}/statement`).then((res) => {
      if (res.success) setData(res.data || null)
    })
  }, [vendorId])
  if (!data) return null
  const party = (data.party || {}) as { closing_balance?: string; name?: string }
  const aging = (data.aging || {}) as { buckets?: Record<string, string> }
  return (
    <div className="space-y-3 rounded-xl border border-[#e2d8f0] bg-[#f7f3fb] p-4">
      <h4 className="font-semibold text-[#4e2775]">الحساب المالي — {party.name || "المورد"}</h4>
      <p className="text-sm">الرصيد المستحق: {formatMoney(party.closing_balance)}</p>
      <AgingCards buckets={aging.buckets} />
      <StatementTable lines={data.lines as { date?: string; label?: string; debit?: string; credit?: string; balance?: string }[]} />
    </div>
  )
}

export function JobProfitPanel({ workOrderId }: { workOrderId: number }) {
  const [row, setRow] = useState<Record<string, string> | null>(null)
  useEffect(() => {
    financeRequest<Record<string, string>>(`/work-orders/${workOrderId}/profitability`).then((res) => {
      if (res.success) setRow(res.data || null)
    })
  }, [workOrderId])
  if (!row) return null
  return (
    <div className="mt-4 rounded-xl border border-[#e2d8f0] p-3 text-sm">
      <p className="mb-2 font-semibold text-[#4e2775]">ربحية أمر الشغل</p>
      <p>الإيراد: {formatMoney(row.revenue)} · التكلفة المباشرة: {formatMoney(row.direct_cost)}</p>
      <p>مجمل الربح: {formatMoney(row.gross_profit)} · الهامش: {row.margin_percent}%</p>
    </div>
  )
}

export function InvoicePaymentPanel({ invoiceId, clientId }: { invoiceId: number; clientId?: number | null }) {
  const { safes } = useSafes()
  const [history, setHistory] = useState<Record<string, unknown>[]>([])
  const [amount, setAmount] = useState("")
  const [safeId, setSafeId] = useState("")
  const load = () => financeRequest<Record<string, unknown>[]>(`/invoices/${invoiceId}/payment-history`).then((res) => res.success && setHistory(res.data || []))
  useEffect(() => { load() }, [invoiceId])
  return (
    <div className="mb-4 space-y-2 rounded-xl border border-[#e2d8f0] p-3">
      <p className="font-semibold text-[#4e2775]">سجل السداد</p>
      {history.length === 0 && <p className="text-sm text-[#7a6a8a]">لا توجد دفعات بعد</p>}
      {history.map((row) => (
        <p key={String(row.id)} className="text-sm">{formatMoney(row.amount as string)} — {String((row.receipt as { receipt_no?: string } | undefined)?.receipt_no || "")}</p>
      ))}
      <div className="grid gap-2 md:grid-cols-3">
        <SafeSelect label="الخزينة" value={safeId} onChange={setSafeId} safes={safes} />
        <Field label="المبلغ" value={amount} onChange={setAmount} />
        <div className="flex items-end">
          <Button size="sm" disabled={!safeId || !amount} onClick={async () => {
            const res = await financeRequest("/receipts", {
              method: "POST",
              idempotencyKey: newIdempotencyKey(),
              body: {
                safe_id: Number(safeId),
                client_id: clientId || null,
                amount,
                allocations: [{ type: "finance_invoice", id: invoiceId, amount }],
              },
            })
            if (!res.success) toast(res.message || "فشل تسجيل الدفعة", "error")
            else { toast("تم تسجيل الدفعة"); setAmount(""); load() }
          }}>تسجيل دفعة</Button>
        </div>
      </div>
    </div>
  )
}
