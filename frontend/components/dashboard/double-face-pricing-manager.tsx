"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { doubleFacePricingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

export interface DoubleFacePricingRow {
  id: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

/** تسعير الدبل فيس: المقاس من إعدادات الخامات - مقاسات الخامات؛ الكمية من، إلي، السعر */
export function DoubleFacePricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const sizeOptions = materialSizes.map((s) => ({ value: s.id, label: s.label }))

  const [sizeId, setSizeId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const [rows, setRows] = useState<DoubleFacePricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<DoubleFacePricingRow | null>(null)

  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadRows = () => {
    setLoadingRows(true)
    doubleFacePricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            sizeId: item.sizeId ?? "",
            sizeLabel: item.sizeLabel ?? "",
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
    if (!sizeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("المقاس والكمية من وإلي والسعر مطلوبة", "error")
      return
    }
    setSaving(true)
    const payload = {
      double_face_type_id: 1,
      size: sizeId,
      quantity_from: from.trim(),
      quantity_to: to.trim(),
      price: price.trim(),
    }
    if (editingId) {
      const res = await doubleFacePricingApi.update(Number(editingId), payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: data.id,
                  sizeId: data.sizeId ?? "",
                  sizeLabel: data.sizeLabel ?? "",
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
      const res = await doubleFacePricingApi.create(payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            sizeId: data.sizeId ?? "",
            sizeLabel: data.sizeLabel ?? "",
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
    setSizeId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: DoubleFacePricingRow) => {
    setSizeId(row.sizeId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: DoubleFacePricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await doubleFacePricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير خدمات بعد الطباعة - الدبل فيس</h2>
        <p className="text-slate-600">تسعير الدبل فيس حسب المقاس والكمية</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس <span className="text-red-500">*</span></Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر المقاس (مثل A4)</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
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
            title="سجل تسعير الدبل فيس"
            tableId="double-face-pricing-table"
            columns={[
              { header: "المقاس", accessor: "sizeLabel" },
              { header: "الكمية من", accessor: "from" },
              { header: "الي", accessor: "to" },
              { header: "السعر", accessor: "price" },
            ]}
            data={rows.map((r) => ({
              ...r,
              sizeLabel: sizeOptions.find((s) => s.value === r.sizeId)?.label ?? r.sizeLabel,
            }))}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as DoubleFacePricingRow)}
            onDelete={(row) => handleDelete(row as DoubleFacePricingRow)}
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
