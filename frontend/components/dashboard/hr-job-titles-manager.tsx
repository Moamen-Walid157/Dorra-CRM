"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { hrJobTitleApi, HrJobTitle } from "@/lib/api"
import { Plus, Briefcase } from "lucide-react"

export function HrJobTitlesManager() {
  const [titles, setTitles] = useState<HrJobTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<HrJobTitle | null>(null)
  const [form, setForm] = useState({ title_name: "", grade_level: "", description: "" })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await hrJobTitleApi.getAll()
    if (res.success && res.data) setTitles(res.data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const openAdd = () => {
    setEditing(null)
    setForm({ title_name: "", grade_level: "", description: "" })
    setDialogOpen(true)
  }

  const openEdit = (row: any) => {
    const title = titles.find(t => t.id === row.id)
    if (!title) return
    setEditing(title)
    setForm({ title_name: title.title_name, grade_level: title.grade_level || "", description: title.description || "" })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!form.title_name) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم المسمى الوظيفي", "error")
      return
    }
    setSaving(true)
    const res = editing
      ? await hrJobTitleApi.update(editing.id, form)
      : await hrJobTitleApi.create(form)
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
    const res = await hrJobTitleApi.delete(row.id)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل الحذف", "error")
    }
  }

  const tableData = titles.map(t => ({
    id: t.id,
    title_name: t.title_name,
    grade_level: t.grade_level || "-",
    description: t.description || "-",
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">المسميات الوظيفية</h2>
          <p className="text-slate-500 text-sm">إجمالي: {titles.length}</p>
        </div>
        <Button onClick={openAdd} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          إضافة مسمى وظيفي
        </Button>
      </div>

      <AdvancedDataTable
        title="المسميات الوظيفية"
        tableId="hr-job-titles-table"
        columns={[
          { header: "المسمى الوظيفي", accessor: "title_name" },
          { header: "الدرجة الوظيفية", accessor: "grade_level" },
          { header: "الوصف", accessor: "description" },
        ]}
        data={loading ? [] : tableData}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              {editing ? "تعديل المسمى الوظيفي" : "إضافة مسمى وظيفي"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">المسمى الوظيفي *</label>
              <Input value={form.title_name} onChange={e => setForm(f => ({ ...f, title_name: e.target.value }))} placeholder="مثال: مهندس برمجيات" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">الدرجة الوظيفية</label>
              <Input value={form.grade_level} onChange={e => setForm(f => ({ ...f, grade_level: e.target.value }))} placeholder="مثال: A1, B2, كبير, أول" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">الوصف</label>
              <textarea
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[80px]"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="وصف المسمى الوظيفي..."
              />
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
