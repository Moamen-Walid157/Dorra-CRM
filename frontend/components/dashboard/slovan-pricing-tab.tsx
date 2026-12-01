"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { slovanTypeApi, materialSizeSettingApi, slovanPricingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { Package, Ruler, Banknote } from "lucide-react"

const QUANTITY_DEFAULT_FROM = 0
const QUANTITY_DEFAULT_TO = 999999

export interface SlovanPricingTabRow {
  id: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  price: string
}

/** تسعير السلوفان — إعدادات الخامات - السلوفان: نوع (API)، مقاس (API)، سعر */
export function SlovanPricingTab() {
  const { sizes: materialSizes } = useMaterialSizes()

  const [typeId, setTypeId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [price, setPrice] = useState("")
  const [rows, setRows] = useState<SlovanPricingTabRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<SlovanPricingTabRow | null>(null)
  const [typeOptions, setTypeOptions] = useState<{ value: string; label: string }[]>([])
  const [enabledSizeIds, setEnabledSizeIds] = useState<string[]>([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  const sizeOptions = materialSizes
    .filter((s) => enabledSizeIds.includes(s.id))
    .map((s) => ({ value: s.label, label: s.label }))

  // مقاس: hide sizes already saved for the selected type (when not editing that row)
  const availableSizes = sizeOptions.filter(
    (s) =>
      !rows.some(
        (r) =>
          r.typeId === typeId &&
          (r.sizeId === s.value || r.sizeLabel === s.value) &&
          r.id !== editingId
      )
  )

  // النوع: hide types whose مقاسات are all already added (keep current when editing or selected)
  const editingTypeId = editingId ? rows.find((r) => r.id === editingId)?.typeId : null
  const availableTypes = typeOptions.filter((t) => {
    if (editingTypeId && t.value === editingTypeId) return true
    if (t.value === typeId) return true
    const allAdded = sizeOptions.every((s) =>
      rows.some(
        (r) =>
          r.typeId === t.value &&
          (r.sizeId === s.value || r.sizeLabel === s.value)
      )
    )
    return !allAdded
  })

  useEffect(() => {
    let cancelled = false
    setLoadingOptions(true)
    Promise.all([
      slovanTypeApi.getAll(),
      materialSizeSettingApi.get("slovan_sizes"),
    ]).then(([typesRes, sizesRes]) => {
      if (cancelled) return
      if (typesRes.success && typesRes.data && Array.isArray(typesRes.data)) {
        setTypeOptions(
          (typesRes.data as { id: number; name: string }[]).map((item) => ({
            value: String(item.id),
            label: item.name,
          }))
        )
      } else {
        setTypeOptions([])
      }
      const ids = (sizesRes.success && sizesRes.data?.enabled_size_ids)
        ? ((sizesRes.data as { enabled_size_ids?: (string | number)[] }).enabled_size_ids ?? []).map(String)
        : []
      setEnabledSizeIds(ids)
    }).finally(() => { if (!cancelled) setLoadingOptions(false) })
    return () => { cancelled = true }
  }, [])

  const loadRows = () => {
    setLoadingRows(true)
    slovanPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId,
            typeLabel: item.typeLabel ?? "",
            sizeId: item.sizeId ?? item.sizeLabel ?? "",
            sizeLabel: item.sizeLabel ?? item.sizeId ?? "",
            price: item.price ?? "",
          }))
        )
      } else {
        setRows([])
      }
    }).catch(() => setLoadingRows(false))
  }

  useEffect(() => {
    loadRows()
  }, [])

  useEffect(() => {
    if (!typeId) setSizeId("")
  }, [typeId])

  useEffect(() => {
    if (availableSizes.length > 0 && !sizeId) setSizeId(availableSizes[0].value)
  }, [availableSizes, sizeId])

  useEffect(() => {
    if (availableSizes.length === 0) return
    const valid = availableSizes.some((s) => s.value === sizeId)
    if (!valid) setSizeId(availableSizes[0]?.value ?? "")
  }, [availableSizes, sizeId])

  const handleSubmit = async () => {
    if (!typeId || !sizeId.trim() || !price.trim()) {
      ;(window as any).showToast?.("النوع والمقاس والسعر مطلوبة", "error")
      return
    }
    const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? sizeId
    setSaving(true)
    if (editingId) {
      const res = await slovanPricingApi.update(Number(editingId), {
        slovan_type_id: Number(typeId),
        size: sizeLabel,
        quantity_from: QUANTITY_DEFAULT_FROM,
        quantity_to: QUANTITY_DEFAULT_TO,
        price: price.trim(),
      })
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: data.id,
                  typeId: data.typeId,
                  typeLabel: data.typeLabel ?? "",
                  sizeId: data.sizeId ?? data.sizeLabel ?? "",
                  sizeLabel: data.sizeLabel ?? data.sizeId ?? "",
                  price: data.price ?? "",
                }
              : r
          )
        )
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await slovanPricingApi.create({
        slovan_type_id: Number(typeId),
        size: sizeLabel,
        quantity_from: QUANTITY_DEFAULT_FROM,
        quantity_to: QUANTITY_DEFAULT_TO,
        price: price.trim(),
      })
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            typeId: data.typeId,
            typeLabel: data.typeLabel ?? "",
            sizeId: data.sizeId ?? data.sizeLabel ?? "",
            sizeLabel: data.sizeLabel ?? data.sizeId ?? "",
            price: data.price ?? "",
          },
          ...prev,
        ])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setTypeId("")
    setSizeId("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: Record<string, any>) => {
    setTypeId(String(row.typeId))
    setSizeId(row.sizeId || row.sizeLabel || "")
    setPrice(row.price || "")
    setEditingId(row.id)
  }

  const handleDelete = (row: Record<string, any>) => {
    setDeletingRow(row as unknown as SlovanPricingTabRow)
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await slovanPricingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-8 max-w-full">
      <div className="text-center md:text-right">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
          تسعير السلوفان
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          إضافة أسعار السلوفان حسب النوع والمقاس
        </p>
      </div>

      <Card className="border-0 shadow-xl shadow-slate-200/50 rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-slate-100/80 border-b border-slate-100 px-6 py-5">
          <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Package className="h-5 w-5 text-slate-600" />
            بيانات التسعير
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="slovan-type" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-slate-500" />
                النوع
              </Label>
              {loadingOptions ? (
                <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400 text-sm">
                  جاري التحميل...
                </div>
              ) : (
                <Select
                  id="slovan-type"
                  value={typeId}
                  onChange={(e) => setTypeId(e.target.value)}
                  className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
                >
                  <option value="">اختر النوع</option>
                  {availableTypes.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="slovan-size" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <Ruler className="h-3.5 w-3.5 text-slate-500" />
                المقاس
              </Label>
              {loadingOptions ? (
                <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400 text-sm">
                  جاري التحميل...
                </div>
              ) : (
                <Select
                  id="slovan-size"
                  value={sizeId}
                  onChange={(e) => setSizeId(e.target.value)}
                  className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
                >
                  <option value="">اختر المقاس</option>
                  {availableSizes.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              )}
              {!loadingOptions && typeId && sizeOptions.length > 0 && availableSizes.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">
                  تم تسعير جميع المقاسات لهذا النوع
                </p>
              )}
              {!loadingOptions && sizeOptions.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">
                  لا توجد مقاسات. فعّل المقاسات من إعدادات الخامات ← مقاسات السلوفان.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="slovan-price" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <Banknote className="h-3.5 w-3.5 text-slate-500" />
                السعر
              </Label>
              <Input
                id="slovan-price"
                type="number"
                min={0}
                step={0.01}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
              />
            </div>
          </div>
          <div className="flex justify-end pt-4">
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-medium px-6 shadow-lg shadow-slate-800/25"
            >
              {editingId ? "تحديث" : "إضافة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-lg shadow-slate-200/50 rounded-2xl overflow-hidden">
        <CardHeader className="bg-white border-b border-slate-100 px-6 py-4">
          <CardTitle className="text-base font-semibold text-slate-800">سجل التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loadingRows ? (
            <div className="py-12 text-center text-slate-500">جاري التحميل...</div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="slovan-pricing-tab-table"
              columns={[
                { header: "النوع", accessor: "typeLabel" },
                { header: "المقاس", accessor: "sizeLabel" },
                { header: "السعر", accessor: "price" },
              ]}
              data={rows}
              showExport={false}
              showSearch={true}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
        </CardContent>
      </Card>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف سعر السلوفان"
        description="هل تريد الحذف؟"
        onConfirm={confirmDelete}
      />
    </div>
  )
}
