"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { productMaterialApi } from "@/lib/api"
import type { PrintingMaterialFull } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { Package } from "lucide-react"

const MATERIAL_TYPES = [
  { value: "1", label: "ورق" },
  { value: "2", label: "رول" },
  { value: "3", label: "أخرى" },
]

const COLOR_OPTIONS = [
  { id: "3", label: "3 لون" },
  { id: "1", label: "لون واحد" },
  { id: "2", label: "2 لون" },
  { id: "4", label: "4 لون" },
  { id: "5", label: "5 لون" },
  { id: "6", label: "6 لون" },
  { id: "7", label: "7 لون" },
  { id: "black", label: "اسود" },
  { id: "inkjet", label: "انك جيت" },
]

const WEIGHT_OPTIONS = [
  { value: "70", label: "70 جرام" },
  { value: "80", label: "80 جرام" },
  { value: "90", label: "90 جرام" },
  { value: "100", label: "100 جرام" },
  { value: "110", label: "110 جرام" },
  { value: "115", label: "115 جرام" },
  { value: "120", label: "120 جرام" },
  { value: "150", label: "150 جرام" },
  { value: "200", label: "200 جرام" },
  { value: "250", label: "250 جرام" },
  { value: "300", label: "300 جرام" },
  { value: "350", label: "350 جرام" },
]

function formatColors(colors: Record<string, boolean> | null | undefined): string {
  if (!colors || typeof colors !== "object") return "—"
  const allSelected = COLOR_OPTIONS.every((c) => colors[c.id])
  if (allSelected) return "كل الألوان"
  const first = COLOR_OPTIONS.find((c) => colors[c.id])
  return first ? first.label : "—"
}

function formatFaces(doubleFace: boolean | null | undefined): string {
  return doubleFace ? "وجهين" : "وجه واحد"
}

export interface PrintingMaterialRow {
  id: string
  material: string
  materialType: string
  weight: string
  colorsDisplay: string
  facesDisplay: string
}

export function PrintingMaterialsManager() {
  const { sizes: materialSizes } = useMaterialSizes()

  const [id, setId] = useState("")
  const [materialName, setMaterialName] = useState("")
  const [materialType, setMaterialType] = useState("1")
  const [weightGrams, setWeightGrams] = useState<string>("")
  const [rows, setRows] = useState<PrintingMaterialRow[]>([])
  const [deletingRow, setDeletingRow] = useState<PrintingMaterialRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)

  useEffect(() => {
    let cancelled = false
    productMaterialApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      setRows(
        (res.data as {
          id: number
          name: string
          material_type?: string | null
          weight_grams?: number | null
          colors?: Record<string, boolean> | null
          double_face?: boolean | null
        }[]).map((item) => ({
          id: String(item.id),
          material: item.name,
          materialType: item.material_type ?? "ورق",
          weight: item.weight_grams != null ? `${item.weight_grams} جرام` : "—",
          colorsDisplay: formatColors(item.colors),
          facesDisplay: formatFaces(item.double_face),
        }))
      )
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const materialTypeLabel = MATERIAL_TYPES.find((t) => t.value === materialType)?.label ?? ""

  const payload = () => ({
    name: materialName.trim(),
    material_type: materialTypeLabel,
    price: 0,
    selected_sizes: materialSizes.map((s) => s.label),
    weight_grams: weightGrams.trim() ? parseInt(weightGrams, 10) || null : null,
    colors: COLOR_OPTIONS.reduce((acc, c) => ({ ...acc, [c.id]: true }), {} as Record<string, boolean>),
    double_face: true,
  })

  const handleAdd = async () => {
    if (!materialName.trim()) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم الخامه", "error")
      return
    }
    if (id) {
      const res = await productMaterialApi.update(Number(id), payload())
      if (res.success && res.data) {
        const d = res.data as { id: number; name: string; material_type?: string | null; weight_grams?: number | null; price?: number | null; colors?: Record<string, boolean> | null; double_face?: boolean | null }
        setRows((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  id: String(d.id),
                  material: d.name,
                  materialType: d.material_type ?? "ورق",
                  weight: d.weight_grams != null ? `${d.weight_grams} جرام` : "—",
                  colorsDisplay: formatColors(d.colors),
                  facesDisplay: formatFaces(d.double_face),
                }
              : r
          )
        )
        if ((window as any).showToast) (window as any).showToast("تم التعديل", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await productMaterialApi.create(payload())
      if (res.success && res.data) {
        const d = res.data as { id: number; name: string; material_type?: string | null; weight_grams?: number | null; price?: number | null; colors?: Record<string, boolean> | null; double_face?: boolean | null }
        setRows((prev) => [
          {
            id: String(d.id),
            material: d.name,
            materialType: d.material_type ?? "ورق",
            weight: d.weight_grams != null ? `${d.weight_grams} جرام` : "—",
            colorsDisplay: formatColors(d.colors),
            facesDisplay: formatFaces(d.double_face),
          },
          ...prev,
        ])
        if ((window as any).showToast) (window as any).showToast("تمت الإضافة", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    }
    setId("")
    setMaterialName("")
    setMaterialType("1")
    setWeightGrams("")
  }

  const loadFullDetail = (rowId: string) => {
    setLoadingDetail(true)
    productMaterialApi.get(Number(rowId)).then((res) => {
      setLoadingDetail(false)
      if (!res.success || !res.data) return
      const d = res.data as PrintingMaterialFull
      setId(String(d.id))
      setMaterialName(d.name)
      setMaterialType(MATERIAL_TYPES.find((t) => t.label === d.material_type)?.value ?? "1")
      const w = d.weight_grams != null ? String(d.weight_grams) : ""
      setWeightGrams(WEIGHT_OPTIONS.some((o) => o.value === w) ? w : "")
    })
  }

  const handleEdit = (row: Record<string, any>) => {
    loadFullDetail(String(row.id))
  }

  const handleDelete = (row: Record<string, any>) => {
    setDeletingRow(row as unknown as PrintingMaterialRow)
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await productMaterialApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-8 max-w-full">
      {/* Header */}
      <div className="text-center md:text-right">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
          خامات الطباعه
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          كتالوج تسعير الطباعة. المقاسات المختارة لكل خامة هي التي تظهر في أمر الشغل. خصم الورق يتم من مقاس الخامة المرتبط بنوع المخزون، وليس من هذه الشاشة مباشرة.
        </p>
      </div>

      {/* Form card */}
      <Card className="border-0 shadow-xl shadow-slate-200/50 rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-slate-100/80 border-b border-slate-100 px-6 py-5">
          <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Package className="h-5 w-5 text-slate-600" />
            بيانات الخامه
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Row 1: اسم الخامه، نوع الخامه، الوزن */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="material-name" className="text-sm font-medium text-slate-700">
                اسم الخامه <span className="text-red-500">*</span>
              </Label>
              <Input
                id="material-name"
                value={materialName}
                onChange={(e) => setMaterialName(e.target.value)}
                placeholder="مثال: ورق كوشيه"
                maxLength={100}
                className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="material-type" className="text-sm font-medium text-slate-700">
                نوع الخامه
              </Label>
              <Select
                id="material-type"
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
              >
                {MATERIAL_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="weight-grams" className="text-sm font-medium text-slate-700">
                الوزن
              </Label>
              <Select
                id="weight-grams"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
              >
                <option value="">— لا وزن —</option>
                {WEIGHT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              data-tour="add-material-btn"
              onClick={handleAdd}
              className="rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-medium px-6 shadow-lg shadow-slate-800/25"
            >
              {id ? "تحديث" : "إضافة خامه"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-0 shadow-lg shadow-slate-200/50 rounded-2xl overflow-hidden">
        <CardHeader className="bg-white border-b border-slate-100 px-6 py-4">
          <CardTitle className="text-base font-semibold text-slate-800">قائمة الخامات</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 text-center text-slate-500">جاري التحميل...</div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="printing-materials-table"
              columns={[
                { header: "الخامه", accessor: "material" },
                { header: "نوع الخامه", accessor: "materialType" },
                { header: "الوزن", accessor: "weight" },
                { header: "الوان الطباعه", accessor: "colorsDisplay" },
                { header: "اوجه الطباعه", accessor: "facesDisplay" },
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
        title="حذف الخامه"
        description="هل تريد الحذف ؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
