"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { productSizeApi } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"
import { invalidateMaterialSizes } from "@/hooks/use-material-sizes"

export interface MaterialSizeRow {
  id: string
  name: string
  farkhType: string
  countFromFarkh: string
  lengthM: string
  widthM: string
}

function toast(message: string, type: "success" | "error") {
  const w = window as unknown as { showToast?: (message: string, type: string) => void }
  w.showToast?.(message, type)
}

export function MaterialSizesManager() {
  const [name, setName] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [rows, setRows] = useState<MaterialSizeRow[]>([])
  const [deletingRow, setDeletingRow] = useState<MaterialSizeRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    productSizeApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      const list = res.data as {
        id: number
        name: string
        farkh_type?: string | null
        count_from_a3?: string | null
        length_m?: string | null
        width_m?: string | null
      }[]
      setRows(list.map((item) => ({
        id: String(item.id),
        name: item.name,
        farkhType: item.farkh_type ?? "",
        countFromFarkh: item.count_from_a3 ?? "",
        lengthM: item.length_m ?? "",
        widthM: item.width_m ?? "",
      })))
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const reset = () => {
    setName("")
    setEditingId(null)
  }

  const handleAdd = async () => {
    if (saving) return
    const trimmed = name.trim()
    if (!trimmed) {
      setError("أدخل اسم المقاس")
      return
    }
    if (rows.some((r) => r.id !== editingId && r.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      setError("هذا المقاس موجود بالفعل")
      return
    }
    setError("")
    setSaving(true)
    const res = editingId
      ? await productSizeApi.update(Number(editingId), { name: trimmed })
      : await productSizeApi.create({ name: trimmed, price: 0 })
    setSaving(false)
    if (res.success && res.data) {
      const d = res.data as { id: number; name: string }
      if (editingId) {
        setRows((prev) => prev.map((r) => (r.id === editingId ? { ...r, name: d.name } : r)))
      } else {
        setRows((prev) => [
          { id: String(d.id), name: d.name, farkhType: "", countFromFarkh: "", lengthM: "", widthM: "" },
          ...prev,
        ])
      }
      invalidateMaterialSizes()
      toast(editingId ? "تم التعديل" : "تمت الإضافة", "success")
      reset()
    } else {
      setError(res.message ?? "تعذر حفظ المقاس")
    }
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await productSizeApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      if (editingId === deletingRow.id) reset()
      setDeletingRow(null)
      setError("")
      invalidateMaterialSizes()
      toast("تم الحذف", "success")
    } else {
      setDeletingRow(null)
      setError(res.message ?? "تعذر حذف المقاس")
      toast(res.message ?? "تعذر حذف المقاس", "error")
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="mb-1 text-2xl font-bold text-slate-900">مقاسات الخامات</h2>
        <p className="text-slate-600">
          المقاسات هنا هي نفسها المستخدمة في الخامات وأوامر الشغل والمخزون. المقاس الجديد يُضاف إلى جميع الخامات، ويمكنك تحديد مقاسات كل خامة من إعدادات الخامات.
        </p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">{editingId ? "تعديل مقاس" : "إضافة مقاس"}</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleAdd()
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-2 sm:max-w-sm">
              <Label htmlFor="size-name" className="text-sm font-semibold text-slate-700">
                اسم المقاس <span className="text-red-500">*</span>
              </Label>
              <Input
                id="size-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: A4"
                maxLength={40}
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving} className="bg-[#3639A6] font-bold hover:bg-[#2d2f8a]">
                {editingId ? "تحديث" : "إضافة"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={reset}>إلغاء</Button>
              )}
            </div>
          </form>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </CardContent>
      </Card>

      {loading ? (
        <SectionLoader variant="compact" className="py-8" />
      ) : (
        <AdvancedDataTable
          title="قائمة المقاسات"
          tableId="material-sizes-table"
          columns={[{ header: "اسم المقاس", accessor: "name" }]}
          data={rows}
          showExport={false}
          showSearch={true}
          onEdit={(row) => {
            const found = rows.find((r) => r.id === row.id)
            if (found) {
              setEditingId(found.id)
              setName(found.name)
              setError("")
            }
          }}
          onDelete={(row) => setDeletingRow(rows.find((r) => r.id === row.id) ?? null)}
        />
      )}

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف المقاس"
        description="هل تريد حذف هذا المقاس؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
