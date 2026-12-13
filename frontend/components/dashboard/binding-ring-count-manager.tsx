"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { bindingRingCountSettingApi, materialSizeSettingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

const BINDING_TYPES = [
  { value: "3", label: "بلاستيك" },
  { value: "1", label: "دبل واير" },
]

const THICKNESS_OPTIONS = [
  { value: "21", label: "10" },
  { value: "23", label: "14" },
  { value: "26", label: "20" },
  { value: "27", label: "28" },
  { value: "28", label: "51" },
]

export interface BindingRingCountRow {
  id: string
  typeId: string
  typeLabel: string
  thicknessId: string
  thicknessLabel: string
  sizeId: string
  sizeLabel: string
  topRings: string
  sideRings: string
}

export function BindingRingCountManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const [enabledSizeIds, setEnabledSizeIds] = useState<string[]>([])
  const sizeOptions = materialSizes
    .filter((s) => enabledSizeIds.includes(s.id))
    .map((s) => ({ value: s.id, label: s.label }))

  const [typeId, setTypeId] = useState("")
  const [thicknessId, setThicknessId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [topRings, setTopRings] = useState("")
  const [sideRings, setSideRings] = useState("")

  const [rows, setRows] = useState<BindingRingCountRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<BindingRingCountRow | null>(null)

  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    materialSizeSettingApi.get("binding_sizes").then((res) => {
      if (cancelled || !res.success || !res.data) return
      const ids = (res.data.enabled_size_ids ?? []).map(String)
      setEnabledSizeIds(ids)
    })
    return () => { cancelled = true }
  }, [])

  const typeLabel = BINDING_TYPES.find((t) => t.value === typeId)?.label ?? ""
  const thicknessLabel = THICKNESS_OPTIONS.find((t) => t.value === thicknessId)?.label ?? ""
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""

  const loadRows = () => {
    setLoadingRows(true)
    bindingRingCountSettingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId,
            typeLabel: item.typeLabel ?? "",
            thicknessId: item.thicknessId ?? "",
            thicknessLabel: item.thicknessLabel ?? "",
            sizeId: item.sizeId ?? "",
            sizeLabel: item.sizeLabel ?? "",
            topRings: item.topRings ?? "",
            sideRings: item.sideRings ?? "",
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

  const handleAdd = async () => {
    if (!typeId || !thicknessId || !sizeId || !topRings.trim() || !sideRings.trim()) {
      ;(window as any).showToast?.("جميع الحقول مطلوبة", "error")
      return
    }
    setSaving(true)
    const payload = {
      binding_type: typeId,
      thickness_id: thicknessId,
      paper_size_id: sizeId,
      top_rings: topRings.trim(),
      side_rings: sideRings.trim(),
    }
    if (editingId) {
      const res = await bindingRingCountSettingApi.update(Number(editingId), payload)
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
                  thicknessId: data.thicknessId ?? "",
                  thicknessLabel: data.thicknessLabel ?? "",
                  sizeId: data.sizeId ?? "",
                  sizeLabel: data.sizeLabel ?? "",
                  topRings: data.topRings ?? "",
                  sideRings: data.sideRings ?? "",
                }
              : r
          )
        )
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await bindingRingCountSettingApi.create(payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            typeId: data.typeId,
            typeLabel: data.typeLabel ?? "",
            thicknessId: data.thicknessId ?? "",
            thicknessLabel: data.thicknessLabel ?? "",
            sizeId: data.sizeId ?? "",
            sizeLabel: data.sizeLabel ?? "",
            topRings: data.topRings ?? "",
            sideRings: data.sideRings ?? "",
          },
          ...prev,
        ])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setTypeId("")
    setThicknessId("")
    setSizeId("")
    setTopRings("")
    setSideRings("")
    setEditingId(null)
  }

  const handleEdit = (row: BindingRingCountRow) => {
    setTypeId(row.typeId)
    setThicknessId(row.thicknessId)
    setSizeId(row.sizeId)
    setTopRings(row.topRings)
    setSideRings(row.sideRings)
    setEditingId(row.id)
  }

  const handleDelete = (row: BindingRingCountRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await bindingRingCountSettingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">اعدادات عدد الحلقات</h2>
        <p className="text-slate-600">تعريف عدد الحلقات العلوية والجانبية حسب نوع ومقاس التكعيب ومقاس الورق</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات الإعدادات</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">نوع التكعيب <span className="text-red-500">*</span></Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {BINDING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس <span className="text-red-500">*</span></Label>
              <Select value={thicknessId} onChange={(e) => setThicknessId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {THICKNESS_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">مقاس الورق <span className="text-red-500">*</span></Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">عدد الحلقات علوي <span className="text-red-500">*</span></Label>
              <Input value={topRings} onChange={(e) => setTopRings(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">عدد الحلقات جانبي <span className="text-red-500">*</span></Label>
              <Input value={sideRings} onChange={(e) => setSideRings(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <Button type="button" onClick={handleAdd} disabled={saving} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10">
              {saving ? "جاري الحفظ..." : editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="border-t border-slate-200 pt-6">
        {loadingRows ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
          <AdvancedDataTable
            title="سجل إعدادات عدد الحلقات"
            tableId="binding-ring-count-table"
            columns={[
              { header: "نوع التكعيب", accessor: "typeLabel" },
              { header: "مقاس التكعيب", accessor: "thicknessLabel" },
              { header: "مقاس الطباعة", accessor: "sizeLabel" },
              { header: "عدد الحلقات علوي", accessor: "topRings" },
              { header: "عدد الحلقات جانبي", accessor: "sideRings" },
            ]}
            data={rows.map((r) => ({
              ...r,
              sizeLabel: sizeOptions.find((s) => s.value === r.sizeId)?.label ?? r.sizeLabel,
            }))}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as BindingRingCountRow)}
            onDelete={(row) => handleDelete(row as BindingRingCountRow)}
          />
        )}
      </div>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السجل"
        description="هل تريد الحذف؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
