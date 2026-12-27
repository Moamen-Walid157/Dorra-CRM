"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { productMaterialApi } from "@/lib/api"
import type { PrintingMaterialFull } from "@/lib/api"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { materialInventoryApi, type MaterialStockRow } from "@/lib/material-inventory"
import { Package } from "lucide-react"
import { SectionLoader } from "@/components/ui/section-loader"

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

type MaterialApiItem = {
  id: number
  name: string
  material_type?: string | null
  weight_grams?: number | null
  colors?: Record<string, boolean> | null
  double_face?: boolean | null
  selected_sizes?: string[] | null
}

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

function toRow(item: MaterialApiItem): PrintingMaterialRow {
  return {
    id: String(item.id),
    material: item.name,
    materialType: item.material_type ?? "ورق",
    weight: item.weight_grams != null ? `${item.weight_grams} جرام` : "—",
    colorsDisplay: formatColors(item.colors),
    facesDisplay: formatFaces(item.double_face),
  }
}

function sortRows(list: PrintingMaterialRow[]): PrintingMaterialRow[] {
  return [...list].sort((a, b) => {
    const byName = a.material.localeCompare(b.material, "ar")
    if (byName !== 0) return byName
    const aw = a.weight === "—" ? Number.POSITIVE_INFINITY : parseInt(a.weight, 10)
    const bw = b.weight === "—" ? Number.POSITIVE_INFINITY : parseInt(b.weight, 10)
    return aw - bw
  })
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
  const [materials, setMaterials] = useState<MaterialApiItem[]>([])
  const [rows, setRows] = useState<PrintingMaterialRow[]>([])
  const [deletingRow, setDeletingRow] = useState<PrintingMaterialRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [selectedSizes, setSelectedSizes] = useState<string[] | null>(null)
  const [stockRows, setStockRows] = useState<MaterialStockRow[]>([])
  const [deleteError, setDeleteError] = useState("")

  useEffect(() => {
    let cancelled = false
    materialInventoryApi.catalog(0).then((res) => {
      if (!cancelled && res.success && res.data && Array.isArray(res.data.rows)) {
        setStockRows(res.data.rows)
      }
    })
    return () => { cancelled = true }
  }, [materials])

  useEffect(() => {
    let cancelled = false
    productMaterialApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      const list = res.data as MaterialApiItem[]
      setMaterials(list)
      setRows(sortRows(list.map(toRow)))
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const existingNames = useMemo(() => {
    const seen = new Map<string, string>()
    for (const m of materials) {
      const key = m.name.trim().toLowerCase()
      if (!seen.has(key)) seen.set(key, m.name.trim())
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, "ar"))
  }, [materials])

  const nameExists = useMemo(() => {
    const n = materialName.trim().toLowerCase()
    if (!n) return false
    return materials.some((m) => m.name.trim().toLowerCase() === n)
  }, [materialName, materials])

  const usedWeightsForName = useMemo(() => {
    const n = materialName.trim().toLowerCase()
    if (!n) return new Set<number | "null">()
    const set = new Set<number | "null">()
    for (const m of materials) {
      if (m.name.trim().toLowerCase() !== n) continue
      // When editing, ignore current row so its weight stays selectable
      if (id && String(m.id) === id) continue
      set.add(m.weight_grams == null ? "null" : m.weight_grams)
    }
    return set
  }, [materialName, materials, id])

  const materialTypeLabel = MATERIAL_TYPES.find((t) => t.value === materialType)?.label ?? ""

  const applyNameChange = (nextName: string) => {
    setMaterialName(nextName)
    const key = nextName.trim().toLowerCase()
    if (!key) return
    const sibling = [...materials]
      .reverse()
      .find((m) => m.name.trim().toLowerCase() === key)
    if (sibling?.material_type) {
      const typeValue =
        MATERIAL_TYPES.find((t) => t.label === sibling.material_type)?.value ?? "1"
      setMaterialType(typeValue)
    }
  }

  const payload = () => ({
    name: materialName.trim(),
    material_type: materialTypeLabel,
    price: 0,
    selected_sizes: selectedSizes ?? materialSizes.map((s) => s.label),
    weight_grams: weightGrams.trim() ? parseInt(weightGrams, 10) || null : null,
    colors: COLOR_OPTIONS.reduce((acc, c) => ({ ...acc, [c.id]: true }), {} as Record<string, boolean>),
    double_face: true,
  })

  const resetForm = () => {
    setId("")
    setMaterialName("")
    setMaterialType("1")
    setWeightGrams("")
    setSelectedSizes(null)
  }

  const handleAdd = async () => {
    if (!materialName.trim()) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم الخامه", "error")
      return
    }

    // Adding a weight to an existing material (create path) requires a weight.
    if (!id && nameExists && !weightGrams.trim()) {
      if ((window as any).showToast) (window as any).showToast("اختر الوزن لإضافته لهذه الخامة", "error")
      return
    }

    if (selectedSizes !== null && selectedSizes.length === 0) {
      if ((window as any).showToast) (window as any).showToast("اختر مقاساً واحداً على الأقل للخامة", "error")
      return
    }

    const nextWeight = weightGrams.trim() ? parseInt(weightGrams, 10) : null
    const weightKey: number | "null" = nextWeight == null || Number.isNaN(nextWeight) ? "null" : nextWeight
    if (usedWeightsForName.has(weightKey)) {
      if ((window as any).showToast) {
        (window as any).showToast("هذه الخامة بنفس الوزن موجودة بالفعل", "error")
      }
      return
    }

    if (id) {
      const res = await productMaterialApi.update(Number(id), payload())
      if (res.success && res.data) {
        const d = res.data as MaterialApiItem
        setMaterials((prev) => prev.map((m) => (m.id === d.id ? { ...m, ...d } : m)))
        setRows((prev) =>
          sortRows(
            prev.map((r) => (r.id === id ? toRow(d) : r))
          )
        )
        if ((window as any).showToast) (window as any).showToast("تم التعديل", "success")
        resetForm()
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
      return
    }

    const res = await productMaterialApi.create(payload())
    if (res.success && res.data) {
      const d = res.data as MaterialApiItem
      setMaterials((prev) => [d, ...prev])
      setRows((prev) => sortRows([toRow(d), ...prev]))
      if ((window as any).showToast) {
        (window as any).showToast(nameExists ? "تمت إضافة الوزن" : "تمت الإضافة", "success")
      }
      resetForm()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  const loadFullDetail = (rowId: string) => {
    setLoadingDetail(true)
    productMaterialApi.get(Number(rowId)).then((res) => {
      setLoadingDetail(false)
      if (!res.success || !res.data) return
      const d = res.data as PrintingMaterialFull
      setId(String(d.id))
      setMaterialName(d.name)
      const existingSizes = Array.isArray(d.selected_sizes) ? d.selected_sizes : []
      setSelectedSizes(existingSizes.length > 0 ? existingSizes : null)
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
      setMaterials((prev) => prev.filter((m) => String(m.id) !== deletingRow.id))
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      setDeleteError("")
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
    } else {
      setDeletingRow(null)
      setDeleteError(res.message ?? "تعذر حذف الخامة")
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  const submitLabel = id
    ? "تحديث"
    : nameExists
      ? "إضافة وزن"
      : "إضافة خامه"

  return (
    <div className="space-y-8 max-w-full">
      {/* Header */}
      <div className="text-center md:text-right">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
          خامات الطباعه
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          هذه الخامات هي نفسها المستخدمة في أوامر الشغل والمخزون. كل خامة ووزن تظهر تلقائياً في المخزون بالمقاسات المحددة لها.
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">
                اسم الخامه <span className="text-red-500">*</span>
              </Label>
              <SearchableSelect
                options={existingNames.map((name) => ({ value: name, label: name }))}
                value={materialName}
                onValueChange={applyNameChange}
                placeholder="اختر خامة أو ابحث لكتابة اسم جديد"
                searchPlaceholder="ابحث أو اكتب اسم خامة..."
                allowCustomValue
                createLabel="خامة جديدة"
                disabled={loadingDetail}
                className="rounded-xl"
              />
              {!id && nameExists && (
                <p className="text-xs text-slate-500">
                  خامة موجودة — اختر وزنًا جديدًا لإضافته
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">
                نوع الخامه
              </Label>
              <SearchableSelect
                options={MATERIAL_TYPES.map((opt) => ({ value: opt.value, label: opt.label }))}
                value={materialType}
                onValueChange={setMaterialType}
                placeholder="اختر النوع"
                searchPlaceholder="بحث في الأنواع..."
                className="rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">
                الوزن
                {!id && nameExists ? <span className="text-red-500"> *</span> : null}
              </Label>
              <SearchableSelect
                options={WEIGHT_OPTIONS.map((opt) => {
                  const taken = usedWeightsForName.has(parseInt(opt.value, 10))
                  return {
                    value: opt.value,
                    label: opt.label,
                    disabled: taken,
                    hint: taken ? "(موجود)" : undefined,
                  }
                })}
                value={weightGrams}
                onValueChange={setWeightGrams}
                placeholder="اختر الوزن"
                searchPlaceholder="بحث في الأوزان..."
                emptyOption={{ value: "", label: "— لا وزن —" }}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-medium text-slate-700">مقاسات الخامة</Label>
              {materialSizes.length > 0 && (
                <button
                  type="button"
                  className="text-xs text-[#4e2775] underline"
                  onClick={() => setSelectedSizes(null)}
                >
                  تحديد كل المقاسات
                </button>
              )}
            </div>
            {materialSizes.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد مقاسات معرّفة. أضف المقاسات من إعدادات ما قبل الانتاج.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {materialSizes.map((size) => {
                  const current = selectedSizes ?? materialSizes.map((s) => s.label)
                  const checked = current.includes(size.label)
                  return (
                    <label
                      key={size.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                        checked ? "border-[#4e2775] bg-[#f5f0fa] text-slate-800" : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedSizes(
                            checked ? current.filter((s) => s !== size.label) : [...current, size.label]
                          )
                        }
                      />
                      {size.label}
                    </label>
                  )
                })}
              </div>
            )}
            <p className="text-xs text-slate-500">المقاسات المحددة تظهر في أمر الشغل، ولكل مقاس رصيد مستقل في المخزون.</p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {id ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="rounded-xl"
              >
                إلغاء
              </Button>
            ) : null}
            <Button
              type="button"
              data-tour="add-material-btn"
              onClick={handleAdd}
              className="rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-medium px-6 shadow-lg shadow-slate-800/25"
            >
              {submitLabel}
            </Button>
          </div>
        </CardContent>
      </Card>

      {deleteError && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{deleteError}</p>
      )}

      {/* Table */}
      <Card className="border-0 shadow-lg shadow-slate-200/50 rounded-2xl overflow-hidden">
        <CardHeader className="bg-white border-b border-slate-100 px-6 py-4">
          <CardTitle className="text-base font-semibold text-slate-800">قائمة الخامات</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <SectionLoader variant="table" className="py-6" />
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
                { header: "المقاسات", accessor: "sizesDisplay" },
                { header: "مخزون الشركة", accessor: "stockDisplay" },
              ]}
              data={rows.map((row) => {
                const stock = stockRows.filter((s) => String(s.product_material_id) === row.id)
                const material = materials.find((m) => String(m.id) === row.id)
                const sizes = stock.length > 0
                  ? stock.map((s) => s.size_name)
                  : Array.isArray(material?.selected_sizes) ? material.selected_sizes : []
                return {
                  ...row,
                  sizesDisplay: sizes.length > 0 ? sizes.join("، ") : "—",
                  stockDisplay: stock.length > 0
                    ? stock.map((s) => `${s.size_name}: ${s.quantity}`).join("، ") + ` (${stock[0].unit})`
                    : "—",
                }
              })}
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
