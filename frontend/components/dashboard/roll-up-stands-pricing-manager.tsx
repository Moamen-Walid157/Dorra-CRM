"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { rollUpStandsPricingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const ROLLUP_TYPES = [
  { value: "1", label: "رول اب" },
  { value: "2", label: "بوب اب" },
  { value: "3", label: "اكس بانر" },
]

const STAND_MATERIALS = [
  { value: "1", label: "قماش استاند" },
  { value: "2", label: "فينيل" },
]

const STAND_SIZES = [
  { value: "26", label: "عرض 150 ارتفاع 200" },
  { value: "27", label: "عرض 200 ارتفاع 200سم" },
]

export interface RollUpStandsPricingRow {
  id: string
  typeId: string
  typeLabel: string
  materialId: string
  materialLabel: string
  sizeId: string
  sizeLabel: string
  standPrice: string
  installPrice: string
  materialPrice: string
  from: string
  to: string
  printPrice: string
  total: string
}

export function RollUpStandsPricingManager() {
  const [typeId, setTypeId] = useState("1")
  const [materialId, setMaterialId] = useState("")
  const [sizeId, setSizeId] = useState("26")
  const [standPrice, setStandPrice] = useState("400")
  const [installPrice, setInstallPrice] = useState("25")
  const [materialPrice, setMaterialPrice] = useState("0")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [printPrice, setPrintPrice] = useState("")

  const [rows, setRows] = useState<RollUpStandsPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<RollUpStandsPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  const typeLabel = ROLLUP_TYPES.find((t) => t.value === typeId)?.label ?? ""
  const materialLabel = STAND_MATERIALS.find((m) => m.value === materialId)?.label ?? ""
  const sizeLabel = STAND_SIZES.find((s) => s.value === sizeId)?.label ?? ""

  useEffect(() => {
    let cancelled = false
    setLoadingRows(true)
    rollUpStandsPricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list = (res.data as Record<string, unknown>[]).map((item: Record<string, unknown>) => ({
          id: String(item.id),
          typeId: (item.typeId as string) ?? "1",
          typeLabel: (item.typeLabel as string) ?? "",
          materialId: (item.materialId as string) ?? "",
          materialLabel: (item.materialLabel as string) ?? "",
          sizeId: (item.sizeId as string) ?? "",
          sizeLabel: (item.sizeLabel as string) ?? "",
          standPrice: (item.standPrice as string) ?? "0",
          installPrice: (item.installPrice as string) ?? "0",
          materialPrice: (item.materialPrice as string) ?? "0",
          from: (item.from as string) ?? "",
          to: (item.to as string) ?? "",
          printPrice: (item.printPrice as string) ?? "",
          total: (item.total as string) ?? "",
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

  const handleAdd = async () => {
    if (!materialId || !from.trim() || !to.trim() || !printPrice.trim()) {
      ;(window as any).showToast?.("الخامة والعدد من وإلي وسعر الطباعة مطلوبة", "error")
      return
    }
    const stand = standPrice.trim() || "0"
    const install = installPrice.trim() || "0"
    const mat = materialPrice.trim() || "0"
    const print = printPrice.trim()
    const total = String(Number(stand) + Number(install) + Number(mat) + Number(print))
    const payload = { type_id: typeId, material: materialLabel, size: sizeId, stand_price: Number(stand), install_price: Number(install), material_price: Number(mat), from: Number(from.trim()), to: Number(to.trim()), print_price: Number(print), total: Number(total) }
    if (editingId) {
      const res = await rollUpStandsPricingApi.update(Number(editingId), payload)
      if (res.success && res.data) {
        const d = res.data as unknown as RollUpStandsPricingRow
        setRows((prev) => prev.map((r) => (r.id === editingId ? { ...d, id: String(d.id) } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await rollUpStandsPricingApi.create(payload)
      if (res.success && res.data) {
        const d = res.data as unknown as RollUpStandsPricingRow
        setRows((prev) => [{ ...d, id: String(d.id) }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setMaterialId("")
    setFrom("")
    setTo("")
    setPrintPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: RollUpStandsPricingRow) => {
    setTypeId(row.typeId)
    setMaterialId(row.materialId)
    setSizeId(row.sizeId)
    setStandPrice(row.standPrice)
    setInstallPrice(row.installPrice)
    setMaterialPrice(row.materialPrice)
    setFrom(row.from)
    setTo(row.to)
    setPrintPrice(row.printPrice)
    setEditingId(row.id)
  }

  const handleDelete = (row: RollUpStandsPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await rollUpStandsPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">الاستاندات</h2>
        <p className="text-slate-600">تسعير الاستاندات (رول اب، بوب اب، اكس بانر) مع الخامة والطباعة</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير الاستاندات</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع</Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200">
                {ROLLUP_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الخامة</Label>
              <Select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {STAND_MATERIALS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                {STAND_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">سعر الاستاند</Label>
              <Input value={standPrice} onChange={(e) => setStandPrice(e.target.value)} className="rounded-lg border-slate-200 bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">التركيب</Label>
              <Input value={installPrice} onChange={(e) => setInstallPrice(e.target.value)} className="rounded-lg border-slate-200 bg-slate-50" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">سعر الخامة</Label>
              <Input value={materialPrice} onChange={(e) => setMaterialPrice(e.target.value)} className="rounded-lg border-slate-200" placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">سعر الطباعة *</Label>
              <Input value={printPrice} onChange={(e) => setPrintPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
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
          title="سجل تسعير الاستاندات"
          tableId="roll-up-stands-pricing-table"
          columns={[
            { header: "النوع", accessor: "typeLabel" },
            { header: "الخامة", accessor: "materialLabel" },
            { header: "المقاس", accessor: "sizeLabel" },
            { header: "الكمية من", accessor: "from" },
            { header: "إلي", accessor: "to" },
            { header: "الطباعة", accessor: "printPrice" },
            { header: "الخامة", accessor: "materialPrice" },
            { header: "الاستاند", accessor: "standPrice" },
            { header: "التركيب", accessor: "installPrice" },
            { header: "الاجمالي", accessor: "total" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
            onEdit={(row) => handleEdit(row as RollUpStandsPricingRow)}
            onDelete={(row) => handleDelete(row as RollUpStandsPricingRow)}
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
