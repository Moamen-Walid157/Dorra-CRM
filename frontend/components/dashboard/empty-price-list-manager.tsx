"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { priceListApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const SIZES = [
  { value: "1033", label: "B5" },
  { value: "1034", label: "B4" },
  { value: "2033", label: "1/3" },
  { value: "2034", label: "b5 صغير" },
  { value: "2036", label: "a6" },
  { value: "1", label: "A4" },
  { value: "2", label: "A3" },
  { value: "9", label: "بالمتر" },
  { value: "10", label: "ربع فرخ 48x33" },
  { value: "32", label: "44×33" },
  { value: "35", label: "A5 " },
  { value: "2035", label: "a5 صغير" },
]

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

const SCAN_COLORS = [
  { value: "1", label: "ابيض واسود" },
  { value: "2", label: "الوان" },
]

const SLOVAN_SIZES = [
  { value: "1", label: "A4" },
  { value: "2", label: "A3" },
  { value: "10", label: "ربع فرخ 48x33" },
  { value: "32", label: "44×33" },
]

const SLOVAN_TYPES = [
  { value: "2", label: "سلوفان لامع" },
  { value: "1", label: "سلوفان مط" },
  { value: "3", label: "قطيفة" },
]

const CARD_PRODUCTS = [
  { value: "1", label: "كارت شخصي" },
  { value: "2", label: "كارت ID" },
]

const CARD_MATERIALS = [
  { value: "11", label: "كوشية 350 جرام" },
  { value: "12", label: "كوشية 300 جرام" },
  { value: "21", label: "برستول كوشيه" },
  { value: "1022", label: "عبد الرحمن 200" },
  { value: "1023", label: "عبد الرحمن 250" },
  { value: "1024", label: "عبد الرحمن 300" },
  { value: "2024", label: "عبدالرحمن 350" },
]

const PRINT_FACES = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

const FOLDER_MATERIALS = CARD_MATERIALS
const FOLDER_SIZES = [{ value: "10", label: "ربع فرخ 48x33" }]
const FOLDER_TYPES = [
  { value: "1", label: "ثنائي الانثنائات" },
  { value: "2", label: "ثلاثي الانثنائات" },
]

const SERVICE_GROUPS = [
  { value: "28", label: "طباعة ID" },
  { value: "30", label: "قص" },
  { value: "32", label: "ريجة " },
  { value: "35", label: "اوفست " },
  { value: "36", label: "فرق حساب" },
  { value: "37", label: "شبلونة دهبي " },
  { value: "39", label: "تغليف حراري" },
  { value: "40", label: "تصميم" },
  { value: "41", label: "تكعيب" },
  { value: "43", label: "علب كروت فاضية" },
  { value: "44", label: "خامة بدون طباعة " },
  { value: "45", label: "جيب فولدر" },
  { value: "46", label: "خدمة مقدمة للعميل" },
  { value: "47", label: "فلاير a4" },
  { value: "48", label: "برشور a4 " },
  { value: "49", label: "رول اب" },
  { value: "50", label: "خدمة شحن" },
  { value: "51", label: "البوم" },
  { value: "52", label: "رترو" },
  { value: "53", label: "كلاسيك" },
  { value: "55", label: "فريم " },
  { value: "56", label: "العيسوي هارد كفر" },
  { value: "63", label: "بلاطة" },
  { value: "65", label: "تعبئة" },
  { value: "66", label: "طباعة خارجية" },
  { value: "75", label: "90 جرام" },
  { value: "76", label: "ضريبة" },
]

const BINDING_GROUPS = [
  { value: "1", label: "سوفت كافر" },
  { value: "2", label: "هارد كافر" },
  { value: "3", label: "تجليد جلد" },
  { value: "4", label: "دبوس" },
  { value: "5", label: "تكعيب" },
  { value: "6", label: "غلاف ابيض سادة" },
]

const BINDING_SIZES = [
  { value: "32", label: "44×33" },
  { value: "2", label: "A3" },
  { value: "1", label: "A4" },
  { value: "35", label: "A5 " },
  { value: "1034", label: "B4" },
  { value: "1033", label: "B5" },
  { value: "10", label: "ربع فرخ 48x33" },
]

const READY_GROUPS = [{ value: "27", label: "نوت بوك" }]

const TABLE_HEADER_CLASS = "bg-[#3639A6] text-white font-bold px-3 py-2 text-right text-sm"
const TABLE_CELL_CLASS = "px-3 py-2 border-b border-slate-200 text-slate-800 text-sm"

interface EmptyPriceListManagerProps {
  priceListId?: number | null
  onClearEdit?: () => void
}

export function EmptyPriceListManager({ priceListId: propPriceListId }: EmptyPriceListManagerProps) {
  const [currentListId, setCurrentListId] = useState<number | null>(propPriceListId ?? null)
  const [priceListTitle, setPriceListTitle] = useState("")
  const [titleError, setTitleError] = useState("")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  // Print
  const [printRows, setPrintRows] = useState<{ id: string; measure: string; color: string; from: string; to: string; price: string }[]>([])
  const [printForm, setPrintForm] = useState({ sizeId: "1", colorId: "1", from: "", to: "", price: "" })

  // Copy
  const [copyRows, setCopyRows] = useState<{ id: string; measure: string; color: string; from: string; to: string; price: string }[]>([])
  const [copyForm, setCopyForm] = useState({ sizeId: "1", colorId: "1", from: "", to: "", price: "" })

  // Scan
  const [scanRows, setScanRows] = useState<{ id: string; measure: string; from: string; to: string; price: string; color: string }[]>([])
  const [scanForm, setScanForm] = useState({ sizeId: "9", from: "", to: "", price: "", colorId: "1" })

  // Slovan
  const [slovanRows, setSlovanRows] = useState<{ id: string; measure: string; type: string; from: string; to: string; price: string }[]>([])
  const [slovanForm, setSlovanForm] = useState({ sizeId: "1", typeId: "2", from: "", to: "", price: "" })

  // Cards
  const [cardRows, setCardRows] = useState<{ id: string; product: string; material: string; faces: string; from: string; to: string; price: string; slovanPrice: string; slovanType: string; normalCut: string; angleCut: string }[]>([])
  const [cardForm, setCardForm] = useState({ productId: "1", materialId: "11", facesId: "1", from: "", to: "", price: "", slovan: "", slovanTypeId: "2", normalCut: "", angleCut: "" })

  // Folder
  const [folderRows, setFolderRows] = useState<{ id: string; material: string; measure: string; application: string; faces: string; from: string; to: string; price: string; slovanPrice: string; slovanType: string; foldingPrice: string }[]>([])
  const [folderForm, setFolderForm] = useState({ materialId: "11", sizeId: "10", typeId: "1", facesId: "1", from: "", to: "", price: "", slovan: "", slovanTypeId: "2", foldingPrice: "" })

  // Services
  const [serviceRows, setServiceRows] = useState<{ id: string; group: string; service: string; from: string; to: string; price: string }[]>([])
  const [serviceForm, setServiceForm] = useState({ groupId: "28", serviceId: "1018", from: "", to: "", price: "" })

  // Binding
  const [bindingRows, setBindingRows] = useState<{ id: string; group: string; type: string; size: string; from: string; to: string; price: string }[]>([])
  const [bindingForm, setBindingForm] = useState({ groupId: "1", typeId: "1", sizeId: "1", from: "", to: "", price: "" })

  // Ready-made
  const [readyRows, setReadyRows] = useState<{ id: string; group: string; product: string; from: string; to: string; price: string }[]>([])
  const [readyForm, setReadyForm] = useState({ groupId: "27", productId: "", from: "", to: "", price: "" })

  const addPrint = () => {
    if (!printForm.from.trim() || !printForm.to.trim() || !printForm.price.trim()) {
      ;(window as any).showToast?.("مطلوب", "error")
      return
    }
    const measure = SIZES.find((s) => s.value === printForm.sizeId)?.label ?? ""
    const color = COLORS.find((c) => c.value === printForm.colorId)?.label ?? ""
    setPrintRows((prev) => [...prev, { id: String(Date.now()), measure, color, from: printForm.from, to: printForm.to, price: printForm.price }])
    setPrintForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addCopy = () => {
    if (!copyForm.from.trim() || !copyForm.to.trim() || !copyForm.price.trim()) return
    const measure = SIZES.find((s) => s.value === copyForm.sizeId)?.label ?? ""
    const color = COLORS.find((c) => c.value === copyForm.colorId)?.label ?? ""
    setCopyRows((prev) => [...prev, { id: String(Date.now()), measure, color, from: copyForm.from, to: copyForm.to, price: copyForm.price }])
    setCopyForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addScan = () => {
    if (!scanForm.from.trim() || !scanForm.to.trim() || !scanForm.price.trim()) return
    const measure = SIZES.find((s) => s.value === scanForm.sizeId)?.label ?? "بالمتر"
    const color = SCAN_COLORS.find((c) => c.value === scanForm.colorId)?.label ?? ""
    setScanRows((prev) => [...prev, { id: String(Date.now()), measure, from: scanForm.from, to: scanForm.to, price: scanForm.price, color }])
    setScanForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addSlovan = () => {
    if (!slovanForm.from.trim() || !slovanForm.to.trim() || !slovanForm.price.trim()) return
    const measure = SLOVAN_SIZES.find((s) => s.value === slovanForm.sizeId)?.label ?? ""
    const type = SLOVAN_TYPES.find((t) => t.value === slovanForm.typeId)?.label ?? ""
    setSlovanRows((prev) => [...prev, { id: String(Date.now()), measure, type, from: slovanForm.from, to: slovanForm.to, price: slovanForm.price }])
    setSlovanForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addCard = () => {
    if (!cardForm.from.trim() || !cardForm.to.trim() || !cardForm.price.trim()) return
    const product = CARD_PRODUCTS.find((p) => p.value === cardForm.productId)?.label ?? ""
    const material = CARD_MATERIALS.find((m) => m.value === cardForm.materialId)?.label ?? ""
    const faces = PRINT_FACES.find((f) => f.value === cardForm.facesId)?.label ?? ""
    const slovanType = SLOVAN_TYPES.find((t) => t.value === cardForm.slovanTypeId)?.label ?? ""
    setCardRows((prev) => [...prev, { id: String(Date.now()), product, material, faces, from: cardForm.from, to: cardForm.to, price: cardForm.price, slovanPrice: cardForm.slovan, slovanType, normalCut: cardForm.normalCut, angleCut: cardForm.angleCut }])
    setCardForm((p) => ({ ...p, from: "", to: "", price: "", slovan: "", normalCut: "", angleCut: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addFolder = () => {
    if (!folderForm.from.trim() || !folderForm.to.trim() || !folderForm.price.trim()) return
    const material = FOLDER_MATERIALS.find((m) => m.value === folderForm.materialId)?.label ?? ""
    const measure = FOLDER_SIZES.find((s) => s.value === folderForm.sizeId)?.label ?? ""
    const application = FOLDER_TYPES.find((t) => t.value === folderForm.typeId)?.label ?? ""
    const faces = PRINT_FACES.find((f) => f.value === folderForm.facesId)?.label ?? ""
    const slovanType = SLOVAN_TYPES.find((t) => t.value === folderForm.slovanTypeId)?.label ?? ""
    setFolderRows((prev) => [...prev, { id: String(Date.now()), material, measure, application, faces, from: folderForm.from, to: folderForm.to, price: folderForm.price, slovanPrice: folderForm.slovan, slovanType, foldingPrice: folderForm.foldingPrice }])
    setFolderForm((p) => ({ ...p, from: "", to: "", price: "", slovan: "", foldingPrice: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addService = () => {
    if (!serviceForm.from.trim() || !serviceForm.to.trim() || !serviceForm.price.trim()) return
    const group = SERVICE_GROUPS.find((g) => g.value === serviceForm.groupId)?.label ?? ""
    setServiceRows((prev) => [...prev, { id: String(Date.now()), group, service: "خدمة", from: serviceForm.from, to: serviceForm.to, price: serviceForm.price }])
    setServiceForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addBinding = () => {
    if (!bindingForm.from.trim() || !bindingForm.to.trim() || !bindingForm.price.trim()) return
    const group = BINDING_GROUPS.find((g) => g.value === bindingForm.groupId)?.label ?? ""
    const type = "سوفت كافر"
    const size = BINDING_SIZES.find((s) => s.value === bindingForm.sizeId)?.label ?? ""
    setBindingRows((prev) => [...prev, { id: String(Date.now()), group, type, size, from: bindingForm.from, to: bindingForm.to, price: bindingForm.price }])
    setBindingForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  const addReady = () => {
    if (!readyForm.from.trim() || !readyForm.to.trim() || !readyForm.price.trim()) return
    const group = READY_GROUPS.find((g) => g.value === readyForm.groupId)?.label ?? ""
    setReadyRows((prev) => [...prev, { id: String(Date.now()), group, product: readyForm.productId || "-", from: readyForm.from, to: readyForm.to, price: readyForm.price }])
    setReadyForm((p) => ({ ...p, from: "", to: "", price: "" }))
    ;(window as any).showToast?.("تمت الإضافة", "success")
  }

  useEffect(() => {
    setCurrentListId(propPriceListId ?? null)
  }, [propPriceListId])

  useEffect(() => {
    if (currentListId == null) return
    setLoading(true)
    Promise.all([priceListApi.get(currentListId), priceListApi.getData(currentListId)]).then(([listRes, dataRes]) => {
      setLoading(false)
      if (listRes.success && listRes.data) setPriceListTitle(listRes.data.title ?? "")
      if (dataRes.success && dataRes.data) {
        const d = dataRes.data as Record<string, unknown[]>
        if (d.print?.length) setPrintRows(d.print as typeof printRows)
        if (d.copy?.length) setCopyRows(d.copy as typeof copyRows)
        if (d.scan?.length) setScanRows(d.scan as typeof scanRows)
        if (d.slovan?.length) setSlovanRows(d.slovan as typeof slovanRows)
        if (d.bcard?.length) setCardRows(d.bcard as typeof cardRows)
        if (d.folder?.length) setFolderRows(d.folder as typeof folderRows)
        if (d.services?.length) setServiceRows(d.services as typeof serviceRows)
        if (d.binding?.length) setBindingRows(d.binding as typeof bindingRows)
        if (d.ready?.length) setReadyRows(d.ready as typeof readyRows)
      }
    }).catch(() => setLoading(false))
  }, [currentListId])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!priceListTitle.trim()) {
      setTitleError("ادخل اسم قائمة الاسعار")
      return
    }
    setTitleError("")
    setSaving(true)
    if (currentListId != null) {
      const res = await priceListApi.update(currentListId, { title: priceListTitle.trim() })
      setSaving(false)
      if (res.success) {
        ;(window as any).showToast?.("تم تحديث الاسم", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await priceListApi.create({ title: priceListTitle.trim(), type: "empty" })
      setSaving(false)
      if (res.success && res.data) {
        const id = typeof res.data.id === "string" ? parseInt(res.data.id, 10) : Number(res.data.id)
        setCurrentListId(id)
        ;(window as any).showToast?.("تمت الإضافة", "success")
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
  }

  const handleSaveAllData = async () => {
    if (currentListId == null) {
      ;(window as any).showToast?.("أضف قائمة أسعار أولاً أو اختر قائمة للتعديل", "info")
      return
    }
    setSaving(true)
    const payload = {
      print: printRows,
      copy: copyRows,
      scan: scanRows,
      slovan: slovanRows,
      bcard: cardRows,
      folder: folderRows,
      services: serviceRows,
      binding: bindingRows,
      ready: readyRows,
    }
    const res = await priceListApi.putAllData(currentListId, payload)
    setSaving(false)
    if (res.success) {
      ;(window as any).showToast?.("تم حفظ بيانات القائمة", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const formRow = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end mb-4"
  const inputClass = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">قوائم الاسعار وتعديل الاسعار</h2>
        <p className="text-slate-600">انشاء قائمة اسعار فارغة</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardContent className="p-6">
          <div className="row mb-4">
            <div className="form-group max-w-md">
              <Label className="block mb-2 font-semibold text-slate-700">اسم قائمة الاسعار</Label>
              {titleError && <span className="text-red-500 text-sm block mb-1">{titleError}</span>}
              <Input
                value={priceListTitle}
                onChange={(e) => { setPriceListTitle(e.target.value); setTitleError("") }}
                maxLength={100}
                className="w-full rounded-lg border-slate-200"
                placeholder="اسم قائمة الاسعار"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="print" className="w-full" dir="rtl">
        <TabsList className="grid w-full grid-cols-4 sm:grid-cols-9 bg-slate-100 rounded-lg p-1 gap-1 h-auto flex-wrap">
          <TabsTrigger value="print" className="text-sm font-bold">الطباعة</TabsTrigger>
          <TabsTrigger value="copy" className="text-sm font-bold">التصوير</TabsTrigger>
          <TabsTrigger value="scan" className="text-sm font-bold">Scan</TabsTrigger>
          <TabsTrigger value="slovan" className="text-sm font-bold">السلوفان</TabsTrigger>
          <TabsTrigger value="cards" className="text-sm font-bold">الكروت شخصية</TabsTrigger>
          <TabsTrigger value="folder" className="text-sm font-bold">الفولدر</TabsTrigger>
          <TabsTrigger value="services" className="text-sm font-bold">الخدمات</TabsTrigger>
          <TabsTrigger value="binding" className="text-sm font-bold">التجليد</TabsTrigger>
          <TabsTrigger value="ready" className="text-sm font-bold">المنتجات الجاهزة</TabsTrigger>
        </TabsList>

        {/* الطباعة */}
        <TabsContent value="print" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div>
                  <Label className="block mb-1 text-sm">المقاس</Label>
                  <select value={printForm.sizeId} onChange={(e) => setPrintForm((p) => ({ ...p, sizeId: e.target.value }))} className={inputClass}>
                    {SIZES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="block mb-1 text-sm">الوان الطباعة</Label>
                  <select value={printForm.colorId} onChange={(e) => setPrintForm((p) => ({ ...p, colorId: e.target.value }))} className={inputClass}>
                    {COLORS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="block mb-1 text-sm">العدد من</Label>
                  <Input value={printForm.from} onChange={(e) => setPrintForm((p) => ({ ...p, from: e.target.value }))} maxLength={5} className={inputClass} />
                </div>
                <div>
                  <Label className="block mb-1 text-sm">إلي</Label>
                  <Input value={printForm.to} onChange={(e) => setPrintForm((p) => ({ ...p, to: e.target.value }))} maxLength={8} className={inputClass} />
                </div>
                <div>
                  <Label className="block mb-1 text-sm">السعر</Label>
                  <Input value={printForm.price} onChange={(e) => setPrintForm((p) => ({ ...p, price: e.target.value }))} maxLength={5} className={inputClass} />
                </div>
                <div>
                  <Button type="button" onClick={addPrint} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button>
                </div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المقاس", "اللون", "الكمية من", "الي", "السعر"]} rows={printRows} onRemove={(id) => setPrintRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* التصوير */}
        <TabsContent value="copy" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">المقاس</Label><select value={copyForm.sizeId} onChange={(e) => setCopyForm((p) => ({ ...p, sizeId: e.target.value }))} className={inputClass}>{SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">الوان الطباعة</Label><select value={copyForm.colorId} onChange={(e) => setCopyForm((p) => ({ ...p, colorId: e.target.value }))} className={inputClass}>{COLORS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={copyForm.from} onChange={(e) => setCopyForm((p) => ({ ...p, from: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={copyForm.to} onChange={(e) => setCopyForm((p) => ({ ...p, to: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={copyForm.price} onChange={(e) => setCopyForm((p) => ({ ...p, price: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Button type="button" onClick={addCopy} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المقاس", "اللون", "الكمية من", "الي", "السعر"]} rows={copyRows} onRemove={(id) => setCopyRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* Scan */}
        <TabsContent value="scan" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">المقاس</Label><select value={scanForm.sizeId} onChange={(e) => setScanForm((p) => ({ ...p, sizeId: e.target.value }))} className={inputClass}><option value="9">بالمتر</option></select></div>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={scanForm.from} onChange={(e) => setScanForm((p) => ({ ...p, from: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={scanForm.to} onChange={(e) => setScanForm((p) => ({ ...p, to: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={scanForm.price} onChange={(e) => setScanForm((p) => ({ ...p, price: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">اللون</Label><select value={scanForm.colorId} onChange={(e) => setScanForm((p) => ({ ...p, colorId: e.target.value }))} className={inputClass}>{SCAN_COLORS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
                <div><Button type="button" onClick={addScan} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المقاس", "العدد من", "الي", "السعر", "اللون"]} rows={scanRows} keys={["measure", "from", "to", "price", "color"]} onRemove={(id) => setScanRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* السلوفان */}
        <TabsContent value="slovan" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">المقاس</Label><select value={slovanForm.sizeId} onChange={(e) => setSlovanForm((p) => ({ ...p, sizeId: e.target.value }))} className={inputClass}>{SLOVAN_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">النوع</Label><select value={slovanForm.typeId} onChange={(e) => setSlovanForm((p) => ({ ...p, typeId: e.target.value }))} className={inputClass}>{SLOVAN_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={slovanForm.from} onChange={(e) => setSlovanForm((p) => ({ ...p, from: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={slovanForm.to} onChange={(e) => setSlovanForm((p) => ({ ...p, to: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={slovanForm.price} onChange={(e) => setSlovanForm((p) => ({ ...p, price: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Button type="button" onClick={addSlovan} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["النوع", "المقاس", "الكمية من", "الي", "السعر"]} rows={slovanRows} onRemove={(id) => setSlovanRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* الكروت شخصية */}
        <TabsContent value="cards" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">المنتج</Label><select value={cardForm.productId} onChange={(e) => setCardForm((p) => ({ ...p, productId: e.target.value }))} className={inputClass}>{CARD_PRODUCTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">الخامة</Label><select value={cardForm.materialId} onChange={(e) => setCardForm((p) => ({ ...p, materialId: e.target.value }))} className={inputClass}>{CARD_MATERIALS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">اوجة الطباعة</Label><select value={cardForm.facesId} onChange={(e) => setCardForm((p) => ({ ...p, facesId: e.target.value }))} className={inputClass}>{PRINT_FACES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={cardForm.from} onChange={(e) => setCardForm((p) => ({ ...p, from: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={cardForm.to} onChange={(e) => setCardForm((p) => ({ ...p, to: e.target.value }))} maxLength={7} className={inputClass} /></div>
              </div>
              <div className={cn(formRow, "mt-2")}>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={cardForm.price} onChange={(e) => setCardForm((p) => ({ ...p, price: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">سعرالسلوفان</Label><Input value={cardForm.slovan} onChange={(e) => setCardForm((p) => ({ ...p, slovan: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">نوع السلوفان</Label><select value={cardForm.slovanTypeId} onChange={(e) => setCardForm((p) => ({ ...p, slovanTypeId: e.target.value }))} className={inputClass}>{SLOVAN_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">قص عادي</Label><Input value={cardForm.normalCut} onChange={(e) => setCardForm((p) => ({ ...p, normalCut: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">قص زاوية</Label><Input value={cardForm.angleCut} onChange={(e) => setCardForm((p) => ({ ...p, angleCut: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Button type="button" onClick={addCard} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المنتج", "الخامة", "اوجة الطباعة", "العدد من", "الي", "السعر", "سعر السلوفان", "نوع السلوفان", "قص عادي", "قص زاوية"]} rows={cardRows} keys={["product", "material", "faces", "from", "to", "price", "slovanPrice", "slovanType", "normalCut", "angleCut"]} onRemove={(id) => setCardRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* الفولدر */}
        <TabsContent value="folder" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">الخامة</Label><select value={folderForm.materialId} onChange={(e) => setFolderForm((p) => ({ ...p, materialId: e.target.value }))} className={inputClass}>{FOLDER_MATERIALS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">المقاس</Label><select value={folderForm.sizeId} onChange={(e) => setFolderForm((p) => ({ ...p, sizeId: e.target.value }))} className={inputClass}>{FOLDER_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">الانثناء</Label><select value={folderForm.typeId} onChange={(e) => setFolderForm((p) => ({ ...p, typeId: e.target.value }))} className={inputClass}>{FOLDER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">اوجة الطباعة</Label><select value={folderForm.facesId} onChange={(e) => setFolderForm((p) => ({ ...p, facesId: e.target.value }))} className={inputClass}>{PRINT_FACES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select></div>
              </div>
              <div className={cn(formRow, "mt-2")}>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={folderForm.from} onChange={(e) => setFolderForm((p) => ({ ...p, from: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={folderForm.to} onChange={(e) => setFolderForm((p) => ({ ...p, to: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={folderForm.price} onChange={(e) => setFolderForm((p) => ({ ...p, price: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">سعر السلوفان</Label><Input value={folderForm.slovan} onChange={(e) => setFolderForm((p) => ({ ...p, slovan: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">نوع السلوفان</Label><select value={folderForm.slovanTypeId} onChange={(e) => setFolderForm((p) => ({ ...p, slovanTypeId: e.target.value }))} className={inputClass}>{SLOVAN_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">سعر الانثناء</Label><Input value={folderForm.foldingPrice} onChange={(e) => setFolderForm((p) => ({ ...p, foldingPrice: e.target.value }))} maxLength={7} className={inputClass} /></div>
                <div><Button type="button" onClick={addFolder} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["الخامة", "المقاس", "التطبيق", "اوجة الطباعة", "العدد من", "الي", "السعر", "سعر السلوفان", "نوع السلوفان", "سعر الانثناء"]} rows={folderRows} keys={["material", "measure", "application", "faces", "from", "to", "price", "slovanPrice", "slovanType", "foldingPrice"]} onRemove={(id) => setFolderRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* الخدمات */}
        <TabsContent value="services" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div className="md:col-span-2"><Label className="block mb-1 text-sm">المجموعه</Label><select value={serviceForm.groupId} onChange={(e) => setServiceForm((p) => ({ ...p, groupId: e.target.value }))} className={inputClass}>{SERVICE_GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
                <div className="md:col-span-2"><Label className="block mb-1 text-sm">الخدمه</Label><select value={serviceForm.serviceId} onChange={(e) => setServiceForm((p) => ({ ...p, serviceId: e.target.value }))} className={inputClass}><option value="1018">طباعة وجه واحد</option><option value="1019">طباعة وجهين </option></select></div>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={serviceForm.from} onChange={(e) => setServiceForm((p) => ({ ...p, from: e.target.value }))} maxLength={5} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={serviceForm.to} onChange={(e) => setServiceForm((p) => ({ ...p, to: e.target.value }))} maxLength={8} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={serviceForm.price} onChange={(e) => setServiceForm((p) => ({ ...p, price: e.target.value }))} maxLength={5} className={inputClass} /></div>
                <div><Button type="button" onClick={addService} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المجموعة", "الخدمة", "العدد من", "الي", "السعر"]} rows={serviceRows} onRemove={(id) => setServiceRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* التجليد */}
        <TabsContent value="binding" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">المجموعه</Label><select value={bindingForm.groupId} onChange={(e) => setBindingForm((p) => ({ ...p, groupId: e.target.value }))} className={inputClass}>{BINDING_GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">النوع</Label><select value={bindingForm.typeId} onChange={(e) => setBindingForm((p) => ({ ...p, typeId: e.target.value }))} className={inputClass}><option value="1">سوفت كافر</option></select></div>
                <div><Label className="block mb-1 text-sm">مقاس الطباعة</Label><select value={bindingForm.sizeId} onChange={(e) => setBindingForm((p) => ({ ...p, sizeId: e.target.value }))} className={inputClass}>{BINDING_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
              </div>
              <div className={cn(formRow, "mt-2")}>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={bindingForm.from} onChange={(e) => setBindingForm((p) => ({ ...p, from: e.target.value }))} maxLength={5} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={bindingForm.to} onChange={(e) => setBindingForm((p) => ({ ...p, to: e.target.value }))} maxLength={8} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={bindingForm.price} onChange={(e) => setBindingForm((p) => ({ ...p, price: e.target.value }))} maxLength={5} className={inputClass} /></div>
                <div><Button type="button" onClick={addBinding} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المجموعة", "النوع", "المقاس", "العدد من", "الي", "السعر"]} rows={bindingRows} keys={["group", "type", "size", "from", "to", "price"]} onRemove={(id) => setBindingRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>

        {/* المنتجات الجاهزة */}
        <TabsContent value="ready" className="mt-4">
          <Card className="border-slate-200 mb-4">
            <CardContent className="p-4">
              <div className={formRow}>
                <div><Label className="block mb-1 text-sm">المجموعه</Label><select value={readyForm.groupId} onChange={(e) => setReadyForm((p) => ({ ...p, groupId: e.target.value }))} className={inputClass}>{READY_GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
                <div><Label className="block mb-1 text-sm">المنتج</Label><select value={readyForm.productId} onChange={(e) => setReadyForm((p) => ({ ...p, productId: e.target.value }))} className={inputClass}><option value="">--</option></select></div>
                <div><Label className="block mb-1 text-sm">العدد من</Label><Input value={readyForm.from} onChange={(e) => setReadyForm((p) => ({ ...p, from: e.target.value }))} maxLength={5} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">إلي</Label><Input value={readyForm.to} onChange={(e) => setReadyForm((p) => ({ ...p, to: e.target.value }))} maxLength={8} className={inputClass} /></div>
                <div><Label className="block mb-1 text-sm">السعر</Label><Input value={readyForm.price} onChange={(e) => setReadyForm((p) => ({ ...p, price: e.target.value }))} maxLength={5} className={inputClass} /></div>
                <div><Button type="button" onClick={addReady} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full">اضــافة</Button></div>
              </div>
            </CardContent>
          </Card>
          <GridTable columns={["المجموعة", "المنتج", "العدد من", "الي", "السعر"]} rows={readyRows} keys={["group", "product", "from", "to", "price"]} onRemove={(id) => setReadyRows((p) => p.filter((r) => r.id !== id))} />
        </TabsContent>
      </Tabs>

      <div className="row mt-6 flex gap-2">
        <Button type="button" onClick={handleSave} disabled={saving || loading} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold">
          {currentListId ? (saving ? "جاري الحفظ..." : "تحديث الاسم") : (saving ? "جاري الإضافة..." : "اضــافة قائمة")}
        </Button>
        {currentListId && (
          <Button type="button" onClick={handleSaveAllData} disabled={saving} variant="outline" className="font-bold">
            {saving ? "جاري الحفظ..." : "حفظ بيانات القائمة"}
          </Button>
        )}
      </div>
      {loading && <SectionLoader variant="compact" className="mt-2 py-2" />}
    </div>
  )
}

function GridTable({
  columns,
  rows,
  keys,
  onRemove,
}: {
  columns: string[]
  rows: Record<string, string>[]
  keys?: string[]
  onRemove: (id: string) => void
}) {
  const keyList = keys ?? (rows[0] ? Object.keys(rows[0]).filter((k) => k !== "id") : [])
  const idKey = "id"
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto max-h-[400px]">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
            <tr>
              {columns.map((col) => (
                <th key={col} className={TABLE_HEADER_CLASS}>{col}</th>
              ))}
              <th className={TABLE_HEADER_CLASS} style={{ width: "80px" }}></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={columns.length + 1} className="text-center py-8 text-slate-500">لا توجد بيانات</td></tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={(row as any).id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                  {keyList.map((k) => (
                    <td key={k} className={TABLE_CELL_CLASS}>{(row as any)[k] ?? ""}</td>
                  ))}
                  <td className={TABLE_CELL_CLASS}>
                    <Button type="button" variant="outline" size="sm" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => onRemove((row as any)[idKey])}>حذف</Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
