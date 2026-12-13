"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { sharsharaPricingApi, bookCountSettingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

/** النوع والكمية بالدفتر يُحمّلان من إعدادات التجليد - كميات الدفاتر والنوت بوك */
interface BookCountOption {
  typeId: string
  typeLabel: string
  bookCount: string
}

/** أنواع الشرشرة المقبولة في الـ API (بدون نوت بوك 20) */
const SHARSHARA_TYPE_IDS = ["22", "23", "24", "25", "26"]

export interface PerforationPricingRow {
  id: string
  bookTypeId: string
  bookTypeLabel: string
  bookCountId: string
  bookCountLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

/** النوع والكمية بالدفتر من إعدادات التجليد - كميات الدفاتر والنوت بوك؛ المقاسات من إعدادات الخامات - مقاسات الخامات */
export function PerforationPricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const sizeOptions = materialSizes.map((s) => ({ value: s.id, label: s.label }))

  const [bookTypeId, setBookTypeId] = useState("")
  const [bookCountId, setBookCountId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const [bookCountOptions, setBookCountOptions] = useState<BookCountOption[]>([])
  const [loadingOptions, setLoadingOptions] = useState(true)

  const [rows, setRows] = useState<PerforationPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<PerforationPricingRow | null>(null)

  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    bookCountSettingApi.getAll().then((res) => {
      setLoadingOptions(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setBookCountOptions(
          res.data.map((item) => ({
            typeId: item.typeId,
            typeLabel: item.typeLabel ?? "",
            bookCount: item.bookCount ?? "",
          }))
        )
      } else {
        setBookCountOptions([])
      }
    }).catch(() => setLoadingOptions(false))
  }, [])

  const loadRows = () => {
    setLoadingRows(true)
    sharsharaPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            bookTypeId: item.bookTypeId,
            bookTypeLabel: item.bookTypeLabel ?? "",
            bookCountId: item.bookCountId ?? "",
            bookCountLabel: item.bookCountLabel ?? "",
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

  const onBookTypeChange = (typeId: string) => {
    setBookTypeId(typeId)
    const opt = bookCountOptions.find((o) => o.typeId === typeId)
    setBookCountId(opt ? opt.bookCount : "")
  }

  const bookTypeLabel = bookCountOptions.find((t) => t.typeId === bookTypeId)?.typeLabel ?? ""
  const bookCountLabel = bookCountId
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""

  const handleAdd = async () => {
    if (!bookTypeId || !bookCountId || !sizeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("النوع والكمية بالدفتر والمقاس والعدد من وإلي والسعر مطلوبة", "error")
      return
    }
    setSaving(true)
    const payload = {
      type: bookTypeId,
      book_count: bookCountId,
      size: sizeId,
      quantity_from: from.trim(),
      quantity_to: to.trim(),
      price: price.trim(),
    }
    if (editingId) {
      const res = await sharsharaPricingApi.update(Number(editingId), payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: data.id,
                  bookTypeId: data.bookTypeId,
                  bookTypeLabel: data.bookTypeLabel ?? "",
                  bookCountId: data.bookCountId ?? "",
                  bookCountLabel: data.bookCountLabel ?? "",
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
      const res = await sharsharaPricingApi.create(payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            bookTypeId: data.bookTypeId,
            bookTypeLabel: data.bookTypeLabel ?? "",
            bookCountId: data.bookCountId ?? "",
            bookCountLabel: data.bookCountLabel ?? "",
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
    setBookTypeId("")
    setBookCountId("")
    setSizeId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: PerforationPricingRow) => {
    setBookTypeId(row.bookTypeId)
    setBookCountId(row.bookCountId)
    setSizeId(row.sizeId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: PerforationPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await sharsharaPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير خدمات بعد الطباعة - الشرشرة</h2>
        <p className="text-slate-600">تسعير الشرشرة حسب النوع والكمية بالدفتر والمقاس والعدد</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع <span className="text-red-500">*</span></Label>
              <Select value={bookTypeId} onChange={(e) => onBookTypeChange(e.target.value)} className="rounded-lg border-slate-200" disabled={loadingOptions}>
                <option value="">اختر النوع (من كميات الدفاتر والنوت بوك)</option>
                {bookCountOptions.filter((t) => SHARSHARA_TYPE_IDS.includes(t.typeId)).map((t) => (
                  <option key={t.typeId} value={t.typeId}>{t.typeLabel}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الكمية بالدفتر <span className="text-red-500">*</span></Label>
              <Select value={bookCountId} onChange={(e) => setBookCountId(e.target.value)} className="rounded-lg border-slate-200" disabled={loadingOptions || !bookTypeId}>
                <option value="">{!bookTypeId ? "اختر النوع أولاً" : "اختر"}</option>
                {bookCountOptions.filter((o) => o.typeId === bookTypeId).map((o) => (
                  <option key={`${o.typeId}-${o.bookCount}`} value={o.bookCount}>{o.bookCount}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس <span className="text-red-500">*</span></Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر المقاس</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من <span className="text-red-500">*</span></Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={5} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي <span className="text-red-500">*</span></Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={6} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">السعر <span className="text-red-500">*</span></Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={6} className="rounded-lg border-slate-200" />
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
            title="سجل تسعير الشرشرة"
            tableId="perforation-pricing-table"
            columns={[
              { header: "النوع", accessor: "bookTypeLabel" },
              { header: "الكمية بالدفتر", accessor: "bookCountLabel" },
              { header: "المقاس", accessor: "sizeLabel" },
              { header: "الكمية من", accessor: "from" },
              { header: "الي", accessor: "to" },
              { header: "السعر", accessor: "price" },
            ]}
            data={rows.map((r) => ({
              ...r,
              bookTypeLabel: bookCountOptions.find((t) => t.typeId === r.bookTypeId)?.typeLabel ?? r.bookTypeLabel,
              bookCountLabel: r.bookCountId ?? r.bookCountLabel,
              sizeLabel: sizeOptions.find((s) => s.value === r.sizeId)?.label ?? r.sizeLabel,
            }))}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as PerforationPricingRow)}
            onDelete={(row) => handleDelete(row as PerforationPricingRow)}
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
