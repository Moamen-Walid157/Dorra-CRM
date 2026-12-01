"use client"

import React, { useState, useEffect, useRef, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import {
  generalPrintPricingApi,
  generalCopyPricingApi,
  generalScanPricingApi,
  generalPrintCutPricingApi,
  generalCoveragePricingApi,
  generalCutterPlotterPricingApi,
  type GeneralPrintPricingRow as ApiRow,
} from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"

const sizeOptionsFromSizes = (sizes: { id: string; label: string }[]) =>
  sizes.map((s) => ({ value: s.id, label: s.label }))

const COLORS = [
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

const COVERAGE_TYPES = [
  { value: "1", label: "خطوط" },
  { value: "2", label: "25% تغطية" },
  { value: "3", label: "50% تغطية" },
  { value: "4", label: "75% تغطية" },
  { value: "5", label: "100% تغطية" },
]

interface PrintPricingRow {
  id: string
  sizeId: string
  sizeLabel: string
  colorId?: string
  colorLabel?: string
  coverageId?: string
  coverageLabel?: string
  from: string
  to: string
  price: string
  doubleFacePrice?: string
}

function mapApiToRow(
  item: ApiRow,
  sizeOptions: { value: string; label: string }[] = []
): PrintPricingRow {
  const sizeLabel =
    sizeOptions.find((s) => s.value === item.sizeId)?.label ?? item.sizeLabel ?? item.sizeId
  return {
    id: item.id,
    sizeId: item.sizeId,
    sizeLabel,
    colorId: item.colorId,
    colorLabel: item.colorId ? (COLORS.find((c) => c.value === item.colorId)?.label ?? item.colorLabel ?? item.colorId) : undefined,
    coverageId: item.coverageId,
    coverageLabel: item.coverageId ? (COVERAGE_TYPES.find((x) => x.value === item.coverageId)?.label ?? item.coverageLabel ?? item.coverageId) : undefined,
    from: String(item.from),
    to: String(item.to),
    price: String(item.price),
    doubleFacePrice: item.doubleFacePrice != null ? String(item.doubleFacePrice) : undefined,
  }
}

function usePricingState() {
  const [rows, setRows] = useState<PrintPricingRow[]>([])
  const [deletingRow, setDeletingRow] = useState<PrintPricingRow | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  return { rows, setRows, deletingRow, setDeletingRow, editingId, setEditingId }
}

type GeneralPricingApi = {
  getAll: () => Promise<{ success: boolean; data?: ApiRow[] }>
  create: (data: Record<string, unknown>) => Promise<{ success: boolean; data?: ApiRow; message?: string }>
  update: (id: number, data: Record<string, unknown>) => Promise<{ success: boolean; data?: ApiRow; message?: string }>
  delete: (id: number) => Promise<{ success: boolean; message?: string }>
}

interface StandardPricingFormProps {
  title: string
  quantityLabel?: string
  sizeOptions: { value: string; label: string }[]
  rows: PrintPricingRow[]
  setRows: React.Dispatch<React.SetStateAction<PrintPricingRow[]>>
  editingId: string | null
  setEditingId: (id: string | null) => void
  tableId: string
  onDelete: (row: PrintPricingRow) => void
  columns: { header: string; accessor: string }[]
  api: GeneralPricingApi
}

function StandardPricingForm({
  title,
  quantityLabel = "الكمية من",
  sizeOptions,
  rows,
  setRows,
  editingId,
  setEditingId,
  tableId,
  onDelete,
  columns,
  api,
}: StandardPricingFormProps) {
  const [sizeId, setSizeId] = useState("")
  const [colorId, setColorId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""
  const colorLabel = COLORS.find((c) => c.value === colorId)?.label ?? ""

  const handleAdd = async () => {
    if (!sizeId || !colorId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("جميع الحقول مطلوبة", "error")
      return
    }
    const payload = { size: sizeId, color: colorId || null, from: Number(from.trim()), to: Number(to.trim()), price: Number(price.trim()) }
    if (editingId) {
      const res = await api.update(Number(editingId), payload)
      if (res.success && res.data) {
        setRows((prev) => prev.map((r) => (r.id === editingId ? mapApiToRow(res.data!, sizeOptions) : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await api.create(payload)
      if (res.success && res.data) {
        setRows((prev) => [mapApiToRow(res.data!, sizeOptions), ...prev])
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

  const handleEdit = (row: PrintPricingRow) => {
    setSizeId(row.sizeId)
    setColorId(row.colorId ?? "")
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">{title}</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end flex-wrap">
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
              <Select value={colorId} onChange={(e) => setColorId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {COLORS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">{quantityLabel} *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} placeholder="من" className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} placeholder="إلي" className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">السعر *</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={7} placeholder="السعر" className="rounded-lg border-slate-200" />
            </div>
            <Button type="button" onClick={handleAdd} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10">
              {editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>
      <AdvancedDataTable
        title="السجل"
        tableId={tableId}
        columns={columns}
        data={rows}
        showExport={false}
        showSearch={true}
        onEdit={(row) => handleEdit(row as PrintPricingRow)}
        onDelete={(row) => onDelete(row as PrintPricingRow)}
      />
    </div>
  )
}

interface PrintAndCutFormProps {
  sizeOptions: { value: string; label: string }[]
  rows: PrintPricingRow[]
  setRows: React.Dispatch<React.SetStateAction<PrintPricingRow[]>>
  editingId: string | null
  setEditingId: (id: string | null) => void
  tableId: string
  onDelete: (row: PrintPricingRow) => void
  api: GeneralPricingApi
}

function PrintAndCutForm({ sizeOptions, rows, setRows, editingId, setEditingId, tableId, onDelete, api }: PrintAndCutFormProps) {
  const [sizeId, setSizeId] = useState("")
  const [colorId, setColorId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [printPrice, setPrintPrice] = useState("")
  const [doubleFacePrice, setDoubleFacePrice] = useState("")
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""
  const colorLabel = COLORS.find((c) => c.value === colorId)?.label ?? ""

  const handleAdd = async () => {
    if (!sizeId || !colorId || !from.trim() || !to.trim() || !printPrice.trim() || !doubleFacePrice.trim()) {
      ;(window as any).showToast?.("جميع الحقول مطلوبة", "error")
      return
    }
    const payload = {
      size: sizeId,
      color: colorId || null,
      from: Number(from.trim()),
      to: Number(to.trim()),
      price: Number(printPrice.trim()),
      doubleFacePrice: Number(doubleFacePrice.trim()),
    }
    if (editingId) {
      const res = await api.update(Number(editingId), payload)
      if (res.success && res.data) {
        setRows((prev) => prev.map((r) => (r.id === editingId ? mapApiToRow(res.data!, sizeOptions) : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await api.create(payload)
      if (res.success && res.data) {
        setRows((prev) => [mapApiToRow(res.data!, sizeOptions), ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setSizeId("")
    setColorId("")
    setFrom("")
    setTo("")
    setPrintPrice("")
    setDoubleFacePrice("")
    setEditingId(null)
  }

  const handleEdit = (row: PrintPricingRow) => {
    setSizeId(row.sizeId)
    setColorId(row.colorId ?? "")
    setFrom(row.from)
    setTo(row.to)
    setPrintPrice(row.price)
    setDoubleFacePrice(row.doubleFacePrice ?? "")
    setEditingId(row.id)
  }

  const columns = [
    { header: "المقاس", accessor: "sizeLabel" },
    { header: "الوان الطباعة", accessor: "colorLabel" },
    { header: "العدد من", accessor: "from" },
    { header: "إلي", accessor: "to" },
    { header: "سعر طباعة الوجه", accessor: "price" },
    { header: "سعر الوجهين", accessor: "doubleFacePrice" },
  ]

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">برنت اند كت</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-4 items-end">
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس *</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">الوان الطباعة *</Label>
              <Select value={colorId} onChange={(e) => setColorId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {COLORS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">سعر طباعة الوجه *</Label>
              <Input value={printPrice} onChange={(e) => setPrintPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">سعر الوجهين *</Label>
              <Input value={doubleFacePrice} onChange={(e) => setDoubleFacePrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <Button type="button" onClick={handleAdd} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10 md:col-span-2">
              {editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>
      <AdvancedDataTable title="السجل" tableId={tableId} columns={columns} data={rows} showExport={false} showSearch={true} onEdit={(row) => handleEdit(row as PrintPricingRow)} onDelete={(row) => onDelete(row as PrintPricingRow)} />
    </div>
  )
}

interface CoverageFormProps {
  sizeOptions: { value: string; label: string }[]
  rows: PrintPricingRow[]
  setRows: React.Dispatch<React.SetStateAction<PrintPricingRow[]>>
  editingId: string | null
  setEditingId: (id: string | null) => void
  tableId: string
  onDelete: (row: PrintPricingRow) => void
  api: GeneralPricingApi
}

function CoverageForm({ sizeOptions, rows, setRows, editingId, setEditingId, tableId, onDelete, api }: CoverageFormProps) {
  const [sizeId, setSizeId] = useState("")
  const [colorId, setColorId] = useState("")
  const [coverageId, setCoverageId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""
  const colorLabel = COLORS.find((c) => c.value === colorId)?.label ?? ""
  const coverageLabel = COVERAGE_TYPES.find((x) => x.value === coverageId)?.label ?? ""

  const handleAdd = async () => {
    if (!sizeId || !colorId || !coverageId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("جميع الحقول مطلوبة", "error")
      return
    }
    const payload = {
      size: sizeId,
      color: colorId || null,
      coverage: coverageId,
      from: Number(from.trim()),
      to: Number(to.trim()),
      price: Number(price.trim()),
    }
    if (editingId) {
      const res = await api.update(Number(editingId), payload)
      if (res.success && res.data) {
        setRows((prev) => prev.map((r) => (r.id === editingId ? mapApiToRow(res.data!, sizeOptions) : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await api.create(payload)
      if (res.success && res.data) {
        setRows((prev) => [mapApiToRow(res.data!, sizeOptions), ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setSizeId("")
    setColorId("")
    setCoverageId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: PrintPricingRow) => {
    setSizeId(row.sizeId)
    setColorId(row.colorId ?? "")
    setCoverageId(row.coverageId ?? "")
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const columns = [
    { header: "المقاس", accessor: "sizeLabel" },
    { header: "الوان الطباعة", accessor: "colorLabel" },
    { header: "مساحة التغطية", accessor: "coverageLabel" },
    { header: "العدد من", accessor: "from" },
    { header: "إلي", accessor: "to" },
    { header: "السعر", accessor: "price" },
  ]

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">طباعة حسب التغطية</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-4 items-end">
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس *</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">الوان الطباعة *</Label>
              <Select value={colorId} onChange={(e) => setColorId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {COLORS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">مساحة التغطية *</Label>
              <Select value={coverageId} onChange={(e) => setCoverageId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {COVERAGE_TYPES.map((x) => (
                  <option key={x.value} value={x.value}>{x.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من *</Label>
              <Input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">إلي *</Label>
              <Input value={to} onChange={(e) => setTo(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">السعر *</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <Button type="button" onClick={handleAdd} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10 md:col-span-2">
              {editingId ? "تحديث" : "اضــافة"}
            </Button>
          </div>
        </CardContent>
      </Card>
      <AdvancedDataTable title="السجل" tableId={tableId} columns={columns} data={rows} showExport={false} showSearch={true} onEdit={(row) => handleEdit(row as PrintPricingRow)} onDelete={(row) => onDelete(row as PrintPricingRow)} />
    </div>
  )
}

interface CutterPlotterFormProps {
  sizeOptions: { value: string; label: string }[]
  rows: PrintPricingRow[]
  setRows: React.Dispatch<React.SetStateAction<PrintPricingRow[]>>
  editingId: string | null
  setEditingId: (id: string | null) => void
  tableId: string
  onDelete: (row: PrintPricingRow) => void
  api: GeneralPricingApi
}

function CutterPlotterForm({ sizeOptions, rows, setRows, editingId, setEditingId, tableId, onDelete, api }: CutterPlotterFormProps) {
  const [sizeId, setSizeId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""

  const handleAdd = async () => {
    if (!sizeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("جميع الحقول مطلوبة", "error")
      return
    }
    const payload = { size: sizeId, from: Number(from.trim()), to: Number(to.trim()), price: Number(price.trim()) }
    if (editingId) {
      const res = await api.update(Number(editingId), payload)
      if (res.success && res.data) {
        setRows((prev) => prev.map((r) => (r.id === editingId ? mapApiToRow(res.data!, sizeOptions) : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await api.create(payload)
      if (res.success && res.data) {
        setRows((prev) => [mapApiToRow(res.data!, sizeOptions), ...prev])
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

  const handleEdit = (row: PrintPricingRow) => {
    setSizeId(row.sizeId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const columns = [
    { header: "المقاس", accessor: "sizeLabel" },
    { header: "العدد من", accessor: "from" },
    { header: "إلي", accessor: "to" },
    { header: "السعر", accessor: "price" },
  ]

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">كاتر بلوتر</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end">
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس *</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {sizeOptions.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">العدد من *</Label>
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
      <AdvancedDataTable title="السجل" tableId={tableId} columns={columns} data={rows} showExport={false} showSearch={true} onEdit={(row) => handleEdit(row as PrintPricingRow)} onDelete={(row) => onDelete(row as PrintPricingRow)} />
    </div>
  )
}

type GeneralPrintTab = "print" | "copy" | "scan" | "printcut" | "coverage" | "cutter"

export function GeneralPrintPricingManager({ defaultTab = "print" }: { defaultTab?: GeneralPrintTab }) {
  const { sizes: materialSizes } = useMaterialSizes()
  const sizeOptions = useMemo(() => sizeOptionsFromSizes(materialSizes), [materialSizes])

  const tab1 = usePricingState()
  const tab2 = usePricingState()
  const tab3 = usePricingState()
  const tab4 = usePricingState()
  const tab5 = usePricingState()
  const tab6 = usePricingState()
  const [deletingRow, setDeletingRow] = useState<PrintPricingRow | null>(null)
  const deleteTargetSetRowsRef = useRef<React.Dispatch<React.SetStateAction<PrintPricingRow[]>> | null>(null)
  const deleteTargetApiRef = useRef<GeneralPricingApi | null>(null)
  const [loadingHistories, setLoadingHistories] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const tabsRef = useRef({ tab1, tab2, tab3, tab4, tab5, tab6 })
  tabsRef.current = { tab1, tab2, tab3, tab4, tab5, tab6 }

  useEffect(() => {
    let cancelled = false
    setLoadingHistories(true)
    setLoadError(null)
    Promise.all([
      generalPrintPricingApi.getAll(),
      generalCopyPricingApi.getAll(),
      generalScanPricingApi.getAll(),
      generalPrintCutPricingApi.getAll(),
      generalCoveragePricingApi.getAll(),
      generalCutterPlotterPricingApi.getAll(),
    ])
      .then(([r1, r2, r3, r4, r5, r6]) => {
        if (cancelled) return
        const t = tabsRef.current
        const map = (item: ApiRow) => mapApiToRow(item, sizeOptions)
        if (r1.success && Array.isArray(r1.data)) t.tab1.setRows(r1.data.map(map))
        if (r2.success && Array.isArray(r2.data)) t.tab2.setRows(r2.data.map(map))
        if (r3.success && Array.isArray(r3.data)) t.tab3.setRows(r3.data.map(map))
        if (r4.success && Array.isArray(r4.data)) t.tab4.setRows(r4.data.map(map))
        if (r5.success && Array.isArray(r5.data)) t.tab5.setRows(r5.data.map(map))
        if (r6.success && Array.isArray(r6.data)) t.tab6.setRows(r6.data.map(map))
        const anyFail = !r1.success || !r2.success || !r3.success || !r4.success || !r5.success || !r6.success
        if (anyFail) setLoadError(r1.message ?? r2.message ?? "فشل تحميل بعض السجلات من قاعدة البيانات")
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "فشل الاتصال بالخادم")
          if ((window as any).showToast) (window as any).showToast("تحميل السجلات من قاعدة البيانات فشل", "error")
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistories(false)
      })
    return () => { cancelled = true }
  }, [])

  const handleDelete = (
    row: PrintPricingRow,
    setRows: React.Dispatch<React.SetStateAction<PrintPricingRow[]>>,
    api: GeneralPricingApi
  ) => {
    setDeletingRow(row)
    deleteTargetSetRowsRef.current = setRows
    deleteTargetApiRef.current = api
  }

  const confirmDelete = async () => {
    if (!deletingRow) return
    const api = deleteTargetApiRef.current
    const setRows = deleteTargetSetRowsRef.current
    if (api && setRows) {
      const res = await api.delete(Number(deletingRow.id))
      if (res.success) {
        setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
        ;(window as any).showToast?.("تم الحذف", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    deleteTargetSetRowsRef.current = null
    deleteTargetApiRef.current = null
    setDeletingRow(null)
  }

  const standardColumns = [
    { header: "المقاس", accessor: "sizeLabel" },
    { header: "الوان الطباعة", accessor: "colorLabel" },
    { header: "الكمية من", accessor: "from" },
    { header: "إلي", accessor: "to" },
    { header: "السعر", accessor: "price" },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير الطباعة العام</h2>
        <p className="text-slate-600">تسعير الطباعة، التصوير، الاسكان، برنت اند كت، طباعة حسب التغطية، كاتر بلوتر</p>
        <p className="text-sm text-slate-500 mt-1">السجلات أدناه مرتبطة بقاعدة البيانات — التحميل والحفظ من/إلى الخادم</p>
      </div>

      {loadingHistories && (
        <p className="text-slate-600 py-2">جاري تحميل السجلات من قاعدة البيانات...</p>
      )}
      {loadError && !loadingHistories && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800 text-sm">
          {loadError}
          {loadError && (loadError.includes("Unauthenticated") || loadError.includes("401")) && (
            <span className="block mt-1">قد تحتاج لتسجيل الدخول أولاً.</span>
          )}
        </div>
      )}

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 bg-slate-100 rounded-lg p-1 gap-1">
          <TabsTrigger value="print" className="text-sm">تسعير الطباعة</TabsTrigger>
          <TabsTrigger value="copy" className="text-sm">التصوير</TabsTrigger>
          <TabsTrigger value="scan" className="text-sm">الاسكان</TabsTrigger>
          <TabsTrigger value="printcut" className="text-sm">برنت اند كت</TabsTrigger>
          <TabsTrigger value="coverage" className="text-sm">طباعة حسب التغطية</TabsTrigger>
          <TabsTrigger value="cutter" className="text-sm">كاتر بلوتر</TabsTrigger>
        </TabsList>

        <TabsContent value="print" className="mt-6">
          <StandardPricingForm
            title="تسعير الطباعة"
            quantityLabel="الكمية من"
            sizeOptions={sizeOptions}
            rows={tab1.rows}
            setRows={tab1.setRows}
            editingId={tab1.editingId}
            setEditingId={tab1.setEditingId}
            tableId="general-print-pricing-table"
            onDelete={(row) => handleDelete(row, tab1.setRows, generalPrintPricingApi)}
            columns={standardColumns}
            api={generalPrintPricingApi}
          />
        </TabsContent>

        <TabsContent value="copy" className="mt-6">
          <StandardPricingForm
            title="التصوير"
            quantityLabel="العدد من"
            sizeOptions={sizeOptions}
            rows={tab2.rows}
            setRows={tab2.setRows}
            editingId={tab2.editingId}
            setEditingId={tab2.setEditingId}
            tableId="general-copy-pricing-table"
            onDelete={(row) => handleDelete(row, tab2.setRows, generalCopyPricingApi)}
            columns={standardColumns}
            api={generalCopyPricingApi}
          />
        </TabsContent>

        <TabsContent value="scan" className="mt-6">
          <StandardPricingForm
            title="الاسكان"
            quantityLabel="العدد من"
            sizeOptions={sizeOptions}
            rows={tab3.rows}
            setRows={tab3.setRows}
            editingId={tab3.editingId}
            setEditingId={tab3.setEditingId}
            tableId="general-scan-pricing-table"
            onDelete={(row) => handleDelete(row, tab3.setRows, generalScanPricingApi)}
            columns={standardColumns}
            api={generalScanPricingApi}
          />
        </TabsContent>

        <TabsContent value="printcut" className="mt-6">
          <PrintAndCutForm
            sizeOptions={sizeOptions}
            rows={tab4.rows}
            setRows={tab4.setRows}
            editingId={tab4.editingId}
            setEditingId={tab4.setEditingId}
            tableId="general-print-cut-pricing-table"
            onDelete={(row) => handleDelete(row, tab4.setRows, generalPrintCutPricingApi)}
            api={generalPrintCutPricingApi}
          />
        </TabsContent>

        <TabsContent value="coverage" className="mt-6">
          <CoverageForm
            sizeOptions={sizeOptions}
            rows={tab5.rows}
            setRows={tab5.setRows}
            editingId={tab5.editingId}
            setEditingId={tab5.setEditingId}
            tableId="general-coverage-pricing-table"
            onDelete={(row) => handleDelete(row, tab5.setRows, generalCoveragePricingApi)}
            api={generalCoveragePricingApi}
          />
        </TabsContent>

        <TabsContent value="cutter" className="mt-6">
          <CutterPlotterForm
            sizeOptions={sizeOptions}
            rows={tab6.rows}
            setRows={tab6.setRows}
            editingId={tab6.editingId}
            setEditingId={tab6.setEditingId}
            tableId="general-cutter-plotter-pricing-table"
            onDelete={(row) => handleDelete(row, tab6.setRows, generalCutterPlotterPricingApi)}
            api={generalCutterPlotterPricingApi}
          />
        </TabsContent>
      </Tabs>

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السعر"
        description="هل تريد حذف هذا السعر؟"
        onConfirm={async () => confirmDelete()}
      />
    </div>
  )
}
