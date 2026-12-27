"use client"

import { useEffect, useMemo, useState } from "react"
import {
  MATERIAL_STOCK_CHANGED,
  materialInventoryApi,
  materialStockError,
  materialStockName,
  stockRequirements,
  type MaterialStockRow,
  type StockSection,
} from "@/lib/material-inventory"

interface Props {
  sections: StockSection[]
  clientId: number
  allFromClient: boolean
  onAllFromClientChange: (value: boolean) => void
}

export function WorkOrderMaterialPreview({
  sections,
  clientId,
  allFromClient,
  onAllFromClientChange,
}: Props) {
  const requirements = useMemo(
    () => stockRequirements(sections, clientId, allFromClient),
    [sections, clientId, allFromClient]
  )
  const [catalogs, setCatalogs] = useState<Record<number, MaterialStockRow[]>>({})
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [refresh, setRefresh] = useState(0)

  const needsCompany = requirements.some((r) => r.client_id === 0)
  const needsClient = requirements.some((r) => r.client_id !== 0)

  useEffect(() => {
    const update = () => setRefresh((n) => n + 1)
    window.addEventListener(MATERIAL_STOCK_CHANGED, update)
    window.addEventListener("focus", update)
    return () => {
      window.removeEventListener(MATERIAL_STOCK_CHANGED, update)
      window.removeEventListener("focus", update)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const owners: number[] = []
    if (needsCompany) owners.push(0)
    if (needsClient && clientId > 0) owners.push(clientId)
    if (owners.length === 0) {
      setLoading(false)
      return
    }
    setLoading(true)
    Promise.all(owners.map(async (owner) => ({ owner, res: await materialInventoryApi.catalog(owner) })))
      .then((results) => {
        if (cancelled) return
        const next: Record<number, MaterialStockRow[]> = {}
        let failure = ""
        for (const { owner, res } of results) {
          if (res.success && res.data && Array.isArray(res.data.rows)) {
            next[owner] = res.data.rows
          } else {
            failure = materialStockError(res)
          }
        }
        setCatalogs(next)
        setError(failure)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [needsCompany, needsClient, clientId, refresh])

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-right" dir="rtl" data-testid="sheet-deduct">
      <div>
        <p className="text-sm font-semibold text-slate-800">الخامات التي ستُخصم من المخزون</p>
        <p className="mt-1 text-xs text-slate-500">
          تُحسب تلقائياً من الخامة والمقاس وعدد الورق في بنود أمر الشغل. يتم الخصم عند تأكيد الأمر، ولا تُخصم المسودات أو الأوامر المعلقة حتى تأكيدها.
        </p>
      </div>

      {requirements.length === 0 ? (
        <p className="text-sm text-slate-500">لا توجد بنود طباعة تستهلك خامات في هذا الأمر.</p>
      ) : (
        <>
          {clientId > 0 && (
            <fieldset className="flex flex-wrap items-center gap-4 text-sm text-slate-800">
              <legend className="mb-1 text-xs font-medium text-slate-600">مصدر الخامات</legend>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="work-order-stock-source"
                  checked={!allFromClient}
                  onChange={() => onAllFromClientChange(false)}
                />
                حسب كل بند (مخزون الشركة افتراضياً)
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="work-order-stock-source"
                  checked={allFromClient}
                  onChange={() => onAllFromClientChange(true)}
                />
                كل البنود من مخزون العميل
              </label>
            </fieldset>
          )}

          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <div className="space-y-2">
            {requirements.map((req) => {
              const row = catalogs[req.client_id]?.find(
                (r) =>
                  r.product_material_id === req.product_material_id &&
                  r.product_size_id === req.product_size_id
              )
              const available = row?.quantity ?? 0
              const known = !loading && !error && catalogs[req.client_id] !== undefined
              const insufficient = known && available < req.quantity
              return (
                <div
                  key={req.key}
                  className={`rounded-lg border p-3 text-sm ${
                    insufficient ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      {row ? `${materialStockName(row)} / ${row.size_name}` : loading ? "جاري تحميل المخزون..." : "خامة أو مقاس غير متاح"}
                    </span>
                    <span className="text-xs text-slate-600">
                      {req.client_id ? "مخزون العميل" : "مخزون الشركة"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-slate-700">
                    <span>المطلوب: <strong>{req.quantity}</strong> {row?.unit ?? ""}</span>
                    {known && (
                      <>
                        <span>المتاح: <strong>{available}</strong> {row?.unit ?? ""}</span>
                        {insufficient ? (
                          <span className="font-medium text-red-700">
                            ناقص {req.quantity - available} {row?.unit ?? ""} — يمكنك إتمام أمر الشغل بعد تأكيد التنبيه
                          </span>
                        ) : (
                          <span>المتبقي بعد الخصم: <strong>{available - req.quantity}</strong> {row?.unit ?? ""}</span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
