"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AdvancedDataTable } from "./advanced-data-table"
import { DeleteDialog } from "./delete-dialog"
import { LayoutDashboard } from "lucide-react"
import { priceListApi, type PriceListItem as ApiPriceListItem } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

export interface PriceListItem {
  id: number | string
  title: string
  type?: string
  addedDate: string
}

interface PriceListsListManagerProps {
  onAddNew?: () => void
  onEdit?: (id: number, type?: string) => void
}

export function PriceListsListManager({ onAddNew, onEdit }: PriceListsListManagerProps) {
  const [items, setItems] = useState<PriceListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingItem, setDeletingItem] = useState<PriceListItem | null>(null)

  const loadLists = () => {
    setLoading(true)
    priceListApi.getAll().then((res) => {
      setLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setItems(
          res.data.map((p: ApiPriceListItem & { type?: string }) => ({
            id: p.id,
            title: p.title ?? "",
            type: p.type ?? "special",
            addedDate: p.addedDate ?? "",
          }))
        )
      } else {
        setItems([])
      }
    }).catch(() => setLoading(false))
  }

  useEffect(() => {
    loadLists()
  }, [])

  const handleDelete = (row: Record<string, unknown>) => {
    const original = row._original as PriceListItem
    setDeletingItem(original)
  }

  const handleConfirmDelete = async () => {
    if (!deletingItem) return
    const id = typeof deletingItem.id === "string" ? parseInt(deletingItem.id, 10) : deletingItem.id
    const res = await priceListApi.delete(id)
    if (res.success) {
      setItems((prev) => prev.filter((p) => p.id !== deletingItem.id))
      setDeletingItem(null)
      ;(window as any).showToast?.("تم الحذف بنجاح", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handleEditRow = (row: Record<string, unknown>) => {
    const original = row._original as PriceListItem
    const id = typeof original.id === "string" ? parseInt(original.id, 10) : original.id
    if (onEdit) {
      onEdit(id, original.type)
    } else {
      ;(window as any).showToast?.(`تعديل قائمة: ${original.title}`, "info")
    }
  }

  const tableData = items.map((item) => ({
    id: item.id,
    title: item.title,
    addedDate: item.addedDate,
    _original: item,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900">قوائم الاسعار</h2>
        {onAddNew && (
          <Button
            onClick={onAddNew}
            className="bg-[#3639A6] hover:bg-[#2a2d85] text-white gap-2"
          >
            <LayoutDashboard className="h-4 w-4" />
            انشاء قائمة أسعار خاصة
          </Button>
        )}
      </div>

      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-0">
          {loading ? (
            <SectionLoader variant="compact" className="p-6" />
          ) : (
            <AdvancedDataTable
              title="قوائم الأسعار"
              tableId="price-lists-table"
              columns={[
                { header: "اسم القائمة", accessor: "title" },
                { header: "تاريخ الاضافة", accessor: "addedDate" },
              ]}
              data={tableData}
              onEdit={onEdit ? handleEditRow : undefined}
              onDelete={handleDelete}
            />
          )}
        </CardContent>
      </Card>

      {deletingItem && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingItem(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description="هل تريد الحذف ؟"
        />
      )}
    </div>
  )
}
