"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { AdvancedDataTable } from "./advanced-data-table"
import { DeleteDialog } from "./delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"
import {
  PrinterGroup,
  printerGroupApi,
  CreatePrinterGroupData,
  UpdatePrinterGroupData,
  type PrinterGroupType,
} from "@/lib/api"

const GROUP_TYPE_OPTIONS: PrinterGroupType[] = ["طباعة", "سلوفان", "ريجة", "تغليف", "تجليد"]
import { Plus, Printer } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function PrinterGroupsManager() {
  const [groups, setGroups] = useState<PrinterGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<PrinterGroup | null>(null)
  const [deletingGroup, setDeletingGroup] = useState<PrinterGroup | null>(null)
  const [formData, setFormData] = useState<{ name: string; price: string; group_type: PrinterGroupType }>({
    name: "",
    price: "",
    group_type: "طباعة",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadGroups = async () => {
    setIsLoading(true)
    try {
      const response = await printerGroupApi.getAll()
      if (response.success && response.data) {
        setGroups(response.data)
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل تحميل البيانات", "error")
        }
      }
    } catch (error) {
      console.error("Error loading printer groups:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء تحميل البيانات", "error")
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadGroups()
  }, [])

  const handleAdd = () => {
    setEditingGroup(null)
    setFormData({ name: "", price: "", group_type: "طباعة" })
    setIsDialogOpen(true)
  }

  const handleEdit = (group: PrinterGroup) => {
    setEditingGroup(group)
    const gt = group.group_type
    const groupType: PrinterGroupType =
      gt && GROUP_TYPE_OPTIONS.includes(gt as PrinterGroupType) ? (gt as PrinterGroupType) : "طباعة"
    setFormData({
      name: group.name,
      price: String(group.price ?? ""),
      group_type: groupType,
    })
    setIsDialogOpen(true)
  }

  const handleDelete = (group: PrinterGroup) => {
    setDeletingGroup(group)
  }

  const handleSubmit = async () => {
    if (!formData.name.trim() || !formData.price.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال جميع الحقول المطلوبة", "error")
      }
      return
    }

    const price = parseFloat(formData.price)
    if (isNaN(price) || price < 0) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال سعر صحيح", "error")
      }
      return
    }

    setIsSubmitting(true)
    try {
      if (editingGroup) {
        // Update
        const updateData: UpdatePrinterGroupData = {
          name: formData.name.trim(),
          group_type: formData.group_type,
          price: price,
        }
        const response = await printerGroupApi.update(editingGroup.id, updateData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم التحديث بنجاح", "success")
          }
          setIsDialogOpen(false)
          await loadGroups()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل التحديث", "error")
          }
        }
      } else {
        // Create
        const createData: CreatePrinterGroupData = {
          name: formData.name.trim(),
          group_type: formData.group_type,
          price: price,
        }
        const response = await printerGroupApi.create(createData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم الإضافة بنجاح", "success")
          }
          setIsDialogOpen(false)
          await loadGroups()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل الإضافة", "error")
          }
        }
      }
    } catch (error) {
      console.error("Error saving printer group:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحفظ", "error")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingGroup) return

    try {
      const response = await printerGroupApi.delete(deletingGroup.id)
      if (response.success) {
        if ((window as any).showToast) {
          ;(window as any).showToast("تم الحذف بنجاح", "success")
        }
        setDeletingGroup(null)
        await loadGroups()
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل الحذف", "error")
        }
      }
    } catch (error) {
      console.error("Error deleting printer group:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحذف", "error")
      }
    }
  }

  const tableData = groups.map((group) => ({
    id: group.id,
    name: group.name,
    group_type: group.group_type ?? "—",
    price: `${Number(group.price).toFixed(2)} جنيه مصري`,
    _original: group,
  }))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">إدارة مجموعات الطابعات</h2>
        </div>
        <div className="flex items-center justify-center py-12">
          <SectionLoader variant="compact" className="py-8" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">إدارة مجموعات الطابعات</h2>
        <Button onClick={handleAdd} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 ml-2" />
          إضافة جديد
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <AdvancedDataTable
            title=""
            tableId="printer-groups-table"
            columns={[
              { header: "الاسم", accessor: "name" },
              { header: "النوع", accessor: "group_type" },
              { header: "السعر (لكل كلكة)", accessor: "price" },
            ]}
            data={tableData}
            onEdit={(row) => handleEdit(row._original)}
            onDelete={(row) => handleDelete(row._original)}
          />
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-background border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {editingGroup ? "تعديل" : "إضافة"} مجموعة الطابعات
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {editingGroup ? "قم بتعديل البيانات أدناه" : "أدخل البيانات المطلوبة"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="group-name" className="text-foreground">
                الاسم <span className="text-red-500">*</span>
              </Label>
              <Input
                id="group-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="أدخل اسم مجموعة الطابعات"
                className="bg-background border-border text-foreground"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="group-type" className="text-foreground">
                النوع <span className="text-red-500">*</span>
              </Label>
              <Select
                id="group-type"
                value={formData.group_type}
                onChange={(e) =>
                  setFormData({ ...formData, group_type: e.target.value as PrinterGroupType })
                }
                className="bg-background border-border text-foreground"
              >
                {GROUP_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="group-price" className="text-foreground">
                السعر (لكل كلكة) <span className="text-red-500">*</span>
              </Label>
              <Input
                id="group-price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="0.00"
                className="bg-background border-border text-foreground"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              disabled={isSubmitting}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                isSubmitting || !formData.name.trim() || !formData.price.trim() || !formData.group_type
              }
              className="bg-primary text-primary-foreground"
            >
              {isSubmitting ? "جاري الحفظ..." : editingGroup ? "حفظ التغييرات" : "إضافة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      {deletingGroup && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingGroup(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description={`هل أنت متأكد من حذف "${deletingGroup.name}"؟`}
        />
      )}
    </div>
  )
}
