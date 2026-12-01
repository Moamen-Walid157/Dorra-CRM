"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { AdvancedDataTable } from "./advanced-data-table"
import { DeleteDialog } from "./delete-dialog"
import { machineApi, type Machine, type MachineStepType } from "@/lib/api"
import { Plus } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const STEP_TYPE_OPTIONS: MachineStepType[] = ["طباعة", "سلوفان", "ريجة", "تغليف", "تعليف", "تجليد" , "اخرى"]

const STEP_TYPE_COLORS: Record<MachineStepType, string> = {
  طباعة:  '#3B82F6',
  سلوفان: '#EC4899',
  ريجة:   '#8B5CF6',
  تغليف:  '#F59E0B',
  تعليف:  '#F59E0B',
  تجليد:  '#10B981',
  اخرى:  '#10B981',
}

interface FormData {
  name: string
  color: string
  description: string
  step_type: MachineStepType
  slot_count: string
  price: string
}

export function MachinesManager() {
  const [machines, setMachines] = useState<Machine[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null)
  const [deletingMachine, setDeletingMachine] = useState<Machine | null>(null)
  const [formData, setFormData] = useState<FormData>({
    name: "",
    color: "#6366f1",
    description: "",
    step_type: "طباعة",
    slot_count: "25",
    price: "0",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadMachines = async () => {
    setIsLoading(true)
    try {
      const res = await machineApi.getAll()
      if (res.success && res.data) setMachines(res.data)
    } catch {
      if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء تحميل البيانات", "error")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { loadMachines() }, [])

  const handleAdd = () => {
    setEditingMachine(null)
    setFormData({ name: "", color: "#6366f1", description: "", step_type: "طباعة", slot_count: "25", price: "0" })
    setIsDialogOpen(true)
  }

  const handleEdit = (machine: Machine) => {
    setEditingMachine(machine)
    const st = machine.step_type
    const p = machine.price != null && machine.price !== "" ? Number(machine.price) : 0
    setFormData({
      name:        machine.name,
      color:       machine.color ?? "#6366f1",
      description: machine.description ?? "",
      step_type:   st && STEP_TYPE_OPTIONS.includes(st as MachineStepType) ? (st as MachineStepType) : "طباعة",
      slot_count:  "25",
      price:       Number.isFinite(p) ? String(p) : "0",
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      if ((window as any).showToast) (window as any).showToast("يرجى إدخال اسم الماكينة", "error")
      return
    }
    const priceNum = parseFloat(formData.price)
    if (formData.price.trim() !== "" && (Number.isNaN(priceNum) || priceNum < 0)) {
      if ((window as any).showToast) (window as any).showToast("يرجى إدخال سعر صحيح (صفر أو أكثر)", "error")
      return
    }
    const priceToSend = Number.isNaN(priceNum) ? 0 : priceNum
    setIsSubmitting(true)
    try {
      if (editingMachine) {
        const res = await machineApi.update(editingMachine.id, {
          name:        formData.name.trim(),
          color:       formData.color,
          description: formData.description.trim() || null,
          step_type:   formData.step_type,
          price:       priceToSend,
        } as Partial<Machine>)
        if (res.success) {
          if ((window as any).showToast) (window as any).showToast("تم التحديث بنجاح", "success")
          setIsDialogOpen(false)
          await loadMachines()
        } else {
          if ((window as any).showToast) (window as any).showToast(res.message || "فشل التحديث", "error")
        }
      } else {
        const count = parseInt(formData.slot_count) || 25
        const res = await machineApi.create({
          name:        formData.name.trim(),
          color:       formData.color,
          description: formData.description.trim() || undefined,
          step_type:   formData.step_type,
          slot_count:  count,
          price:       priceToSend,
        })
        if (res.success) {
          if ((window as any).showToast) (window as any).showToast("تم إضافة الماكينة بنجاح", "success")
          setIsDialogOpen(false)
          await loadMachines()
        } else {
          if ((window as any).showToast) (window as any).showToast(res.message || "فشل الإضافة", "error")
        }
      }
    } catch {
      if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء الحفظ", "error")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingMachine) return
    try {
      const res = await machineApi.delete(deletingMachine.id)
      if (res.success) {
        if ((window as any).showToast) (window as any).showToast("تم الحذف بنجاح", "success")
        setDeletingMachine(null)
        await loadMachines()
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message || "فشل الحذف", "error")
      }
    } catch {
      if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء الحذف", "error")
    }
  }

  const tableData = machines.map((m) => {
    const pr = m.price != null && m.price !== "" ? Number(m.price) : 0
    return {
      id:          m.id,
      name:        m.name,
      code:        m.code,
      step_type:   m.step_type ?? "—",
      price:       `${Number.isFinite(pr) ? pr.toFixed(2) : "0.00"} جنيه مصري`,
      is_active:   m.is_active ? "نشطة" : "موقوفة",
      _original:   m,
    }
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-foreground">الماكينات</h2>
        <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">الماكينات</h2>
        <Button onClick={handleAdd} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 ml-2" />
          إضافة ماكينة
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <AdvancedDataTable
            title=""
            tableId="machines-manager-table"
            columns={[
              { header: "الاسم",   accessor: "name" },
              { header: "الكود",   accessor: "code" },
              { header: "النوع",   accessor: "step_type" },
              { header: "السعر (لكل كلكة)", accessor: "price" },
              { header: "الحالة",  accessor: "is_active" },
            ]}
            data={tableData}
            onEdit={(row) => handleEdit(row._original)}
            onDelete={(row) => setDeletingMachine(row._original)}
          />
        </CardContent>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-background border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {editingMachine ? "تعديل الماكينة" : "إضافة ماكينة جديدة"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {editingMachine ? "قم بتعديل البيانات أدناه" : "أدخل البيانات المطلوبة"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="m-name" className="text-foreground">
                اسم الماكينة <span className="text-red-500">*</span>
              </Label>
              <Input
                id="m-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="مثال: HP LaserJet"
                className="bg-background border-border text-foreground"
              />
            </div>

            {/* Step type */}
            <div className="space-y-2">
              <Label htmlFor="m-step-type" className="text-foreground">
                النوع <span className="text-red-500">*</span>
              </Label>
              <Select
                id="m-step-type"
                value={formData.step_type}
                onChange={(e) => setFormData({ ...formData, step_type: e.target.value as MachineStepType })}
                className="bg-background border-border text-foreground"
              >
                {STEP_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </Select>
              {/* Color pill preview */}
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ background: STEP_TYPE_COLORS[formData.step_type] }}
                />
                <span className="text-xs text-slate-500">{formData.step_type}</span>
              </div>
            </div>

            {/* Price */}
            <div className="space-y-2">
              <Label htmlFor="m-price" className="text-foreground">
                السعر (لكل كلكة) <span className="text-red-500">*</span>
              </Label>
              <Input
                id="m-price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="0.00"
                className="bg-background border-border text-foreground"
              />
            </div>

            {/* Color */}
            <div className="space-y-2">
              <Label htmlFor="m-color" className="text-foreground">اللون</Label>
              <div className="flex items-center gap-3">
                <input
                  id="m-color"
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="h-10 w-16 cursor-pointer rounded border border-border bg-background p-1"
                />
                <span className="text-sm text-muted-foreground">{formData.color}</span>
              </div>
            </div>

            {/* Slot count — only on create */}
            {!editingMachine && (
              <div className="space-y-2">
                <Label htmlFor="m-slots" className="text-foreground">عدد الخانات</Label>
                <Input
                  id="m-slots"
                  type="number"
                  min={5}
                  max={500}
                  value={formData.slot_count}
                  onChange={(e) => setFormData({ ...formData, slot_count: e.target.value })}
                  placeholder="25"
                  className="bg-background border-border text-foreground"
                />
              </div>
            )}

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="m-desc" className="text-foreground">وصف (اختياري)</Label>
              <Input
                id="m-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="وصف مختصر"
                className="bg-background border-border text-foreground"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isSubmitting}>
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !formData.name.trim()}
              className="bg-primary text-primary-foreground"
            >
              {isSubmitting ? "جاري الحفظ..." : editingMachine ? "حفظ التغييرات" : "إضافة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      {deletingMachine && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingMachine(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description={`هل أنت متأكد من حذف الماكينة "${deletingMachine.name}"؟`}
        />
      )}
    </div>
  )
}
