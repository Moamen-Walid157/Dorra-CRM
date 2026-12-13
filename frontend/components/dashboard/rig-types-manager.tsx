"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { rigTypeApi } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"

export interface RigTypeRow {
  id: string
  type: string
}

/** نوع الريجة — إدارة أنواع الريجة (بديل الانثنائات) */
export function RigTypesManager() {
  const [typeName, setTypeName] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [rows, setRows] = useState<RigTypeRow[]>([])
  const [deletingRow, setDeletingRow] = useState<RigTypeRow | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    rigTypeApi.getAll().then((res) => {
      if (cancelled || !res.success || !res.data) return
      setRows(
        (res.data as { id: number; name: string }[]).map((item) => ({
          id: String(item.id),
          type: item.name,
        }))
      )
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const handleAdd = async () => {
    if (!typeName.trim()) {
      if ((window as any).showToast) (window as any).showToast("أدخل النوع * مطلوب", "error")
      return
    }
    if (editingId) {
      const res = await rigTypeApi.update(Number(editingId), { name: typeName.trim() })
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId ? { id: String(data.id), type: (data as { name: string }).name } : r
          )
        )
        if ((window as any).showToast) (window as any).showToast("تم التعديل", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await rigTypeApi.create({ name: typeName.trim() })
      if (res.success && res.data) {
        const d = res.data as { id: number; name: string }
        setRows((prev) => [{ id: String(d.id), type: d.name }, ...prev])
        if ((window as any).showToast) (window as any).showToast("تمت الإضافة", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    }
    setTypeName("")
    setEditingId(null)
  }

  const handleEdit = (row: RigTypeRow) => {
    setEditingId(row.id)
    setTypeName(row.type)
  }

  const handleDelete = (row: RigTypeRow) => {
    setDeletingRow(row)
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await rigTypeApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  const tableData = rows.map((r) => ({ id: r.id, type: r.type }))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">نوع الريجة</h2>
        <p className="text-slate-600">إضافة وتعديل أنواع الريجة (الانثنائات)</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">إضافة نوع</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="rig-type" className="text-sm font-semibold text-slate-700">
                النوع <span className="text-red-500">* مطلوب</span>
              </Label>
              <Input
                id="rig-type"
                value={typeName}
                onChange={(e) => setTypeName(e.target.value)}
                placeholder="النوع"
                maxLength={40}
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={handleAdd}
                className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a]"
              >
                {editingId ? "تحديث" : "اضــافة"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="border-t border-slate-200 pt-6">
        {loading ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
          <AdvancedDataTable
            title="قائمة أنواع الريجة"
            tableId="rig-types-table"
            columns={[{ header: "النوع", accessor: "type" }]}
            data={tableData}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(rows.find((r) => r.id === row.id) ?? (row as RigTypeRow))}
            onDelete={(row) => handleDelete(rows.find((r) => r.id === row.id) ?? (row as RigTypeRow))}
          />
        )}
      </div>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف النوع"
        description="هل تريد الحذف ؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
