"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { productSizeApi, inventoryTypesApi, type InventoryTypeItem } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { SectionLoader } from "@/components/ui/section-loader"

export interface MaterialSizeRow {
  id: string
  name: string
  farkhType: string
  countFromFarkh: string
  lengthM: string
  widthM: string
}

export function MaterialSizesManager() {
  const [name, setName] = useState("")
  const [farkhType, setFarkhType] = useState("")
  const [countFromFarkh, setCountFromFarkh] = useState("")
  const [lengthM, setLengthM] = useState("")
  const [widthM, setWidthM] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [rows, setRows] = useState<MaterialSizeRow[]>([])
  const [deletingRow, setDeletingRow] = useState<MaterialSizeRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [inventoryTypes, setInventoryTypes] = useState<InventoryTypeItem[]>([])

  useEffect(() => {
    inventoryTypesApi.getAll().then((res) => {
      if (res.success && res.data) setInventoryTypes(res.data)
    })
  }, [])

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
      setRows(
        list.map((item) => ({
          id: String(item.id),
          name: item.name,
          farkhType: item.farkh_type ?? "",
          countFromFarkh: item.count_from_a3 ?? "",
          lengthM: item.length_m ?? "",
          widthM: item.width_m ?? "",
        }))
      )
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const handleAdd = async () => {
    if (!name.trim()) {
      if ((window as any).showToast) (window as any).showToast("أدخل اسم المقاس", "error")
      return
    }
    if (!farkhType.trim()) {
      if ((window as any).showToast) (window as any).showToast("اختر نوع المخزون لربط المقاس بالمخزون", "error")
      return
    }
    const payload = {
      name: name.trim(),
      farkh_type: farkhType.trim(),
      count_from_a3: countFromFarkh.trim() || undefined,
      price: 0,
    }
    if (editingId) {
      const res = await productSizeApi.update(Number(editingId), payload)
      if (res.success && res.data) {
        const d = res.data as { id: number; name: string; farkh_type?: string | null; count_from_a3?: string | null; length_m?: string | null; width_m?: string | null }
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: String(d.id),
                  name: d.name,
                  farkhType: d.farkh_type ?? "",
                  countFromFarkh: d.count_from_a3 ?? "",
                  lengthM: d.length_m ?? "",
                  widthM: d.width_m ?? "",
                }
              : r
          )
        )
        if ((window as any).showToast) (window as any).showToast("تم التعديل", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await productSizeApi.create(payload)
      if (res.success && res.data) {
        const d = res.data as { id: number; name: string; farkh_type?: string | null; count_from_a3?: string | null; length_m?: string | null; width_m?: string | null }
        setRows((prev) => [
          {
            id: String(d.id),
            name: d.name,
            farkhType: d.farkh_type ?? "",
            countFromFarkh: d.count_from_a3 ?? "",
            lengthM: d.length_m ?? "",
            widthM: d.width_m ?? "",
          },
          ...prev,
        ])
        if ((window as any).showToast) (window as any).showToast("تمت الإضافة", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    }
    setName("")
    setFarkhType("")
    setCountFromFarkh("")
    setLengthM("")
    setWidthM("")
    setEditingId(null)
  }

  const handleEdit = (row: MaterialSizeRow) => {
    setEditingId(row.id)
    setName(row.name)
    setFarkhType(row.farkhType)
    setCountFromFarkh(row.countFromFarkh)
    setLengthM(row.lengthM)
    setWidthM(row.widthM)
  }

  const handleDelete = (row: MaterialSizeRow) => {
    setDeletingRow(row)
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await productSizeApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      if ((window as any).showToast) (window as any).showToast("تم الحذف", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  const tableData = rows.map((r) => ({
    ...r,
    farkhTypeDisplay: (inventoryTypes.find((t) => t.name === r.farkhType)?.name ?? r.farkhType) || "—",
  }))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">مقاسات الخامات</h2>
        <p className="text-slate-600">
          المقاس مرتبط بالمخزون عبر «نوع المخزون». عند الطباعة يُخصم ورق من صف المخزون المطابق لهذا النوع + المقاس فقط.
        </p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">إضافة مقاس</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label htmlFor="size-name" className="text-sm font-semibold text-slate-700">
                اسم المقاس <span className="text-red-500">*</span>
              </Label>
              <Input
                id="size-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسم المقاس"
                maxLength={40}
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inventory-type" className="text-sm font-semibold text-slate-700">
                نوع المخزون <span className="text-red-500">*</span>
              </Label>
              <Select
                id="inventory-type"
                value={farkhType}
                onChange={(e) => setFarkhType(e.target.value)}
                className="rounded-lg border-slate-200 bg-white"
              >
                <option value="">— اختر نوع المخزون —</option>
                {inventoryTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </Select>
              <p className="text-xs text-slate-500">مطلوب لخصم الورق من «محتويات المخازن» عند تأكيد أمر الشغل.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="count-farkh" className="text-sm font-semibold text-slate-700">
                العدد من الفرخ
              </Label>
              <Input
                id="count-farkh"
                value={countFromFarkh}
                onChange={(e) => setCountFromFarkh(e.target.value)}
                placeholder="العدد من الفرخ"
                maxLength={5}
                className="rounded-lg border-slate-200"
              />
              <p className="text-xs text-slate-500">للتحويل عند إضافة مخزون فقط — لا يغيّر كمية الخصم من أمر الشغل.</p>
            </div>
          </div>
          <div className="mt-4">
            <Button
              type="button"
              onClick={handleAdd}
              className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a]"
            >
              {editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <SectionLoader variant="compact" className="py-8" />
      ) : (
      <AdvancedDataTable
        title="قائمة المقاسات"
        tableId="material-sizes-table"
        columns={[
          { header: "اسم المقاس", accessor: "name" },
          { header: "نوع المخزون", accessor: "farkhTypeDisplay" },
          { header: "العدد من الفرخ", accessor: "countFromFarkh" },
        ]}
        data={tableData}
        showExport={false}
        showSearch={true}
        onEdit={(row) => handleEdit(rows.find((r) => r.id === row.id) ?? (row as MaterialSizeRow))}
        onDelete={(row) => handleDelete(rows.find((r) => r.id === row.id) ?? (row as MaterialSizeRow))}
      />
      )}

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف المقاس"
        description="هل تريد الحذف ؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
