"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { productMaterialApi } from "@/lib/api"
import { materialPricingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

export interface MaterialPricingRow {
  id: string
  materialId: string
  materialLabel: string
  sizeId: string
  sizeLabel: string
  price: string
}

export function MaterialPricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const [materialId, setMaterialId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [price, setPrice] = useState("")
  const [percentage, setPercentage] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [rows, setRows] = useState<MaterialPricingRow[]>([])
  const [deletingRow, setDeletingRow] = useState<MaterialPricingRow | null>(null)

  const [materials, setMaterials] = useState<{ value: string; label: string }[]>([])
  const [loadingMaterials, setLoadingMaterials] = useState(true)
  const [loadingRows, setLoadingRows] = useState(true)
  const pendingSizeIdRef = useRef<string>("")

  // All مقاسات from API — use id for unique key/value; display just size name (no " ( text ) " in options)
  const sizes = useMemo(
    () =>
      materialSizes.map((s) => ({
        id: s.id,
        value: s.id,
        label: s.label,
        displayLabel: s.label,
      })),
    [materialSizes]
  )
  const materialSizesCache = useMemo(() => {
    const allSizeLabels = [...new Set(sizes.map((s) => s.label))]
    return materials.reduce<Record<string, string[]>>((acc, m) => {
      acc[m.value] = allSizeLabels
      return acc
    }, {})
  }, [materials, sizes])

  const materialLabel = materials.find((m) => m.value === materialId)?.label ?? ""
  const selectedSize = sizes.find((s) => s.value === sizeId)
  const sizeLabel = (selectedSize?.displayLabel ?? selectedSize?.label ?? sizeId) || ""

  // مقاس: hide sizes that are already added for the selected material (when not editing that row). Row sizeId is size name from API.
  const availableSizes = sizes.filter(
    (s) =>
      !rows.some(
        (r) => r.materialId === materialId && r.sizeId === s.label && r.id !== editingId
      )
  )

  // خامة: hide materials whose مقاسات are all already added (keep current when editing or selected)
  const editingMaterialId = editingId ? rows.find((r) => r.id === editingId)?.materialId : null
  const availableMaterials = materials.filter((m) => {
    if (editingMaterialId && m.value === editingMaterialId) return true
    if (m.value === materialId) return true
    const sizeLabels = materialSizesCache[m.value]
    if (!sizeLabels || sizeLabels.length === 0) return true
    const allAdded = sizeLabels.every((label) =>
      rows.some((r) => r.materialId === m.value && r.sizeId === label)
    )
    return !allAdded
  })

  const loadMaterials = useCallback(() => {
    setLoadingMaterials(true)
    productMaterialApi.getAll().then((res) => {
      setLoadingMaterials(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setMaterials(
          res.data.map((item: { id: number; name: string; weight_grams?: number | null }) => {
            const weightStr = item.weight_grams != null ? `${item.weight_grams} جرام` : "—"
            const label = `${item.name} - ${weightStr}`
            return { value: String(item.id), label }
          })
        )
      } else {
        setMaterials([])
      }
    }).catch(() => {
      setLoadingMaterials(false)
      setMaterials([])
    })
  }, [])

  useEffect(() => {
    loadMaterials()
  }, [loadMaterials])

  useEffect(() => {
    if (!materialId) {
      setSizeId("")
      pendingSizeIdRef.current = ""
      return
    }
    const pending = pendingSizeIdRef.current
    if (pending) {
      const match = sizes.find((s) => s.value === pending || s.label === pending)
      if (match) {
        setSizeId(match.value)
        pendingSizeIdRef.current = ""
      }
    } else {
      setSizeId("")
    }
  }, [materialId, sizes])

  // Table rows with المقاس ( اسم نوع المخزون ) for display
  const tableRows = useMemo(
    () =>
      rows.map((row) => ({
        ...row,
        sizeDisplayLabel:
          sizes.find((s) => s.label === row.sizeId)?.displayLabel ?? row.sizeLabel,
      })),
    [rows, sizes]
  )

  const mapApiRowToRow = (item: {
    id: string | number
    product_material_id?: number
    material_label?: string
    materialLabel?: string
    size: string
    sizeLabel?: string
    price: string
  }): MaterialPricingRow => ({
    id: String(item.id),
    materialId: String(item.product_material_id ?? ""),
    materialLabel: item.material_label ?? item.materialLabel ?? "",
    sizeId: item.size,
    sizeLabel: item.sizeLabel ?? item.size,
    price: item.price ?? "",
  })

  useEffect(() => {
    setLoadingRows(true)
    materialPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(res.data.map(mapApiRowToRow))
      } else {
        setRows([])
      }
    }).catch(() => {
      setLoadingRows(false)
      setRows([])
    })
  }, [])

  const sizeNameForApi = (sid: string) => sizes.find((s) => s.value === sid)?.label ?? sid

  const handleAdd = async () => {
    if (!materialId || !sizeId || !price.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("الخامة والمقاس والسعر مطلوبة", "error")
      }
      return
    }
    const basePrice = parseFloat(price.trim())
    const pct = parseFloat(percentage.trim()) || 0
    const numPrice = Math.round(basePrice * (1 + pct / 100) * 100) / 100
    const sizeName = sizeNameForApi(sizeId)
    if (editingId) {
      const res = await materialPricingApi.update(Number(editingId), {
        product_material_id: Number(materialId),
        size: sizeName,
        price: numPrice,
      })
      if (res.success && res.data) {
        setRows((prev) => prev.map((r) => (r.id === editingId ? mapApiRowToRow(res.data!) : r)))
        if ((window as any).showToast) (window as any).showToast("تم التعديل", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await materialPricingApi.create({
        product_material_id: Number(materialId),
        size: sizeName,
        price: numPrice,
      })
      if (res.success && res.data) {
        const newRow = mapApiRowToRow(res.data!)
        setRows((prev) => {
          const existing = prev.find((r) => r.id === newRow.id)
          if (existing) {
            return prev.map((r) => (r.id === newRow.id ? newRow : r))
          }
          return [newRow, ...prev]
        })
        if ((window as any).showToast) (window as any).showToast("تمت الإضافة", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    }
    setMaterialId("")
    setSizeId("")
    setPrice("")
    setPercentage("")
    setEditingId(null)
  }

  const handleEdit = (row: MaterialPricingRow) => {
    pendingSizeIdRef.current = row.sizeId
    setMaterialId(row.materialId)
    setSizeId("")
    setPrice(row.price)
    setPercentage("")
    setEditingId(row.id)
  }

  const handleDelete = (row: MaterialPricingRow) => {
    setDeletingRow(row)
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await materialPricingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير الخامات</h2>
        <p className="text-slate-600">إضافة وتعديل أسعار الخامات حسب المقاس</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-2">
              <Label htmlFor="material" className="text-sm font-semibold text-slate-700">
                الخامة <span className="text-red-500">*</span>
              </Label>
              <Select
                id="material"
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                className="rounded-lg border-slate-200"
                disabled={loadingMaterials}
              >
                <option value="">اختر الخامة</option>
                {availableMaterials.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
              {loadingMaterials && (
                <SectionLoader variant="compact" className="justify-start py-1 text-xs" label="جاري التحميل" />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="size" className="text-sm font-semibold text-slate-700">
                اختر المقاس <span className="text-red-500">*</span>
              </Label>
              <Select
                id="size"
                value={sizeId}
                onChange={(e) => setSizeId(e.target.value)}
                className="rounded-lg border-slate-200"
                disabled={!materialId}
              >
                <option value="">اختر المقاس</option>
                {availableSizes.map((s) => (
                  <option key={s.id} value={s.value}>
                    {s.displayLabel}
                  </option>
                ))}
              </Select>
              {materialId && sizes.length > 0 && availableSizes.length === 0 && (
                <p className="text-xs text-amber-600">تم تسعير جميع المقاسات لهذه الخامة</p>
              )}
              {materialId && sizes.length === 0 && (
                <p className="text-xs text-slate-500">جاري تحميل المقاسات...</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="price" className="text-sm font-semibold text-slate-700">
                السعر <span className="text-red-500">*</span>
              </Label>
              <Input
                id="price"
                type="text"
                inputMode="numeric"
                maxLength={7}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="السعر"
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="percentage" className="text-sm font-semibold text-slate-700">
                النسبة (%)
              </Label>
              <Input
                id="percentage"
                type="text"
                inputMode="decimal"
                maxLength={6}
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                placeholder="0"
                className="rounded-lg border-slate-200"
              />
              {price.trim() && !isNaN(parseFloat(price)) && parseFloat(price) > 0 && (
                <p className="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mt-1">
                  السعر النهائي: <strong>
                    {(Math.round((parseFloat(price) * (1 + (parseFloat(percentage) || 0) / 100)) * 100) / 100).toFixed(2)} ج.م
                  </strong>
                  {percentage.trim() && !isNaN(parseFloat(percentage)) && parseFloat(percentage) !== 0
                    ? ` (السعر + ${percentage}%)`
                    : " (السعر المدخل)"}
                </p>
              )}
            </div>
            <Button
              type="button"
              onClick={handleAdd}
              className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10"
            >
              {editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="border-t border-slate-200 pt-6">
        {loadingRows ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
          <AdvancedDataTable
            title="سجل تسعير الخامات"
            tableId="material-pricing-table"
            columns={[
              { header: "الخامة", accessor: "materialLabel" },
              { header: "المقاس", accessor: "sizeDisplayLabel" },
              { header: "السعر", accessor: "price" },
            ]}
            data={tableRows}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as MaterialPricingRow)}
            onDelete={(row) => handleDelete(row as MaterialPricingRow)}
          />
        )}
      </div>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السعر"
        description="هل تريد حذف هذا السعر؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
