"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { AdvancedDataTable } from "./advanced-data-table"
import { DeleteDialog } from "./delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"
import {
  ClientSegment,
  clientSegmentApi,
  CreateClientSegmentData,
  UpdateClientSegmentData,
} from "@/lib/api"
import { Plus } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select } from "@/components/ui/select"

const CATEGORY_OPTIONS = [
  { value: "طالب", label: "طالب" },
  { value: "شركة", label: "شركة" },
  { value: "افراد", label: "افراد" },
]

export function CustomerSegmentsManager() {
  const [segments, setSegments] = useState<ClientSegment[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingSegment, setEditingSegment] = useState<ClientSegment | null>(null)
  const [deletingSegment, setDeletingSegment] = useState<ClientSegment | null>(null)
  const [formData, setFormData] = useState({ name: "", category: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadSegments = async () => {
    setIsLoading(true)
    try {
      const response = await clientSegmentApi.getAll()
      if (response.success && response.data) {
        setSegments(response.data)
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل تحميل البيانات", "error")
        }
      }
    } catch (error) {
      console.error("Error loading client segments:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء تحميل البيانات", "error")
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSegments()
  }, [])

  const handleEdit = (segment: ClientSegment) => {
    setEditingSegment(segment)
    setFormData({ name: segment.name, category: segment.category })
  }

  const handleDelete = (segment: ClientSegment) => {
    setDeletingSegment(segment)
  }

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال اسم الشريحة", "error")
      }
      return
    }
    if (!formData.category) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى اختيار الفئة", "error")
      }
      return
    }

    setIsSubmitting(true)
    try {
      if (editingSegment) {
        const updateData: UpdateClientSegmentData = {
          name: formData.name.trim(),
          category: formData.category,
        }
        const response = await clientSegmentApi.update(editingSegment.id, updateData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم التحديث بنجاح", "success")
          }
          setEditingSegment(null)
          setFormData({ name: "", category: "" })
          await loadSegments()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل التحديث", "error")
          }
        }
      } else {
        const createData: CreateClientSegmentData = {
          name: formData.name.trim(),
          category: formData.category,
        }
        const response = await clientSegmentApi.create(createData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم الإضافة بنجاح", "success")
          }
          setFormData({ name: "", category: "" })
          await loadSegments()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل الإضافة", "error")
          }
        }
      }
    } catch (error) {
      console.error("Error saving client segment:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحفظ", "error")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingSegment) return

    try {
      const response = await clientSegmentApi.delete(deletingSegment.id)
      if (response.success) {
        if ((window as any).showToast) {
          ;(window as any).showToast("تم الحذف بنجاح", "success")
        }
        setDeletingSegment(null)
        await loadSegments()
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل الحذف", "error")
        }
      }
    } catch (error) {
      console.error("Error deleting client segment:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحذف", "error")
      }
    }
  }

  const tableData = segments.map((segment) => ({
    id: segment.id,
    name: segment.name,
    category: segment.category,
    _original: segment,
  }))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">شرائح العملاء</h2>
        </div>
        <div className="flex items-center justify-center py-12">
          <SectionLoader variant="compact" className="py-8" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">شرائح العملاء</h2>
        <p className="text-slate-600">إضافة وإدارة شرائح العملاء (اسم الشريحة والفئة)</p>
      </div>

      {/* Form: اسم الشريحة + الفئة */}
      <Card className="border border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-slate-900">إضافة شريحة</CardTitle>
          <CardDescription className="text-slate-600">
            أدخل اسم الشريحة واختر الفئة (طالب | شركة | افراد)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="segment-name" className="text-slate-900">
                اسم الشريحة <span className="text-red-500">*</span>
              </Label>
              <Input
                id="segment-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="أدخل اسم الشريحة"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="segment-category" className="text-slate-900">
                الفئة <span className="text-red-500">*</span>
              </Label>
              <Select
                id="segment-category"
                value={formData.category || ""}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="bg-white border-slate-200 text-slate-900"
              >
                <option value="">اختر الفئة</option>
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <Button
            onClick={handleSubmit}
            disabled={!formData.name.trim() || !formData.category || isSubmitting}
            className="bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4 ml-2" />
            {isSubmitting ? "جاري الحفظ..." : "إضافة شريحة"}
          </Button>
        </CardContent>
      </Card>

      {/* History table: اسم الشريحة | الفئة | الاجراء (Edit, Delete) */}
      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-0">
          <AdvancedDataTable
            title="سجل الشرائح"
            tableId="customer-segments-table"
            columns={[
              { header: "اسم الشريحة", accessor: "name" },
              { header: "الفئة", accessor: "category" },
            ]}
            data={tableData}
            onEdit={(row) => handleEdit(row._original)}
            onDelete={(row) => handleDelete(row._original)}
          />
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog
        open={!!editingSegment}
        onOpenChange={(open) => {
          if (!open) {
            setEditingSegment(null)
            setFormData({ name: "", category: "" })
          }
        }}
      >
        <DialogContent className="bg-white border border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">تعديل الشريحة</DialogTitle>
            <DialogDescription className="text-slate-600">
              قم بتعديل اسم الشريحة أو الفئة
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-segment-name" className="text-slate-900">
                اسم الشريحة <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-segment-name"
                value={editingSegment ? formData.name : ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="أدخل اسم الشريحة"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-segment-category" className="text-slate-900">
                الفئة <span className="text-red-500">*</span>
              </Label>
              <Select
                id="edit-segment-category"
                value={formData.category || ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                className="bg-white border-slate-200 text-slate-900"
              >
                <option value="">اختر الفئة</option>
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingSegment(null)
                setFormData({ name: "", category: "" })
              }}
              disabled={isSubmitting}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !formData.name.trim() || !formData.category}
              className="bg-slate-900 text-white hover:bg-slate-800"
            >
              {isSubmitting ? "جاري الحفظ..." : "حفظ التغييرات"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {deletingSegment && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingSegment(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description={`هل أنت متأكد من حذف الشريحة "${deletingSegment.name}"؟`}
        />
      )}
    </div>
  )
}
