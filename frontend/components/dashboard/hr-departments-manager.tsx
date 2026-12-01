"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { hrDepartmentApi, hrEmployeeApi, HrDepartment, HrEmployee } from "@/lib/api"
import { Plus, Building2 } from "lucide-react"

export function HrDepartmentsManager() {
  const [departments, setDepartments] = useState<HrDepartment[]>([])
  const [employees, setEmployees] = useState<HrEmployee[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<HrDepartment | null>(null)
  const [form, setForm] = useState({ department_name: "", parent_department_id: "", manager_employee_id: "" })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [deptRes, empRes] = await Promise.all([hrDepartmentApi.getAll(), hrEmployeeApi.getAll()])
    if (deptRes.success && deptRes.data) setDepartments(deptRes.data)
    if (empRes.success && empRes.data) setEmployees(empRes.data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const openAdd = () => {
    setEditing(null)
    setForm({ department_name: "", parent_department_id: "", manager_employee_id: "" })
    setDialogOpen(true)
  }

  const openEdit = (row: any) => {
    const dept = departments.find(d => d.id === row.id)
    if (!dept) return
    setEditing(dept)
    setForm({
      department_name: dept.department_name,
      parent_department_id: dept.parent_department_id?.toString() || "",
      manager_employee_id: dept.manager_employee_id?.toString() || "",
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!form.department_name) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم القسم", "error")
      return
    }
    setSaving(true)
    const payload: Record<string, any> = { department_name: form.department_name }
    if (form.parent_department_id) payload.parent_department_id = parseInt(form.parent_department_id)
    if (form.manager_employee_id) payload.manager_employee_id = parseInt(form.manager_employee_id)

    const res = editing
      ? await hrDepartmentApi.update(editing.id, payload)
      : await hrDepartmentApi.create(payload)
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
    const res = await hrDepartmentApi.delete(row.id)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل الحذف", "error")
    }
  }

  const tableData = departments.map(d => ({
    id: d.id,
    name: d.department_name,
    parent: d.parent?.department_name || "-",
    manager: d.manager ? `${(d.manager as any).first_name} ${(d.manager as any).last_name}` : "-",
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">إدارة الأقسام</h2>
          <p className="text-slate-500 text-sm">إجمالي الأقسام: {departments.length}</p>
        </div>
        <Button onClick={openAdd} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          إضافة قسم
        </Button>
      </div>

      <AdvancedDataTable
        title="الأقسام"
        tableId="hr-departments-table"
        columns={[
          { header: "اسم القسم", accessor: "name" },
          { header: "القسم الأب", accessor: "parent" },
          { header: "المدير", accessor: "manager" },
        ]}
        data={loading ? [] : tableData}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              {editing ? "تعديل القسم" : "إضافة قسم جديد"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">اسم القسم *</label>
              <Input value={form.department_name} onChange={e => setForm(f => ({ ...f, department_name: e.target.value }))} placeholder="اسم القسم" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">القسم الأب (اختياري)</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.parent_department_id} onChange={e => setForm(f => ({ ...f, parent_department_id: e.target.value }))}>
                <option value="">-- لا يوجد قسم أب --</option>
                {departments.filter(d => d.id !== editing?.id).map(d => (
                  <option key={d.id} value={d.id}>{d.department_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">مدير القسم (اختياري)</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.manager_employee_id} onChange={e => setForm(f => ({ ...f, manager_employee_id: e.target.value }))}>
                <option value="">-- اختر المدير --</option>
                {employees.map(e => (
                  <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>
                ))}
              </select>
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
