"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { hrLeaveTypeApi, HrLeaveType } from "@/lib/api"
import { Plus } from "lucide-react"

export function HrLeaveTypesManager() {
  const [types, setTypes] = useState<HrLeaveType[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<HrLeaveType | null>(null)
  const [form, setForm] = useState({ type_name: "", is_paid: true, max_days_per_year: 21, carry_over: false, requires_approval: true })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await hrLeaveTypeApi.getAll()
    if (res.success && res.data) setTypes(res.data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const openAdd = () => {
    setEditing(null)
    setForm({ type_name: "", is_paid: true, max_days_per_year: 21, carry_over: false, requires_approval: true })
    setDialogOpen(true)
  }

  const openEdit = (row: any) => {
    const type = types.find(t => t.id === row.id)
    if (!type) return
    setEditing(type)
    setForm({ type_name: type.type_name, is_paid: type.is_paid, max_days_per_year: type.max_days_per_year, carry_over: type.carry_over, requires_approval: type.requires_approval })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!form.type_name) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم نوع الإجازة", "error")
      return
    }
    setSaving(true)
    const res = editing
      ? await hrLeaveTypeApi.update(editing.id, form)
      : await hrLeaveTypeApi.create(form)
    setSaving(false)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast(editing ? "تم التحديث" : "تم الإنشاء", "success")
      setDialogOpen(false)
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const handleDelete = async (row: any) => {
    const res = await hrLeaveTypeApi.delete(row.id)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل الحذف", "error")
    }
  }

  const tableData = types.map(t => ({
    id: t.id,
    name: t.type_name,
    is_paid: { type: "badge", text: t.is_paid ? "مدفوعة" : "غير مدفوعة", variant: t.is_paid ? "success" : "default" },
    max_days: t.max_days_per_year,
    carry_over: { type: "badge", text: t.carry_over ? "نعم" : "لا", variant: t.carry_over ? "success" : "default" },
    requires_approval: { type: "badge", text: t.requires_approval ? "مطلوب" : "تلقائي", variant: t.requires_approval ? "warning" : "default" },
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">أنواع الإجازات</h2>
        <Button onClick={openAdd} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          إضافة نوع إجازة
        </Button>
      </div>

      <AdvancedDataTable
        title="أنواع الإجازات"
        tableId="hr-leave-types-table"
        columns={[
          { header: "اسم الإجازة", accessor: "name" },
          { header: "مدفوعة", accessor: "is_paid" },
          { header: "أقصى أيام سنوياً", accessor: "max_days" },
          { header: "قابلة للترحيل", accessor: "carry_over" },
          { header: "تحتاج اعتماد", accessor: "requires_approval" },
        ]}
        data={loading ? [] : tableData}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>{editing ? "تعديل نوع الإجازة" : "إضافة نوع إجازة"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">اسم نوع الإجازة *</label>
              <Input value={form.type_name} onChange={e => setForm(f => ({ ...f, type_name: e.target.value }))} placeholder="مثال: إجازة سنوية، مرضية" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">أقصى عدد أيام سنوياً</label>
              <Input type="number" min={0} value={form.max_days_per_year} onChange={e => setForm(f => ({ ...f, max_days_per_year: parseInt(e.target.value) || 0 }))} />
            </div>
            <div className="space-y-2">
              {[
                { key: "is_paid", label: "إجازة مدفوعة" },
                { key: "carry_over", label: "قابلة للترحيل للسنة التالية" },
                { key: "requires_approval", label: "تحتاج إلى اعتماد" },
              ].map(item => (
                <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(form as any)[item.key]}
                    onChange={e => setForm(f => ({ ...f, [item.key]: e.target.checked }))}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{item.label}</span>
                </label>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-slate-900 text-white">
              {saving ? "جاري الحفظ..." : "حفظ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
