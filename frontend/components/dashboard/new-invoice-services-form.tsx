"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Plus, Upload } from "lucide-react"

interface NewInvoiceServicesFormProps {
  serviceType: "services" | "binding" | "slovan"
  clientId: number
}

// Placeholder options - can be loaded from API later
const SERVICE_GROUPS = [
  { value: "", label: "اختر المجموعة" },
  { value: "1", label: "مجموعة 1" },
  { value: "2", label: "مجموعة 2" },
]

const SERVICE_OPTIONS: Record<string, { value: string; label: string }[]> = {
  services: [
    { value: "", label: "اختر الخدمة" },
    { value: "1", label: "خدمة 1" },
    { value: "2", label: "خدمة 2" },
  ],
  binding: [
    { value: "", label: "اختر التجليد" },
    { value: "1", label: "سوفت كافر" },
    { value: "2", label: "هارد كافر" },
    { value: "3", label: "تكعيب" },
  ],
  slovan: [
    { value: "", label: "اختر السلوفان" },
    { value: "1", label: "سلوفان مط" },
    { value: "2", label: "سلوفان لامع" },
    { value: "3", label: "قطيفة" },
  ],
}

export function NewInvoiceServicesForm({ serviceType, clientId }: NewInvoiceServicesFormProps) {
  const [group, setGroup] = useState("")
  const [service, setService] = useState("")
  const [quantity, setQuantity] = useState("")
  const [fileLabel, setFileLabel] = useState("")
  const [notes, setNotes] = useState("")

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) setFileLabel(file.name)
  }

  const handleAddService = () => {
    if ((window as any).showToast) {
      ;(window as any).showToast("تمت إضافة الخدمة (واجهة تجريبية)", "success")
    }
  }

  const options = SERVICE_OPTIONS[serviceType] || SERVICE_OPTIONS.services

  return (
    <Card className="border border-slate-200 bg-white">
      <CardContent className="p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label>المجموعة</Label>
            <Select value={group} onChange={(e) => setGroup(e.target.value)} className="bg-white border-slate-200">
              {SERVICE_GROUPS.map((o) => (
                <option key={o.value || "empty"} value={o.value}>{o.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>الخدمة</Label>
            <Select value={service} onChange={(e) => setService(e.target.value)} className="bg-white border-slate-200">
              {options.map((o) => (
                <option key={o.value || "empty"} value={o.value}>{o.label}</option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-2 space-y-2">
            <Label>الكمية</Label>
            <Input
              type="text"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              maxLength={7}
              className="bg-white border-slate-200"
            />
          </div>
          <div className="sm:col-span-8 space-y-2">
            <Label>حمل الملف</Label>
            <div className="flex items-center gap-2">
              <label className="flex-1 flex items-center gap-2 px-4 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer text-sm text-slate-600">
                <Upload className="h-4 w-4" />
                <span className="truncate">{fileLabel || "اختر ملف"}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                />
              </label>
            </div>
          </div>
          <div className="sm:col-span-2">
            <Button type="button" onClick={handleAddService} className="w-full bg-slate-900 hover:bg-slate-800 text-white gap-2">
              <Plus className="h-4 w-4" />
              إضافة
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label>ملاحظات</Label>
          <Input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات"
            maxLength={250}
            className="bg-white border-slate-200"
          />
        </div>
      </CardContent>
    </Card>
  )
}
