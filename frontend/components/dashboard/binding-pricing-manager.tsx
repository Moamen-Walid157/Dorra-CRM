"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { bindingPricingApi, materialSizeSettingApi } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

const BINDING_GROUPS = [
  { value: "1", label: "سوفت كافر" },
  { value: "2", label: "هارد كافر" },
  { value: "3", label: "تجليد جلد" },
  { value: "4", label: "دبوس" },
  { value: "5", label: "تكعيب" },
  { value: "6", label: "غلاف ابيض سادة" },
]

const BINDING_TYPES_BY_GROUP: Record<string, { value: string; label: string }[]> = {
  "1": [{ value: "1", label: "سوفت كافر" }],
  "2": [{ value: "2", label: "هارد كافر" }],
  "3": [{ value: "3", label: "تجليد جلد" }],
  "4": [{ value: "4", label: "دبوس" }],
  "5": [{ value: "5", label: "تكعيب" }],
  "6": [{ value: "6", label: "غلاف ابيض سادة" }],
}

export interface BindingPricingRow {
  id: string
  groupId: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

export function BindingPricingManager() {
  const { sizes: materialSizes } = useMaterialSizes()
  const [enabledSizeIds, setEnabledSizeIds] = useState<string[]>([])
  const [groupId, setGroupId] = useState("")
  const [typeId, setTypeId] = useState("")
  const [sizeId, setSizeId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const [rows, setRows] = useState<BindingPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<BindingPricingRow | null>(null)

  const [loadingRows, setLoadingRows] = useState(true)
  const [saving, setSaving] = useState(false)

  const sizeOptions = materialSizes
    .filter((s) => enabledSizeIds.includes(s.id))
    .map((s) => ({ value: s.id, label: s.label }))

  useEffect(() => {
    let cancelled = false
    materialSizeSettingApi.get("binding_sizes").then((res) => {
      if (cancelled || !res.success || !res.data) return
      const ids = (res.data.enabled_size_ids ?? []).map(String)
      setEnabledSizeIds(ids)
    })
    return () => { cancelled = true }
  }, [])

  const typeOptions = groupId ? (BINDING_TYPES_BY_GROUP[groupId] ?? []) : []
  const typeLabel = typeOptions.find((t) => t.value === typeId)?.label ?? typeId ? "—" : ""
  const sizeLabel = sizeOptions.find((s) => s.value === sizeId)?.label ?? ""

  const loadRows = () => {
    setLoadingRows(true)
    bindingPricingApi.getAll().then((res) => {
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setRows(
          res.data.map((item) => ({
            id: item.id,
            groupId: item.groupId ?? item.typeId,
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
    loadRows()
  }, [])

  const handleGroupChange = (v: string) => {
    setGroupId(v)
    setTypeId("")
    if (v && BINDING_TYPES_BY_GROUP[v]?.length) {
      setTypeId(BINDING_TYPES_BY_GROUP[v][0].value)
    }
  }

  const handleAdd = async () => {
    if (!groupId || !typeId || !sizeId || !from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("المجموعة والنوع والمقاس والكمية والسعر مطلوبة", "error")
      return
    }
    setSaving(true)
    const payload = {
      binding_type: typeId,
      size_id: sizeId,
      quantity_from: from.trim(),
      quantity_to: to.trim(),
      price: price.trim(),
    }
    if (editingId) {
      const res = await bindingPricingApi.update(Number(editingId), payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) =>
          prev.map((r) =>
            r.id === editingId
              ? {
                  id: data.id,
                  groupId: data.groupId ?? data.typeId,
                  typeId: data.typeId,
                  typeLabel: data.typeLabel ?? "",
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
      const res = await bindingPricingApi.create(payload)
      setSaving(false)
      if (res.success && res.data) {
        const data = res.data
        setRows((prev) => [
          {
            id: data.id,
            groupId: data.groupId ?? data.typeId,
            typeId: data.typeId,
            typeLabel: data.typeLabel ?? "",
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
    setGroupId("")
    setTypeId("")
    setSizeId("")
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: BindingPricingRow) => {
    setGroupId(row.groupId)
    setTypeId(row.typeId)
    setSizeId(row.sizeId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: BindingPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await bindingPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">تسعير التجليد</h2>
        <p className="text-slate-600">تسعير أنواع التجليد (سوفت كافر، هارد كافر، تكعيب، ...) حسب المقاس والكمية</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">بيانات التسعير</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المجموعة <span className="text-red-500">*</span></Label>
              <Select value={groupId} onChange={(e) => handleGroupChange(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر المجموعة</option>
                {BINDING_GROUPS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع <span className="text-red-500">*</span></Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر النوع</option>
                {typeOptions.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">مقاس الطباعة <span className="text-red-500">*</span></Label>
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
            title="سجل تسعير التجليد"
            tableId="binding-pricing-table"
            columns={[
              { header: "النوع", accessor: "typeLabel" },
              { header: "مقاس الطباعة", accessor: "sizeLabel" },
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
            onEdit={(row) => handleEdit(row as BindingPricingRow)}
            onDelete={(row) => handleDelete(row as BindingPricingRow)}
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
