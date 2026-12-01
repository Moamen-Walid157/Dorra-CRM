"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  hrEmployeeApi,
  hrDepartmentApi,
  hrJobTitleApi,
  HrEmployee,
  HrDepartment,
  HrJobTitle,
} from "@/lib/api"
import { Search, Plus, User, X } from "lucide-react"

const STATUS_LABELS: Record<string, { label: string; variant: "success" | "warning" | "danger" | "default" }> = {
  active: { label: "نشط", variant: "success" },
  suspended: { label: "موقوف", variant: "warning" },
  terminated: { label: "منتهى", variant: "danger" },
}

interface AddEmployeeDialogProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  departments: HrDepartment[]
  jobTitles: HrJobTitle[]
  employees: HrEmployee[]
}

function AddEmployeeDialog({ open, onClose, onSuccess, departments, jobTitles, employees }: AddEmployeeDialogProps) {
  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<Record<string, any>>({
    first_name: "", last_name: "", national_id: "", birth_date: "",
    gender: "male", nationality: "مصري", phone: "", personal_email: "",
    address: "", hire_date: "", status: "active",
    department_id: "", job_title_id: "", direct_manager_id: "",
    basic_salary: "", currency: "EGP", bank_name: "", account_number: "",
    iban: "", social_insurance_number: "", tax_number: "",
    contract_type: "permanent", contract_start_date: "", contract_end_date: "", contract_notes: "",
  })

  const update = (key: string, value: any) => setForm(f => ({ ...f, [key]: value }))

  const handleSubmit = async () => {
    if (!form.first_name || !form.last_name) {
      if ((window as any).showToast) (window as any).showToast("الرجاء إدخال الاسم الأول والأخير", "error")
      return
    }
    setSaving(true)
    const payload: Record<string, any> = {}
    for (const [k, v] of Object.entries(form)) {
      if (v !== "" && v !== null && v !== undefined) payload[k] = v
    }
    const response = await hrEmployeeApi.create(payload)
    setSaving(false)
    if (response.success) {
      if ((window as any).showToast) (window as any).showToast("تم إضافة الموظف بنجاح", "success")
      onSuccess()
      onClose()
      setStep(1)
      setForm({
        first_name: "", last_name: "", national_id: "", birth_date: "",
        gender: "male", nationality: "مصري", phone: "", personal_email: "",
        address: "", hire_date: "", status: "active",
        department_id: "", job_title_id: "", direct_manager_id: "",
        basic_salary: "", currency: "EGP", bank_name: "", account_number: "",
        iban: "", social_insurance_number: "", tax_number: "",
        contract_type: "permanent", contract_start_date: "", contract_end_date: "", contract_notes: "",
      })
    } else {
      if ((window as any).showToast) (window as any).showToast(response.message || "فشل إضافة الموظف", "error")
    }
  }

  const steps = ["البيانات الشخصية", "بيانات الوظيفة", "البيانات المالية", "العقد"]

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <User className="h-5 w-5" />
            إضافة موظف جديد
          </DialogTitle>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex gap-2 mb-4">
          {steps.map((s, i) => (
            <div key={i} className="flex-1 text-center">
              <div
                className={`h-2 rounded-full mb-1 cursor-pointer ${step > i + 1 ? "bg-green-500" : step === i + 1 ? "bg-slate-900" : "bg-slate-200"}`}
                onClick={() => step > i + 1 && setStep(i + 1)}
              />
              <span className={`text-xs ${step === i + 1 ? "font-bold text-slate-900" : "text-slate-400"}`}>{s}</span>
            </div>
          ))}
        </div>

        {/* Step 1: Personal Info */}
        {step === 1 && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الاسم الأول *</label>
              <Input value={form.first_name} onChange={e => update("first_name", e.target.value)} placeholder="الاسم الأول" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الاسم الأخير *</label>
              <Input value={form.last_name} onChange={e => update("last_name", e.target.value)} placeholder="الاسم الأخير" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">رقم الهوية</label>
              <Input value={form.national_id} onChange={e => update("national_id", e.target.value)} placeholder="الرقم القومي" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">تاريخ الميلاد</label>
              <Input type="date" value={form.birth_date} onChange={e => update("birth_date", e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الجنس</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.gender} onChange={e => update("gender", e.target.value)}>
                <option value="male">ذكر</option>
                <option value="female">أنثى</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الجنسية</label>
              <Input value={form.nationality} onChange={e => update("nationality", e.target.value)} placeholder="الجنسية" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">رقم الهاتف</label>
              <Input value={form.phone} onChange={e => update("phone", e.target.value)} placeholder="01xxxxxxxxx" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">البريد الإلكتروني</label>
              <Input type="email" value={form.personal_email} onChange={e => update("personal_email", e.target.value)} placeholder="example@email.com" />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-700 mb-1 block">العنوان</label>
              <Input value={form.address} onChange={e => update("address", e.target.value)} placeholder="العنوان" />
            </div>
          </div>
        )}

        {/* Step 2: Job Info */}
        {step === 2 && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">تاريخ التعيين</label>
              <Input type="date" value={form.hire_date} onChange={e => update("hire_date", e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الحالة</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.status} onChange={e => update("status", e.target.value)}>
                <option value="active">نشط</option>
                <option value="suspended">موقوف</option>
                <option value="terminated">منتهى</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">القسم</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.department_id} onChange={e => update("department_id", e.target.value)}>
                <option value="">-- اختر القسم --</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.department_name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">المسمى الوظيفي</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.job_title_id} onChange={e => update("job_title_id", e.target.value)}>
                <option value="">-- اختر المسمى --</option>
                {jobTitles.map(j => <option key={j.id} value={j.id}>{j.title_name}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-700 mb-1 block">المدير المباشر</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.direct_manager_id} onChange={e => update("direct_manager_id", e.target.value)}>
                <option value="">-- اختر المدير --</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Step 3: Financial Info */}
        {step === 3 && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الراتب الأساسي</label>
              <Input type="number" value={form.basic_salary} onChange={e => update("basic_salary", e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">العملة</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.currency} onChange={e => update("currency", e.target.value)}>
                <option value="EGP">جنيه مصري (EGP)</option>
                <option value="USD">دولار (USD)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">اسم البنك</label>
              <Input value={form.bank_name} onChange={e => update("bank_name", e.target.value)} placeholder="اسم البنك" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">رقم الحساب</label>
              <Input value={form.account_number} onChange={e => update("account_number", e.target.value)} placeholder="رقم الحساب البنكي" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">IBAN</label>
              <Input value={form.iban} onChange={e => update("iban", e.target.value)} placeholder="EG00 0000 0000..." />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">رقم التأمين الاجتماعي</label>
              <Input value={form.social_insurance_number} onChange={e => update("social_insurance_number", e.target.value)} placeholder="رقم التأمين" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">الرقم الضريبي</label>
              <Input value={form.tax_number} onChange={e => update("tax_number", e.target.value)} placeholder="الرقم الضريبي" />
            </div>
          </div>
        )}

        {/* Step 4: Contract */}
        {step === 4 && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">نوع العقد</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={form.contract_type} onChange={e => update("contract_type", e.target.value)}>
                <option value="permanent">دائم</option>
                <option value="temporary">مؤقت</option>
                <option value="part-time">جزئي</option>
                <option value="freelance">حر</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">تاريخ بداية العقد</label>
              <Input type="date" value={form.contract_start_date} onChange={e => update("contract_start_date", e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">تاريخ نهاية العقد</label>
              <Input type="date" value={form.contract_end_date} onChange={e => update("contract_end_date", e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-700 mb-1 block">ملاحظات العقد</label>
              <textarea
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[80px]"
                value={form.contract_notes}
                onChange={e => update("contract_notes", e.target.value)}
                placeholder="ملاحظات..."
              />
            </div>
          </div>
        )}

        <DialogFooter className="flex justify-between mt-4">
          <div className="flex gap-2">
            {step > 1 && (
              <Button variant="outline" onClick={() => setStep(s => s - 1)}>السابق</Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>إلغاء</Button>
            {step < 4 ? (
              <Button onClick={() => setStep(s => s + 1)} className="bg-slate-900 text-white">التالي</Button>
            ) : (
              <Button onClick={handleSubmit} disabled={saving} className="bg-slate-900 text-white">
                {saving ? "جاري الحفظ..." : "حفظ الموظف"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function HrEmployeesManager() {
  const [employees, setEmployees] = useState<HrEmployee[]>([])
  const [departments, setDepartments] = useState<HrDepartment[]>([])
  const [jobTitles, setJobTitles] = useState<HrJobTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [deptFilter, setDeptFilter] = useState("")
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showProfileDialog, setShowProfileDialog] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<HrEmployee | null>(null)
  const [profileTab, setProfileTab] = useState("personal")
  const [terminationDialog, setTerminationDialog] = useState(false)
  const [terminationForm, setTerminationForm] = useState({ reason: "resignation", last_date: "", notes: "" })

  const load = useCallback(async () => {
    setLoading(true)
    const params: Record<string, string> = {}
    if (statusFilter) params.status = statusFilter
    if (deptFilter) params.department_id = deptFilter
    if (search) params.search = search
    const [empRes, deptRes, jobRes] = await Promise.all([
      hrEmployeeApi.getAll(params),
      hrDepartmentApi.getAll(),
      hrJobTitleApi.getAll(),
    ])
    if (empRes.success && empRes.data) setEmployees(empRes.data)
    if (deptRes.success && deptRes.data) setDepartments(deptRes.data)
    if (jobRes.success && jobRes.data) setJobTitles(jobRes.data)
    setLoading(false)
  }, [search, statusFilter, deptFilter])

  useEffect(() => { load() }, [load])

  const handleViewEmployee = async (row: any) => {
    const res = await hrEmployeeApi.get(row.id)
    if (res.success && res.data) {
      setSelectedEmployee(res.data)
      setProfileTab("personal")
      setShowProfileDialog(true)
    }
  }

  const handleTerminate = async () => {
    if (!selectedEmployee) return
    const res = await hrEmployeeApi.updateStatus(selectedEmployee.id, {
      status: "terminated",
      reason: terminationForm.reason,
      effective_date: terminationForm.last_date,
    })
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم إنهاء خدمة الموظف", "success")
      setTerminationDialog(false)
      setShowProfileDialog(false)
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const tableData = employees.map(emp => ({
    id: emp.id,
    code: emp.employee_code,
    name: `${emp.first_name} ${emp.last_name}`,
    department: emp.current_position?.department?.department_name || "-",
    job_title: emp.current_position?.job_title?.title_name || "-",
    hire_date: emp.hire_date || "-",
    status: {
      type: "badge",
      text: STATUS_LABELS[emp.status]?.label || emp.status,
      variant: STATUS_LABELS[emp.status]?.variant || "default",
    },
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">إدارة الموظفين</h2>
          <p className="text-slate-500 text-sm">إجمالي الموظفين: {employees.length}</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          إضافة موظف جديد
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="بحث بالاسم أو الكود..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pr-10"
          />
        </div>
        <select
          className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="suspended">موقوف</option>
          <option value="terminated">منتهى</option>
        </select>
        <select
          className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
          value={deptFilter}
          onChange={e => setDeptFilter(e.target.value)}
        >
          <option value="">كل الأقسام</option>
          {departments.map(d => <option key={d.id} value={d.id}>{d.department_name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm">
        <AdvancedDataTable
          title="قائمة الموظفين"
          tableId="hr-employees-table"
          columns={[
            { header: "الكود", accessor: "code" },
            { header: "الاسم", accessor: "name" },
            { header: "القسم", accessor: "department" },
            { header: "المسمى الوظيفي", accessor: "job_title" },
            { header: "تاريخ التعيين", accessor: "hire_date" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={loading ? [] : tableData}
          onView={handleViewEmployee}
        />
      </div>

      {/* Add Employee Dialog */}
      <AddEmployeeDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        onSuccess={load}
        departments={departments}
        jobTitles={jobTitles}
        employees={employees}
      />

      {/* Employee Profile Dialog */}
      {selectedEmployee && (
        <Dialog open={showProfileDialog} onOpenChange={setShowProfileDialog}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span className="text-xl font-bold">
                  {selectedEmployee.first_name} {selectedEmployee.last_name}
                  <span className="mr-2 text-sm font-normal text-slate-500">({selectedEmployee.employee_code})</span>
                </span>
                <Badge variant="outline" className={`text-xs ${
                  selectedEmployee.status === "active" ? "bg-green-50 text-green-700 border-green-200" :
                  selectedEmployee.status === "suspended" ? "bg-yellow-50 text-yellow-700 border-yellow-200" :
                  "bg-red-50 text-red-700 border-red-200"
                }`}>
                  {STATUS_LABELS[selectedEmployee.status]?.label}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            {/* Profile Tabs */}
            <div className="flex gap-1 border-b border-slate-200 mb-4">
              {[
                { id: "personal", label: "البيانات الشخصية" },
                { id: "job", label: "بيانات الوظيفة" },
                { id: "financial", label: "البيانات المالية" },
                { id: "contracts", label: "العقود" },
                { id: "history", label: "سجل التغييرات" },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setProfileTab(tab.id)}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    profileTab === tab.id
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Personal Info Tab */}
            {profileTab === "personal" && (
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "الاسم الأول", value: selectedEmployee.first_name },
                  { label: "الاسم الأخير", value: selectedEmployee.last_name },
                  { label: "الرقم القومي", value: selectedEmployee.national_id },
                  { label: "تاريخ الميلاد", value: selectedEmployee.birth_date },
                  { label: "الجنس", value: selectedEmployee.gender === "male" ? "ذكر" : "أنثى" },
                  { label: "الجنسية", value: selectedEmployee.nationality },
                  { label: "رقم الهاتف", value: selectedEmployee.phone },
                  { label: "البريد الإلكتروني", value: selectedEmployee.personal_email },
                  { label: "تاريخ التعيين", value: selectedEmployee.hire_date },
                ].map((item, i) => (
                  <div key={i} className="bg-slate-50 rounded-lg p-3">
                    <p className="text-xs text-slate-500 mb-1">{item.label}</p>
                    <p className="text-sm font-medium text-slate-900">{item.value || "-"}</p>
                  </div>
                ))}
                {selectedEmployee.address && (
                  <div className="col-span-2 bg-slate-50 rounded-lg p-3">
                    <p className="text-xs text-slate-500 mb-1">العنوان</p>
                    <p className="text-sm font-medium text-slate-900">{selectedEmployee.address}</p>
                  </div>
                )}
              </div>
            )}

            {/* Job Info Tab */}
            {profileTab === "job" && (
              <div className="space-y-4">
                {selectedEmployee.current_position ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">القسم</p>
                      <p className="text-sm font-medium">{selectedEmployee.current_position.department?.department_name || "-"}</p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">المسمى الوظيفي</p>
                      <p className="text-sm font-medium">{selectedEmployee.current_position.job_title?.title_name || "-"}</p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">المدير المباشر</p>
                      <p className="text-sm font-medium">
                        {selectedEmployee.current_position.direct_manager
                          ? `${(selectedEmployee.current_position.direct_manager as any).first_name} ${(selectedEmployee.current_position.direct_manager as any).last_name}`
                          : "-"}
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">تاريخ الانضمام للمنصب</p>
                      <p className="text-sm font-medium">{selectedEmployee.current_position.start_date || "-"}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-8">لا توجد بيانات وظيفية</p>
                )}

                <div className="flex gap-2 mt-4">
                  {selectedEmployee.status === "active" && (
                    <Button
                      variant="outline"
                      className="border-red-200 text-red-700 hover:bg-red-50"
                      onClick={() => setTerminationDialog(true)}
                    >
                      إنهاء الخدمة
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Financial Info Tab */}
            {profileTab === "financial" && (
              <div className="grid grid-cols-2 gap-4">
                {selectedEmployee.financials ? (
                  <>
                    <div className="bg-green-50 rounded-lg p-3 col-span-2">
                      <p className="text-xs text-green-600 mb-1">الراتب الأساسي</p>
                      <p className="text-xl font-bold text-green-800">
                        {selectedEmployee.financials.basic_salary?.toLocaleString()} {selectedEmployee.financials.currency}
                      </p>
                    </div>
                    {[
                      { label: "اسم البنك", value: selectedEmployee.financials.bank_name },
                      { label: "رقم الحساب", value: selectedEmployee.financials.account_number },
                      { label: "IBAN", value: selectedEmployee.financials.iban },
                      { label: "رقم التأمين الاجتماعي", value: selectedEmployee.financials.social_insurance_number },
                      { label: "الرقم الضريبي", value: selectedEmployee.financials.tax_number },
                    ].map((item, i) => (
                      <div key={i} className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500 mb-1">{item.label}</p>
                        <p className="text-sm font-medium">{item.value || "-"}</p>
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="text-slate-500 text-center py-8 col-span-2">لا توجد بيانات مالية</p>
                )}
              </div>
            )}

            {/* Contracts Tab */}
            {profileTab === "contracts" && (
              <div className="space-y-3">
                {selectedEmployee.contracts && selectedEmployee.contracts.length > 0 ? (
                  selectedEmployee.contracts.map(contract => (
                    <div key={contract.id} className="border border-slate-200 rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <Badge variant="outline" className="mb-2">
                            {contract.contract_type === "permanent" ? "دائم" :
                             contract.contract_type === "temporary" ? "مؤقت" :
                             contract.contract_type === "part-time" ? "جزئي" : "حر"}
                          </Badge>
                          <p className="text-sm text-slate-600">
                            {contract.start_date} {contract.end_date ? `← ${contract.end_date}` : "(مفتوح)"}
                          </p>
                          {contract.notes && <p className="text-xs text-slate-500 mt-1">{contract.notes}</p>}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 text-center py-8">لا توجد عقود</p>
                )}
              </div>
            )}

            {/* History Tab */}
            {profileTab === "history" && (
              <div className="space-y-3">
                {selectedEmployee.history && selectedEmployee.history.length > 0 ? (
                  selectedEmployee.history.map(h => (
                    <div key={h.id} className="border border-slate-200 rounded-lg p-3">
                      <div className="flex justify-between items-start mb-2">
                        <Badge variant="outline" className="text-xs">
                          {h.change_type === "position_change" ? "تغيير وظيفة" :
                           h.change_type === "salary_change" ? "تغيير راتب" :
                           h.change_type === "status_change" ? "تغيير حالة" :
                           h.change_type === "department_change" ? "تغيير قسم" :
                           h.change_type === "contract_added" ? "إضافة عقد" : h.change_type}
                        </Badge>
                        <span className="text-xs text-slate-400">{new Date(h.changed_at).toLocaleDateString("ar-SA")}</span>
                      </div>
                      {h.changed_by_user && <p className="text-xs text-slate-500">بواسطة: {h.changed_by_user.name}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 text-center py-8">لا توجد تغييرات مسجلة</p>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* Termination Dialog */}
      {terminationDialog && (
        <Dialog open={terminationDialog} onOpenChange={setTerminationDialog}>
          <DialogContent className="max-w-md bg-white">
            <DialogHeader>
              <DialogTitle className="text-red-700">إنهاء خدمة الموظف</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">سبب الإنهاء</label>
                <select
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={terminationForm.reason}
                  onChange={e => setTerminationForm(f => ({ ...f, reason: e.target.value }))}
                >
                  <option value="resignation">استقالة</option>
                  <option value="termination">فصل</option>
                  <option value="end_of_contract">انتهاء عقد</option>
                  <option value="retirement">تقاعد</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">آخر يوم عمل</label>
                <Input type="date" value={terminationForm.last_date} onChange={e => setTerminationForm(f => ({ ...f, last_date: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">ملاحظات</label>
                <textarea
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px]"
                  value={terminationForm.notes}
                  onChange={e => setTerminationForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTerminationDialog(false)}>إلغاء</Button>
              <Button onClick={handleTerminate} className="bg-red-600 text-white hover:bg-red-700">تأكيد الإنهاء</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
