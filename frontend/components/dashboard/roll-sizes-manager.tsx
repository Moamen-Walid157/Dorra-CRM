"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { rollSizeApi } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"

const CALC_TYPES = [
  { value: "1", label: "بالمتر المربع" },
  { value: "2", label: "بالمتر الطولي" },
]

const ROLL_COLORS = [
  { value: "1", label: "ابيض" },
  { value: "2", label: "ذهبي" },
  { value: "3", label: "فضى" },
  { value: "4", label: "شفاف" },
  { value: "5", label: "ازرق" },
  { value: "6", label: "احمر" },
  { value: "7", label: "اصفر" },
  { value: "8", label: "اسود" },
]

const MATERIAL_TYPES = [
  { value: "1", label: "ورق" },
  { value: "2", label: "ان دور" },
  { value: "3", label: "اوت دور" },
  { value: "4", label: "كتر بلوتر" },
]

export interface RollSizeRow {
  id: string
  rollName: string
  widthCm: string
  calcType: string
  calcTypeLabel: string
  color: string
  colorLabel: string
  materialType: string
  materialTypeLabel: string
}

export function RollSizesManager() {
  const [rollName, setRollName] = useState("")
  const [widthCm, setWidthCm] = useState("")
  const [calcType, setCalcType] = useState("1")
  const [color, setColor] = useState("1")
  const [materialType, setMaterialType] = useState("1")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [rows, setRows] = useState<RollSizeRow[]>([])
  const [deletingRow, setDeletingRow] = useState<RollSizeRow | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    rollSizeApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      const list = res.data as { id: number; name: string; width_cm: string; calc_type: string; color: string | null; material_type: string | null }[]
      setRows(
        list.map((item) => ({
          id: String(item.id),
          rollName: item.name,
          widthCm: item.width_cm,
          calcType: item.calc_type || "1",
          calcTypeLabel: CALC_TYPES.find((t) => t.value === (item.calc_type || "1"))?.label ?? "",
          color: item.color || "1",
          colorLabel: ROLL_COLORS.find((c) => c.value === (item.color || "1"))?.label ?? "",
          materialType: item.material_type || "1",
          materialTypeLabel: MATERIAL_TYPES.find((m) => m.value === (item.material_type || "1"))?.label ?? "",
        }))
      )
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const handleAdd = async () => {
    if (!rollName.trim()) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم الرول", "error")
      return
    }
    if (!widthCm.trim()) {
      if ((window as any).showToast) (window as any).showToast("أدخل العرض بالسنيمتر", "error")
      return
    }
    const payload = {
      name: rollName.trim(),
      width_cm: widthCm.trim(),
      calc_type: calcType,
      color: color,
      material_type: materialType,
    }
    if (editingId) {
      const res = await rollSizeApi.update(Number(editingId), payload)
      if (res.success && res.data) {
        const d = res.data
        const calcTypeLabel = CALC_TYPES.find((t) => t.value === calcType)?.label ?? ""
        const colorLabel = ROLL_COLORS.find((c) => c.value === color)?.label ?? ""
        const materialTypeLabel = MATERIAL_TYPES.find((m) => m.value === materialType)?.label ?? ""
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: String(d.id),
                  rollName: d.name,
                  widthCm: d.width_cm,
                  calcType: d.calc_type || "1",
                  calcTypeLabel,
                  color: d.color || "1",
                  colorLabel,
                  materialType: d.material_type || "1",
                  materialTypeLabel,
                }
              : r
          )
        )
        if ((window as any).showToast) (window as any).showToast("تم التعديل", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await rollSizeApi.create(payload)
      if (res.success && res.data) {
        const d = res.data
        const calcTypeLabel = CALC_TYPES.find((t) => t.value === calcType)?.label ?? ""
        const colorLabel = ROLL_COLORS.find((c) => c.value === color)?.label ?? ""
        const materialTypeLabel = MATERIAL_TYPES.find((m) => m.value === materialType)?.label ?? ""
        setRows((prev) => [
          {
            id: String(d.id),
            rollName: d.name,
            widthCm: d.width_cm,
            calcType: d.calc_type || "1",
            calcTypeLabel,
            color: d.color || "1",
            colorLabel,
            materialType: d.material_type || "1",
            materialTypeLabel,
          },
          ...prev,
        ])
        if ((window as any).showToast) (window as any).showToast("تمت الإضافة", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    }
    setRollName("")
    setWidthCm("")
    setCalcType("1")
    setColor("1")
    setMaterialType("1")
    setEditingId(null)
  }

  const handleEdit = (row: RollSizeRow) => {
    setEditingId(row.id)
    setRollName(row.rollName)
    setWidthCm(row.widthCm)
    setCalcType(row.calcType)
    setColor(row.color)
    setMaterialType(row.materialType)
  }

  const handleDelete = (row: RollSizeRow) => {
    setDeletingRow(row)
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await rollSizeApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  const tableData = rows.map((r) => ({
    id: r.id,
    rollName: r.rollName,
    widthCm: r.widthCm,
    calcTypeLabel: r.calcTypeLabel,
    colorLabel: r.colorLabel,
    materialTypeLabel: r.materialTypeLabel,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">مقاسات الرولات</h2>
        <p className="text-slate-600">إضافة وتعديل مقاسات الرولات</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">إضافة رول</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4">
            <div className="space-y-2">
              <Label htmlFor="roll-name" className="text-sm font-semibold text-slate-700">
                الرول <span className="text-red-500">*</span>
              </Label>
              <Input
                id="roll-name"
                value={rollName}
                onChange={(e) => setRollName(e.target.value)}
                placeholder="الرول"
                maxLength={40}
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="width-cm" className="text-sm font-semibold text-slate-700">
                العرض بالسنيمتر <span className="text-red-500">*</span>
              </Label>
              <Input
                id="width-cm"
                value={widthCm}
                onChange={(e) => setWidthCm(e.target.value)}
                placeholder="العرض بالسنيمتر"
                maxLength={5}
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="calc-type" className="text-sm font-semibold text-slate-700">
                طريقة الحساب
              </Label>
              <Select
                id="calc-type"
                value={calcType}
                onChange={(e) => setCalcType(e.target.value)}
                className="rounded-lg border-slate-200"
              >
                {CALC_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="roll-color" className="text-sm font-semibold text-slate-700">
                لون الرول
              </Label>
              <Select
                id="roll-color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="rounded-lg border-slate-200"
              >
                {ROLL_COLORS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="material-type" className="text-sm font-semibold text-slate-700">
                نوع الخامة
              </Label>
              <Select
                id="material-type"
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                className="rounded-lg border-slate-200"
              >
                {MATERIAL_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2 flex flex-col justify-end">
              <Label className="text-sm font-semibold text-slate-700 pt-2" />
              <Button
                type="button"
                onClick={handleAdd}
                className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] w-full"
              >
                {editingId ? "تحديث" : "اضــافة"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <SectionLoader variant="compact" className="py-8" />
      ) : (
      <AdvancedDataTable
        title="قائمة الرولات"
        tableId="roll-sizes-table"
        columns={[
          { header: "الرول", accessor: "rollName" },
          { header: "العرض بالسنيمتر", accessor: "widthCm" },
          { header: "طريقة الحساب", accessor: "calcTypeLabel" },
          { header: "لون الرول", accessor: "colorLabel" },
          { header: "نوع الخامة", accessor: "materialTypeLabel" },
        ]}
        data={tableData}
        showExport={false}
        showSearch={true}
        onEdit={(row) => handleEdit(rows.find((r) => r.id === row.id) ?? (row as RollSizeRow))}
        onDelete={(row) => handleDelete(rows.find((r) => r.id === row.id) ?? (row as RollSizeRow))}
      />
      )}

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف الرول"
        description="هل تريد الحذف ؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
