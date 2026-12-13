"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { wastePricingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

/** ألوان الطباعة — ثابتة حتى يتوفر API من إعدادات الخامات */
const WASTE_COLORS = [
  { value: "5", label: "3 لون" },
  { value: "2", label: "لون واحد" },
  { value: "3", label: "2 لون" },
  { value: "6", label: "4 لون" },
  { value: "7", label: "5 لون" },
  { value: "8", label: "6 لون" },
  { value: "9", label: "7 لون" },
  { value: "1", label: "اسود" },
  { value: "4", label: "انك جيت" },
]

export interface WastePricingRow {
  id: string
  sizeId: string
  sizeLabel: string
  colorId: string
  colorLabel: string
  from: string
  to: string
  price: string
}

export function WastePricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const sizeOptions = materialSizes.map((s) => ({ value: s.id, label: s.label }))

  const [sizeId, setSizeId] = useState("")
  const [colorId, setColorId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  type RawItem = { id: string; sizeId?: string; size?: string; sizeLabel?: string; colorId?: string; color?: string; colorLabel?: string; from: string; to: string; price: string }
  const [rawRows, setRawRows] = useState<RawItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<WastePricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""
  const colorLabel = WASTE_COLORS.find((c) => c.value === colorId)?.label ?? ""

  // ربط الوان الطباعة بالمقاس: مسح اللون عند تغيير المقاس
  useEffect(() => {
    setColorId("")
  }, [sizeId])

  useEffect(() => {
    let cancelled = false
    setLoadingRows(true)
    wastePricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRawRows(res.data as RawItem[])
      } else {
        setRawRows([])
      }
    }).catch(() => {
      if (!cancelled) setLoadingRows(false)
      setRawRows([])
    })
    return () => { cancelled = true }
  }, [])

  const rows = useMemo(() => {
    return rawRows.map((item) => {
      const sid = String(item.sizeId ?? item.size ?? item.sizeLabel ?? "")
      const cid = String(item.colorId ?? item.color ?? item.colorLabel ?? "")
      const sizeLabelResolved = sizeOptions.find((s) => s.value === sid)?.label
      const colorLabelResolved = WASTE_COLORS.find((c) => c.value === cid)?.label
      return {
        id: String(item.id),
        sizeId: sid,
        sizeLabel: sizeLabelResolved ?? sid,
        colorId: cid,
        colorLabel: colorLabelResolved ?? cid,
        from: item.from ?? "",
        to: item.to ?? "",
        price: item.price ?? "",
      }
    })
  }, [rawRows, sizeOptions])

  const handleAdd = async () => {
    if (!sizeId || !colorId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("المقاس واللون والكمية من وإلي والسعر مطلوبة", "error")
      return
    }
    const payload = { size: sizeId, color: colorId, from: Number(from.trim()), to: Number(to.trim()), price: Number(price.trim()) }
    if (editingId) {
      const res = await wastePricingApi.update(Number(editingId), payload)
      if (res.success && res.data) {
        const d = res.data as RawItem
        setRawRows((prev) => prev.map((r) => (String(r.id) === editingId ? { ...d, id: String(d.id) } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await wastePricingApi.create(payload)
      if (res.success && res.data) {
        const d = res.data as RawItem
        setRawRows((prev) => [{ ...d, id: String(d.id) }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setSizeId("")
    setColorId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: WastePricingRow) => {
    setSizeId(row.sizeId)
    setColorId(row.colorId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: WastePricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await wastePricingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRawRows((prev) => prev.filter((r) => String(r.id) !== deletingRow.id))
      setDeletingRow(null)
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handleSaveAll = () => {
    ;(window as any).showToast?.("تم حفظ الأسعار الجديدة", "success")
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">هدر الطباعة</h2>
        <p className="text-slate-600">تسعير هدر الطباعة حسب المقاس واللون والكمية</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير الهدر</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس *</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الوان الطباعة *</Label>
              <Select
                value={colorId}
                onChange={(e) => setColorId(e.target.value)}
                disabled={!sizeId}
                className="rounded-lg border-slate-200"
              >
                <option value="">{sizeId ? "اختر" : "اختر المقاس أولاً"}</option>
                {WASTE_COLORS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الكمية من *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">السعر *</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <Button type="button" onClick={handleAdd} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10">
              {editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="border-t border-slate-200 pt-6">
        {loadingRows ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
        <AdvancedDataTable
          title="سجل تسعير هدر الطباعة"
          tableId="waste-pricing-table"
          columns={[
            { header: "المقاس", accessor: "sizeLabel" },
            { header: "اللون", accessor: "colorLabel" },
            { header: "الكمية من", accessor: "from" },
            { header: "إلي", accessor: "to" },
            { header: "السعر", accessor: "price" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
            onEdit={(row) => handleEdit(row as WastePricingRow)}
            onDelete={(row) => handleDelete(row as WastePricingRow)}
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
