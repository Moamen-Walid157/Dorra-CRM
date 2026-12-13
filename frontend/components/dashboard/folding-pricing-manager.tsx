"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { rigPricingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

/** أنواع الريجة - ثابتة: فردي، ثنائي، ثلاثي، رباعي، خماسي، سداسي، سباعي */
const RIG_TYPES = [
  { value: "1", label: "فردي" },
  { value: "2", label: "ثنائي" },
  { value: "3", label: "ثلاثي" },
  { value: "4", label: "رباعي" },
  { value: "5", label: "خماسي" },
  { value: "6", label: "سداسي" },
  { value: "7", label: "سباعي" },
]

export interface FoldingPricingRow {
  id: string
  typeId: string
  typeLabel: string
  from: string
  to: string
  price: string
}

export function FoldingPricingManager() {
  const [typeId, setTypeId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const [rows, setRows] = useState<FoldingPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<FoldingPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  const typeLabel = RIG_TYPES.find((t) => t.value === typeId)?.label ?? ""

  const loadRows = () => {
    setLoadingRows(true)
    rigPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId,
            typeLabel: RIG_TYPES.find((t) => t.value === item.typeId)?.label ?? item.typeLabel,
            from: item.from ?? "",
            to: item.to ?? "",
            price: item.price ?? "",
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
    if (!typeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("النوع والكمية من وإلي والسعر مطلوبة", "error")
      return
    }
    setSaving(true)
    if (editingId) {
      const res = await rigPricingApi.update(Number(editingId), {
        type: typeId,
        quantity_from: from.trim(),
        quantity_to: to.trim(),
        price: price.trim(),
      })
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: data.id,
                  typeId: data.typeId,
                  typeLabel: RIG_TYPES.find((t) => t.value === data.typeId)?.label ?? "",
                  from: data.from ?? "",
                  to: data.to ?? "",
                  price: data.price ?? "",
                }
              : r
          )
        )
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await rigPricingApi.create({
        type: typeId,
        quantity_from: from.trim(),
        quantity_to: to.trim(),
        price: price.trim(),
      })
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            typeId: data.typeId,
            typeLabel: RIG_TYPES.find((t) => t.value === data.typeId)?.label ?? "",
            from: data.from ?? "",
            to: data.to ?? "",
            price: data.price ?? "",
          },
          ...prev,
        ])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setTypeId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: FoldingPricingRow) => {
    setTypeId(row.typeId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: FoldingPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await rigPricingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
      setDeletingRow(null)
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handleSaveAll = () => {
    ;(window as any).showToast?.("البيانات تُحفظ تلقائياً عند الإضافة أو التعديل", "info")
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير خدمات بعد الطباعة - الريجة</h2>
        <p className="text-slate-600">تسعير الريجة (فردي / ثنائي / ثلاثي ...) حسب الكمية</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع <span className="text-red-500">*</span></Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر النوع</option>
                {RIG_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الكمية من <span className="text-red-500">*</span></Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي <span className="text-red-500">*</span></Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">السعر <span className="text-red-500">*</span></Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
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
            title="سجل تسعير الريجة"
            tableId="folding-pricing-table"
            columns={[
              { header: "النوع", accessor: "typeLabel" },
              { header: "الكمية من", accessor: "from" },
              { header: "الي", accessor: "to" },
              { header: "السعر", accessor: "price" },
            ]}
            data={rows}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as FoldingPricingRow)}
            onDelete={(row) => handleDelete(row as FoldingPricingRow)}
          />
        )}
      </div>

      <div className="text-center">
        <Button type="button" onClick={handleSaveAll} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a]">
          حـفظ الاسعار الجديدة
        </Button>
      </div>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السعر"
        description="هل تريد الحذف؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
