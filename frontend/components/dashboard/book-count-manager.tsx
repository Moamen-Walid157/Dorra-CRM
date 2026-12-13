"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { bookCountSettingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const BOOK_TYPES = [
  { value: "20", label: "نوت بوك" },
  { value: "22", label: "تذاكر" },
  { value: "23", label: "ايصالات" },
  { value: "25", label: "فواتير" },
  { value: "26", label: "أوامر شغل" },
  { value: "24", label: "روشتات" },
]

export interface BookCountRow {
  id: string
  typeId: string
  typeLabel: string
  bookCount: string
}

export function BookCountManager() {
  const [typeId, setTypeId] = useState("")
  const [bookCount, setBookCount] = useState("")

  const [rows, setRows] = useState<BookCountRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<BookCountRow | null>(null)

  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  const typeLabel = BOOK_TYPES.find((t) => t.value === typeId)?.label ?? ""

  const loadRows = () => {
    setLoadingRows(true)
    bookCountSettingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId,
            typeLabel: item.typeLabel ?? "",
            bookCount: item.bookCount ?? "",
          }))
        )
      } else {
        setRows([])
      }
    }).catch(() => setLoadingRows(false))
  }

  useEffect(() => {
    loadRows()
  }, [])

  const handleAdd = async () => {
    if (!typeId || !bookCount.trim()) {
      ;(window as any).showToast?.("النوع وكمية الدفتر مطلوبة", "error")
      return
    }
    setSaving(true)
    const payload = { book_type: typeId, book_count: bookCount.trim() }
    if (editingId) {
      const res = await bookCountSettingApi.update(Number(editingId), payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: data.id,
                  typeId: data.typeId,
                  typeLabel: data.typeLabel ?? "",
                  bookCount: data.bookCount ?? "",
                }
              : r
          )
        )
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await bookCountSettingApi.create(payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            typeId: data.typeId,
            typeLabel: data.typeLabel ?? "",
            bookCount: data.bookCount ?? "",
          },
          ...prev,
        ])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setTypeId("")
    setBookCount("")
    setEditingId(null)
  }

  const handleEdit = (row: BookCountRow) => {
    setTypeId(row.typeId)
    setBookCount(row.bookCount)
    setEditingId(row.id)
  }

  const handleDelete = (row: BookCountRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await bookCountSettingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">كميات الدفاتر والنوت بوك</h2>
        <p className="text-slate-600">إعداد كميات الدفتر لكل نوع (نوت بوك، تذاكر، إيصالات، ...)</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات الكميات</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع <span className="text-red-500">*</span></Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر النوع</option>
                {BOOK_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">كمية الدفتر <span className="text-red-500">*</span></Label>
              <Input value={bookCount} onChange={(e) => setBookCount(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" placeholder="مثال: 50، 100" />
            </div>
            <Button type="button" onClick={handleAdd} disabled={saving} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10">
              {saving ? "جاري الحفظ..." : editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="border-t border-slate-200 pt-6">
        {loadingRows ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
          <AdvancedDataTable
            title="سجل كميات الدفاتر"
            tableId="book-count-table"
            columns={[
              { header: "النوع", accessor: "typeLabel" },
              { header: "كمية الدفتر", accessor: "bookCount" },
            ]}
            data={rows}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as BookCountRow)}
            onDelete={(row) => handleDelete(row as BookCountRow)}
          />
        )}
      </div>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السجل"
        description="هل تريد الحذف؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
