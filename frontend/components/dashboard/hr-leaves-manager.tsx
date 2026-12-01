"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  hrLeaveApi, hrLeaveTypeApi, hrEmployeeApi,
  HrLeaveRequest, HrLeaveType, HrEmployee,
} from "@/lib/api"
import { Plus, Calendar } from "lucide-react"

const STATUS_MAP: Record<string, { label: string; variant: "success" | "danger" | "warning" | "default" }> = {
  pending: { label: "قيد الانتظار", variant: "warning" },
  approved: { label: "معتمد", variant: "success" },
  rejected: { label: "مرفوض", variant: "danger" },
  cancelled: { label: "ملغي", variant: "default" },
}

interface LeaveRequestsTableProps {
  showApproval?: boolean
}

export function HrLeavesManager({ showApproval = true }: LeaveRequestsTableProps) {
  const [requests, setRequests] = useState<HrLeaveRequest[]>([])
  const [leaveTypes, setLeaveTypes] = useState<HrLeaveType[]>([])
  const [employees, setEmployees] = useState<HrEmployee[]>([])
  const [loading, setLoading] = useState(true)
  const [addDialog, setAddDialog] = useState(false)
  const [approveDialog, setApproveDialog] = useState<{ id: number; action: "approved" | "rejected" } | null>(null)
  const [form, setForm] = useState({ employee_id: "", leave_type_id: "", start_date: "", end_date: "", reason: "" })
  const [approveNotes, setApproveNotes] = useState("")
  const [filters, setFilters] = useState({ status: "", employee_id: "", leave_type_id: "" })

  const load = useCallback(async () => {
    setLoading(true)
    const params: Record<string, string> = {}
    if (filters.status) params.status = filters.status
    if (filters.employee_id) params.employee_id = filters.employee_id
    if (filters.leave_type_id) params.leave_type_id = filters.leave_type_id
    const [reqRes, typeRes, empRes] = await Promise.all([
      hrLeaveApi.getAll(params),
      hrLeaveTypeApi.getAll(),
      hrEmployeeApi.getAll({ status: "active" }),
    ])
    if (reqRes.success && reqRes.data) setRequests(reqRes.data)
    if (typeRes.success && typeRes.data) setLeaveTypes(typeRes.data)
    if (empRes.success && empRes.data) setEmployees(empRes.data)
    setLoading(false)
  }, [filters])

  useEffect(() => { load() }, [load])

  const handleSubmitRequest = async () => {
    if (!form.employee_id || !form.leave_type_id || !form.start_date || !form.end_date) {
      if ((window as any).showToast) (window as any).showToast("الرجاء إدخال جميع البيانات المطلوبة", "error")
      return
    }
    const res = await hrLeaveApi.create({ ...form, employee_id: parseInt(form.employee_id), leave_type_id: parseInt(form.leave_type_id) })
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم رفع طلب الإجازة", "success")
      setAddDialog(false)
      setForm({ employee_id: "", leave_type_id: "", start_date: "", end_date: "", reason: "" })
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const handleApprove = async () => {
    if (!approveDialog) return
    const res = await hrLeaveApi.approve(approveDialog.id, { status: approveDialog.action, manager_notes: approveNotes })
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast(approveDialog.action === "approved" ? "تم الاعتماد" : "تم الرفض", "success")
      setApproveDialog(null)
      setApproveNotes("")
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const tableData = requests.map(r => ({
    id: r.id,
    employee: r.employee ? `${r.employee.first_name} ${r.employee.last_name}` : r.employee_id,
    type: r.leave_type?.type_name || r.leave_type_id,
    start_date: r.start_date,
    end_date: r.end_date,
    total_days: r.total_days,
    reason: r.reason || "-",
    status: {
      type: "badge",
      text: STATUS_MAP[r.status]?.label || r.status,
      variant: STATUS_MAP[r.status]?.variant || "default",
    },
    _can_approve: r.status === "pending" && showApproval,
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">طلبات الإجازات</h2>
        <Button onClick={() => setAddDialog(true)} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          طلب إجازة جديد
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm" value={filters.employee_id} onChange={e => setFilters(f => ({ ...f, employee_id: e.target.value }))}>
          <option value="">كل الموظفين</option>
          {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
        </select>
        <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm" value={filters.leave_type_id} onChange={e => setFilters(f => ({ ...f, leave_type_id: e.target.value }))}>
          <option value="">كل أنواع الإجازات</option>
          {leaveTypes.map(lt => <option key={lt.id} value={lt.id}>{lt.type_name}</option>)}
        </select>
      </div>

      {/* Table */}
      <AdvancedDataTable
        title="طلبات الإجازات"
        tableId="hr-leave-requests-table"
        columns={[
          { header: "الموظف", accessor: "employee" },
          { header: "نوع الإجازة", accessor: "type" },
          { header: "من", accessor: "start_date" },
          { header: "إلى", accessor: "end_date" },
          { header: "الأيام", accessor: "total_days" },
          { header: "السبب", accessor: "reason" },
          { header: "الحالة", accessor: "status" },
        ]}
        data={loading ? [] : tableData}
        customRowActions={showApproval ? [
          {
            label: "اعتماد",
            onClick: (row: Record<string, unknown>) => {
              if (row._can_approve) setApproveDialog({ id: Number(row.id), action: "approved" })
            },
          },
          {
            label: "رفض",
            onClick: (row: Record<string, unknown>) => {
              if (row._can_approve) setApproveDialog({ id: Number(row.id), action: "rejected" })
            },
          },
        ] : []}
      />

      {/* Add Request Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              طلب إجازة جديد
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">الموظف *</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.employee_id} onChange={e => setForm(f => ({ ...f, employee_id: e.target.value }))}>
                <option value="">-- اختر الموظف --</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">نوع الإجازة *</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.leave_type_id} onChange={e => setForm(f => ({ ...f, leave_type_id: e.target.value }))}>
                <option value="">-- اختر نوع الإجازة --</option>
                {leaveTypes.map(lt => <option key={lt.id} value={lt.id}>{lt.type_name} ({lt.is_paid ? "مدفوعة" : "غير مدفوعة"})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">من *</label>
                <Input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">إلى *</label>
                <Input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">السبب</label>
              <textarea
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px]"
                value={form.reason}
                onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                placeholder="سبب الإجازة..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>إلغاء</Button>
            <Button onClick={handleSubmitRequest} className="bg-slate-900 text-white">رفع الطلب</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve/Reject Dialog */}
      {approveDialog && (
        <Dialog open={true} onOpenChange={() => setApproveDialog(null)}>
          <DialogContent className="max-w-sm bg-white">
            <DialogHeader>
              <DialogTitle>{approveDialog.action === "approved" ? "اعتماد الإجازة" : "رفض الإجازة"}</DialogTitle>
            </DialogHeader>
            <div>
              <label className="text-sm font-medium mb-1 block">ملاحظات (اختياري)</label>
              <textarea
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px]"
                value={approveNotes}
                onChange={e => setApproveNotes(e.target.value)}
                placeholder="ملاحظات..."
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setApproveDialog(null)}>إلغاء</Button>
              <Button
                onClick={handleApprove}
                className={approveDialog.action === "approved" ? "bg-green-600 text-white hover:bg-green-700" : "bg-red-600 text-white hover:bg-red-700"}
              >
                {approveDialog.action === "approved" ? "اعتماد" : "رفض"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
