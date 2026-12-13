"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { bindingPaperCountSettingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const BINDING_TYPES = [
  { value: "3", label: "بلاستيك" },
  { value: "1", label: "دبل واير" },
]

const PLASTIC_THICKNESS = [
  { value: "21", label: "10" },
  { value: "23", label: "14" },
  { value: "26", label: "20" },
  { value: "27", label: "28" },
  { value: "28", label: "51" },
]

export interface BindingPaperCountRow {
  id: string
  typeId: string
  typeLabel: string
  thicknessId: string
  thicknessLabel: string
  from: string
  to: string
}

export function BindingPaperCountManager() {
  const [typeId, setTypeId] = useState("")
  const [thicknessId, setThicknessId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")

  const [rows, setRows] = useState<BindingPaperCountRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<BindingPaperCountRow | null>(null)

  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  const typeLabel = BINDING_TYPES.find((t) => t.value === typeId)?.label ?? ""
  const thicknessLabel = PLASTIC_THICKNESS.find((t) => t.value === thicknessId)?.label ?? ""

  const loadRows = () => {
    setLoadingRows(true)
    bindingPaperCountSettingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId,
            typeLabel: item.typeLabel ?? "",
            thicknessId: item.thicknessId ?? "",
            thicknessLabel: item.thicknessLabel ?? "",
            from: item.from ?? "",
            to: item.to ?? "",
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
    if (!typeId || !thicknessId || !from.trim() || !to.trim()) {
      ;(window as any).showToast?.("نوع التكعيب والمقاس والعدد من وإلي مطلوبة", "error")
      return
    }
    setSaving(true)
    const payload = {
      binding_type: typeId,
      thickness_id: thicknessId,
      quantity_from: from.trim(),
      quantity_to: to.trim(),
    }
    if (editingId) {
      const res = await bindingPaperCountSettingApi.update(Number(editingId), payload)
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
                  from: data.from ?? "",
                  to: data.to ?? "",
                }
              : r
          )
        )
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await bindingPaperCountSettingApi.create(payload)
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
            from: data.from ?? "",
            to: data.to ?? "",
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
    setFrom("")
    setTo("")
    setEditingId(null)
  }

  const handleEdit = (row: BindingPaperCountRow) => {
    setTypeId(row.typeId)
    setThicknessId(row.thicknessId)
    setFrom(row.from)
    setTo(row.to)
    setEditingId(row.id)
  }

  const handleDelete = (row: BindingPaperCountRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await bindingPaperCountSettingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">اعدادات كمية الورق للنسخة</h2>
        <p className="text-slate-600">تعريف نطاقات كمية الورق حسب نوع التكعيب ومقاس التكعيب</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات الإعدادات</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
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
                {PLASTIC_THICKNESS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من <span className="text-red-500">*</span></Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي <span className="text-red-500">*</span></Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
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
            title="سجل إعدادات كمية الورق"
            tableId="binding-paper-count-table"
            columns={[
              { header: "نوع التكعيب", accessor: "typeLabel" },
              { header: "مقاس التكعيب", accessor: "thicknessLabel" },
              { header: "الكمية من", accessor: "from" },
              { header: "الي", accessor: "to" },
            ]}
            data={rows}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as BindingPaperCountRow)}
            onDelete={(row) => handleDelete(row as BindingPaperCountRow)}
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
