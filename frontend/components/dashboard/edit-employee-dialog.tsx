"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { X, Save, Monitor } from "lucide-react"
import { employeeApi, machineApi, Employee } from "@/lib/api"
import { financePermissionOptions } from "@/lib/finance-permissions"
import type { Machine } from "@/lib/api"
import {
  operationsPermissionSections,
  toAddIds,
  toEditIds,
  toDeleteIds,
  toPermissionIds,
} from "./add-employee-form"

interface Permission {
  id: string
  label: string
  description?: string
  category: string
}

const permissions: Permission[] = [
  // Employees Permissions
  { id: "employees.view", label: "عرض الموظفين", description: "القدرة على عرض قائمة الموظفين", category: "الموظفين" },
  { id: "employees.create", label: "إضافة موظفين", description: "القدرة على إضافة موظفين جدد", category: "الموظفين" },
  { id: "employees.edit", label: "تعديل الموظفين", description: "القدرة على تعديل بيانات الموظفين", category: "الموظفين" },
  { id: "employees.delete", label: "حذف الموظفين", description: "القدرة على حذف الموظفين", category: "الموظفين" },
  
  // Operations Permissions (أوامر الشغل، إعدادات التشغيل، إعدادات ما قبل الإنتاج، المنتجات)
  { id: "operations.workOrders.add", label: "أوامر الشغل - إضافة", category: "التشغيل" },
  { id: "operations.workOrders.edit", label: "أوامر الشغل - تعديل", category: "التشغيل" },
  { id: "operations.workOrders.delete", label: "أوامر الشغل - حذف", category: "التشغيل" },
  { id: "operations.generalSettings.add", label: "إعدادات التشغيل الأساسية - إضافة", category: "التشغيل" },
  { id: "operations.generalSettings.edit", label: "إعدادات التشغيل الأساسية - تعديل", category: "التشغيل" },
  { id: "operations.generalSettings.delete", label: "إعدادات التشغيل الأساسية - حذف", category: "التشغيل" },
  { id: "operations.preProduction.add", label: "إعدادات ما قبل الإنتاج - إضافة", category: "التشغيل" },
  { id: "operations.preProduction.edit", label: "إعدادات ما قبل الإنتاج - تعديل", category: "التشغيل" },
  { id: "operations.preProduction.delete", label: "إعدادات ما قبل الإنتاج - حذف", category: "التشغيل" },
  { id: "operations.products.addProduct.add", label: "إضافة منتج - إضافة", category: "التشغيل" },
  { id: "operations.products.addProduct.edit", label: "إضافة منتج - تعديل", category: "التشغيل" },
  { id: "operations.products.addProduct.delete", label: "إضافة منتج - حذف", category: "التشغيل" },
  { id: "operations.products.history.add", label: "سجل المنتجات - إضافة", category: "التشغيل" },
  { id: "operations.products.history.edit", label: "سجل المنتجات - تعديل", category: "التشغيل" },
  { id: "operations.products.history.delete", label: "سجل المنتجات - حذف", category: "التشغيل" },
  { id: "operations.inventory.view", label: "المخزون - عرض", category: "التشغيل" },
  { id: "operations.inventory.add", label: "المخزون - إضافة", category: "التشغيل" },
  { id: "operations.inventory.edit", label: "المخزون - تعديل", category: "التشغيل" },
  { id: "operations.inventory.delete", label: "المخزون - حذف", category: "التشغيل" },
  { id: "reports.view", label: "عرض التقارير", category: "التشغيل" },
  { id: "reports.create", label: "إنشاء تقارير", category: "التشغيل" },
  
  // Clients Permissions
  { id: "clients.view", label: "عرض العملاء", category: "العملاء" },
  { id: "clients.create", label: "إضافة عملاء", category: "العملاء" },
  { id: "clients.edit", label: "تعديل العملاء", category: "العملاء" },
  { id: "clients.delete", label: "حذف العملاء", category: "العملاء" },
  { id: "contracts.view", label: "عرض العقود", category: "العملاء" },
  { id: "contracts.create", label: "إنشاء عقود", category: "العملاء" },
  { id: "clients.contract_school_followup", label: "متابعة عملاء التعاقدات والمدارس", category: "العملاء" },

  // Inventory — delivery stand
  { id: "inventory.delivery_stand", label: "مخزن التسليم", category: "المخازن" },

  // Machine screens — static
  { id: "screens.work_orders_tracking", label: "تتبع أوامر الشغل", category: "شاشات الماكينات" },
  { id: "screens.machines_tracking", label: "تتبع تشغيل الماكينات", category: "شاشات الماكينات" },
  { id: "screens.operations_monitoring", label: "المتابعة العامة للتشغيل — شاشة المراقبة", category: "شاشات الماكينات" },

  // Finance Permissions
  { id: "finance.view", label: "عرض قسم المالية", category: "المالية" },
  { id: "finance.customers", label: "عملاء مالي", category: "المالية" },
  { id: "finance.vendors", label: "موردين مالي", category: "المالية" },
  { id: "finance.bankAccounts", label: "الحسابات البنكية", category: "المالية" },
  { id: "finance.cash", label: "الصندوق", category: "المالية" },
  { id: "finance.chartOfAccounts", label: "دليل الحسابات", category: "المالية" },
  { id: "finance.vatTax", label: "ضريبة القيمة المضافة", category: "المالية" },
  ...financePermissionOptions,

  // Tax Permissions
  { id: "tax.view", label: "عرض الإقرارات", category: "الضرائب" },
  { id: "tax.create", label: "تقديم إقرارات", category: "الضرائب" },
  { id: "tax.edit", label: "تعديل الإقرارات", category: "الضرائب" },
  { id: "payments.view", label: "عرض المدفوعات", category: "الضرائب" },
  { id: "payments.create", label: "تسجيل مدفوعات", category: "الضرائب" },
]

interface EditEmployeeDialogProps {
  employee: Employee
  onClose: () => void
  onSuccess: () => void
}

export function EditEmployeeDialog({ employee, onClose, onSuccess }: EditEmployeeDialogProps) {
  const [formData, setFormData] = useState({
    fullName: employee.full_name,
    email: employee.email,
    phone: employee.phone || "",
    department: employee.department,
    position: employee.position,
    startDate: employee.start_date || "",
    salary: employee.salary?.toString() || "",
  })

  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(employee.permissions || [])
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

  const operationsGroupedIds = new Set(
    operationsPermissionSections.flatMap((sec) => sec.items.flatMap((item) => toPermissionIds(item)))
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)

    const data = {
      fullName: formData.fullName,
      email: formData.email,
      phone: formData.phone || undefined,
      department: formData.department,
      position: formData.position,
      startDate: formData.startDate || undefined,
      salary: formData.salary || undefined,
      permissions: selectedPermissions,
    }

    try {
      const response = await employeeApi.update(employee.id, data)

      if (response.success) {
        if ((window as any).showToast) {
          ;(window as any).showToast("تم تحديث الموظف بنجاح", "success")
        }
        onSuccess()
        onClose()
      } else {
        const errorMessage = response.message || "حدث خطأ أثناء تحديث الموظف"
        setError(errorMessage)
      }
    } catch (err) {
      setError("حدث خطأ في الاتصال بالخادم")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div 
        className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">تعديل بيانات الموظف</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
              {error}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-fullName">الاسم الكامل <span className="text-red-500">*</span></Label>
              <Input
                id="edit-fullName"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-email">البريد الإلكتروني <span className="text-red-500">*</span></Label>
              <Input
                id="edit-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-phone">رقم الهاتف</Label>
              <Input
                id="edit-phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-department">القسم <span className="text-red-500">*</span></Label>
              <Select
                id="edit-department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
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
              <Label htmlFor="edit-position">المنصب <span className="text-red-500">*</span></Label>
              <Input
                id="edit-position"
                value={formData.position}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-startDate">تاريخ البدء</Label>
              <Input
                id="edit-startDate"
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-salary">الراتب</Label>
              <Input
                id="edit-salary"
                type="number"
                value={formData.salary}
                onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
              />
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="text-lg font-semibold mb-4">الصلاحيات</h3>
            <div className="space-y-6">
              {Array.from(
                permissions.reduce((acc, p) => {
                  if (!acc.has(p.category)) acc.set(p.category, [])
                  acc.get(p.category)!.push(p)
                  return acc
                }, new Map<string, Permission[]>() as Map<string, Permission[]>)
              ).map(([category, perms]) => (
                <div key={category}>
                  <h4 className="text-sm font-semibold text-slate-700 mb-2">{category}</h4>
                  {category === "التشغيل" ? (
                    <>
                      <div className="rounded-lg border border-slate-200 overflow-hidden mb-3">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-2 text-right font-medium text-slate-700">الصلاحية</th>
                              <th className="px-4 py-2 text-right font-medium text-slate-700">إضافة</th>
                              <th className="px-4 py-2 text-right font-medium text-slate-700">تعديل</th>
                              <th className="px-4 py-2 text-right font-medium text-slate-700">حذف</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 bg-white">
                            {operationsPermissionSections.flatMap((section) =>
                              section.items.map((item, itemIdx) => {
                                const label = item.itemLabel ?? section.sectionTitle
                                const subtitle = itemIdx === 0 && section.sectionSubtitle
                                return (
                                  <tr key={`${section.sectionTitle}-${itemIdx}`} className="hover:bg-slate-50/50">
                                    <td className="px-4 py-2">
                                      <div className="font-medium text-slate-900">
                                        {subtitle ? (
                                          <div>
                                            <div>{label}</div>
                                            <div className="text-xs text-slate-500 mt-0.5">{section.sectionSubtitle}</div>
                                          </div>
                                        ) : (
                                          label
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-4 py-2">
                                      <Checkbox
                                        checked={toAddIds(item).every((id) => selectedPermissions.includes(id))}
                                        onCheckedChange={(c) => handlePermissionChangeMultiple(toAddIds(item), !!c)}
                                      />
                                    </td>
                                    <td className="px-4 py-2">
                                      <Checkbox
                                        checked={toEditIds(item).every((id) => selectedPermissions.includes(id))}
                                        onCheckedChange={(c) => handlePermissionChangeMultiple(toEditIds(item), !!c)}
                                      />
                                    </td>
                                    <td className="px-4 py-2">
                                      <Checkbox
                                        checked={toDeleteIds(item).every((id) => selectedPermissions.includes(id))}
                                        onCheckedChange={(c) => handlePermissionChangeMultiple(toDeleteIds(item), !!c)}
                                      />
                                    </td>
                                  </tr>
                                )
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {perms
                          .filter((p) => !operationsGroupedIds.has(p.id))
                          .map((perm) => (
                            <div key={perm.id} className="flex items-center gap-2">
                              <Checkbox
                                id={`edit-${perm.id}`}
                                checked={selectedPermissions.includes(perm.id)}
                                onCheckedChange={(checked) => handlePermissionChange(perm.id, checked as boolean)}
                              />
                              <Label htmlFor={`edit-${perm.id}`} className="text-sm cursor-pointer">
                                {perm.label}
                              </Label>
                            </div>
                          ))}
                      </div>
                    </>
                  ) : category === "شاشات الماكينات" ? (
                    <>
                      <div className="flex items-center gap-1.5 mb-3 text-xs text-slate-500">
                        <Monitor className="h-3.5 w-3.5" />
                        <span>الصلاحيات الثابتة + صلاحية لكل ماكينة</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                        {perms.map((perm) => (
                          <div key={perm.id} className="flex items-center gap-2">
                            <Checkbox
                              id={`edit-${perm.id}`}
                              checked={selectedPermissions.includes(perm.id)}
                              onCheckedChange={(checked) => handlePermissionChange(perm.id, checked as boolean)}
                            />
                            <Label htmlFor={`edit-${perm.id}`} className="text-sm cursor-pointer">
                              {perm.label}
                            </Label>
                          </div>
                        ))}
                      </div>
                      {machinesLoading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {[0, 1, 2].map((i) => (
                            <div key={i} className="flex items-center gap-2">
                              <div className="h-4 w-4 rounded bg-slate-200 animate-pulse" />
                              <div className="h-4 w-32 rounded bg-slate-200 animate-pulse" />
                            </div>
                          ))}
                        </div>
                      ) : machines.length === 0 ? (
                        <p className="text-sm text-slate-400 italic">لا توجد ماكينات مضافة في النظام</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {machines.map((machine) => {
                            const permKey = `screens.machine.${machine.code}`
                            return (
                              <div key={permKey} className="flex items-center gap-2">
                                <Checkbox
                                  id={`edit-${permKey}`}
                                  checked={selectedPermissions.includes(permKey)}
                                  onCheckedChange={(checked) => handlePermissionChange(permKey, checked as boolean)}
                                />
                                <Label htmlFor={`edit-${permKey}`} className="text-sm cursor-pointer">
                                  شاشة {machine.name}
                                </Label>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {perms.map((perm) => (
                        <div key={perm.id} className="flex items-center gap-2">
                          <Checkbox
                            id={`edit-${perm.id}`}
                            checked={selectedPermissions.includes(perm.id)}
                            onCheckedChange={(checked) => handlePermissionChange(perm.id, checked as boolean)}
                          />
                          <Label htmlFor={`edit-${perm.id}`} className="text-sm cursor-pointer">
                            {perm.label}
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 justify-end border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              إلغاء
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Save className="mr-2 h-4 w-4" />
              {isSubmitting ? "جاري الحفظ..." : "حفظ التغييرات"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

