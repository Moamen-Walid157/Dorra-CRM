"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { standsMachinesPricingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const ROLLUP_TYPES = [
  { value: "1", label: "رول اب" },
  { value: "2", label: "بوب اب" },
  { value: "3", label: "اكس بانر" },
]

const STAND_SIZES = [
  { value: "26", label: "عرض 150 ارتفاع 200" },
  { value: "27", label: "عرض 200 ارتفاع 200سم" },
]

export interface StandsMachinesPricingRow {
  id: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  price: string
  installPrice: string
  total: string
}

export function StandsMachinesPricingManager() {
  const [typeId, setTypeId] = useState("1")
  const [sizeId, setSizeId] = useState("")
  const [price, setPrice] = useState("")
  const [installPrice, setInstallPrice] = useState("")

  const [rows, setRows] = useState<StandsMachinesPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<StandsMachinesPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  const typeLabel = ROLLUP_TYPES.find((t) => t.value === typeId)?.label ?? ""
  const sizeLabel = STAND_SIZES.find((s) => s.value === sizeId)?.label ?? ""

  useEffect(() => {
    let cancelled = false
    setLoadingRows(true)
    standsMachinesPricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list = (res.data as { id: string; typeId?: string; typeLabel?: string; sizeId?: string; sizeLabel?: string; price: string; installPrice?: string; total?: string }[]).map((item) => ({
          id: String(item.id),
          typeId: item.typeId ?? "1",
          typeLabel: item.typeLabel ?? "",
          sizeId: item.sizeId ?? "",
          sizeLabel: item.sizeLabel ?? item.sizeId ?? "",
          price: item.price ?? "",
          installPrice: item.installPrice ?? "0",
          total: item.total ?? "",
        }))
        setRows(list)
      } else {
        setRows([])
      }
    }).catch(() => {
      if (!cancelled) setLoadingRows(false)
      setRows([])
    })
    return () => { cancelled = true }
  }, [])

  const handleAdd = async () => {
    if (!sizeId || !price.trim() || !installPrice.trim()) {
      ;(window as any).showToast?.("المقاس والسعر والتركيب مطلوبة", "error")
      return
    }
    const p = price.trim()
    const install = installPrice.trim()
    const total = String(Number(p) + Number(install))
    const payload = { type_id: typeId, size: sizeId, price: Number(p), install_price: Number(install), total: Number(total) }
    if (editingId) {
      const res = await standsMachinesPricingApi.update(Number(editingId), payload)
      if (res.success && res.data) {
        const d = res.data as unknown as StandsMachinesPricingRow
        setRows((prev) => prev.map((r) => (r.id === editingId ? { ...d, id: String(d.id) } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await standsMachinesPricingApi.create(payload)
      if (res.success && res.data) {
        const d = res.data as unknown as StandsMachinesPricingRow
        setRows((prev) => [{ ...d, id: String(d.id) }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setSizeId("")
    setPrice("")
    setInstallPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: StandsMachinesPricingRow) => {
    setTypeId(row.typeId)
    setSizeId(row.sizeId)
    setPrice(row.price)
    setInstallPrice(row.installPrice)
    setEditingId(row.id)
  }

  const handleDelete = (row: StandsMachinesPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await standsMachinesPricingApi.delete(Number(deletingRow.id))
    if (res.success) {
      setRows((prev) => prev.filter((r) => r.id !== deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">ماكينات الاستاندات</h2>
        <p className="text-slate-600">تسعير ماكينات الاستاندات (رول اب، بوب اب، اكس بانر)</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير الماكينات</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">النوع</Label>
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="rounded-lg border-slate-200">
                {ROLLUP_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">المقاس *</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)} className="rounded-lg border-slate-200">
                <option value="">اختر</option>
                {STAND_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">السعر *</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">التركيب *</Label>
              <Input value={installPrice} onChange={(e) => setInstallPrice(e.target.value)} maxLength={7} className="rounded-lg border-slate-200" />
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
          title="سجل تسعير ماكينات الاستاندات"
          tableId="stands-machines-pricing-table"
          columns={[
            { header: "النوع", accessor: "typeLabel" },
            { header: "المقاس", accessor: "sizeLabel" },
            { header: "السعر", accessor: "price" },
            { header: "التركيب", accessor: "installPrice" },
            { header: "الاجمالي", accessor: "total" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
          onEdit={(row) => handleEdit(row as StandsMachinesPricingRow)}
          onDelete={(row) => handleDelete(row as StandsMachinesPricingRow)}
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
