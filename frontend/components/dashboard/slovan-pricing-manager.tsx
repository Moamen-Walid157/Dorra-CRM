"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { slovanTypeApi, materialSizeSettingApi, slovanPricingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

export interface SlovanPricingRow {
  id: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

/** النوع from إعدادات الخامات - أنواع السلوفان; المقاس from مقاسات السلوفان */
export function SlovanPricingManager() {
  const [minBySize, setMinBySize] = useState("0")
  const [minPerMeter, setMinPerMeter] = useState("0")

  const [typeId, setTypeId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const [rows, setRows] = useState<SlovanPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<SlovanPricingRow | null>(null)

  const { sizes: materialSizes, loading: sizesLoading } = useMaterialSizes()
  const [typeOptions, setTypeOptions] = useState<{ value: string; label: string }[]>([])
  const [enabledSizeIds, setEnabledSizeIds] = useState<string[]>([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)
  const sizeOptions = materialSizes
    .filter((s) => enabledSizeIds.includes(s.id))
    .map((s) => ({ value: s.id, label: s.label }))

  const loadRows = () => {
    setLoadingRows(true)
    slovanPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            typeId: item.typeId,
            typeLabel: item.typeLabel ?? "",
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
    let cancelled = false
    setLoadingOptions(true)
    Promise.all([
      slovanTypeApi.getAll(),
      materialSizeSettingApi.get("slovan_sizes"),
    ]).then(([typesRes, sizesRes]) => {
      if (cancelled) return
      if (typesRes.success && typesRes.data && Array.isArray(typesRes.data)) {
        setTypeOptions(
          typesRes.data.map((item: { id: number; name: string }) => ({
            value: String(item.id),
            label: item.name,
          }))
        )
      } else {
        setTypeOptions([])
      }
      const ids = (sizesRes.success && sizesRes.data?.enabled_size_ids)
        ? (sizesRes.data.enabled_size_ids as (string | number)[]).map(String)
        : []
      setEnabledSizeIds(ids)
    }).finally(() => { if (!cancelled) setLoadingOptions(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    loadRows()
  }, [])

  useEffect(() => {
    let cancelled = false
    slovanPricingApi.getSettings().then((res) => {
      if (cancelled || !res.success || !res.data) return
      setMinBySize(String(res.data.min_by_size ?? "0"))
      setMinPerMeter(String(res.data.min_per_meter ?? "0"))
    })
    return () => { cancelled = true }
  }, [])

  const typeLabel = typeOptions.find((t) => t.value === typeId)?.label ?? ""
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""

  const displayRows = useMemo(
    () =>
      rows.map((r) => ({
        ...r,
        typeLabel: typeOptions.find((t) => t.value === r.typeId)?.label ?? r.typeLabel,
        sizeLabel: sizeOptions.find((s) => s.value === r.sizeId)?.label ?? r.sizeLabel,
      })),
    [rows, typeOptions, sizeOptions]
  )

  const handleSaveMinimum = async () => {
    setSaving(true)
    const res = await slovanPricingApi.updateSettings({
      min_by_size: minBySize,
      min_per_meter: minPerMeter,
    })
    setSaving(false)
    if (res.success) {
      ;(window as any).showToast?.("تم حفظ الحد الأدنى", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handleAdd = async () => {
    if (!typeId || !sizeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("النوع والمقاس والكمية والسعر مطلوبة", "error")
      return
    }
    setSaving(true)
    if (editingId) {
      const res = await slovanPricingApi.update(Number(editingId), {
        slovan_type_id: Number(typeId),
        size: sizeId,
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
                  typeLabel: data.typeLabel ?? "",
                  sizeId: data.sizeId,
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
      const res = await slovanPricingApi.create({
        slovan_type_id: Number(typeId),
        size: sizeId,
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
            typeLabel: data.typeLabel ?? "",
            sizeId: data.sizeId,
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
    setTypeId("")
    setSizeId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: SlovanPricingRow) => {
    setTypeId(row.typeId)
    setSizeId(row.sizeId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: SlovanPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await slovanPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير خدمات بعد الطباعة - السلوفان</h2>
        <p className="text-slate-600">إعداد الحد الأدنى وأسعار السلوفان (لامع / مط / قطيفة) حسب المقاس والكمية</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">قيمة الحد الأدنى بالجنيه</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الحد الأدنى بالمقاس (A3,A4...)</Label>
              <Input
                type="text"
                maxLength={4}
                value={minBySize}
                onChange={(e) => setMinBySize(e.target.value)}
                className="rounded-lg border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">الحد الأدنى للمتر</Label>
              <Input
                type="text"
                maxLength={4}
                value={minPerMeter}
                onChange={(e) => setMinPerMeter(e.target.value)}
                className="rounded-lg border-slate-200"
              />
            </div>
            <Button type="button" onClick={handleSaveMinimum} disabled={saving} className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a] h-10">
              {saving ? "جاري الحفظ..." : "حفظ الحد الأدنى"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع <span className="text-red-500">*</span></Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200" disabled={loadingOptions}>
                <option value="">اختر النوع (من أنواع السلوفان)</option>
                {typeOptions.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس <span className="text-red-500">*</span></Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200" disabled={loadingOptions}>
                <option value="">اختر المقاس (من مقاسات السلوفان)</option>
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
            title="سجل تسعير السلوفان"
            tableId="slovan-pricing-table"
            columns={[
              { header: "النوع", accessor: "typeLabel" },
              { header: "المقاس", accessor: "sizeLabel" },
              { header: "من", accessor: "from" },
              { header: "الي", accessor: "to" },
              { header: "السعر", accessor: "price" },
            ]}
            data={displayRows}
            showExport={false}
            showSearch={true}
            onEdit={(row) => handleEdit(row as SlovanPricingRow)}
            onDelete={(row) => handleDelete(row as SlovanPricingRow)}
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
