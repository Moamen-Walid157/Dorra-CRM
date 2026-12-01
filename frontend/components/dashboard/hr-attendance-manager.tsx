"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  hrAttendanceApi, hrEmployeeApi, hrWorkShiftApi,
  HrAttendanceRecord, HrEmployee, HrWorkShift,
} from "@/lib/api"
import { Clock, UserCheck, UserX, AlertTriangle } from "lucide-react"

const STATUS_MAP: Record<string, { label: string; variant: "success" | "danger" | "warning" | "default" }> = {
  present: { label: "حاضر", variant: "success" },
  absent: { label: "غائب", variant: "danger" },
  late: { label: "متأخر", variant: "warning" },
  early_leave: { label: "انصراف مبكر", variant: "warning" },
  holiday: { label: "إجازة", variant: "default" },
  weekend: { label: "عطلة", variant: "default" },
}

export function HrAttendanceManager() {
  const [records, setRecords] = useState<HrAttendanceRecord[]>([])
  const [employees, setEmployees] = useState<HrEmployee[]>([])
  const [shifts, setShifts] = useState<HrWorkShift[]>([])
  const [loading, setLoading] = useState(true)
  const [checkInDialog, setCheckInDialog] = useState(false)
  const [checkInForm, setCheckInForm] = useState({
    employee_id: "", date: new Date().toISOString().split("T")[0], time: "", type: "checkin",
  })
  const [filters, setFilters] = useState({
    employee_id: "", status: "", from_date: new Date().toISOString().split("T")[0], to_date: new Date().toISOString().split("T")[0],
  })

  const load = useCallback(async () => {
    setLoading(true)
    const params: Record<string, string> = {}
    if (filters.employee_id) params.employee_id = filters.employee_id
    if (filters.status) params.status = filters.status
    if (filters.from_date) params.from_date = filters.from_date
    if (filters.to_date) params.to_date = filters.to_date

    const [recRes, empRes, shiftRes] = await Promise.all([
      hrAttendanceApi.getAll(params),
      hrEmployeeApi.getAll({ status: "active" }),
      hrWorkShiftApi.getAll(),
    ])
    if (recRes.success && (recRes.data as any)?.data) setRecords((recRes.data as any).data)
    else if (recRes.success && Array.isArray(recRes.data)) setRecords(recRes.data)
    if (empRes.success && empRes.data) setEmployees(empRes.data)
    if (shiftRes.success && shiftRes.data) setShifts(shiftRes.data)
    setLoading(false)
  }, [filters])

  useEffect(() => { load() }, [load])

  const todayRecords = records.filter(r => r.date === new Date().toISOString().split("T")[0])
  const todayPresent = todayRecords.filter(r => r.status === "present" || r.status === "late").length
  const todayAbsent = employees.length - todayPresent
  const todayLate = todayRecords.filter(r => r.late_minutes > 0).length

  const handleCheckInOut = async () => {
    if (!checkInForm.employee_id || !checkInForm.time) {
      if ((window as any).showToast) (window as any).showToast("الرجاء إدخال جميع البيانات", "error")
      return
    }
    const now = new Date().toTimeString().slice(0, 8)
    const data = {
      employee_id: parseInt(checkInForm.employee_id),
      date: checkInForm.date,
      time: checkInForm.time || now,
      source: "manual",
    }
    const res = checkInForm.type === "checkin"
      ? await hrAttendanceApi.checkIn(data)
      : await hrAttendanceApi.checkOut(data)

    if (res.success) {
      if ((window as any).showToast) (window as any).showToast(checkInForm.type === "checkin" ? "تم تسجيل الحضور" : "تم تسجيل الانصراف", "success")
      setCheckInDialog(false)
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const tableData = records.map(r => ({
    id: r.id,
    employee: r.employee ? `${r.employee.first_name} ${r.employee.last_name}` : r.employee_id,
    date: r.date,
    check_in: r.check_in || "-",
    check_out: r.check_out || "-",
    late_min: r.late_minutes > 0 ? `${r.late_minutes} دقيقة` : "-",
    overtime_min: r.overtime_minutes > 0 ? `${r.overtime_minutes} دقيقة` : "-",
    source: r.source === "manual" ? "يدوي" : r.source === "fingerprint" ? "بصمة" : "وجه",
    status: {
      type: "badge",
      text: STATUS_MAP[r.status]?.label || r.status,
      variant: STATUS_MAP[r.status]?.variant || "default",
    },
  }))

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-4 flex items-center gap-3">
            <UserCheck className="h-8 w-8 text-green-600" />
            <div>
              <p className="text-xs text-green-600">حاضر اليوم</p>
              <p className="text-2xl font-bold text-green-800">{todayPresent}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4 flex items-center gap-3">
            <UserX className="h-8 w-8 text-red-600" />
            <div>
              <p className="text-xs text-red-600">غائب اليوم</p>
              <p className="text-2xl font-bold text-red-800">{Math.max(0, todayAbsent)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="h-8 w-8 text-yellow-600" />
            <div>
              <p className="text-xs text-yellow-600">متأخر اليوم</p>
              <p className="text-2xl font-bold text-yellow-800">{todayLate}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="h-8 w-8 text-blue-600" />
            <div>
              <p className="text-xs text-blue-600">إجمالي الموظفين</p>
              <p className="text-2xl font-bold text-blue-800">{employees.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-3">
          <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm" value={filters.employee_id} onChange={e => setFilters(f => ({ ...f, employee_id: e.target.value }))}>
            <option value="">كل الموظفين</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
          </select>
          <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
            <option value="">كل الحالات</option>
            {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <Input type="date" value={filters.from_date} onChange={e => setFilters(f => ({ ...f, from_date: e.target.value }))} className="w-40" />
          <span className="flex items-center text-slate-500 text-sm">إلى</span>
          <Input type="date" value={filters.to_date} onChange={e => setFilters(f => ({ ...f, to_date: e.target.value }))} className="w-40" />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setCheckInForm(f => ({ ...f, type: "checkin" })); setCheckInDialog(true) }}>
            تسجيل حضور
          </Button>
          <Button variant="outline" onClick={() => { setCheckInForm(f => ({ ...f, type: "checkout" })); setCheckInDialog(true) }}>
            تسجيل انصراف
          </Button>
        </div>
      </div>

      {/* Table */}
      <AdvancedDataTable
        title="سجلات الحضور والانصراف"
        tableId="hr-attendance-records-table"
        columns={[
          { header: "الموظف", accessor: "employee" },
          { header: "التاريخ", accessor: "date" },
          { header: "الحضور", accessor: "check_in" },
          { header: "الانصراف", accessor: "check_out" },
          { header: "التأخير", accessor: "late_min" },
          { header: "الأوفرتايم", accessor: "overtime_min" },
          { header: "المصدر", accessor: "source" },
          { header: "الحالة", accessor: "status" },
        ]}
        data={loading ? [] : tableData}
      />

      {/* Check-in/out Dialog */}
      <Dialog open={checkInDialog} onOpenChange={setCheckInDialog}>
        <DialogContent className="max-w-sm bg-white">
          <DialogHeader>
            <DialogTitle>{checkInForm.type === "checkin" ? "تسجيل حضور" : "تسجيل انصراف"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">الموظف *</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={checkInForm.employee_id} onChange={e => setCheckInForm(f => ({ ...f, employee_id: e.target.value }))}>
                <option value="">-- اختر الموظف --</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">التاريخ *</label>
              <Input type="date" value={checkInForm.date} onChange={e => setCheckInForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">الوقت *</label>
              <Input type="time" value={checkInForm.time} onChange={e => setCheckInForm(f => ({ ...f, time: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckInDialog(false)}>إلغاء</Button>
            <Button onClick={handleCheckInOut} className="bg-slate-900 text-white">تسجيل</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
