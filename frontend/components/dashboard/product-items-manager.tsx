"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AdvancedDataTable } from "./advanced-data-table"
import { EditDialog } from "./edit-dialog"
import { DeleteDialog } from "./delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"
import { 
  ProductItem, 
  productSpecificationApi, 
  productMaterialApi, 
  productSizeApi, 
  productCoverApi, 
  productBindingApi,
  CreateProductItemData,
  UpdateProductItemData
} from "@/lib/api"
import { Pencil, Trash2, Plus, Settings } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface ProductItemsManagerProps {
  type: 'specifications' | 'materials' | 'sizes' | 'covers' | 'binding'
  title: string
}

const apiMap = {
  specifications: productSpecificationApi,
  materials: productMaterialApi,
  sizes: productSizeApi,
  covers: productCoverApi,
  binding: productBindingApi,
}

export function ProductItemsManager({ type, title }: ProductItemsManagerProps) {
  const [items, setItems] = useState<ProductItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ProductItem | null>(null)
  const [deletingItem, setDeletingItem] = useState<ProductItem | null>(null)
  const [formData, setFormData] = useState({ name: "", price: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const api = apiMap[type]

  const loadItems = async () => {
    setIsLoading(true)
    try {
      const response = await api.getAll()
      if (response.success && response.data) {
        setItems(response.data)
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل تحميل البيانات", "error")
        }
      }
    } catch (error) {
      console.error("Error loading items:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء تحميل البيانات", "error")
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadItems()
  }, [type])

  const handleAdd = () => {
    setEditingItem(null)
    setFormData({ name: "", price: "" })
    setIsDialogOpen(true)
  }

  const handleEdit = (item: ProductItem) => {
    setEditingItem(item)
    setFormData({ name: item.name, price: item.price.toString() })
    setIsDialogOpen(true)
  }

  const handleDelete = (item: ProductItem) => {
    setDeletingItem(item)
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
      if (editingItem) {
        // Update
        const updateData: UpdateProductItemData = {
          name: formData.name.trim(),
          price: price,
        }
        const response = await api.update(editingItem.id, updateData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم التحديث بنجاح", "success")
          }
          setIsDialogOpen(false)
          await loadItems()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل التحديث", "error")
          }
        }
      } else {
        // Create
        const createData: CreateProductItemData = {
          name: formData.name.trim(),
          price: price,
        }
        const response = await api.create(createData)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم الإضافة بنجاح", "success")
          }
          setIsDialogOpen(false)
          await loadItems()
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل الإضافة", "error")
          }
        }
      }
    } catch (error) {
      console.error("Error saving item:", error)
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
      const response = await api.delete(deletingItem.id)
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
      console.error("Error deleting item:", error)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء الحذف", "error")
      }
    }
  }

  const tableData = items.map((item) => ({
    id: item.id,
    name: item.name,
    price: `${Number(item.price).toFixed(2)} جنيه مصري`,
    _original: item,
  }))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">{title}</h2>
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
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <Button onClick={handleAdd} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 ml-2" />
          إضافة جديد
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <AdvancedDataTable
            title=""
            tableId={`product-${type}-table`}
            columns={[
              { header: "الاسم", accessor: "name" },
              { header: "السعر", accessor: "price" },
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
              {editingItem ? "تعديل" : "إضافة"} {title}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {editingItem ? "قم بتعديل البيانات أدناه" : "أدخل البيانات المطلوبة"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="item-name" className="text-foreground">
                الاسم <span className="text-red-500">*</span>
              </Label>
              <Input
                id="item-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="أدخل الاسم"
                className="bg-background border-border text-foreground"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-price" className="text-foreground">
                السعر (جنيه مصري) <span className="text-red-500">*</span>
              </Label>
              <Input
                id="item-price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="0.00"
                className="bg-background border-border text-foreground"
              />
              {(type === "materials" || type === "sizes") &&
                formData.price &&
                !isNaN(parseFloat(formData.price)) &&
                parseFloat(formData.price) > 0 && (
                  <p className="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mt-1">
                    السعر النهائي سيكون: <strong>{(parseFloat(formData.price) * 1.10).toFixed(2)} ج.م</strong> (السعر المدخل + 10%)
                  </p>
                )}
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
              disabled={isSubmitting || !formData.name.trim() || !formData.price.trim()}
              className="bg-primary text-primary-foreground"
            >
              {isSubmitting ? "جاري الحفظ..." : editingItem ? "حفظ التغييرات" : "إضافة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      {deletingItem && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingItem(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description={`هل أنت متأكد من حذف "${deletingItem.name}"؟`}
        />
      )}
    </div>
  )
}
