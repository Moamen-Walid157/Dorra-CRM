"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { storeContentsApi, productSizeApi, stockFailureText } from "@/lib/api"
import type { StoreContentRow } from "@/lib/api"
import { Package } from "lucide-react"
import { StockMovementsTable } from "@/components/dashboard/stock-movements-table"

interface ClientInventoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: number
  clientName: string
}

export function ClientInventoryDialog({
  open,
  onOpenChange,
  clientId,
  clientName,
}: ClientInventoryDialogProps) {
  const [items, setItems] = useState<StoreContentRow[]>([])
  const [sizeNames, setSizeNames] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(false)
  const [qty, setQty] = useState<Record<number, string>>({})
  const [reason, setReason] = useState<Record<number, string>>({})
  const [stockError, setStockError] = useState<string | null>(null)
  const [movesFor, setMovesFor] = useState<number | null>(null)

  const reload = () => {
    if (!clientId) return
    setLoading(true)
    Promise.all([
      storeContentsApi.getByClient(clientId),
      productSizeApi.getAll(),
    ]).then(([invRes, sizesRes]) => {
      setLoading(false)
      if (invRes.success && invRes.data) setItems(invRes.data)
      else setItems([])
      if (sizesRes.success && sizesRes.data) {
        const map: Record<number, string> = {}
        ;(sizesRes.data as { id: number; name: string }[]).forEach((s) => {
          map[s.id] = s.name
        })
        setSizeNames(map)
      } else setSizeNames({})
    })
  }

  useEffect(() => {
    if (!open || !clientId) return
    setStockError(null)
    reload()
  }, [open, clientId])

  const withdraw = async (row: StoreContentRow) => {
    if (!row.id) return
    const amount = Number(qty[row.id] || 0)
    const why = (reason[row.id] || "").trim()
    if (amount < 1 || why === "") {
      setStockError("الصرف يحتاج كمية وسبباً.")
      return
    }
    setStockError(null)
    const res = await storeContentsApi.adjust(row.id, { direction: "decrease", quantity: amount, reason: why })
    if (!res.success) {
      setStockError(stockFailureText(res))
      return
    }
    reload()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-white border border-slate-200 shadow-xl">
        <DialogHeader className="border-b border-slate-200 pb-4">
          <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="h-6 w-6 text-slate-700" />
            مخزون العميل — {clientName}
          </DialogTitle>
        </DialogHeader>
        <div className="pt-4">
          {stockError ? (
            <p className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="sheet-stock-error">{stockError}</p>
          ) : null}
          {loading ? (
            <div className="py-12 flex justify-center">
              <div className="h-8 w-8 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-slate-500 text-center py-8">لا يوجد مخزون مسجل لهذا العميل</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="py-3 px-3 font-semibold text-slate-700">نوع المخزون</th>
                    <th className="py-3 px-3 font-semibold text-slate-700">المقاس</th>
                    <th className="py-3 px-3 font-semibold text-slate-700">الكمية</th>
                    <th className="py-3 px-3 font-semibold text-slate-700">صرف بسبب</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id ?? `${row.farkh_type}-${row.product_size_id}`} className="border-b border-slate-100 align-top">
                      <td className="py-3 px-3 text-slate-800">{row.farkh_type}</td>
                      <td className="py-3 px-3 text-slate-700">
                        {sizeNames[row.product_size_id] ?? `#${row.product_size_id}`}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900">{row.quantity}</td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-2">
                          <Input className="w-20" type="number" min={1} placeholder="كمية" value={row.id ? (qty[row.id] ?? "") : ""} onChange={(e) => row.id && setQty((prev) => ({ ...prev, [row.id as number]: e.target.value }))} />
                          <Input className="min-w-[140px] flex-1" placeholder="السبب مطلوب" required value={row.id ? (reason[row.id] ?? "") : ""} onChange={(e) => row.id && setReason((prev) => ({ ...prev, [row.id as number]: e.target.value }))} />
                          <Button type="button" size="sm" variant="outline" onClick={() => void withdraw(row)}>صرف</Button>
                          {row.id ? (
                            <Button type="button" size="sm" variant="ghost" onClick={() => setMovesFor(movesFor === row.id ? null : (row.id ?? null))}>الحركات</Button>
                          ) : null}
                        </div>
                        {row.id && movesFor === row.id ? (
                          <StockMovementsTable stockType="company_sheet" stockId={row.id} />
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
