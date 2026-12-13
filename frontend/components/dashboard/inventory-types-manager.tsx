"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { inventoryTypesApi, type InventoryTypeItem } from "@/lib/api"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { Pencil, Trash2, Plus } from "lucide-react"
import { SectionLoader } from "@/components/ui/section-loader"

/** إدارة أسماء نوع المخزون (انواع المخزون) — إضافة، تعديل، حذف */
export function InventoryTypesManager() {
  const [rows, setRows] = useState<InventoryTypeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<InventoryTypeItem | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const loadRows = () => {
    setLoading(true)
    inventoryTypesApi.getAll().then((res) => {
      if (res.success && res.data) setRows(res.data)
    }).finally(() => setLoading(false))
  }

  useEffect(() => {
    loadRows()
  }, [])

  const resetForm = () => {
    setName("")
    setEditingId(null)
  }

  const handleSave = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      ;(window as any).showToast?.("الاسم مطلوب", "error")
      return
    }
    if (editingId) {
      const res = await inventoryTypesApi.update(editingId, { name: trimmed })
      if (res.success) {
        ;(window as any).showToast?.("تم التحديث", "success")
        loadRows()
        resetForm()
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await inventoryTypesApi.create({ name: trimmed })
      if (res.success) {
        ;(window as any).showToast?.("تمت الإضافة", "success")
        loadRows()
        resetForm()
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget?.id) return
    const res = await inventoryTypesApi.delete(deleteTarget.id)
    if (res.success) {
      ;(window as any).showToast?.("تم الحذف", "success")
      loadRows()
      setDeleteTarget(null)
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const openEdit = (row: InventoryTypeItem) => {
    setName(row.name)
    setEditingId(row.id)
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="text-center md:text-right">
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">انواع المخزون</h1>
        <p className="text-slate-500 mt-1 text-sm">إدارة أسماء نوع المخزون — إضافة، تعديل، حذف</p>
      </div>

      <Card ref={formRef}>
        <CardHeader>
          <CardTitle className="text-lg">{editingId ? "تعديل نوع المخزون" : "إضافة نوع مخزون"}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5 flex-1 min-w-[200px]">
            <Label>الاسم</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="أدخل اسم نوع المخزون"
              className="max-w-xs"
            />
          </div>
          <Button onClick={handleSave} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {editingId ? "حفظ التعديل" : "إضافة"}
          </Button>
          {editingId && (
            <Button variant="outline" onClick={resetForm}>
              إلغاء
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">قائمة أسماء نوع المخزون</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : rows.length === 0 ? (
            <p className="text-slate-500 py-4">لا توجد أنواع. أضف نوعاً من النموذج أعلاه.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="p-2 font-semibold">الاسم</th>
                    <th className="p-2 font-semibold">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="p-2">{r.name}</td>
                      <td className="p-2">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-red-600"
                          onClick={() => setDeleteTarget(r)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <DeleteDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد الحذف"
        description={deleteTarget ? `حذف "${deleteTarget.name}"؟` : ""}
        onConfirm={handleDelete}
      />
    </div>
  )
}
