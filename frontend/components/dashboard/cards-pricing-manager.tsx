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
import { productMaterialApi, slovanTypeApi, cardPricingApi, type PrintingMaterialFull } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const PRODUCT_TYPES = [
  { value: "1", label: "كارت شخصي" },
  { value: "2", label: "كارت ID" },
]

/** أوجه الطباعة — مرتبطة بالخامة (من بيانات الخامة double_face) */
const PRINT_FACE_OPTIONS = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

export interface CardsPricingRow {
  id: string
  productTypeId: string
  productTypeLabel: string
  materialId: string
  materialLabel: string
  printFaceId: string
  printFaceLabel: string
  from: string
  to: string
  price: string
  slovanPrice: string
  slovanTypeId: string
  slovanTypeLabel: string
  normalCutCost: string
  angleCutCost: string
  total: string
}

/** مقاسات الكارت من إعدادات الخامات - مقاسات الخامات؛ الخامة من خامات الطباعه؛ نوع السلوفان من أنواع السلوفان */
export function CardsPricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const cardSizeOptions = materialSizes.map((s) => ({ value: s.id, label: s.label }))

  const [materials, setMaterials] = useState<{ value: string; label: string }[]>([])
  const [slovanTypes, setSlovanTypes] = useState<{ value: string; label: string }[]>([])
  const [selectedMaterialDoubleFace, setSelectedMaterialDoubleFace] = useState<boolean | null>(null)
  const [loadingMaterialDetail, setLoadingMaterialDetail] = useState(false)

  const [cardSize1, setCardSize1] = useState("10")
  const [cardPaperCount1, setCardPaperCount1] = useState("4")
  const [cardSize2, setCardSize2] = useState("10")
  const [cardPaperCount2, setCardPaperCount2] = useState("5")
  const [idCardSize, setIdCardSize] = useState("10")
  const [idCardPaperCount, setIdCardPaperCount] = useState("24")

  const [productTypeId, setProductTypeId] = useState("1")
  const [materialId, setMaterialId] = useState("")
  const [printFaceId, setPrintFaceId] = useState("1")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")
  const [slovanPrice, setSlovanPrice] = useState("")
  const [slovanTypeId, setSlovanTypeId] = useState("1")
  const [normalCutCost, setNormalCutCost] = useState("")
  const [angleCutCost, setAngleCutCost] = useState("")

  const [rows, setRows] = useState<CardsPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<CardsPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  /** أوجه الطباعة المعروضة حسب الخامة المختارة: وجه واحد دائماً؛ وجهين فقط إذا الخامة تدعمه (double_face) */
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
    if (!materialId) {
      setSelectedMaterialDoubleFace(null)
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
      } else {
        setSelectedMaterialDoubleFace(null)
      }
    }).catch(() => {
      if (!cancelled) {
        setLoadingMaterialDetail(false)
        setSelectedMaterialDoubleFace(null)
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
    let cancelled = false
    setLoadingRows(true)
    cardPricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list = (res.data as { id: string; cardType?: string; material?: string; sides?: string; from: string; to: string; price: string; slovan?: string; normalCut?: string; angleCut?: string; total?: string }[]).map((item) => {
          const productTypeId = PRODUCT_TYPES.find((p) => p.label === (item.cardType ?? ""))?.value ?? "1"
          const materialLabel = item.material ?? ""
          const printFaceId = item.sides === "وجهين" ? "2" : "1"
          const printFaceLabel = item.sides ?? "وجه واحد"
          return {
            id: String(item.id),
            productTypeId,
            productTypeLabel: item.cardType ?? "",
            materialId: "",
            materialLabel,
            printFaceId,
            printFaceLabel,
            from: item.from ?? "",
            to: item.to ?? "",
            price: item.price ?? "",
            slovanPrice: item.slovan ?? "0",
            slovanTypeId: "1",
            slovanTypeLabel: "",
            normalCutCost: item.normalCut ?? "0",
            angleCutCost: item.angleCut ?? "0",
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

  const productTypeLabel = PRODUCT_TYPES.find((p) => p.value === productTypeId)?.label ?? ""
  const materialLabel = materials.find((m) => m.value === materialId)?.label ?? ""
  const printFaceLabel = PRINT_FACE_OPTIONS.find((p) => p.value === printFaceId)?.label ?? ""
  const slovanTypeLabel = slovanTypes.find((s) => s.value === slovanTypeId)?.label ?? ""

  const handleSaveCardSettings = () => {
    ;(window as any).showToast?.("تم حفظ الإعدادات", "success")
  }

  const handleAdd = async () => {
    const matLabel = materialLabel || materials.find((m) => m.value === materialId)?.label
    if (!matLabel || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("الخامة والعدد من وإلي والسعر مطلوبة", "error")
      return
    }
    const p = price.trim()
    const slovan = slovanPrice.trim() || "0"
    const normal = normalCutCost.trim() || "0"
    const angle = angleCutCost.trim() || "0"
    const total = String(Number(p) + Number(slovan) + Number(normal) + Number(angle))

    if (editingId) {
      const res = await cardPricingApi.update(Number(editingId), { from: from.trim(), to: to.trim(), price: p, slovan, normalCut: normal, angleCut: angle, total })
      if (res.success && res.data) {
        const d = res.data as { id: string; cardType?: string; material?: string; sides?: string; from: string; to: string; price: string; slovan?: string; normalCut?: string; angleCut?: string; total?: string }
        setRows((prev) => prev.map((r) => (r.id === editingId ? {
          id: String(d.id),
          productTypeId,
          productTypeLabel: d.cardType ?? productTypeLabel,
          materialId,
          materialLabel: d.material ?? matLabel,
          printFaceId,
          printFaceLabel,
          from: d.from ?? from.trim(),
          to: d.to ?? to.trim(),
          price: d.price ?? p,
          slovanPrice: d.slovan ?? slovan,
          slovanTypeId,
          slovanTypeLabel,
          normalCutCost: d.normalCut ?? normal,
          angleCutCost: d.angleCut ?? angle,
          total: d.total ?? total,
        } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await cardPricingApi.create({
        card_type: productTypeLabel,
        material: matLabel,
        sides: printFaceLabel,
        from: Number(from.trim()),
        to: Number(to.trim()),
        price: Number(p),
        slovan: Number(slovan),
        normalCut: Number(normal),
        angleCut: Number(angle),
        total: Number(total),
      })
      if (res.success && res.data) {
        const d = res.data as { id: string; cardType?: string; material?: string; sides?: string; from: string; to: string; price: string; slovan?: string; normalCut?: string; angleCut?: string; total?: string }
        setRows((prev) => [{
          id: String(d.id),
          productTypeId,
          productTypeLabel: d.cardType ?? productTypeLabel,
          materialId,
          materialLabel: d.material ?? matLabel,
          printFaceId,
          printFaceLabel,
          from: d.from ?? from.trim(),
          to: d.to ?? to.trim(),
          price: d.price ?? p,
          slovanPrice: d.slovan ?? slovan,
          slovanTypeId,
          slovanTypeLabel,
          normalCutCost: d.normalCut ?? normal,
          angleCutCost: d.angleCut ?? angle,
          total: d.total ?? total,
        }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setMaterialId("")
    setFrom("")
    setTo("")
    setPrice("")
    setSlovanPrice("")
    setNormalCutCost("")
    setAngleCutCost("")
    setEditingId(null)
  }

  const handleEdit = (row: CardsPricingRow) => {
    setProductTypeId(row.productTypeId)
    setMaterialId((row.materialId || materials.find((m) => m.label === row.materialLabel)?.value) ?? "")
    setPrintFaceId(row.printFaceId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setSlovanPrice(row.slovanPrice)
    setSlovanTypeId(row.slovanTypeId)
    setNormalCutCost(row.normalCutCost)
    setAngleCutCost(row.angleCutCost)
    setEditingId(row.id)
  }

  const handleDelete = (row: CardsPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await cardPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">الكروت الشخصية</h2>
        <p className="text-slate-600">إعدادات طباعة الكروت وتسعير الكارت الشخصي وكارت ID</p>
      </div>

      <div className="text-center text-sm text-blue-600 mb-2">
        وحدة الكارت الشخصي 100 كارت &nbsp; - &nbsp; وحدة كارت ID بالكارت
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">إعدادات طباعة الكروت</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">مقاس ورق الكارت الشخصي (5.5*9)</Label>
              <Select value={cardSize1} onChange={(e) => setCardSize1(e.target.value)} className="rounded-lg border-slate-200">
                {cardSizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">عدد ورق العلبة (5.5*9)</Label>
              <Input type="text" maxLength={4} value={cardPaperCount1} onChange={(e) => setCardPaperCount1(e.target.value)} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">مقاس ورق الكارت الشخصي (5*9)</Label>
              <Select value={cardSize2} onChange={(e) => setCardSize2(e.target.value)} className="rounded-lg border-slate-200">
                {cardSizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">عدد ورق العلبة (5*9)</Label>
              <Input type="text" maxLength={4} value={cardPaperCount2} onChange={(e) => setCardPaperCount2(e.target.value)} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">مقاس ورق كارت الID</Label>
              <Select value={idCardSize} onChange={(e) => setIdCardSize(e.target.value)} className="rounded-lg border-slate-200">
                {cardSizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">عدد الID للورقة</Label>
              <Input type="text" maxLength={4} value={idCardPaperCount} onChange={(e) => setIdCardPaperCount(e.target.value)} className="rounded-lg border-slate-200" />
            </div>
          </div>
          <Button type="button" onClick={handleSaveCardSettings} className="bg-sky-600 hover:bg-sky-700">
            حفظ الإعدادات
          </Button>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير الكروت</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المنتج</Label>
              <Select value={productTypeId} onChange={(e) => setProductTypeId(e.target.value)} className="rounded-lg border-slate-200">
                {PRODUCT_TYPES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </Select>
            </div>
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
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4">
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
                {slovanTypes.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">قص عادي</Label>
              <Input value={normalCutCost} onChange={(e) => setNormalCutCost(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">قص زاوية</Label>
              <Input value={angleCutCost} onChange={(e) => setAngleCutCost(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="flex items-end">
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
          title="سجل تسعير الكروت"
          tableId="cards-pricing-table"
          columns={[
            { header: "الخامة", accessor: "materialLabel" },
            { header: "اوجة الطباعة", accessor: "printFaceLabel" },
            { header: "نوع السلوفان", accessor: "slovanTypeLabel" },
            { header: "العدد من", accessor: "from" },
            { header: "إلي", accessor: "to" },
            { header: "السعر", accessor: "price" },
            { header: "سعر السلوفان", accessor: "slovanPrice" },
            { header: "قص عادي", accessor: "normalCutCost" },
            { header: "قص زاوية", accessor: "angleCutCost" },
            { header: "الاجمالي", accessor: "total" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
            onEdit={(row) => handleEdit(row as CardsPricingRow)}
            onDelete={(row) => handleDelete(row as CardsPricingRow)}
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
