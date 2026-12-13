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
  HowKnowUs,
  howKnowUsApi,
  CreateHowKnowUsData,
  UpdateHowKnowUsData,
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

export function HowKnowUsManager() {
  const [items, setItems] = useState<HowKnowUs[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingItem, setEditingItem] = useState<HowKnowUs | null>(null)
  const [deletingItem, setDeletingItem] = useState<HowKnowUs | null>(null)
  const [formData, setFormData] = useState({ method: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadItems = async () => {
    setIsLoading(true)
    try {
      const response = await howKnowUsApi.getAll()
      if (response.success && response.data) {
        setItems(response.data)
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل تحميل البيانات", "error")
        }
      }
    } catch (error) {
      console.error("Error loading how know us:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء تحميل البيانات", "error")
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadItems()
  }, [])

  const handleEdit = (item: HowKnowUs) => {
    setEditingItem(item)
    setFormData({ method: item.method })
  }

  const handleDelete = (item: HowKnowUs) => {
    setDeletingItem(item)
  }

  const handleSubmit = async () => {
    if (!formData.method.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال الطريقة", "error")
      }
      return
    }

    setIsSubmitting(true)
    try {
      if (editingItem) {
        const updateData: UpdateHowKnowUsData = { method: formData.method.trim() }
        const response = await howKnowUsApi.update(editingItem.id, updateData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم التحديث بنجاح", "success")
          }
          setEditingItem(null)
          setFormData({ method: "" })
          await loadItems()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل التحديث", "error")
          }
        }
      } else {
        const createData: CreateHowKnowUsData = { method: formData.method.trim() }
        const response = await howKnowUsApi.create(createData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم الإضافة بنجاح", "success")
          }
          setFormData({ method: "" })
          await loadItems()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل الإضافة", "error")
          }
        }
      }
    } catch (error) {
      console.error("Error saving how know us:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحفظ", "error")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingItem) return
    try {
      const response = await howKnowUsApi.delete(deletingItem.id)
      if (response.success) {
        if ((window as any).showToast) {
          ;(window as any).showToast("تم الحذف بنجاح", "success")
        }
        setDeletingItem(null)
        await loadItems()
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل الحذف", "error")
        }
      }
    } catch (error) {
      console.error("Error deleting:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحذف", "error")
      }
    }
  }

  const tableData = items.map((item) => ({
    id: item.id,
    method: item.method,
    _original: item,
  }))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">كيف تعرفت علينا</h2>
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
        <h2 className="text-2xl font-bold text-slate-900 mb-2">كيف تعرفت علينا</h2>
        <p className="text-slate-600">إضافة وإدارة طرق التعرف (الطريقة)</p>
      </div>

      <Card className="border border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-slate-900">إضافة طريقة</CardTitle>
          <CardDescription className="text-slate-600">
            أدخل الطريقة
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 max-w-md">
            <Label htmlFor="method" className="text-slate-900">
              الطريقة <span className="text-red-500">*</span>
            </Label>
            <Input
              id="method"
              type="text"
              value={formData.method}
              onChange={(e) => setFormData({ ...formData, method: e.target.value })}
              placeholder="أدخل الطريقة"
              className="bg-white border-slate-200 text-slate-900"
            />
          </div>
          <Button
            onClick={handleSubmit}
            disabled={!formData.method.trim() || isSubmitting}
            className="bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4 ml-2" />
            {isSubmitting ? "جاري الحفظ..." : "إضافة"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-0">
          <AdvancedDataTable
            title="سجل الطرق"
            tableId="how-know-us-table"
            columns={[{ header: "الطريقة", accessor: "method" }]}
            data={tableData}
            onEdit={(row) => handleEdit(row._original)}
            onDelete={(row) => handleDelete(row._original)}
          />
        </CardContent>
      </Card>

      <Dialog
        open={!!editingItem}
        onOpenChange={(open) => {
          if (!open) {
            setEditingItem(null)
            setFormData({ method: "" })
          }
        }}
      >
        <DialogContent className="bg-white border border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">تعديل الطريقة</DialogTitle>
            <DialogDescription className="text-slate-600">
              قم بتعديل الطريقة
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-method" className="text-slate-900">
                الطريقة <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-method"
                type="text"
                value={editingItem ? formData.method : ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, method: e.target.value }))}
                placeholder="أدخل الطريقة"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingItem(null)
                setFormData({ method: "" })
              }}
              disabled={isSubmitting}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.method.trim() || isSubmitting}
              className="bg-slate-900 text-white hover:bg-slate-800"
            >
              {isSubmitting ? "جاري الحفظ..." : "حفظ التغييرات"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {deletingItem && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingItem(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description={`هل أنت متأكد من حذف "${deletingItem.method}"؟`}
        />
      )}
    </div>
  )
}
