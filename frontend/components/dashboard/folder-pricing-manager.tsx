"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { productMaterialApi, materialSizeSettingApi, slovanTypeApi, folderPricingApi, type PrintingMaterialFull } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const FOLDER_TYPES = [
  { value: "1", label: "ثنائي الانثنائات" },
  { value: "2", label: "ثلاثي الانثنائات" },
]

const PRINT_FACE_OPTIONS = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

export interface FolderPricingRow {
  id: string
  materialId: string
  materialLabel: string
  sizeId: string
  sizeLabel: string
  folderTypeId: string
  folderTypeLabel: string
  printFaceId: string
  printFaceLabel: string
  from: string
  to: string
  price: string
  slovanPrice: string
  slovanTypeId: string
  slovanTypeLabel: string
  foldingPrice: string
  total: string
}

export function FolderPricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const [materials, setMaterials] = useState<{ value: string; label: string }[]>([])
  const [slovanTypes, setSlovanTypes] = useState<{ value: string; label: string }[]>([])
  const [enabledSizeIds, setEnabledSizeIds] = useState<string[]>([])
  const [selectedMaterialDoubleFace, setSelectedMaterialDoubleFace] = useState<boolean | null>(null)
  const [selectedMaterialSizes, setSelectedMaterialSizes] = useState<{ value: string; label: string }[]>([])
  const [loadingMaterialDetail, setLoadingMaterialDetail] = useState(false)

  const [materialId, setMaterialId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [folderTypeId, setFolderTypeId] = useState("1")
  const [printFaceId, setPrintFaceId] = useState("1")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")
  const [slovanPrice, setSlovanPrice] = useState("")
  const [slovanTypeId, setSlovanTypeId] = useState("1")
  const [foldingPrice, setFoldingPrice] = useState("")

  const [rows, setRows] = useState<FolderPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<FolderPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  const folderSizeOptions = materialSizes
    .filter((s) => enabledSizeIds.includes(s.id))
    .map((s) => ({ value: s.id, label: s.label }))

  const sizeOptionsForMaterial = materialId ? selectedMaterialSizes : []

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
    materialSizeSettingApi.get("folder_sizes").then((res) => {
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
      setSizeId("")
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
      } else {
        setSelectedMaterialDoubleFace(null)
        setSelectedMaterialSizes([])
        setSizeId("")
      }
    }).catch(() => {
      if (!cancelled) {
        setLoadingMaterialDetail(false)
        setSelectedMaterialDoubleFace(null)
        setSelectedMaterialSizes([])
        setSizeId("")
      }
    })
    return () => { cancelled = true }
  }, [materialId])

  useEffect(() => {
    if (materialId && printFaceOptions.length > 0 && !printFaceOptions.some((p) => p.value === printFaceId)) {
      setPrintFaceId("1")
    }
  }, [materialId, printFaceId, printFaceOptions])

  useEffect(() => {
    if (materialId && selectedMaterialSizes.length > 0 && sizeId && !selectedMaterialSizes.some((s) => s.value === sizeId)) {
      setSizeId("")
    }
  }, [materialId, sizeId, selectedMaterialSizes.length])

  useEffect(() => {
    let cancelled = false
    setLoadingRows(true)
    folderPricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list = (res.data as { id: string; material?: string; size?: string; fold?: string; from: string; to: string; sides?: string; price: string; slovan?: string; foldPrice?: string; total?: string }[]).map((item) => {
          const foldLabel = item.fold ?? ""
          const folderTypeId = FOLDER_TYPES.find((f) => f.label === foldLabel)?.value ?? "1"
          const printFaceId = item.sides === "وجهين" ? "2" : "1"
          const printFaceLabel = item.sides ?? "وجه واحد"
          const sizeLabelVal = item.size ?? ""
          return {
            id: String(item.id),
            materialId: "",
            materialLabel: item.material ?? "",
            sizeId: sizeLabelVal,
            sizeLabel: sizeLabelVal,
            folderTypeId,
            folderTypeLabel: foldLabel,
            printFaceId,
            printFaceLabel,
            from: item.from ?? "",
            to: item.to ?? "",
            price: item.price ?? "",
            slovanPrice: item.slovan ?? "0",
            slovanTypeId: "1",
            slovanTypeLabel: "",
            foldingPrice: item.foldPrice ?? "0",
            total: item.total ?? "",
          }
        })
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
  const sizeLabel = sizeOptionsForMaterial.find((s) => s.value === sizeId)?.label ?? folderSizeOptions.find((s) => s.value === sizeId)?.label ?? sizeId
  const folderTypeLabel = FOLDER_TYPES.find((f) => f.value === folderTypeId)?.label ?? ""
  const printFaceLabel = PRINT_FACE_OPTIONS.find((p) => p.value === printFaceId)?.label ?? ""
  const slovanTypeLabel = slovanTypes.find((s) => s.value === slovanTypeId)?.label ?? ""

  const handleAdd = async () => {
    const matLabel = materialLabel || materials.find((m) => m.value === materialId)?.label
    if (!matLabel || !sizeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("الخامة والمقاس والعدد من وإلي والسعر مطلوبة", "error")
      return
    }
    const p = price.trim()
    const slovan = slovanPrice.trim() || "0"
    const folding = foldingPrice.trim() || "0"
    const total = String(Number(p) + Number(slovan) + Number(folding))
    const sizeLabelVal = sizeOptionsForMaterial.find((s) => s.value === sizeId)?.label ?? sizeLabel

    if (editingId) {
      const res = await folderPricingApi.update(Number(editingId), { from: from.trim(), to: to.trim(), price: p, slovan, foldPrice: folding, total })
      if (res.success && res.data) {
        const d = res.data as { id: string; material?: string; size?: string; fold?: string; from: string; to: string; sides?: string; price: string; slovan?: string; foldPrice?: string; total?: string }
        setRows((prev) => prev.map((r) => (r.id === editingId ? {
          id: String(d.id),
          materialId,
          materialLabel: d.material ?? matLabel,
          sizeId,
          sizeLabel: d.size ?? sizeLabelVal,
          folderTypeId,
          folderTypeLabel,
          printFaceId,
          printFaceLabel,
          from: d.from ?? from.trim(),
          to: d.to ?? to.trim(),
          price: d.price ?? p,
          slovanPrice: d.slovan ?? slovan,
          slovanTypeId,
          slovanTypeLabel,
          foldingPrice: d.foldPrice ?? folding,
          total: d.total ?? total,
        } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await folderPricingApi.create({
        material: matLabel,
        size: sizeLabelVal,
        fold: folderTypeLabel,
        from: Number(from.trim()),
        to: Number(to.trim()),
        sides: printFaceLabel,
        price: Number(p),
        slovan: Number(slovan),
        foldPrice: Number(folding),
        total: Number(total),
      })
      if (res.success && res.data) {
        const d = res.data as { id: string; material?: string; size?: string; fold?: string; from: string; to: string; sides?: string; price: string; slovan?: string; foldPrice?: string; total?: string }
        setRows((prev) => [{
          id: String(d.id),
          materialId,
          materialLabel: d.material ?? matLabel,
          sizeId,
          sizeLabel: d.size ?? sizeLabelVal,
          folderTypeId,
          folderTypeLabel,
          printFaceId,
          printFaceLabel,
          from: d.from ?? from.trim(),
          to: d.to ?? to.trim(),
          price: d.price ?? p,
          slovanPrice: d.slovan ?? slovan,
          slovanTypeId,
          slovanTypeLabel,
          foldingPrice: d.foldPrice ?? folding,
          total: d.total ?? total,
        }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setMaterialId("")
    setSizeId("")
    setFrom("")
    setTo("")
    setPrice("")
    setSlovanPrice("")
    setFoldingPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: FolderPricingRow) => {
    setMaterialId((row.materialId || materials.find((m) => m.label === row.materialLabel)?.value) ?? "")
    setSizeId(row.sizeId)
    setFolderTypeId(row.folderTypeId)
    setPrintFaceId(row.printFaceId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setSlovanPrice(row.slovanPrice)
    setSlovanTypeId(row.slovanTypeId)
    setFoldingPrice(row.foldingPrice)
    setEditingId(row.id)
  }

  const handleDelete = (row: FolderPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await folderPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">الفولدر</h2>
        <p className="text-slate-600">تسعير الفولدر (السعر يشمل الطباعة والخامة)</p>
      </div>

      <div className="flex flex-wrap justify-center gap-4 text-sm">
        <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sky-800">
          ملحوظة: السعر يشمل الطباعة والخامة
        </span>
        <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sky-800">
          وسعر التطبيق معلومة لنقاط التشغيل
        </span>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير الفولدر</CardTitle>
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
              <Label className="text-sm font-semibold text-slate-700">المقاس</Label>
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
              <Label className="text-sm font-semibold text-slate-700">الانثناء</Label>
              <Select value={folderTypeId} onChange={(e) => setFolderTypeId(e.target.value)} className="rounded-lg border-slate-200">
                {FOLDER_TYPES.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-8 gap-4">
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
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">سعر الانثناء</Label>
              <Input value={foldingPrice} onChange={(e) => setFoldingPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="flex items-end md:col-span-2">
              <Button type="button" onClick={handleAdd} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] w-full">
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
          title="سجل تسعير الفولدر"
          tableId="folder-pricing-table"
          columns={[
            { header: "الخامة", accessor: "materialLabel" },
            { header: "المقاس", accessor: "sizeLabel" },
            { header: "الانثناء", accessor: "folderTypeLabel" },
            { header: "نوع السلوفان", accessor: "slovanTypeLabel" },
            { header: "الكمية من", accessor: "from" },
            { header: "إلي", accessor: "to" },
            { header: "اوجة الطباعة", accessor: "printFaceLabel" },
            { header: "السعر", accessor: "price" },
            { header: "سعر السلوفان", accessor: "slovanPrice" },
            { header: "سعر الانثناء", accessor: "foldingPrice" },
            { header: "الاجمالي", accessor: "total" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
          onEdit={(row) => handleEdit(row as FolderPricingRow)}
          onDelete={(row) => handleDelete(row as FolderPricingRow)}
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
