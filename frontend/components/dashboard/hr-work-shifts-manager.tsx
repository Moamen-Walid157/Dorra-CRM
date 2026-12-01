"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { hrWorkShiftApi, HrWorkShift } from "@/lib/api"
import { Plus, Clock } from "lucide-react"

const DAYS_AR = [
  { value: "sunday", label: "الأحد" },
  { value: "monday", label: "الاثنين" },
  { value: "tuesday", label: "الثلاثاء" },
  { value: "wednesday", label: "الأربعاء" },
  { value: "thursday", label: "الخميس" },
  { value: "friday", label: "الجمعة" },
  { value: "saturday", label: "السبت" },
]

export function HrWorkShiftsManager() {
  const [shifts, setShifts] = useState<HrWorkShift[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<HrWorkShift | null>(null)
  const [form, setForm] = useState({
    shift_name: "", start_time: "09:00", end_time: "17:00",
    shift_type: "fixed", working_days: ["sunday","monday","tuesday","wednesday","thursday"],
    grace_period_minutes: 0,
  })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await hrWorkShiftApi.getAll()
    if (res.success && res.data) setShifts(res.data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const openAdd = () => {
    setEditing(null)
    setForm({ shift_name: "", start_time: "09:00", end_time: "17:00", shift_type: "fixed", working_days: ["sunday","monday","tuesday","wednesday","thursday"], grace_period_minutes: 0 })
    setDialogOpen(true)
  }

  const openEdit = (row: any) => {
    const shift = shifts.find(s => s.id === row.id)
    if (!shift) return
    setEditing(shift)
    setForm({ shift_name: shift.shift_name, start_time: shift.start_time.slice(0, 5), end_time: shift.end_time.slice(0, 5), shift_type: shift.shift_type, working_days: shift.working_days || [], grace_period_minutes: shift.grace_period_minutes })
    setDialogOpen(true)
  }

  const toggleDay = (day: string) => {
    setForm(f => ({
      ...f,
      working_days: f.working_days.includes(day)
        ? f.working_days.filter(d => d !== day)
        : [...f.working_days, day],
    }))
  }

  const handleSave = async () => {
    if (!form.shift_name) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم الشيفت", "error")
      return
    }
    setSaving(true)
    const res = editing
      ? await hrWorkShiftApi.update(editing.id, form)
      : await hrWorkShiftApi.create(form)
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
    const res = await hrWorkShiftApi.delete(row.id)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل الحذف", "error")
    }
  }

  const tableData = shifts.map(s => ({
    id: s.id,
    name: s.shift_name,
    start_time: s.start_time,
    end_time: s.end_time,
    type: s.shift_type === "fixed" ? "ثابت" : s.shift_type === "variable" ? "متغير" : "مرن",
    working_days: (s.working_days || []).map(d => DAYS_AR.find(da => da.value === d)?.label || d).join("، "),
    grace: `${s.grace_period_minutes} دقيقة`,
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">إدارة شيفتات العمل</h2>
        <Button onClick={openAdd} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          إضافة شيفت
        </Button>
      </div>

      <AdvancedDataTable
        title="شيفتات العمل"
        tableId="hr-work-shifts-table"
        columns={[
          { header: "اسم الشيفت", accessor: "name" },
          { header: "وقت البداية", accessor: "start_time" },
          { header: "وقت النهاية", accessor: "end_time" },
          { header: "النوع", accessor: "type" },
          { header: "أيام العمل", accessor: "working_days" },
          { header: "فترة السماح", accessor: "grace" },
        ]}
        data={loading ? [] : tableData}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              {editing ? "تعديل الشيفت" : "إضافة شيفت جديد"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">اسم الشيفت *</label>
              <Input value={form.shift_name} onChange={e => setForm(f => ({ ...f, shift_name: e.target.value }))} placeholder="مثال: شيفت صباحي" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">وقت البداية *</label>
                <Input type="time" value={form.start_time} onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">وقت النهاية *</label>
                <Input type="time" value={form.end_time} onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">نوع الشيفت</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.shift_type} onChange={e => setForm(f => ({ ...f, shift_type: e.target.value }))}>
                <option value="fixed">ثابت</option>
                <option value="variable">متغير</option>
                <option value="flexible">مرن</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">أيام العمل</label>
              <div className="flex flex-wrap gap-2">
                {DAYS_AR.map(day => (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => toggleDay(day.value)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      form.working_days.includes(day.value)
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">فترة السماح (دقائق)</label>
              <Input type="number" min={0} value={form.grace_period_minutes} onChange={e => setForm(f => ({ ...f, grace_period_minutes: parseInt(e.target.value) || 0 }))} />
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
