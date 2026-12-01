"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { financeRequest, formatMoney } from "@/lib/finance-api"

export type SafeOption = {
  id: number
  code: string
  name_ar: string
  currency: string
  type?: string
  current_balance?: string
  is_active?: boolean
  parent_id?: number | null
}

export type PageMeta = { current_page: number; last_page: number; total: number }

export const STATUS_LABEL: Record<string, string> = {
  draft: "مسودة",
  pending_approval: "بانتظار الاعتماد",
  posted: "مرحّل",
  rejected: "مرفوض",
  reversed: "معكوس",
  pending: "قيد الاستلام",
  received: "مستلم",
  closed: "مقفل",
  reopened: "أُعيد فتحه",
  cleared: "محصّل",
  deposited: "مودع",
  bounced: "مرتجع",
  returned: "معاد",
  partial: "جزئي",
  paid: "مسدد",
  unpaid: "غير مسدد",
}

export const TX_LABEL: Record<string, string> = {
  receipt_in: "قبض",
  payment_out: "صرف",
  transfer_in: "تحويل وارد",
  transfer_out: "تحويل صادر",
  opening_balance: "رصيد افتتاح",
  adjustment: "تسوية",
  reversal: "قيد عكسي",
}

export const AGING_LABEL: Record<string, string> = {
  current: "جاري",
  "1_30": "1–30 يوم",
  "31_60": "31–60 يوم",
  "61_90": "61–90 يوم",
  "90_plus": "أكثر من 90",
}

export function labelOf(map: Record<string, string>, value?: string | null) {
  if (!value) return "—"
  return map[value] || value
}

export function day(value?: string | null) {
  if (!value) return "—"
  return String(value).slice(0, 10)
}

export function useSafes() {
  const [safes, setSafes] = useState<SafeOption[]>([])
  const reload = () => {
    financeRequest<{ items: SafeOption[] }>("/safes?per_page=100&active=1").then((res) => {
      if (res.success) setSafes(res.data?.items || [])
    })
  }
  useEffect(() => { reload() }, [])
  return { safes, reload }
}

export function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function SelectField({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <label className="space-y-1 text-sm">
      <span className="mb-1 block font-semibold">{label}</span>
      <select className="h-10 w-full rounded-lg border border-[#e2d8f0] bg-white px-2" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  )
}

export function SafeSelect({ label, value, onChange, safes, allowEmpty = false }: { label: string; value: string; onChange: (value: string) => void; safes: SafeOption[]; allowEmpty?: boolean }) {
  return (
    <SelectField label={label} value={value} onChange={onChange}>
      {allowEmpty && <option value="">الكل</option>}
      {!allowEmpty && <option value="">اختر خزينة</option>}
      {safes.map((safe) => (
        <option key={safe.id} value={safe.id}>
          {safe.name_ar} ({safe.code}) — {formatMoney(safe.current_balance, safe.currency)}
        </option>
      ))}
    </SelectField>
  )
}

export function DataTable({ headers, rows, actions }: { headers: string[]; rows: ReactNode[][]; actions?: (ReactNode | null)[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#e2d8f0] bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-[#f7f3fb] text-[#4e2775]">
          <tr>
            {headers.map((header) => <th key={header} className="px-3 py-2 text-right font-semibold">{header}</th>)}
            {actions && <th className="px-3 py-2 text-right font-semibold">إجراء</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-[#f0eaf8]">
              {row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-2">{cell}</td>)}
              {actions && <td className="px-3 py-2">{actions[index]}</td>}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td className="px-3 py-6 text-[#7a6a8a]" colSpan={headers.length + (actions ? 1 : 0)}>لا توجد بيانات</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export function Pager({ meta, page, onPage }: { meta: PageMeta; page: number; onPage: (page: number) => void }) {
  if (meta.last_page <= 1) return null
  return (
    <div className="flex items-center justify-between text-sm text-[#7a6a8a]">
      <span>{meta.total} سجل</span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>السابق</Button>
        <span className="px-2 py-1">{page} / {meta.last_page}</span>
        <Button size="sm" variant="outline" disabled={page >= meta.last_page} onClick={() => onPage(page + 1)}>التالي</Button>
      </div>
    </div>
  )
}

export function AgingCards({ buckets }: { buckets?: Record<string, string> }) {
  if (!buckets) return null
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
      {Object.entries(AGING_LABEL).map(([key, label]) => (
        <div key={key} className="rounded-xl border border-[#e2d8f0] bg-white p-3">
          <p className="text-xs text-[#7a6a8a]">{label}</p>
          <p className="font-semibold text-[#4e2775]">{formatMoney(buckets[key])}</p>
        </div>
      ))}
    </div>
  )
}

export function StatementTable({ lines }: { lines?: { date?: string; label?: string; debit?: string; credit?: string; balance?: string }[] }) {
  return (
    <DataTable
      headers={["التاريخ", "البيان", "مدين", "دائن", "الرصيد"]}
      rows={(lines || []).map((line) => [day(line.date), line.label || "—", formatMoney(line.debit), formatMoney(line.credit), formatMoney(line.balance)])}
    />
  )
}

export function usePaged<T>(path: string, query: Record<string, string | number | undefined>) {
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<T[]>([])
  const [meta, setMeta] = useState<PageMeta>({ current_page: 1, last_page: 1, total: 0 })
  const [loading, setLoading] = useState(false)
  const key = JSON.stringify(query)

  const load = async (next = 1) => {
    const params = new URLSearchParams()
    Object.entries(query).forEach(([name, value]) => {
      if (value !== undefined && value !== "") params.set(name, String(value))
    })
    params.set("page", String(next))
    params.set("per_page", "20")
    setLoading(true)
    const res = await financeRequest<{ items: T[]; meta: PageMeta }>(`${path}?${params.toString()}`)
    setLoading(false)
    if (res.success && res.data) {
      setRows(res.data.items || [])
      setMeta(res.data.meta || { current_page: next, last_page: 1, total: res.data.items?.length || 0 })
      setPage(next)
    }
    return res
  }

  useEffect(() => { void load(1) }, [path, key])

  return { rows, meta, page, loading, load, setPage: (next: number) => void load(next) }
}
