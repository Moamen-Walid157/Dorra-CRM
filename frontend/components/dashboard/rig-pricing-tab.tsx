"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { rigTypeApi, rigPricingApi } from "@/lib/api"
import { Package, Banknote } from "lucide-react"

const QUANTITY_DEFAULT_FROM = 0
const QUANTITY_DEFAULT_TO = 999999

export interface RigPricingTabRow {
  id: string
  typeId: string
  typeLabel: string
  from: string
  to: string
  price: string
}

/** تسعير الريجة — نوع الريجة + نطاق الكمية + السعر (بدون مقاس) */
export function RigPricingTab() {
  const [typeId, setTypeId] = useState("")
  const [quantityFrom, setQuantityFrom] = useState(String(QUANTITY_DEFAULT_FROM))
  const [quantityTo, setQuantityTo] = useState(String(QUANTITY_DEFAULT_TO))
  const [price, setPrice] = useState("")
  const [rows, setRows] = useState<RigPricingTabRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<RigPricingTabRow | null>(null)
  const [typeOptions, setTypeOptions] = useState<{ value: string; label: string }[]>([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoadingOptions(true)
    rigTypeApi.getAll().then((res) => {
      if (cancelled) return
      if (res.success && res.data && Array.isArray(res.data)) {
        setTypeOptions(
          (res.data as { id: number; name: string }[]).map((item) => ({
            value: String(item.id),
            label: item.name,
          }))
        )
      } else {
        setTypeOptions([])
      }
    }).finally(() => { if (!cancelled) setLoadingOptions(false) })
    return () => { cancelled = true }
  }, [])

  const loadRows = () => {
    setLoadingRows(true)
    rigPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId ?? "",
            typeLabel: item.typeLabel ?? "",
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

  const handleSubmit = async () => {
    if (!typeId || !price.trim()) {
      ;(window as any).showToast?.("النوع والسعر مطلوبان", "error")
      return
    }
    const fromNum = parseFloat(quantityFrom) ?? QUANTITY_DEFAULT_FROM
    const toNum = parseFloat(quantityTo) ?? QUANTITY_DEFAULT_TO
    setSaving(true)
    if (editingId) {
      const res = await rigPricingApi.update(Number(editingId), {
        type: typeId,
        quantity_from: fromNum,
        quantity_to: toNum,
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
                  typeId: data.typeId ?? "",
                  typeLabel: data.typeLabel ?? "",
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
        quantity_from: fromNum,
        quantity_to: toNum,
        price: price.trim(),
      })
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            typeId: data.typeId ?? "",
            typeLabel: data.typeLabel ?? "",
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
    setQuantityFrom(String(QUANTITY_DEFAULT_FROM))
    setQuantityTo(String(QUANTITY_DEFAULT_TO))
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: Record<string, unknown>) => {
    setTypeId(String(row.typeId ?? ""))
    setQuantityFrom(String(row.from ?? QUANTITY_DEFAULT_FROM))
    setQuantityTo(String(row.to ?? QUANTITY_DEFAULT_TO))
    setPrice(String(row.price ?? ""))
    setEditingId(row.id as string)
  }

  const handleDelete = (row: RigPricingTabRow) => {
    setDeletingRow(row)
  }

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

  const tableData = rows.map((r) => ({
    id: r.id,
    type: typeOptions.find((o) => o.value === String(r.typeId))?.label ?? r.typeLabel ?? r.typeId,
    price: r.price,
  }))

  return (
    <div className="space-y-8 max-w-full">
      <div className="text-center md:text-right">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
          تسعير الريجة
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          إضافة أسعار الريجة حسب النوع والسعر فقط
        </p>
      </div>

      <Card className="border-0 shadow-xl shadow-slate-200/50 rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-slate-100/80 border-b border-slate-100 px-6 py-5">
          <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Package className="h-5 w-5 text-slate-600" />
            بيانات التسعير
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div className="space-y-2">
              <Label htmlFor="rig-type" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-slate-500" />
                النوع
              </Label>
              {loadingOptions ? (
                <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400 text-sm">
                  جاري التحميل...
                </div>
              ) : (
                <Select
                  id="rig-type"
                  value={typeId}
                  onChange={(e) => setTypeId(e.target.value)}
                  className="rounded-xl border-slate-200 bg-white focus:ring-2 focus:ring-slate-400/20"
                >
                  <option value="">اختر النوع</option>
                  {typeOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="rig-price" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <Banknote className="h-3.5 w-3.5 text-slate-500" />
                السعر
              </Label>
              <Input
                id="rig-price"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="rounded-xl border-slate-200 bg-white"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={saving}
                className="rounded-xl bg-slate-800 hover:bg-slate-700"
              >
                {saving ? "جاري..." : editingId ? "تحديث" : "إضافة"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <AdvancedDataTable
        title="قائمة تسعير الريجة"
        tableId="rig-pricing-table"
        columns={[
          { header: "النوع", accessor: "type" },
          { header: "السعر", accessor: "price" },
        ]}
        data={tableData}
        showExport={false}
        showSearch={true}
        onEdit={(row) => handleEdit(row)}
        onDelete={(row) => handleDelete(row as RigPricingTabRow)}
      />

      <DeleteDialog
        isOpen={!!deletingRow}
        onClose={() => setDeletingRow(null)}
        title="حذف السعر"
        description="هل تريد حذف هذا السطر؟"
        onConfirm={confirmDelete}
      />
    </div>
  )
}
