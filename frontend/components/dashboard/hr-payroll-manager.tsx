"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { hrPayrollApi, HrPayrollMonth, HrEmployeePayroll } from "@/lib/api"
import { DollarSign, CheckCircle, FileText, Plus } from "lucide-react"

const STATUS_MAP: Record<string, { label: string; variant: "success" | "warning" | "default" }> = {
  draft: { label: "مسودة", variant: "warning" },
  approved: { label: "معتمد", variant: "success" },
  exported: { label: "مُصدَّر", variant: "default" },
}

const MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]

export function HrPayrollManager() {
  const [months, setMonths] = useState<HrPayrollMonth[]>([])
  const [loading, setLoading] = useState(true)
  const [processDialog, setProcessDialog] = useState(false)
  const [processForm, setProcessForm] = useState({ month: new Date().getMonth() + 1, year: new Date().getFullYear() })
  const [processing, setProcessing] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState<HrPayrollMonth | null>(null)
  const [detailDialog, setDetailDialog] = useState(false)
  const [detailPayrolls, setDetailPayrolls] = useState<HrEmployeePayroll[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    const res = await hrPayrollApi.getAll()
    if (res.success && res.data) setMonths(Array.isArray(res.data) ? res.data : [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const handleProcess = async () => {
    setProcessing(true)
    const res = await hrPayrollApi.process(processForm)
    setProcessing(false)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تمت معالجة الرواتب بنجاح", "success")
      setProcessDialog(false)
      load()
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const handleViewMonth = async (row: any) => {
    const month = months.find(m => m.id === row.id)
    if (!month) return
    const res = await hrPayrollApi.getMonth(month.id)
    if (res.success && res.data) {
      setSelectedMonth(res.data)
      setDetailPayrolls((res.data as any).employee_payrolls || [])
      setDetailDialog(true)
    }
  }

  const handleApprove = async (monthId: number) => {
    const res = await hrPayrollApi.approve(monthId)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم اعتماد كشف الرواتب", "success")
      load()
      setDetailDialog(false)
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل", "error")
    }
  }

  const tableData = months.map(m => ({
    id: m.id,
    period: `${MONTHS_AR[m.month - 1]} ${m.year}`,
    status: {
      type: "badge",
      text: STATUS_MAP[m.status]?.label || m.status,
      variant: STATUS_MAP[m.status]?.variant || "default",
    },
    created_at: m.created_at ? new Date(m.created_at).toLocaleDateString("ar-SA") : "-",
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">إدارة الرواتب</h2>
          <p className="text-slate-500 text-sm">معالجة وإدارة كشوف المرتبات الشهرية</p>
        </div>
        <Button onClick={() => setProcessDialog(true)} className="bg-slate-900 text-white flex items-center gap-2">
          <Plus className="h-4 w-4" />
          معالجة شهر جديد
        </Button>
      </div>

      {/* Payroll Months Table */}
      <AdvancedDataTable
        title="كشوف المرتبات"
        tableId="hr-payroll-months-table"
        columns={[
          { header: "الفترة", accessor: "period" },
          { header: "الحالة", accessor: "status" },
          { header: "تاريخ الإنشاء", accessor: "created_at" },
        ]}
        data={loading ? [] : tableData}
        onView={handleViewMonth}
      />

      {/* Process Dialog */}
      <Dialog open={processDialog} onOpenChange={setProcessDialog}>
        <DialogContent className="max-w-sm bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              معالجة كشف رواتب جديد
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">الشهر</label>
              <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" value={processForm.month} onChange={e => setProcessForm(f => ({ ...f, month: parseInt(e.target.value) }))}>
                {MONTHS_AR.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">السنة</label>
              <Input
                type="number"
                value={processForm.year}
                onChange={e => setProcessForm(f => ({ ...f, year: parseInt(e.target.value) }))}
                min={2020}
                max={2030}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProcessDialog(false)}>إلغاء</Button>
            <Button onClick={handleProcess} disabled={processing} className="bg-slate-900 text-white">
              {processing ? "جاري المعالجة..." : "معالجة الرواتب"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Month Detail Dialog */}
      {selectedMonth && (
        <Dialog open={detailDialog} onOpenChange={setDetailDialog}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>كشف رواتب {MONTHS_AR[selectedMonth.month - 1]} {selectedMonth.year}</span>
                <Badge variant="outline" className={
                  selectedMonth.status === "approved" ? "bg-green-50 text-green-700 border-green-200" :
                  "bg-yellow-50 text-yellow-700 border-yellow-200"
                }>
                  {STATUS_MAP[selectedMonth.status]?.label}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            {/* Summary */}
            {detailPayrolls.length > 0 && (
              <div className="grid grid-cols-3 gap-4 mb-4">
                <Card className="bg-green-50 border-green-200">
                  <CardContent className="p-3">
                    <p className="text-xs text-green-600">إجمالي صافي الرواتب</p>
                    <p className="text-lg font-bold text-green-800">
                      {detailPayrolls.reduce((s, p) => s + Number(p.net_salary), 0).toLocaleString()} جنيه
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="p-3">
                    <p className="text-xs text-blue-600">عدد الموظفين</p>
                    <p className="text-lg font-bold text-blue-800">{detailPayrolls.length}</p>
                  </CardContent>
                </Card>
                <Card className="bg-slate-50 border-slate-200">
                  <CardContent className="p-3">
                    <p className="text-xs text-slate-600">إجمالي الرواتب الأساسية</p>
                    <p className="text-lg font-bold text-slate-800">
                      {detailPayrolls.reduce((s, p) => s + Number(p.basic_salary), 0).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Payroll Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-right">
                    {["الموظف", "الراتب الأساسي", "البدلات", "الخصومات", "التأمين", "الضريبة", "صافي الراتب"].map(h => (
                      <th key={h} className="px-3 py-2 text-xs font-semibold text-slate-600 border-b border-slate-200">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detailPayrolls.map(p => (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-2 font-medium">{p.employee ? `${p.employee.first_name} ${p.employee.last_name}` : p.employee_id}</td>
                      <td className="px-3 py-2">{Number(p.basic_salary).toLocaleString()}</td>
                      <td className="px-3 py-2 text-green-700">+{Number(p.total_allowances).toLocaleString()}</td>
                      <td className="px-3 py-2 text-red-700">-{Number(p.total_deductions).toLocaleString()}</td>
                      <td className="px-3 py-2 text-red-700">-{Number(p.social_insurance).toLocaleString()}</td>
                      <td className="px-3 py-2 text-red-700">-{Number(p.tax_amount).toLocaleString()}</td>
                      <td className="px-3 py-2 font-bold text-green-800">{Number(p.net_salary).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedMonth.status === "draft" && (
              <DialogFooter>
                <Button onClick={() => handleApprove(selectedMonth.id)} className="bg-green-600 text-white hover:bg-green-700 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  اعتماد كشف الرواتب
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
