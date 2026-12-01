"use client"

import { useState, useEffect } from "react"
import React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Save, UserPlus, Monitor } from "lucide-react"
import { employeeApi, machineApi } from "@/lib/api"
import { financePermissionOptions } from "@/lib/finance-permissions"
import type { Machine } from "@/lib/api"

interface Permission {
  id: string
  label: string
  description?: string
  category: string
}

const permissions: Permission[] = [
  // Employees Tab Permissions - Each tab has its own permission
  { id: "employees.overview", label: "نظرة عامة", description: "الوصول إلى نظرة عامة على الموظفين", category: "الموظفين" },
  { id: "employees.attendance", label: "الحضور والانصراف", description: "الوصول إلى سجلات الحضور والانصراف", category: "الموظفين" },
  { id: "employees.create", label: "إضافة موظف جديد", description: "القدرة على إضافة موظفين جدد", category: "الموظفين" },
  { id: "employees.view", label: "بيانات الموظفين", description: "عرض وتعديل بيانات الموظفين", category: "الموظفين" },
  { id: "employees.edit", label: "تعديل بيانات الموظفين", description: "القدرة على تعديل معلومات الموظفين", category: "الموظفين" },
  { id: "employees.delete", label: "حذف الموظفين", description: "القدرة على حذف الموظفين", category: "الموظفين" },
  { id: "employees.tasks", label: "مهام الموظفين", description: "الوصول إلى مهام الموظفين", category: "الموظفين" },
  { id: "employees.communication", label: "تواصل", description: "الوصول إلى الشكاوي والاقتراحات والتنويهات", category: "الموظفين" },
  { id: "employees.requests", label: "طلبات الموظفين", description: "الوصول إلى طلبات الأجازات والسلف", category: "الموظفين" },
  { id: "employees.dues", label: "مستحقات العاملين", description: "الوصول إلى نقاط العاملين والرواتب", category: "الموظفين" },
  { id: "employees.regulations", label: "إعدادات اللوائح", description: "الوصول إلى إعدادات اللوائح والمكافآت والجزاءات", category: "الموظفين" },
  { id: "employees.reports", label: "عرض التقارير للموظفين", description: "الوصول إلى تقارير الموظفين", category: "الموظفين" },
  { id: "employees.performance", label: "ميثاق الأداء المهني", description: "الوصول إلى ميثاق الأداء المهني", category: "الموظفين" },
  
  // Operations Permissions — must match operationsPermissionSections (select-all and count)
  ...(() => {
    const ops: Permission[] = []
    const sections: { add: string | string[]; edit: string | string[]; delete: string | string[] }[] = [
      { add: "operations.workOrders.add", edit: "operations.workOrders.edit", delete: "operations.workOrders.delete" },
      { add: "operations.generalSettings.add", edit: "operations.generalSettings.edit", delete: "operations.generalSettings.delete" },
      { add: "operations.preProduction.add", edit: "operations.preProduction.edit", delete: "operations.preProduction.delete" },
      { add: ["operations.products.addProduct.add", "operations.products.history.add"], edit: ["operations.products.addProduct.edit", "operations.products.history.edit"], delete: ["operations.products.addProduct.delete", "operations.products.history.delete"] },
      { add: "operations.inventory.add", edit: "operations.inventory.edit", delete: "operations.inventory.delete" },
    ]
    sections.forEach(({ add, edit, delete: del }) => {
      const a = Array.isArray(add) ? add : [add]
      const e = Array.isArray(edit) ? edit : [edit]
      const d = Array.isArray(del) ? del : [del]
      a.forEach((id) => ops.push({ id, label: "إضافة", category: "التشغيل" }))
      e.forEach((id) => ops.push({ id, label: "تعديل", category: "التشغيل" }))
      d.forEach((id) => ops.push({ id, label: "حذف", category: "التشغيل" }))
    })
    return ops
  })(),

  // Reports Permissions
  { id: "reports.view", label: "عرض التقارير", description: "القدرة على عرض التقارير", category: "التقارير" },
  { id: "reports.create", label: "إنشاء تقارير", description: "القدرة على إنشاء تقارير جديدة", category: "التقارير" },
  
  // Clients Permissions
  { id: "clients.view", label: "عرض العملاء", description: "القدرة على عرض قائمة العملاء", category: "العملاء" },
  { id: "clients.create", label: "إضافة عملاء", description: "القدرة على إضافة عملاء جدد", category: "العملاء" },
  { id: "clients.edit", label: "تعديل العملاء", description: "القدرة على تعديل بيانات العملاء", category: "العملاء" },
  { id: "clients.delete", label: "حذف العملاء", description: "القدرة على حذف العملاء", category: "العملاء" },
  { id: "contracts.view", label: "عرض العقود", description: "القدرة على عرض العقود", category: "العملاء" },
  { id: "contracts.create", label: "إنشاء عقود", description: "القدرة على إنشاء عقود جديدة", category: "العملاء" },
  
  // Clients — contract/school followup (added)
  { id: "clients.contract_school_followup", label: "متابعة عملاء التعاقدات والمدارس", description: "الموافقة أو إلغاء أوامر الشغل الخاصة بعملاء التعاقد والمدارس وإدارة الحالات التي يكون فيها رصيد العميل غير كافٍ", category: "العملاء" },

  // Inventory — delivery stand (added)
  { id: "inventory.delivery_stand", label: "مخزن التسليم", description: "عرض تبويب المخزن النهائي وشاشة التسليم", category: "المخازن" },

  // Machine screens — static permissions (added)
  { id: "screens.work_orders_tracking", label: "تتبع أوامر الشغل", description: "عرض صفحة تتبع أوامر الشغل — /machine-screens/work-orders", category: "شاشات الماكينات" },
  { id: "screens.machines_tracking", label: "تتبع تشغيل الماكينات", description: "عرض شاشات تشغيل الماكينات والقوائم", category: "شاشات الماكينات" },
  { id: "screens.operations_monitoring", label: "المتابعة العامة للتشغيل — شاشة المراقبة", description: "عرض شاشة المراقبة العامة للعمليات — /operations-monitoring", category: "شاشات الماكينات" },

  // Finance Permissions (المالية)
  { id: "finance.view", label: "عرض قسم المالية", description: "الوصول إلى تبويب المالية", category: "المالية" },
  { id: "finance.customers", label: "عملاء مالي", description: "الوصول إلى عملاء القسم المالي", category: "المالية" },
  { id: "finance.vendors", label: "موردين مالي", description: "الوصول إلى موردين القسم المالي", category: "المالية" },
  { id: "finance.bankAccounts", label: "الحسابات البنكية", description: "الوصول إلى الحسابات البنكية", category: "المالية" },
  { id: "finance.cash", label: "الصندوق", description: "الوصول إلى حركات الصندوق", category: "المالية" },
  { id: "finance.chartOfAccounts", label: "دليل الحسابات", description: "الوصول إلى دليل الحسابات", category: "المالية" },
  { id: "finance.vatTax", label: "ضريبة القيمة المضافة", description: "الوصول إلى سجلات ضريبة القيمة المضافة", category: "المالية" },
  ...financePermissionOptions,
  
  // Tax Permissions (hidden in form - kept for reference)
  { id: "tax.view", label: "عرض الإقرارات", description: "القدرة على عرض الإقرارات الضريبية", category: "الضرائب" },
  { id: "tax.create", label: "تقديم إقرارات", description: "القدرة على تقديم إقرارات ضريبية", category: "الضرائب" },
  { id: "tax.edit", label: "تعديل الإقرارات", description: "القدرة على تعديل الإقرارات", category: "الضرائب" },
  { id: "payments.view", label: "عرض المدفوعات", description: "القدرة على عرض المدفوعات", category: "الضرائب" },
  { id: "payments.create", label: "تسجيل مدفوعات", description: "القدرة على تسجيل مدفوعات جديدة", category: "الضرائب" },
]

// Only these categories are shown in add-employee form; others (التقارير, الضرائب, etc.) are hidden
const categories = ["الموظفين", "التشغيل", "العملاء", "المالية", "المخازن", "شاشات الماكينات"]

// Helpers: normalize add/edit/delete to permission ID arrays (one item can control multiple permissions). Exported for edit-employee-dialog.
export function toPermissionIds(item: { add: string | string[]; edit: string | string[]; delete: string | string[] }): string[] {
  const a = Array.isArray(item.add) ? item.add : [item.add]
  const e = Array.isArray(item.edit) ? item.edit : [item.edit]
  const d = Array.isArray(item.delete) ? item.delete : [item.delete]
  return [...a, ...e, ...d]
}
export function toAddIds(item: { add: string | string[] }): string[] {
  return Array.isArray(item.add) ? item.add : [item.add]
}
export function toEditIds(item: { edit: string | string[] }): string[] {
  return Array.isArray(item.edit) ? item.edit : [item.edit]
}
export function toDeleteIds(item: { delete: string | string[] }): string[] {
  return Array.isArray(item.delete) ? item.delete : [item.delete]
}

// التشغيل — structured sections for the form UI (إضافة تعديل حذف per section/item). Exported for edit-employee-dialog.
export const operationsPermissionSections: {
  sectionTitle: string
  sectionSubtitle?: string
  items: { itemLabel?: string; add: string | string[]; edit: string | string[]; delete: string | string[] }[]
}[] = [
  {
    sectionTitle: "أوامر الشغل",
    items: [
      { add: "operations.workOrders.add", edit: "operations.workOrders.edit", delete: "operations.workOrders.delete" },
    ],
  },
  {
    sectionTitle: "إعدادات التشغيل الأساسية",
    sectionSubtitle: "إعدادات التشغيل الأساسية - إدارة أسعار الضريبة والخصم",
    items: [
      { add: "operations.generalSettings.add", edit: "operations.generalSettings.edit", delete: "operations.generalSettings.delete" },
    ],
  },
  {
    sectionTitle: "إعدادات ما قبل الإنتاج",
    sectionSubtitle: "خامات الطباعة - مقاسات الخامات - إعدادات التجليد - إعدادات الغلاف - السلوفان - الريجة",
    items: [
      { add: "operations.preProduction.add", edit: "operations.preProduction.edit", delete: "operations.preProduction.delete" },
    ],
  },
  {
    sectionTitle: "المنتجات",
    items: [
      {
        itemLabel: "منتجات",
        add: ["operations.products.addProduct.add", "operations.products.history.add"],
        edit: ["operations.products.addProduct.edit", "operations.products.history.edit"],
        delete: ["operations.products.addProduct.delete", "operations.products.history.delete"],
      },
    ],
  },
  {
    sectionTitle: "المخزون",
    sectionSubtitle: "عرض وإدارة المخزون",
    items: [
      { add: "operations.inventory.add", edit: "operations.inventory.edit", delete: "operations.inventory.delete" },
    ],
  },
]

interface AddEmployeeFormProps {
  onSubmit?: (data: any) => void
}

export function AddEmployeeForm({ onSubmit }: AddEmployeeFormProps) {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    department: "",
    position: "",
    startDate: "",
    salary: "",
    password: "",
    passwordConfirmation: "",
  })

  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [machines, setMachines] = useState<Machine[]>([])
  const [machinesLoading, setMachinesLoading] = useState(true)

  useEffect(() => {
    machineApi.getAll().then((res) => {
      const data = (res as any).data ?? res ?? []
      setMachines(Array.isArray(data) ? data : [])
    }).catch(() => setMachines([])).finally(() => setMachinesLoading(false))
  }, [])

  const handlePermissionChange = (permissionId: string, checked: boolean) => {
    if (checked) {
      setSelectedPermissions((prev) => [...prev, permissionId])
    } else {
      setSelectedPermissions((prev) => prev.filter((id) => id !== permissionId))
    }
  }
  const handlePermissionChangeMultiple = (permissionIds: string[], checked: boolean) => {
    if (permissionIds.length === 0) return
    if (checked) {
      setSelectedPermissions((prev) => [...new Set([...prev, ...permissionIds])])
    } else {
      setSelectedPermissions((prev) => prev.filter((id) => !permissionIds.includes(id)))
    }
  }

  // Permissions visible in this form
  const visiblePermissions = permissions.filter((p) => categories.includes(p.category))
  const machinePerm = (m: Machine) => `screens.machine.${m.code}`
  const allVisiblePermissionIds = [...visiblePermissions.map((p) => p.id), ...machines.map(machinePerm)]

  const handleSelectAll = (category: string, checked: boolean) => {
    const categoryPermissions = permissions
      .filter((p) => p.category === category)
      .map((p) => p.id)

    if (checked) {
      setSelectedPermissions((prev) => [
        ...new Set([...prev, ...categoryPermissions]),
      ])
    } else {
      setSelectedPermissions((prev) =>
        prev.filter((id) => !categoryPermissions.includes(id))
      )
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    
    // Validate passwords match
    if (formData.password !== formData.passwordConfirmation) {
      setError("كلمات المرور غير متطابقة")
      return
    }
    
    // Validate password length
    if (formData.password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل")
      return
    }

    if (!formData.department?.trim()) {
      setError("القسم مطلوب")
      return
    }
    if (!formData.position?.trim()) {
      setError("المنصب مطلوب")
      return
    }

    setIsSubmitting(true)

    const data = {
      fullName: formData.fullName.trim(),
      email: formData.email.trim(),
      password: formData.password,
      passwordConfirmation: formData.passwordConfirmation,
      phone: formData.phone?.trim() || undefined,
      department: formData.department.trim(),
      position: formData.position.trim(),
      startDate: formData.startDate?.trim() || undefined,
      salary: formData.salary?.trim() || undefined,
      permissions: selectedPermissions,
    }

    try {
      const response = await employeeApi.create(data)

      if (response.success) {
        if (onSubmit) {
          onSubmit(response.data!)
        }
        if ((window as any).showToast) {
          ;(window as any).showToast("تم إضافة الموظف بنجاح", "success")
        }
        // Reset form
        setFormData({
          fullName: "",
          email: "",
          phone: "",
          department: "",
          position: "",
          startDate: "",
          salary: "",
          password: "",
          passwordConfirmation: "",
        })
        setSelectedPermissions([])
        setError(null)
        // machines list is not cleared — it stays loaded
      } else {
        const err = response as { message?: string; errors?: Record<string, string[]> }
        const errorMessage = err.message || (err.errors && Object.values(err.errors).flat().length > 0 ? Object.values(err.errors).flat()[0] : null) || "حدث خطأ أثناء إضافة الموظف"
        setError(errorMessage)
        if ((window as any).showToast) {
          ;(window as any).showToast(errorMessage, "error")
        }
      }
    } catch (err) {
      const errorMessage = "حدث خطأ في الاتصال بالخادم"
      setError(errorMessage)
      if ((window as any).showToast) {
        ;(window as any).showToast(errorMessage, "error")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="border-slate-200 shadow-lg">
      <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
        <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          إضافة موظف جديد
        </CardTitle>
        <CardDescription>
          قم بإضافة موظف جديد وتعيين الصلاحيات المناسبة
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 sm:p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">المعلومات الأساسية</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">
                  الاسم الكامل <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="fullName"
                  value={formData.fullName}
                  onChange={(e) =>
                    setFormData({ ...formData, fullName: e.target.value })
                  }
                  placeholder="أدخل الاسم الكامل"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">
                  البريد الإلكتروني <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="أدخل البريد الإلكتروني"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">
                  كلمة المرور <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  placeholder="أدخل كلمة المرور (8 أحرف على الأقل)"
                  required
                  minLength={8}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="passwordConfirmation">
                  تأكيد كلمة المرور <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="passwordConfirmation"
                  type="password"
                  value={formData.passwordConfirmation}
                  onChange={(e) =>
                    setFormData({ ...formData, passwordConfirmation: e.target.value })
                  }
                  placeholder="أعد إدخال كلمة المرور"
                  required
                  minLength={8}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">رقم الهاتف</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  placeholder="أدخل رقم الهاتف"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="department">
                  القسم <span className="text-red-500">*</span>
                </Label>
                <Select
                  id="department"
                  value={formData.department}
                  onChange={(e) =>
                    setFormData({ ...formData, department: e.target.value })
                  }
                  required
                >
                  <option value="">اختر القسم</option>
                  <option value="المبيعات">المبيعات</option>
                  <option value="التسويق">التسويق</option>
                  <option value="الموارد البشرية">الموارد البشرية</option>
                  <option value="المحاسبة">المحاسبة</option>
                  <option value="تقنية المعلومات">تقنية المعلومات</option>
                  <option value="التشغيل">التشغيل</option>
                  <option value="خدمة العملاء">خدمة العملاء</option>
                  <option value="الإنتاج">الإنتاج</option>
                  <option value="الجودة">الجودة</option>
                  <option value="المخازن">المخازن</option>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="position">
                  المنصب <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="position"
                  value={formData.position}
                  onChange={(e) =>
                    setFormData({ ...formData, position: e.target.value })
                  }
                  placeholder="أدخل المنصب"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="startDate">تاريخ البدء</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) =>
                    setFormData({ ...formData, startDate: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="salary">الراتب</Label>
                <Input
                  id="salary"
                  type="number"
                  value={formData.salary}
                  onChange={(e) =>
                    setFormData({ ...formData, salary: e.target.value })
                  }
                  placeholder="أدخل الراتب"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Permissions */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">الصلاحيات</h3>
              <div className="text-sm text-slate-500">
                {selectedPermissions.length} من {visiblePermissions.length + machines.length} صلاحية محددة
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-slate-50 to-slate-100 border-b-2 border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900 w-16">
                        <div className="flex items-center justify-end">
                          <Checkbox
                            id="select-all-permissions"
                            checked={allVisiblePermissionIds.length > 0 && allVisiblePermissionIds.every((id) => selectedPermissions.includes(id))}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedPermissions((prev) => [...new Set([...prev, ...allVisiblePermissionIds])])
                              } else {
                                setSelectedPermissions((prev) => prev.filter((id) => !allVisiblePermissionIds.includes(id)))
                              }
                            }}
                          />
                        </div>
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900 min-w-[120px]">
                        الفئة
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900 min-w-[180px]">
                        الصلاحية
                      </th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">
                        الوصف / إضافة · تعديل · حذف
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {categories.map((category) => {
                      if (category === "شاشات الماكينات") {
                        const screenPerms = permissions.filter((p) => p.category === "شاشات الماكينات")
                        const machinePermIds = machines.map(machinePerm)
                        const allScreenIds = [...screenPerms.map((p) => p.id), ...machinePermIds]
                        const allScreenSelected = allScreenIds.length > 0 && allScreenIds.every((id) => selectedPermissions.includes(id))
                        const dynamicRows = machinesLoading ? 3 : machines.length === 0 ? 1 : machines.length
                        const totalScreenRows = screenPerms.length + dynamicRows
                        return (
                          <React.Fragment key={category}>
                            {screenPerms.map((permission, index) => (
                              <tr key={permission.id} className="hover:bg-slate-50/50 transition-colors bg-white">
                                <td className="px-4 py-3">
                                  <div className="flex items-center justify-end">
                                    <Checkbox
                                      id={permission.id}
                                      checked={selectedPermissions.includes(permission.id)}
                                      onCheckedChange={(checked) => handlePermissionChange(permission.id, checked as boolean)}
                                    />
                                  </div>
                                </td>
                                {index === 0 && (
                                  <td rowSpan={totalScreenRows} className="px-4 py-3 align-top border-l border-slate-200 bg-slate-50/50">
                                    <div className="flex items-center gap-2">
                                      <Checkbox
                                        id={`select-all-${category}`}
                                        checked={allScreenSelected}
                                        onCheckedChange={(checked) => {
                                          if (checked) {
                                            setSelectedPermissions((prev) => [...new Set([...prev, ...allScreenIds])])
                                          } else {
                                            setSelectedPermissions((prev) => prev.filter((id) => !allScreenIds.includes(id)))
                                          }
                                        }}
                                      />
                                      <Label htmlFor={`select-all-${category}`} className="text-sm font-semibold text-slate-900 cursor-pointer flex items-center gap-1.5">
                                        <Monitor className="h-3.5 w-3.5 shrink-0" />
                                        {category}
                                      </Label>
                                    </div>
                                  </td>
                                )}
                                <td className="px-4 py-3">
                                  <Label htmlFor={permission.id} className="font-medium text-slate-900 cursor-pointer block">
                                    {permission.label}
                                  </Label>
                                </td>
                                <td className="px-4 py-3">
                                  <span className="text-sm text-slate-600">{permission.description || "-"}</span>
                                </td>
                              </tr>
                            ))}
                            {machinesLoading ? (
                              [0, 1, 2].map((i) => (
                                <tr key={`machine-skeleton-${i}`} className="bg-white">
                                  <td className="px-4 py-3">
                                    <div className="flex items-center justify-end">
                                      <div className="h-4 w-4 rounded bg-slate-200 animate-pulse" />
                                    </div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="h-4 w-36 rounded bg-slate-200 animate-pulse" />
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
                                  </td>
                                </tr>
                              ))
                            ) : machines.length === 0 ? (
                              <tr className="bg-white">
                                <td className="px-4 py-3" />
                                <td colSpan={2} className="px-4 py-3 text-sm text-slate-400 italic">
                                  لا توجد ماكينات مضافة في النظام
                                </td>
                              </tr>
                            ) : (
                              machines.map((machine) => {
                                const permKey = machinePerm(machine)
                                return (
                                  <tr key={permKey} className="hover:bg-slate-50/50 transition-colors bg-white">
                                    <td className="px-4 py-3">
                                      <div className="flex items-center justify-end">
                                        <Checkbox
                                          id={permKey}
                                          checked={selectedPermissions.includes(permKey)}
                                          onCheckedChange={(checked) => handlePermissionChange(permKey, checked as boolean)}
                                        />
                                      </div>
                                    </td>
                                    <td className="px-4 py-3">
                                      <Label htmlFor={permKey} className="font-medium text-slate-900 cursor-pointer block">
                                        شاشة {machine.name}
                                      </Label>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="text-sm text-slate-600">/machine-screen/{machine.code}</span>
                                    </td>
                                  </tr>
                                )
                              })
                            )}
                          </React.Fragment>
                        )
                      }
                      if (category === "التشغيل") {
                        const categoryPermissions = permissions.filter((p) => p.category === "التشغيل")
                        const allSelected = categoryPermissions.every((p) => selectedPermissions.includes(p.id))
                        const totalOpsRows = operationsPermissionSections.reduce((s, sec) => s + sec.items.length, 0)
                        let rowIndex = 0
                        return (
                          <React.Fragment key={category}>
                            {operationsPermissionSections.map((section) => (
                              <React.Fragment key={section.sectionTitle}>
                                {section.items.map((item, itemIdx) => {
                                  rowIndex++
                                  const ids = toPermissionIds(item)
                                  const rowSelected = ids.length > 0 && ids.every((id) => selectedPermissions.includes(id))
                                  const label = item.itemLabel ?? section.sectionTitle
                                  return (
                                    <tr
                                      key={`${section.sectionTitle}-${itemIdx}`}
                                      className="hover:bg-slate-50/50 transition-colors bg-white"
                                    >
                                      <td className="px-4 py-3">
                                        <div className="flex items-center justify-end">
                                          <Checkbox
                                            checked={rowSelected}
                                            onCheckedChange={(checked) => {
                                              if (checked) {
                                                setSelectedPermissions((prev) => [...new Set([...prev, ...ids])])
                                              } else {
                                                setSelectedPermissions((prev) => prev.filter((id) => !ids.includes(id)))
                                              }
                                            }}
                                          />
                                        </div>
                                      </td>
                                      {rowIndex === 1 && (
                                        <td
                                          rowSpan={totalOpsRows}
                                          className="px-4 py-3 align-top border-l border-slate-200 bg-slate-50/50"
                                        >
                                          <div className="flex items-center gap-2">
                                            <Checkbox
                                              id={`select-all-${category}`}
                                              checked={allSelected}
                                              onCheckedChange={(checked) =>
                                                handleSelectAll(category, checked as boolean)
                                              }
                                            />
                                            <Label htmlFor={`select-all-${category}`} className="text-sm font-semibold text-slate-900 cursor-pointer">
                                              {category}
                                            </Label>
                                          </div>
                                        </td>
                                      )}
                                      <td className="px-4 py-3">
                                        <div className="font-medium text-slate-900">
                                          {itemIdx === 0 && section.sectionSubtitle ? (
                                            <div>
                                              <div>{label}</div>
                                              <div className="text-xs text-slate-500 mt-0.5">{section.sectionSubtitle}</div>
                                            </div>
                                          ) : (
                                            label
                                          )}
                                        </div>
                                      </td>
                                      <td className="px-4 py-3">
                                        <div className="flex flex-wrap items-center gap-4">
                                          <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                                            <Checkbox
                                              checked={toAddIds(item).every((id) => selectedPermissions.includes(id))}
                                              onCheckedChange={(c) => handlePermissionChangeMultiple(toAddIds(item), !!c)}
                                            />
                                            <span>إضافة</span>
                                          </label>
                                          <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                                            <Checkbox
                                              checked={toEditIds(item).every((id) => selectedPermissions.includes(id))}
                                              onCheckedChange={(c) => handlePermissionChangeMultiple(toEditIds(item), !!c)}
                                            />
                                            <span>تعديل</span>
                                          </label>
                                          <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                                            <Checkbox
                                              checked={toDeleteIds(item).every((id) => selectedPermissions.includes(id))}
                                              onCheckedChange={(c) => handlePermissionChangeMultiple(toDeleteIds(item), !!c)}
                                            />
                                            <span>حذف</span>
                                          </label>
                                        </div>
                                      </td>
                                    </tr>
                                  )
                                })}
                              </React.Fragment>
                            ))}
                          </React.Fragment>
                        )
                      }
                      const categoryPermissions = permissions.filter((p) => p.category === category)
                      const allSelected = categoryPermissions.every((p) => selectedPermissions.includes(p.id))
                      return (
                        <React.Fragment key={category}>
                          {categoryPermissions.map((permission, index) => (
                            <tr
                              key={permission.id}
                              className={`hover:bg-slate-50/50 transition-colors ${
                                index === 0 ? "bg-slate-50/30" : "bg-white"
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end">
                                  <Checkbox
                                    id={permission.id}
                                    checked={selectedPermissions.includes(permission.id)}
                                    onCheckedChange={(checked) =>
                                      handlePermissionChange(permission.id, checked as boolean)
                                    }
                                  />
                                </div>
                              </td>
                              {index === 0 && (
                                <td
                                  rowSpan={categoryPermissions.length}
                                  className="px-4 py-3 align-top border-l border-slate-200 bg-slate-50/50"
                                >
                                  <div className="flex items-center gap-2">
                                    <Checkbox
                                      id={`select-all-${category}`}
                                      checked={allSelected}
                                      onCheckedChange={(checked) =>
                                        handleSelectAll(category, checked as boolean)
                                      }
                                    />
                                    <Label
                                      htmlFor={`select-all-${category}`}
                                      className="text-sm font-semibold text-slate-900 cursor-pointer"
                                    >
                                      {category}
                                    </Label>
                                  </div>
                                </td>
                              )}
                              <td className="px-4 py-3">
                                <Label htmlFor={permission.id} className="font-medium text-slate-900 cursor-pointer block">
                                  {permission.label}
                                </Label>
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-sm text-slate-600">{permission.description || "-"}</span>
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFormData({
                  fullName: "",
                  email: "",
                  phone: "",
                  department: "",
                  position: "",
                  startDate: "",
                  salary: "",
                  password: "",
                  passwordConfirmation: "",
                })
                setSelectedPermissions([])
                setError(null)
              }}
              className="w-full sm:w-auto"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="mr-2 h-4 w-4" />
              {isSubmitting ? "جاري الإضافة..." : "إضافة موظف"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

