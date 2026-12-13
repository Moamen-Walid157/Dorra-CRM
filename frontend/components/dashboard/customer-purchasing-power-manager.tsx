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
  ClientPurchasingPower,
  clientPurchasingPowerApi,
  CreateClientPurchasingPowerData,
  UpdateClientPurchasingPowerData,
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

export function CustomerPurchasingPowerManager() {
  const [items, setItems] = useState<ClientPurchasingPower[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingItem, setEditingItem] = useState<ClientPurchasingPower | null>(null)
  const [deletingItem, setDeletingItem] = useState<ClientPurchasingPower | null>(null)
  const [formData, setFormData] = useState({
    classification: "",
    amount_from: "",
    amount_to: "",
    discount_percentage: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadItems = async () => {
    setIsLoading(true)
    try {
      const response = await clientPurchasingPowerApi.getAll()
      if (response.success && response.data) {
        setItems(response.data)
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل تحميل البيانات", "error")
        }
      }
    } catch (error) {
      console.error("Error loading client purchasing power:", error)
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

  const handleEdit = (item: ClientPurchasingPower) => {
    setEditingItem(item)
    setFormData({
      classification: item.classification,
      amount_from: String(item.amount_from),
      amount_to: String(item.amount_to),
      discount_percentage: String(item.discount_percentage),
    })
  }

  const handleDelete = (item: ClientPurchasingPower) => {
    setDeletingItem(item)
  }

  const parseNum = (s: string): number | null => {
    const v = parseFloat(String(s).replace(/,/g, "").trim())
    return isNaN(v) ? null : v
  }

  const handleSubmit = async () => {
    if (!formData.classification.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال التصنيف", "error")
      }
      return
    }
    const amountFrom = parseNum(formData.amount_from)
    const amountTo = parseNum(formData.amount_to)
    const discount = parseNum(formData.discount_percentage)
    if (amountFrom === null) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال المبلغ من بشكل صحيح", "error")
      }
      return
    }
    if (amountTo === null) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال المبلغ إلي بشكل صحيح", "error")
      }
      return
    }
    if (discount === null || discount < 0 || discount > 100) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال نسبة الخصم (0-100) بشكل صحيح", "error")
      }
      return
    }
    if (amountTo < amountFrom) {
      if ((window as any).showToast) {
        ;(window as any).showToast("المبلغ إلي يجب أن يكون أكبر من أو يساوي المبلغ من", "error")
      }
      return
    }

    setIsSubmitting(true)
    try {
      if (editingItem) {
        const updateData: UpdateClientPurchasingPowerData = {
          classification: formData.classification.trim(),
          amount_from: amountFrom,
          amount_to: amountTo,
          discount_percentage: discount,
        }
        const response = await clientPurchasingPowerApi.update(editingItem.id, updateData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم التحديث بنجاح", "success")
          }
          setEditingItem(null)
          setFormData({ classification: "", amount_from: "", amount_to: "", discount_percentage: "" })
          await loadItems()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل التحديث", "error")
          }
        }
      } else {
        const createData: CreateClientPurchasingPowerData = {
          classification: formData.classification.trim(),
          amount_from: amountFrom,
          amount_to: amountTo,
          discount_percentage: discount,
        }
        const response = await clientPurchasingPowerApi.create(createData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم الإضافة بنجاح", "success")
          }
          setFormData({ classification: "", amount_from: "", amount_to: "", discount_percentage: "" })
          await loadItems()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل الإضافة", "error")
          }
        }
      }
    } catch (error) {
      console.error("Error saving client purchasing power:", error)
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
      const response = await clientPurchasingPowerApi.delete(deletingItem.id)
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
    classification: item.classification,
    amount_from: String(item.amount_from),
    amount_to: String(item.amount_to),
    discount_percentage: String(item.discount_percentage),
    _original: item,
  }))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">القوة الشرائية للعملاء</h2>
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
        <h2 className="text-2xl font-bold text-slate-900 mb-2">القوة الشرائية للعملاء</h2>
        <p className="text-slate-600">إضافة وإدارة تصنيفات القوة الشرائية (التصنيف، المبلغ من، المبلغ إلي، نسبة الخصم)</p>
      </div>

      <Card className="border border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-slate-900">إضافة تصنيف</CardTitle>
          <CardDescription className="text-slate-600">
            أدخل التصنيف، المبلغ من، المبلغ إلي، ونسبة الخصم (جميع الحقول نصوص)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="classification" className="text-slate-900">
                التصنيف <span className="text-red-500">*</span>
              </Label>
              <Input
                id="classification"
                type="text"
                value={formData.classification}
                onChange={(e) => setFormData({ ...formData, classification: e.target.value })}
                placeholder="أدخل التصنيف"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount_from" className="text-slate-900">
                المبلغ من <span className="text-red-500">*</span>
              </Label>
              <Input
                id="amount_from"
                type="text"
                inputMode="decimal"
                value={formData.amount_from}
                onChange={(e) => setFormData({ ...formData, amount_from: e.target.value })}
                placeholder="0"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount_to" className="text-slate-900">
                المبلغ إلي <span className="text-red-500">*</span>
              </Label>
              <Input
                id="amount_to"
                type="text"
                inputMode="decimal"
                value={formData.amount_to}
                onChange={(e) => setFormData({ ...formData, amount_to: e.target.value })}
                placeholder="0"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="discount_percentage" className="text-slate-900">
                نسبة الخصم <span className="text-red-500">*</span>
              </Label>
              <Input
                id="discount_percentage"
                type="text"
                inputMode="decimal"
                value={formData.discount_percentage}
                onChange={(e) => setFormData({ ...formData, discount_percentage: e.target.value })}
                placeholder="0"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
          </div>
          <Button
            onClick={handleSubmit}
            disabled={
              !formData.classification.trim() ||
              !formData.amount_from.trim() ||
              !formData.amount_to.trim() ||
              !formData.discount_percentage.trim() ||
              isSubmitting
            }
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
            title="سجل التصنيفات"
            tableId="customer-purchasing-power-table"
            columns={[
              { header: "التصنيف", accessor: "classification" },
              { header: "المبلغ من", accessor: "amount_from" },
              { header: "المبلغ إلي", accessor: "amount_to" },
              { header: "نسبة الخصم", accessor: "discount_percentage" },
            ]}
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
            setFormData({ classification: "", amount_from: "", amount_to: "", discount_percentage: "" })
          }
        }}
      >
        <DialogContent className="bg-white border border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">تعديل التصنيف</DialogTitle>
            <DialogDescription className="text-slate-600">
              قم بتعديل البيانات أدناه
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-classification" className="text-slate-900">
                التصنيف <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-classification"
                type="text"
                value={editingItem ? formData.classification : ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, classification: e.target.value }))}
                placeholder="أدخل التصنيف"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-amount_from" className="text-slate-900">
                المبلغ من <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-amount_from"
                type="text"
                inputMode="decimal"
                value={editingItem ? formData.amount_from : ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, amount_from: e.target.value }))}
                placeholder="0"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-amount_to" className="text-slate-900">
                المبلغ إلي <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-amount_to"
                type="text"
                inputMode="decimal"
                value={editingItem ? formData.amount_to : ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, amount_to: e.target.value }))}
                placeholder="0"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-discount_percentage" className="text-slate-900">
                نسبة الخصم <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-discount_percentage"
                type="text"
                inputMode="decimal"
                value={editingItem ? formData.discount_percentage : ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, discount_percentage: e.target.value }))}
                placeholder="0"
                className="bg-white border-slate-200 text-slate-900"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingItem(null)
                setFormData({ classification: "", amount_from: "", amount_to: "", discount_percentage: "" })
              }}
              disabled={isSubmitting}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                isSubmitting ||
                !formData.classification.trim() ||
                !formData.amount_from.trim() ||
                !formData.amount_to.trim() ||
                !formData.discount_percentage.trim()
              }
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
          description={`هل أنت متأكد من حذف التصنيف "${deletingItem.classification}"؟`}
        />
      )}
    </div>
  )
}
