"use client"

import { useEffect, useState } from "react"
import { stockMovementsApi, type StockMovementRow } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const TYPE_LABEL: Record<string, string> = {
  IN: "إضافة",
  OUT: "صرف",
  RETURN: "إرجاع",
  ADJUST: "تسوية",
  WASTE: "هدر",
}

interface StockMovementsTableProps {
  stockType?: "company_sheet" | "client_inventory"
  stockId?: number
  workOrderId?: number
  title?: string
  refreshKey?: string | number
}

export function StockMovementsTable({ stockType, stockId, workOrderId, title = "حركات المخزون", refreshKey }: StockMovementsTableProps) {
  const [rows, setRows] = useState<StockMovementRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      const res = workOrderId
        ? await stockMovementsApi.forWorkOrder(workOrderId)
        : stockType && stockId
          ? await stockMovementsApi.forStock(stockType, stockId)
          : null
      if (cancelled) return
      setLoading(false)
      if (!res) {
        setRows([])
        return
      }
      if (res.success && res.data) setRows(res.data)
      else {
        setRows([])
        setError(res.message ?? "تعذر تحميل الحركات")
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [stockType, stockId, workOrderId, refreshKey])

  return (
    <div className="mt-3" data-testid="stock-movements">
      <p className="mb-2 text-sm font-semibold text-slate-800">{title}</p>
      {loading ? <SectionLoader variant="compact" className="py-4" /> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!loading && rows.length === 0 ? <p className="text-sm text-slate-500">لا توجد حركات</p> : null}
      {rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-2 py-2">التاريخ</th>
                {rows.some((row) => row.label) && <th className="px-2 py-2">الخامة والمقاس</th>}
                <th className="px-2 py-2">النوع</th>
                <th className="px-2 py-2">الكمية</th>
                <th className="px-2 py-2">قبل</th>
                <th className="px-2 py-2">بعد</th>
                <th className="px-2 py-2">المستخدم</th>
                <th className="px-2 py-2">السبب</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-100">
                  <td className="px-2 py-2">{row.created_at ?? "—"}</td>
                  {rows.some((r) => r.label) && <td className="px-2 py-2">{row.label || "—"}</td>}
                  <td className="px-2 py-2">{TYPE_LABEL[row.type] ?? row.type}</td>
                  <td className="px-2 py-2">{row.quantity}</td>
                  <td className="px-2 py-2">{row.quantity_before}</td>
                  <td className="px-2 py-2">{row.quantity_after}</td>
                  <td className="px-2 py-2">{row.user_name ?? "—"}</td>
                  <td className="px-2 py-2">{row.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
