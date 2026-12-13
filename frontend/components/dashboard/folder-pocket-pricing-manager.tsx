"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { folderPocketPricingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const POCKET_COUNTS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
]

export interface FolderPocketPricingRow {
  id: string
  pocketCountId: string
  pocketCountLabel: string
  from: string
  to: string
  price: string
}

export function FolderPocketPricingManager() {
  const [pocketCountId, setPocketCountId] = useState("1")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [price, setPrice] = useState("")

  const [rows, setRows] = useState<FolderPocketPricingRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingRow, setDeletingRow] = useState<FolderPocketPricingRow | null>(null)
  const [loadingRows, setLoadingRows] = useState(true)

  const pocketCountLabel = POCKET_COUNTS.find((p) => p.value === pocketCountId)?.label ?? ""

  useEffect(() => {
    let cancelled = false
    setLoadingRows(true)
    folderPocketPricingApi.getAll().then((res) => {
      if (cancelled) return
      setLoadingRows(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list = (res.data as { id: string; pocketCountId?: string; pocketCountLabel?: string; from: string; to: string; price: string }[]).map((item) => ({
          id: String(item.id),
          pocketCountId: item.pocketCountId ?? item.pocketCountLabel ?? "1",
          pocketCountLabel: item.pocketCountLabel ?? item.pocketCountId ?? "1",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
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
    if (!from.trim() || !to.trim() || !price.trim()) {
      ;(window as any).showToast?.("العدد من وإلي والسعر مطلوبة", "error")
      return
    }
    if (editingId) {
      const res = await folderPocketPricingApi.update(Number(editingId), { pocket_count: Number(pocketCountId), from: Number(from.trim()), to: Number(to.trim()), price: Number(price.trim()) })
      if (res.success && res.data) {
        const d = res.data as { id: string; pocketCountId?: string; pocketCountLabel?: string; from: string; to: string; price: string }
        setRows((prev) => prev.map((r) => (r.id === editingId ? { id: String(d.id), pocketCountId, pocketCountLabel, from: d.from ?? from.trim(), to: d.to ?? to.trim(), price: d.price ?? price.trim() } : r)))
        ;(window as any).showToast?.("تم التعديل", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await folderPocketPricingApi.create({ pocket_count: Number(pocketCountId), from: Number(from.trim()), to: Number(to.trim()), price: Number(price.trim()) })
      if (res.success && res.data) {
        const d = res.data as { id: string; pocketCountId?: string; pocketCountLabel?: string; from: string; to: string; price: string }
        setRows((prev) => [{ id: String(d.id), pocketCountId, pocketCountLabel, from: d.from ?? from.trim(), to: d.to ?? to.trim(), price: d.price ?? price.trim() }, ...prev])
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
    setFrom("")
    setTo("")
    setPrice("")
    setEditingId(null)
  }

  const handleEdit = (row: FolderPocketPricingRow) => {
    setPocketCountId(row.pocketCountId)
    setFrom(row.from)
    setTo(row.to)
    setPrice(row.price)
    setEditingId(row.id)
  }

  const handleDelete = (row: FolderPocketPricingRow) => setDeletingRow(row)
  const confirmDelete = async () => {
    if (!deletingRow) return
    const res = await folderPocketPricingApi.delete(Number(deletingRow.id))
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
        <h2 className="text-2xl font-bold text-slate-900 mb-1">جيب الفولدر</h2>
        <p className="text-slate-600">تسعير جيب الفولدر حسب عدد الجيوب والكمية</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">تسعير جيب الفولدر</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-700">عدد الجيوب *</Label>
              <Select value={pocketCountId} onChange={(e) => setPocketCountId(e.target.value)} className="rounded-lg border-slate-200">
                {POCKET_COUNTS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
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

      <div className="border-t border-slate-200 pt-6">
        {loadingRows ? (
          <SectionLoader variant="compact" className="py-8" />
        ) : (
        <AdvancedDataTable
          title="سجل تسعير جيب الفولدر"
          tableId="folder-pocket-pricing-table"
          columns={[
            { header: "عدد الجيوب", accessor: "pocketCountLabel" },
            { header: "الكمية من", accessor: "from" },
            { header: "إلي", accessor: "to" },
            { header: "السعر", accessor: "price" },
          ]}
          data={rows}
          showExport={false}
          showSearch={true}
          onEdit={(row) => handleEdit(row as FolderPocketPricingRow)}
          onDelete={(row) => handleDelete(row as FolderPocketPricingRow)}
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
