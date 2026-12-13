"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { materialSizeSettingApi, productMaterialApi, slovanTypeApi, coverPricingApi, type PrintingMaterialFull } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

/** ألوان الطباعة — ثابتة حتى يتوفر API من إعدادات الخامات */
const COVER_COLORS = [
  { value: "5", label: "3 لون" },
  { value: "2", label: "لون واحد" },
  { value: "3", label: "2 لون" },
  { value: "6", label: "4 لون" },
  { value: "7", label: "5 لون" },
  { value: "8", label: "6 لون" },
  { value: "9", label: "7 لون" },
  { value: "1", label: "اسود" },
]

const PRINT_FACE_OPTIONS = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

export interface CoverPricingRow {
  id: string
  materialId: string
  materialLabel: string
  sizeId: string
  sizeLabel: string
  colorId: string
  colorLabel: string
  printFaceId: string
  printFaceLabel: string
  from: string
  to: string
  price: string
  slovanPrice: string
  slovanTypeId: string
  slovanTypeLabel: string
  total: string
}

export function CoverPricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const [materials, setMaterials] = useState<{ value: string; label: string }[]>([])
  const [slovanTypes, setSlovanTypes] = useState<{ value: string; label: string }[]>([])
  const [enabledSizeIds, setEnabledSizeIds] = useState<string[]>([])
  const [selectedMaterialDoubleFace, setSelectedMaterialDoubleFace] = useState<boolean | null>(null)
  const [selectedMaterialSizes, setSelectedMaterialSizes] = useState<{ value: string; label: string }[]>([])
  const [selectedMaterialColors, setSelectedMaterialColors] = useState<{ value: string; label: string }[]>([])
  const [loadingMaterialDetail, setLoadingMaterialDetail] = useState(false)

  const [materialId, setMaterialId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [colorId, setColorId] = useState("")
  const [printFaceId, setPrintFaceId] = useState("1")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")
  const [slovanPrice, setSlovanPrice] = useState("")
  const [slovanTypeId, setSlovanTypeId] = useState("1")

  const [rows, setRows] = useState<CoverPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<CoverPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  const coverSizes = materialSizes
    .filter((s) => enabledSizeIds.includes(s.id))
    .map((s) => ({ value: s.id, label: s.label }))

  const sizeOptionsForMaterial = materialId ? selectedMaterialSizes : []
  const colorOptionsForMaterial = materialId ? selectedMaterialColors : []

  const printFaceOptions = selectedMaterialDoubleFace === true
    ? PRINT_FACE_OPTIONS
    : PRINT_FACE_OPTIONS.filter((p) => p.value === "1")

  useEffect(() => {
    let cancelled = false
    productMaterialApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data || !Array.isArray(res.data)) return
      setMaterials(
        res.data.map((item: { id: number; name: string }) => ({
          value: String(item.id),
          label: item.name,
        }))
      )
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    materialSizeSettingApi.get("cover_sizes").then((res) => {
      if (cancelled || !res.success || !res.data) return
      const ids = (res.data.enabled_size_ids ?? []).map(String)
      setEnabledSizeIds(ids)
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    slovanTypeApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data || !Array.isArray(res.data)) return
      setSlovanTypes(
        res.data.map((item: { id: number; name: string }) => ({
          value: String(item.id),
          label: item.name,
        }))
      )
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!materialId) {
      setSelectedMaterialDoubleFace(null)
      setSelectedMaterialSizes([])
      setSelectedMaterialColors([])
      setSizeId("")
      setColorId("")
      return
    }
    let cancelled = false
    setLoadingMaterialDetail(true)
    productMaterialApi.get(Number(materialId)).then((res) => {
      if (cancelled) return
      setLoadingMaterialDetail(false)
      if (res.success && res.data) {
        const full = res.data as PrintingMaterialFull
        setSelectedMaterialDoubleFace(!!full.double_face)
        const arr = Array.isArray(full.selected_sizes) ? full.selected_sizes : []
        const list = arr.filter((s): s is string => typeof s === "string").map((s) => ({ value: s, label: s }))
        setSelectedMaterialSizes(list)
        setSizeId((prev) => (list.some((s) => s.value === prev) ? prev : ""))
        const colorsObj = full.colors && typeof full.colors === "object" ? full.colors : null
        const colorList = colorsObj && Object.keys(colorsObj).length > 0
          ? COVER_COLORS.filter((c) => colorsObj[c.value as keyof typeof colorsObj])
          : COVER_COLORS
        setSelectedMaterialColors(colorList.length > 0 ? colorList : COVER_COLORS)
        setColorId((prev) => (colorList.some((c) => c.value === prev) ? prev : ""))
      } else {
        setSelectedMaterialDoubleFace(null)
        setSelectedMaterialSizes([])
        setSelectedMaterialColors([])
        setSizeId("")
        setColorId("")
      }
    }).catch(() => {
      if (!cancelled) {
        setLoadingMaterialDetail(false)
        setSelectedMaterialDoubleFace(null)
        setSelectedMaterialSizes([])
        setSelectedMaterialColors([])
        setSizeId("")
        setColorId("")
      }
    })
    return () => { cancelled = true }
  }, [materialId])

  useEffect(() => {
    if (materialId && printFaceOptions.length > 0 && !printFaceOptions.some((p) => p.value === printFaceId)) {
      setPrintFaceId("1")
    }
  }, [materialId, printFaceId, selectedMaterialDoubleFace])

  useEffect(() => {
    if (materialId && selectedMaterialSizes.length > 0 && sizeId && !selectedMaterialSizes.some((s) => s.value === sizeId)) {
      setSizeId("")
    }
  }, [materialId, sizeId, selectedMaterialSizes.length])

  useEffect(() => {
    if (materialId && selectedMaterialColors.length > 0 && colorId && !selectedMaterialColors.some((c) => c.value === colorId)) {
      setColorId("")
    }
  }, [materialId, colorId, selectedMaterialColors.length])

  useEffect(() => {
    let cancelled = false
    setLoadingRows(true)
    coverPricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list = (res.data as { id: string; materialId?: string; materialLabel?: string; sizeId?: string; sizeLabel?: string; colorId?: string; colorLabel?: string; printFaceId?: string; printFaceLabel?: string; from: string; to: string; price: string; slovanPrice?: string; slovanTypeId?: string; slovanTypeLabel?: string; total?: string }[]).map((item) => ({
          id: String(item.id),
          materialId: item.materialId ?? "",
          materialLabel: item.materialLabel ?? item.materialId ?? "",
          sizeId: item.sizeId ?? "",
          sizeLabel: item.sizeLabel ?? item.sizeId ?? "",
          colorId: item.colorId ?? "",
          colorLabel: item.colorLabel ?? item.colorId ?? "",
          printFaceId: item.printFaceId ?? "1",
          printFaceLabel: item.printFaceLabel ?? "وجه واحد",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
          slovanPrice: item.slovanPrice ?? "0",
          slovanTypeId: item.slovanTypeId ?? "1",
          slovanTypeLabel: item.slovanTypeLabel ?? "",
          total: item.total ?? "",
        }))
        setRows(list)
      } else {
        setRows([])
      }
    }).catch(() => {
      if (!cancelled) setLoadingRows(false)
      setRows([])
    })
    return () => { cancelled = true }
  }, [])

  const materialLabel = materials.find((m) => m.value === materialId)?.label ?? ""
  const sizeLabel = sizeOptionsForMaterial.find((s) => s.value === sizeId)?.label ?? coverSizes.find((s) => s.value === sizeId)?.label ?? sizeId
  const colorLabel = colorOptionsForMaterial.find((c) => c.value === colorId)?.label ?? COVER_COLORS.find((c) => c.value === colorId)?.label ?? ""
  const printFaceLabel = PRINT_FACE_OPTIONS.find((p) => p.value === printFaceId)?.label ?? ""
  const slovanTypeLabel = slovanTypes.find((s) => s.value === slovanTypeId)?.label ?? ""

  const handleAdd = async () => {
    if (!materialId || !sizeId || !colorId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("الخامة والمقاس واللون والعدد من وإلي والسعر مطلوبة", "error")
      return
    }
    const p = price.trim()
    const slovan = slovanPrice.trim() || "0"
    const total = String(Number(p) + Number(slovan))
    const payload = {
      material: materialLabel,
      size: sizeLabel,
      color: colorLabel,
      print_face: printFaceLabel,
      from: Number(from.trim()),
      to: Number(to.trim()),
      price: Number(p),
      slovan_price: Number(slovan),
      slovan_type_id: slovanTypeId ? Number(slovanTypeId) : null,
      total: Number(total),
    }
    if (editingId) {
      const res = await coverPricingApi.update(Number(editingId), payload)
      if (res.success && res.data) {
        const d = res.data as unknown as CoverPricingRow
        setRows((prev) => prev.map((r) => (r.id === editingId ? { ...d, id: String(d.id) } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await coverPricingApi.create(payload)
      if (res.success && res.data) {
        const d = res.data as unknown as CoverPricingRow
        setRows((prev) => [{ ...d, id: String(d.id) }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setMaterialId("")
    setSizeId("")
    setColorId("")
    setFrom("")
    setTo("")
    setPrice("")
    setSlovanPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: CoverPricingRow) => {
    setMaterialId(materials.find((m) => m.label === row.materialLabel)?.value ?? row.materialId ?? "")
    setSizeId(row.sizeId)
    setColorId(row.colorId)
    setPrintFaceId(row.printFaceId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setSlovanPrice(row.slovanPrice)
    setSlovanTypeId(row.slovanTypeId)
    setEditingId(row.id)
  }

  const handleDelete = (row: CoverPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await coverPricingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handleSaveAll = () => {
    ;(window as any).showToast?.("تم حفظ الأسعار الجديدة", "success")
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">الأغلفة</h2>
        <p className="text-slate-600">تسعير الأغلفة (السعر يشمل الطباعة والخامة)</p>
      </div>

      <div className="text-center text-sm text-blue-600">
        ملحوظة: السعر يشمل الطباعة والخامة
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير الأغلفة</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الخامة *</Label>
              <Select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {materials.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس *</Label>
              <Select
                value={materialId ? sizeId : ""}
                onChange={(e) => setSizeId(e.target.value)}
                disabled={!materialId || loadingMaterialDetail}
                className="rounded-lg border-slate-200"
              >
                <option value="">{materialId ? (loadingMaterialDetail ? "جاري التحميل..." : "اختر") : "اختر الخامة أولاً"}</option>
                {sizeOptionsForMaterial.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الوان الطباعة *</Label>
              <Select
                value={materialId ? colorId : ""}
                onChange={(e) => setColorId(e.target.value)}
                disabled={!materialId || loadingMaterialDetail}
                className="rounded-lg border-slate-200"
              >
                <option value="">{materialId ? (loadingMaterialDetail ? "جاري التحميل..." : "اختر") : "اختر الخامة أولاً"}</option>
                {colorOptionsForMaterial.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">اوجة الطباعة</Label>
              <Select
                value={materialId ? printFaceId : ""}
                onChange={(e) => setPrintFaceId(e.target.value)}
                disabled={!materialId || loadingMaterialDetail}
                className="rounded-lg border-slate-200"
              >
                <option value="">{materialId ? (loadingMaterialDetail ? "جاري التحميل..." : "اختر") : "اختر الخامة أولاً"}</option>
                {printFaceOptions.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">السعر *</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">سعر السلوفان</Label>
              <Input value={slovanPrice} onChange={(e) => setSlovanPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">نوع السلوفان</Label>
              <Select value={slovanTypeId} onChange={(e) => setSlovanTypeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {slovanTypes.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="button" onClick={handleAdd} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10 w-full">
                {editingId ? "تحديث" : "اضــافة"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="border-t border-slate-200 pt-6">
        {loadingRows ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
        <AdvancedDataTable
          title="سجل تسعير الأغلفة"
          tableId="cover-pricing-table"
          columns={[
            { header: "الخامة", accessor: "materialLabel" },
            { header: "المقاس", accessor: "sizeLabel" },
            { header: "اللون", accessor: "colorLabel" },
            { header: "الكمية من", accessor: "from" },
            { header: "إلي", accessor: "to" },
            { header: "اوجة الطباعة", accessor: "printFaceLabel" },
            { header: "السعر", accessor: "price" },
            { header: "سعر السلوفان", accessor: "slovanPrice" },
            { header: "نوع السلوفان", accessor: "slovanTypeLabel" },
            { header: "الاجمالي", accessor: "total" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
            onEdit={(row) => handleEdit(row as CoverPricingRow)}
            onDelete={(row) => handleDelete(row as CoverPricingRow)}
          />
        )}
        </div>

        <div className="text-center">
          <Button type="button" onClick={handleSaveAll} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a]">
          حـفظ الاسعار الجديدة
        </Button>
      </div>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السعر"
        description="هل تريد الحذف؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
