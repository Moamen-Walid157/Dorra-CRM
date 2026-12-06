"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Calculator, Plus, Building2, Users } from "lucide-react"
import { productSizeApi, storeContentsApi, inventoryTypesApi, clientApi, type InventoryTypeItem } from "@/lib/api"
import type { Client } from "@/lib/api"
import { playLowStockAlarm } from "@/lib/low-stock-alarm"
import { SearchableSelect } from "@/components/ui/searchable-select"

const LOW_STOCK_THRESHOLD = 20

interface MaterialSizeFromApi {
  id: number
  name: string
  farkh_type?: string | null
  count_from_a3?: string | null
  length_m?: string | null
  width_m?: string | null
}

type StoreType = "company" | "client"

export function SheetConversionCalculator() {
  const [storeType, setStoreType] = useState<StoreType>("company")
  const [selectedClientId, setSelectedClientId] = useState<number | "">("")
  const [clients, setClients] = useState<Client[]>([])
  const [inventoryTypes, setInventoryTypes] = useState<InventoryTypeItem[]>([])
  const [materialSizes, setMaterialSizes] = useState<MaterialSizeFromApi[]>([])
  const [sizesLoading, setSizesLoading] = useState(true)
  /** totalsByType[typeName][sizeId] = total for that مقاس under that نوع المخزون */
  const [totalsByType, setTotalsByType] = useState<Record<string, Record<string, number>>>({})
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const lowStockAlertedRef = useRef(false)

  useEffect(() => {
    try {
      const raw = typeof window !== "undefined" ? sessionStorage.getItem("inventoryManageClient") : null
      if (raw) {
        const parsed = JSON.parse(raw) as { clientId: number; clientName?: string }
        if (parsed.clientId) {
          setStoreType("client")
          setSelectedClientId(parsed.clientId)
        }
        sessionStorage.removeItem("inventoryManageClient")
      }
    } catch (_) {}
  }, [])

  useEffect(() => {
    let cancelled = false
    inventoryTypesApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      const data = res.data
      setInventoryTypes(data)
      setQuantities((prev) => {
        const next = { ...prev }
        data.forEach((t) => {
          if (next[t.name] === undefined) next[t.name] = ""
        })
        return next
      })
      setTotalsByType((prev) => {
        const next = { ...prev }
        data.forEach((t) => {
          if (next[t.name] === undefined) next[t.name] = {}
        })
        return next
      })
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    productSizeApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      setMaterialSizes((res.data as MaterialSizeFromApi[]) ?? [])
    }).finally(() => { if (!cancelled) setSizesLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (storeType === "client" && !selectedClientId) {
      setTotalsByType((prev) => {
        const next: Record<string, Record<string, number>> = {}
        inventoryTypes.forEach((t) => { next[t.name] = {} })
        return Object.keys(next).length ? next : prev
      })
      return
    }
    if (materialSizes.length === 0 || inventoryTypes.length === 0) return
    let cancelled = false
    const params = storeType === "company"
      ? { store_type: "company" as const }
      : { store_type: "client" as const, client_id: Number(selectedClientId) }
    storeContentsApi.getTotals(params).then((res) => {
      if (cancelled || !res.success || !res.data) return
      const rows = res.data as { farkh_type: string; product_size_id: number; quantity: number }[]
      const next: Record<string, Record<string, number>> = {}
      inventoryTypes.forEach((t) => {
        next[t.name] = {}
      })
      rows.forEach((r) => {
        const typeName = r.farkh_type
        if (next[typeName] === undefined) next[typeName] = {}
        next[typeName][String(r.product_size_id)] = r.quantity
      })
      setTotalsByType(next)

      const lowItems: { typeLabel: string; sizeName: string; qty: number }[] = []
      inventoryTypes.forEach((t) => {
        const typeTotals = next[t.name]
        if (!typeTotals) return
        Object.entries(typeTotals).forEach(([sizeId, qty]) => {
          if (qty <= LOW_STOCK_THRESHOLD) {
            const size = materialSizes.find((s) => String(s.id) === sizeId)
            lowItems.push({ typeLabel: t.name, sizeName: size?.name ?? sizeId, qty })
          }
        })
      })
      if (lowItems.length > 0 && !lowStockAlertedRef.current) {
        lowStockAlertedRef.current = true
        const msg = `مخزون منخفض: ${lowItems.length} مقاس عند ${LOW_STOCK_THRESHOLD} أو أقل — راجع محتويات المخازن`
        if (typeof (window as any).showToast === "function") {
          (window as any).showToast(msg, "warning")
        }
        playLowStockAlarm()
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("تنبيه مخزون — Dorra CRM", { body: msg })
        } else if (typeof Notification !== "undefined" && Notification.permission === "default") {
          Notification.requestPermission().then((p) => {
            if (p === "granted") new Notification("تنبيه مخزون — Dorra CRM", { body: msg })
          })
        }
      }
    })
    return () => { cancelled = true }
  }, [materialSizes.length, inventoryTypes.length, storeType, selectedClientId])

  useEffect(() => {
    if (storeType !== "client") return
    let cancelled = false
    clientApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      setClients(res.data)
    })
    return () => { cancelled = true }
  }, [storeType])

  /** Shared bundle computation — returns the additions array for a given type and qty */
  const buildBundleItems = (typeName: string, q: number) => {
    const sizesForType = materialSizes.filter((s) => (s.farkh_type ?? "") === typeName)
    return sizesForType
      .map((s) => {
        const countFromFarkh = parseInt(String(s.count_from_a3 ?? "0"), 10) || 0
        const amount = q * countFromFarkh
        if (amount <= 0) return null
        return { product_size_id: s.id, quantity: amount }
      })
      .filter((x): x is { product_size_id: number; quantity: number } => x != null)
  }

  const [stockError, setStockError] = useState<string | null>(null)

  const handleAdd = async (typeName: string) => {
    if (storeType === "client" && !selectedClientId) {
      if ((window as any).showToast) (window as any).showToast("اختر العميل أولاً", "error")
      return
    }
    const q = parseInt(quantities[typeName], 10) || 0
    if (q <= 0) return
    const additions = buildBundleItems(typeName, q)
    if (additions.length === 0) {
      const msg =
        "لا توجد مقاسات قابلة للإضافة لهذا النوع — راجع «مقاسات الخامات» وتأكد أن عدد القص من الفرخ (count) أكبر من صفر."
      setStockError(msg)
      if ((window as any).showToast) (window as any).showToast(msg, "error")
      return
    }
    const clientId = storeType === "client" && selectedClientId ? Number(selectedClientId) : undefined
    setStockError(null)
    const res = await storeContentsApi.add(typeName, additions, storeType, clientId)
    if (res.success && res.data) {
      const rows = res.data as { farkh_type: string; product_size_id: number; quantity: number }[]
      const newTypeTotals: Record<string, number> = {}
      rows.forEach((r) => {
        newTypeTotals[String(r.product_size_id)] = r.quantity
      })
      setTotalsByType((prev) => ({ ...prev, [typeName]: newTypeTotals }))
      setQuantities((prev) => ({ ...prev, [typeName]: "" }))
      if ((window as any).showToast) (window as any).showToast("تمت الإضافة", "success")
    } else {
      const stockText = res.item != null && res.available != null && res.required != null
        ? `المخزون غير كافٍ: ${res.item}. المتاح ${res.available}، المطلوب ${res.required}.`
        : (res.message ?? "خطأ")
      setStockError(stockText)
      if ((window as any).showToast) (window as any).showToast(stockText, "error")
    }
  }


  return (
    <div className="space-y-6 max-w-3xl">
      <div className="text-center md:text-right">
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
          <Calculator className="h-8 w-8 text-slate-600" />
          محتويات المخازن
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          أدخل كمية الفرخ واضغط اضافة؛ المربعات تحت كل صف من إعدادات ما قبل الانتاج - مقاسات الخامات
        </p>
      </div>

      {/* Store type: مخازن الشركة | مخازن العملاء */}
      <Card className="border border-slate-200 shadow-sm">
        <CardContent className="p-4">
          <Label className="text-slate-700 font-semibold block mb-3">نوع المخزن</Label>
          <div className="flex flex-wrap gap-4 items-center">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="storeType"
                checked={storeType === "company"}
                onChange={() => {
                  setStoreType("company")
                  setSelectedClientId("")
                }}
                className="rounded border-slate-300 text-slate-800"
              />
              <Building2 className="h-4 w-4 text-slate-600" />
              <span className="text-slate-800">مخازن الشركة</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="storeType"
                checked={storeType === "client"}
                onChange={() => setStoreType("client")}
                className="rounded border-slate-300 text-slate-800"
              />
              <Users className="h-4 w-4 text-slate-600" />
              <span className="text-slate-800">مخازن العملاء</span>
            </label>
            {storeType === "client" && (
              <div className="flex-1 min-w-[200px]">
                <Label htmlFor="store-client" className="text-slate-600 text-xs">العميل</Label>
                <div className="mt-1">
                  <SearchableSelect
                    options={clients.map((c) => ({
                      value: String(c.id),
                      label: `${c.name ?? `#${c.id}`}${c.code ? ` (${c.code})` : ""}`.trim(),
                    }))}
                    value={selectedClientId === "" ? "" : String(selectedClientId)}
                    onValueChange={(v) => setSelectedClientId(v ? Number(v) : "")}
                    placeholder="— اختر العميل —"
                    searchPlaceholder="بحث بالاسم أو الكود..."
                    emptyOption={{ value: "", label: "— اختر العميل —" }}
                    className="text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {stockError ? (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="sheet-store-error">{stockError}</p>
      ) : null}

      {sizesLoading ? (
        <p className="text-slate-500 py-4">جاري تحميل المقاسات...</p>
      ) : inventoryTypes.length === 0 ? (
        <p className="text-slate-500 py-4">لا توجد أنواع مخزون. أضف أنواعاً من المخزون ← انواع المخزون.</p>
      ) : storeType === "client" && !selectedClientId ? (
        <p className="text-slate-500 py-6 text-center">
          اختر العميل من القائمة أعلاه لعرض وإدارة مخزونه. لا تظهر أي بيانات حتى يتم اختيار عميل.
        </p>
      ) : (
        <div className="space-y-6">
          {inventoryTypes.map((type) => (
            <Card key={type.id} className="border border-slate-200 shadow-sm">
              <CardContent className="p-4 pt-4">
                <div className="flex flex-wrap items-end gap-3 mb-4">
                  <div className="min-w-[140px]">
                    <Label className="text-slate-600 text-xs">نوع المخزون</Label>
                    <p className="text-slate-800 font-medium mt-0.5">{type.name}</p>
                  </div>
                  <div className="w-28">
                    <Label htmlFor={`qty-${type.id}`} className="text-slate-600 text-xs">
                      كمية
                    </Label>
                    <Input
                      id={`qty-${type.id}`}
                      type="number"
                      min={0}
                      value={quantities[type.name] ?? ""}
                      onChange={(e) =>
                        setQuantities((prev) => ({ ...prev, [type.name]: e.target.value }))
                      }
                      placeholder="0"
                      className="bg-white border-slate-200 mt-0.5"
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={() => handleAdd(type.name)}
                    className="bg-slate-800 hover:bg-slate-900 text-white gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    اضافة
                  </Button>
                </div>

                {/* Squares: مقاسات لهذا النوع — العدد محسوب من اعدادات المقاسات (العدد من الفرخ) */}
                {(() => {
                  const sizesForThisType = materialSizes.filter((s) => (s.farkh_type ?? "") === type.name)
                  const inputQty = parseInt(quantities[type.name], 10) || 0
                  if (sizesForThisType.length === 0) {
                    return (
                      <p className="text-slate-500 text-sm">
                        لا توجد مقاسات لهذا النوع. أضف مقاسات من إعدادات ما قبل الانتاج ← مقاسات الخامات واختر نوع المخزون «{type.name}».
                      </p>
                    )
                  }
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {sizesForThisType.map((s) => {
                        const typeTotals = totalsByType[type.name] ?? {}
                        const currentTotal = typeTotals[String(s.id)] ?? 0
                        const countFromFarkh = parseInt(String(s.count_from_a3 ?? "0"), 10) || 0
                        const delta = inputQty * countFromFarkh
                        // Always show current stock; delta badge shows ±change on hover/active
                        const isLow = currentTotal <= LOW_STOCK_THRESHOLD
                        return (
                          <div
                            key={s.id}
                            className={`rounded-lg border p-3 text-center ${
                              isLow
                                ? "bg-red-50 border-red-300 text-red-800"
                                : "bg-slate-50 border-slate-200"
                            }`}
                          >
                            <p className={`text-xs mb-0.5 ${isLow ? "text-red-600" : "text-slate-500"}`}>
                              {s.name}
                            </p>
                            <p className={`text-lg font-bold ${isLow ? "text-red-700" : "text-slate-800"}`}>
                              {currentTotal}
                            </p>
                            {delta > 0 && (
                              <p className="text-xs mt-0.5 text-slate-400">
                                <span className="text-green-600">+{delta}</span>
                                {" / "}
                                <span className="text-red-500">−{delta}</span>
                              </p>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                })()}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
