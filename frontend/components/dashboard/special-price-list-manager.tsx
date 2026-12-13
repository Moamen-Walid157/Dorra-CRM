"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FileDown, FileText } from "lucide-react"
import { cn } from "@/lib/utils"
import { priceListApi, cardPricingApi, generalPrintPricingApi, generalCopyPricingApi, generalScanPricingApi, slovanPricingApi, folderPricingApi, servicesPricingApi, bindingPricingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

// Row types for tables (data from APIs)
type PrintRow = { id: string; measure: string; color: string; from: string; to: string; price: string }
type CopyRow = { id: string; measure: string; color: string; from: string; to: string; price: string }
type ScanRow = { id: string; measure: string; color: string; from: string; to: string; price: string }
type SlovanRow = { id: string; type: string; measure: string; from: string; to: string; price: string }
type BCardRow = { id: string; cardType: string; material: string; faces: string; from: string; to: string; price: string; slovanPrice: string; slovanType: string; normalCut: string; angleCut: string; total: string }
type FolderRow = { id: string; material: string; measure: string; application: string; from: string; to: string; faces: string; price: string; slovanPrice: string; slovanType: string; foldingPrice: string; total: string }
type ServiceRow = { id: string; group: string; service: string; from: string; to: string; price: string }
type BindingRow = { id: string; group: string; service: string; from: string; to: string; price: string }

function ExportButtons() {
  return (
    <div className="flex items-center gap-2 justify-end mb-2">
      <Button type="button" variant="outline" size="sm" title="Export to Excel" className="h-8 w-8 p-0">
        <FileDown className="h-4 w-4" />
      </Button>
      <Button type="button" variant="outline" size="sm" title="Export to Word" className="h-8 w-8 p-0">
        <FileText className="h-4 w-4" />
      </Button>
    </div>
  )
}

const TABLE_HEADER_CLASS = "bg-[#3639A6] text-white font-bold px-3 py-2 text-right text-sm whitespace-nowrap"
const TABLE_CELL_CLASS = "px-3 py-1 border-b border-slate-200 text-slate-800 text-sm"
const INPUT_CLASS = "w-full min-w-0 border border-slate-200 rounded px-2 py-1 text-sm"

interface SpecialPriceListManagerProps {
  priceListId?: number | null
  onClearEdit?: () => void
}

export function SpecialPriceListManager({ priceListId: propPriceListId, onClearEdit }: SpecialPriceListManagerProps) {
  const [currentListId, setCurrentListId] = useState<number | null>(propPriceListId ?? null)
  const [priceListTitle, setPriceListTitle] = useState("")
  const [titleError, setTitleError] = useState("")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [printRows, setPrintRows] = useState<PrintRow[]>([])
  const [printLoading, setPrintLoading] = useState(true)
  const [printSavingId, setPrintSavingId] = useState<string | null>(null)
  const [copyRows, setCopyRows] = useState<CopyRow[]>([])
  const [copyLoading, setCopyLoading] = useState(true)
  const [copySavingId, setCopySavingId] = useState<string | null>(null)
  const [scanRows, setScanRows] = useState<ScanRow[]>([])
  const [scanLoading, setScanLoading] = useState(true)
  const [scanSavingId, setScanSavingId] = useState<string | null>(null)
  const [slovanRows, setSlovanRows] = useState<SlovanRow[]>([])
  const [slovanLoading, setSlovanLoading] = useState(true)
  const [slovanSavingId, setSlovanSavingId] = useState<string | null>(null)
  const [bcardRows, setBCardRows] = useState<BCardRow[]>([])
  const [bcardLoading, setBcardLoading] = useState(true)
  const [bcardSavingId, setBcardSavingId] = useState<string | null>(null)
  const [folderRows, setFolderRows] = useState<FolderRow[]>([])
  const [folderLoading, setFolderLoading] = useState(true)
  const [folderSavingId, setFolderSavingId] = useState<string | null>(null)
  const [serviceRows, setServiceRows] = useState<ServiceRow[]>([])
  const [serviceLoading, setServiceLoading] = useState(true)
  const [serviceSavingId, setServiceSavingId] = useState<string | null>(null)
  const [bindingRows, setBindingRows] = useState<BindingRow[]>([])
  const [bindingLoading, setBindingLoading] = useState(true)
  const [bindingSavingId, setBindingSavingId] = useState<string | null>(null)

  useEffect(() => {
    setCurrentListId(propPriceListId ?? null)
  }, [propPriceListId])

  useEffect(() => {
    if (currentListId == null) return
    setLoading(true)
    Promise.all([priceListApi.get(currentListId), priceListApi.getData(currentListId)]).then(([listRes, dataRes]) => {
      setLoading(false)
      if (listRes.success && listRes.data) {
        setPriceListTitle(listRes.data.title ?? "")
      }
      if (dataRes.success && dataRes.data) {
        // All tabs use data from their APIs (تسعير الخامات / تسعير الطباعة الخاص), not from price list snapshot
      }
    }).catch(() => setLoading(false))
  }, [currentListId])

  // الطباعة: data from general-print-pricing API
  useEffect(() => {
    let cancelled = false
    setPrintLoading(true)
    generalPrintPricingApi.getAll().then((res) => {
      if (cancelled) return
      setPrintLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setPrintRows(res.data.map((item: { id: string; sizeLabel?: string; colorLabel?: string; from: string; to: string; price: string }) => ({
          id: String(item.id),
          measure: item.sizeLabel ?? "",
          color: item.colorLabel ?? "",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
        })))
      } else setPrintRows([])
    }).catch(() => { if (!cancelled) setPrintLoading(false); setPrintRows([]) })
    return () => { cancelled = true }
  }, [])

  // التصوير: data from general-copy-pricing API
  useEffect(() => {
    let cancelled = false
    setCopyLoading(true)
    generalCopyPricingApi.getAll().then((res) => {
      if (cancelled) return
      setCopyLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setCopyRows(res.data.map((item: { id: string; sizeLabel?: string; colorLabel?: string; from: string; to: string; price: string }) => ({
          id: String(item.id),
          measure: item.sizeLabel ?? "",
          color: item.colorLabel ?? "",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
        })))
      } else setCopyRows([])
    }).catch(() => { if (!cancelled) setCopyLoading(false); setCopyRows([]) })
    return () => { cancelled = true }
  }, [])

  // Scan: data from general-scan-pricing API
  useEffect(() => {
    let cancelled = false
    setScanLoading(true)
    generalScanPricingApi.getAll().then((res) => {
      if (cancelled) return
      setScanLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setScanRows(res.data.map((item: { id: string; sizeLabel?: string; colorLabel?: string; from: string; to: string; price: string }) => ({
          id: String(item.id),
          measure: item.sizeLabel ?? "",
          color: item.colorLabel ?? "",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
        })))
      } else setScanRows([])
    }).catch(() => { if (!cancelled) setScanLoading(false); setScanRows([]) })
    return () => { cancelled = true }
  }, [])

  // السلوفان: data from slovan-pricing API
  useEffect(() => {
    let cancelled = false
    setSlovanLoading(true)
    slovanPricingApi.getAll().then((res) => {
      if (cancelled) return
      setSlovanLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setSlovanRows(res.data.map((item: { id: string; typeLabel?: string; sizeLabel?: string; from: string; to: string; price: string }) => ({
          id: String(item.id),
          type: item.typeLabel ?? "",
          measure: item.sizeLabel ?? "",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
        })))
      } else setSlovanRows([])
    }).catch(() => { if (!cancelled) setSlovanLoading(false); setSlovanRows([]) })
    return () => { cancelled = true }
  }, [])

  // الفولدر: data from folder-pricing API
  useEffect(() => {
    let cancelled = false
    setFolderLoading(true)
    folderPricingApi.getAll().then((res) => {
      if (cancelled) return
      setFolderLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setFolderRows(res.data.map((item: Record<string, unknown>) => ({
          id: String(item.id ?? ""),
          material: String(item.material ?? ""),
          measure: String(item.size ?? ""),
          application: String(item.fold ?? ""),
          from: String(item.from ?? ""),
          to: String(item.to ?? ""),
          faces: String(item.sides ?? ""),
          price: String(item.price ?? ""),
          slovanPrice: String(item.slovan ?? "0"),
          slovanType: "",
          foldingPrice: String(item.foldPrice ?? "0"),
          total: String(item.total ?? ""),
        })))
      } else setFolderRows([])
    }).catch(() => { if (!cancelled) setFolderLoading(false); setFolderRows([]) })
    return () => { cancelled = true }
  }, [])

  // الخدمات: data from services-pricing API
  useEffect(() => {
    let cancelled = false
    setServiceLoading(true)
    servicesPricingApi.getAll().then((res) => {
      if (cancelled) return
      setServiceLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setServiceRows(res.data.map((item: Record<string, unknown>) => ({
          id: String(item.id ?? ""),
          group: String(item.group ?? ""),
          service: String(item.service ?? ""),
          from: String(item.from ?? ""),
          to: String(item.to ?? ""),
          price: String(item.price ?? ""),
        })))
      } else setServiceRows([])
    }).catch(() => { if (!cancelled) setServiceLoading(false); setServiceRows([]) })
    return () => { cancelled = true }
  }, [])

  // التجليد: data from binding-pricing API
  useEffect(() => {
    let cancelled = false
    setBindingLoading(true)
    bindingPricingApi.getAll().then((res) => {
      if (cancelled) return
      setBindingLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setBindingRows(res.data.map((item: { id: string; typeLabel?: string; sizeLabel?: string; from: string; to: string; price: string }) => ({
          id: String(item.id),
          group: item.typeLabel ?? "",
          service: item.sizeLabel ?? "",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
        })))
      } else setBindingRows([])
    }).catch(() => { if (!cancelled) setBindingLoading(false); setBindingRows([]) })
    return () => { cancelled = true }
  }, [])

  // الكروت شخصية: data from تسعير الطباعة الخاص - الكروت الشخصية (card pricing API)
  useEffect(() => {
    let cancelled = false
    setBcardLoading(true)
    cardPricingApi.getAll().then((res) => {
      if (cancelled) return
      setBcardLoading(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        const list: BCardRow[] = (res.data as { id: string; cardType?: string; material?: string; sides?: string; from: string; to: string; price: string; slovan?: string; normalCut?: string; angleCut?: string; total?: string }[]).map((item) => ({
          id: String(item.id),
          cardType: item.cardType ?? "",
          material: item.material ?? "",
          faces: item.sides ?? "",
          from: item.from ?? "",
          to: item.to ?? "",
          price: item.price ?? "",
          slovanPrice: item.slovan ?? "0",
          slovanType: "",
          normalCut: item.normalCut ?? "0",
          angleCut: item.angleCut ?? "0",
          total: item.total ?? "",
        }))
        setBCardRows(list)
      } else {
        setBCardRows([])
      }
    }).catch(() => {
      if (!cancelled) setBcardLoading(false)
      setBCardRows([])
    })
    return () => { cancelled = true }
  }, [])

  const handleBcardSave = async (row: BCardRow) => {
    const from = row.from.trim()
    const to = row.to.trim()
    const price = row.price.trim()
    const slovan = row.slovanPrice.trim() || "0"
    const normal = row.normalCut.trim() || "0"
    const angle = row.angleCut.trim() || "0"
    const total = String(Number(price) + Number(slovan) + Number(normal) + Number(angle))
    setBcardSavingId(row.id)
    const res = await cardPricingApi.update(Number(row.id), { from, to, price, slovan, normalCut: normal, angleCut: angle, total })
    setBcardSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { id: string; from: string; to: string; price: string; slovan?: string; normalCut?: string; angleCut?: string; total?: string }
      setBCardRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, from: d.from ?? from, to: d.to ?? to, price: d.price ?? price, slovanPrice: d.slovan ?? slovan, normalCut: d.normalCut ?? normal, angleCut: d.angleCut ?? angle, total: d.total ?? total } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handleBcardDelete = async (row: BCardRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await cardPricingApi.delete(Number(row.id))
    if (res.success) {
      setBCardRows((prev) => prev.filter((r) => r.id !== row.id))
      ;(window as any).showToast?.("تم الحذف", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  const handlePrintSave = async (row: PrintRow) => {
    setPrintSavingId(row.id)
    const res = await generalPrintPricingApi.update(Number(row.id), { from: row.from.trim(), to: row.to.trim(), price: row.price.trim() })
    setPrintSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string }
      setPrintRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...d } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handlePrintDelete = async (row: PrintRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await generalPrintPricingApi.delete(Number(row.id))
    if (res.success) { setPrintRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleCopySave = async (row: CopyRow) => {
    setCopySavingId(row.id)
    const res = await generalCopyPricingApi.update(Number(row.id), { from: row.from.trim(), to: row.to.trim(), price: row.price.trim() })
    setCopySavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string }
      setCopyRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...d } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handleCopyDelete = async (row: CopyRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await generalCopyPricingApi.delete(Number(row.id))
    if (res.success) { setCopyRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleScanSave = async (row: ScanRow) => {
    setScanSavingId(row.id)
    const res = await generalScanPricingApi.update(Number(row.id), { from: row.from.trim(), to: row.to.trim(), price: row.price.trim() })
    setScanSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string }
      setScanRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...d } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handleScanDelete = async (row: ScanRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await generalScanPricingApi.delete(Number(row.id))
    if (res.success) { setScanRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleSlovanSave = async (row: SlovanRow) => {
    setSlovanSavingId(row.id)
    const res = await slovanPricingApi.update(Number(row.id), { quantity_from: row.from.trim(), quantity_to: row.to.trim(), price: row.price.trim() })
    setSlovanSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string }
      setSlovanRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, from: d.from ?? row.from, to: d.to ?? row.to, price: d.price ?? row.price } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handleSlovanDelete = async (row: SlovanRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await slovanPricingApi.delete(Number(row.id))
    if (res.success) { setSlovanRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleFolderSave = async (row: FolderRow) => {
    const total = String(Number(row.price || 0) + Number(row.slovanPrice || 0) + Number(row.foldingPrice || 0))
    setFolderSavingId(row.id)
    const res = await folderPricingApi.update(Number(row.id), { from: row.from.trim(), to: row.to.trim(), price: row.price.trim(), slovan: row.slovanPrice.trim(), foldPrice: row.foldingPrice.trim(), total })
    setFolderSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string; slovan?: string; foldPrice?: string; total?: string }
      setFolderRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, from: d.from ?? row.from, to: d.to ?? row.to, price: d.price ?? row.price, slovanPrice: d.slovan ?? row.slovanPrice, foldingPrice: d.foldPrice ?? row.foldingPrice, total: d.total ?? total } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handleFolderDelete = async (row: FolderRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await folderPricingApi.delete(Number(row.id))
    if (res.success) { setFolderRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleServiceSave = async (row: ServiceRow) => {
    setServiceSavingId(row.id)
    const res = await servicesPricingApi.update(Number(row.id), { from: row.from.trim(), to: row.to.trim(), price: row.price.trim() })
    setServiceSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string }
      setServiceRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...d } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handleServiceDelete = async (row: ServiceRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await servicesPricingApi.delete(Number(row.id))
    if (res.success) { setServiceRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleBindingSave = async (row: BindingRow) => {
    setBindingSavingId(row.id)
    const res = await bindingPricingApi.update(Number(row.id), { quantity_from: row.from.trim(), quantity_to: row.to.trim(), price: row.price.trim() })
    setBindingSavingId(null)
    if (res.success && res.data) {
      const d = res.data as { from: string; to: string; price: string }
      setBindingRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, from: d.from ?? row.from, to: d.to ?? row.to, price: d.price ?? row.price } : r)))
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }
  const handleBindingDelete = async (row: BindingRow) => {
    if (!confirm("هل تريد الحذف؟")) return
    const res = await bindingPricingApi.delete(Number(row.id))
    if (res.success) { setBindingRows((prev) => prev.filter((r) => r.id !== row.id)); ;(window as any).showToast?.("تم الحذف", "success") } else { ;(window as any).showToast?.(res.message ?? "خطأ", "error") }
  }

  const handleAddPriceList = async (e: React.FormEvent) => {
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
      const res = await priceListApi.create({ title: priceListTitle.trim(), type: "special" })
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
      data: {
        print: printRows,
        copy: copyRows,
        scan: scanRows,
        slovan: slovanRows,
        bcard: bcardRows,
        folder: folderRows,
        services: serviceRows,
        binding: bindingRows,
      },
    }
    const res = await priceListApi.putAllData(currentListId, payload.data)
    setSaving(false)
    if (res.success) {
      ;(window as any).showToast?.("تم حفظ بيانات القائمة", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">قوائم الاسعار وتعديل الاسعار</h2>
        <p className="text-slate-600">انشاء قائمة أسعار خاصة</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardContent className="p-6">
          <form onSubmit={handleAddPriceList} className="space-y-4">
            <div className="row grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="form-group col-sm-5 sm:col-span-6 lg:col-span-5">
                <Label htmlFor="price-list-title" className="block mb-2 font-semibold text-slate-700">اسم قائمة الاسعار</Label>
                {titleError && <span className="text-red-500 text-sm block mb-1">{titleError}</span>}
                <Input
                  id="price-list-title"
                  value={priceListTitle}
                  onChange={(e) => { setPriceListTitle(e.target.value); setTitleError("") }}
                  maxLength={100}
                  className="w-full rounded-lg border-slate-200"
                  placeholder="اسم قائمة الاسعار"
                  disabled={loading}
                />
              </div>
              <div className="form-group col-sm-2 sm:col-span-6 lg:col-span-2 flex items-end gap-2">
                <Button type="submit" disabled={saving || loading} className="bg-[#3639A6] hover:bg-[#2d2f8a] font-bold w-full sm:w-auto">
                  {currentListId ? (saving ? "جاري الحفظ..." : "تحديث الاسم") : (saving ? "جاري الإضافة..." : "اضــافة")}
                </Button>
                {currentListId && (
                  <Button type="button" onClick={handleSaveAllData} disabled={saving} variant="outline" className="font-bold">
                    {saving ? "جاري الحفظ..." : "حفظ بيانات القائمة"}
                  </Button>
                )}
              </div>
            </div>
          </form>
          {loading && <SectionLoader variant="compact" className="mt-2 py-2" />}
        </CardContent>
      </Card>

      <Tabs defaultValue="print" className="w-full" dir="rtl">
        <TabsList className="grid w-full grid-cols-4 sm:grid-cols-8 bg-slate-100 rounded-lg p-1 gap-1 h-auto">
          <TabsTrigger value="print" className="text-sm font-bold">الطباعة</TabsTrigger>
          <TabsTrigger value="copy" className="text-sm font-bold">التصوير</TabsTrigger>
          <TabsTrigger value="scan" className="text-sm font-bold">Scan</TabsTrigger>
          <TabsTrigger value="slovan" className="text-sm font-bold">السلوفان</TabsTrigger>
          <TabsTrigger value="bcard" className="text-sm font-bold">الكروت شخصية</TabsTrigger>
          <TabsTrigger value="folder" className="text-sm font-bold">الفولدر</TabsTrigger>
          <TabsTrigger value="services" className="text-sm font-bold">الخدمات</TabsTrigger>
          <TabsTrigger value="binding" className="text-sm font-bold">التجليد</TabsTrigger>
        </TabsList>

        {/* الطباعة */}
        <TabsContent value="print" className="mt-4">
          <ExportButtons />
          {printLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "20%" }}>المقاس</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "15%" }}>اللون</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "23%" }}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "15%" }}>الي</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "15%" }}>السعر</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {printRows.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : printRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.measure}</td>
                      <td className={TABLE_CELL_CLASS}>{row.color}</td>
                      <td className={TABLE_CELL_CLASS}>
                        <Input type="text" value={row.from} onChange={(e) => setPrintRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} />
                      </td>
                      <td className={TABLE_CELL_CLASS}>
                        <Input type="text" value={row.to} onChange={(e) => setPrintRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} />
                      </td>
                      <td className={TABLE_CELL_CLASS}>
                        <Input type="text" value={row.price} onChange={(e) => setPrintRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} />
                      </td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handlePrintSave(row)} disabled={printSavingId === row.id}>{printSavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handlePrintDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* التصوير */}
        <TabsContent value="copy" className="mt-4">
          <ExportButtons />
          {copyLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>المقاس</th>
                    <th className={TABLE_HEADER_CLASS}>اللون</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>السعر</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {copyRows.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : copyRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.measure}</td>
                      <td className={TABLE_CELL_CLASS}>{row.color}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setCopyRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setCopyRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setCopyRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleCopySave(row)} disabled={copySavingId === row.id}>{copySavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleCopyDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* Scan */}
        <TabsContent value="scan" className="mt-4">
          <ExportButtons />
          {scanLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>المقاس</th>
                    <th className={TABLE_HEADER_CLASS}>اللون</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>سعر الوجه</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {scanRows.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : scanRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.measure}</td>
                      <td className={TABLE_CELL_CLASS}>{row.color}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setScanRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setScanRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setScanRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleScanSave(row)} disabled={scanSavingId === row.id}>{scanSavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleScanDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* السلوفان */}
        <TabsContent value="slovan" className="mt-4">
          <ExportButtons />
          {slovanLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>النوع</th>
                    <th className={TABLE_HEADER_CLASS}>المقاس</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>السعر</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {slovanRows.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : slovanRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.type}</td>
                      <td className={TABLE_CELL_CLASS}>{row.measure}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setSlovanRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setSlovanRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setSlovanRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleSlovanSave(row)} disabled={slovanSavingId === row.id}>{slovanSavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleSlovanDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* الكروت شخصية — data from تسعير الطباعة الخاص - الكروت الشخصية */}
        <TabsContent value="bcard" className="mt-4">
          <ExportButtons />
          {bcardLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse min-w-[900px]">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>نوع الكارت</th>
                    <th className={TABLE_HEADER_CLASS}>الخامة</th>
                    <th className={TABLE_HEADER_CLASS}>اوجة الطباعة</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>السعر</th>
                    <th className={TABLE_HEADER_CLASS}>سعر السلوفان</th>
                    <th className={TABLE_HEADER_CLASS}>نوع السلوفان</th>
                    <th className={TABLE_HEADER_CLASS}>قص عادي</th>
                    <th className={TABLE_HEADER_CLASS}>قص زاوية</th>
                    <th className={TABLE_HEADER_CLASS}>الاجمالي</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {bcardRows.length === 0 ? (
                    <tr><td colSpan={12} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : (
                  bcardRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.cardType}</td>
                      <td className={TABLE_CELL_CLASS}>{row.material}</td>
                      <td className={TABLE_CELL_CLASS}>{row.faces}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setBCardRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setBCardRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setBCardRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.slovanPrice} onChange={(e) => setBCardRows(prev => prev.map(r => r.id === row.id ? { ...r, slovanPrice: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>{row.slovanType || "\u00A0"}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.normalCut} onChange={(e) => setBCardRows(prev => prev.map(r => r.id === row.id ? { ...r, normalCut: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.angleCut} onChange={(e) => setBCardRows(prev => prev.map(r => r.id === row.id ? { ...r, angleCut: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>{row.total}</td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleBcardSave(row)} disabled={bcardSavingId === row.id}>
                            {bcardSavingId === row.id ? "..." : "حفظ"}
                          </Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleBcardDelete(row)}>
                            حذف
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* الفولدر */}
        <TabsContent value="folder" className="mt-4">
          <ExportButtons />
          {folderLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse min-w-[900px]">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>الخامة</th>
                    <th className={TABLE_HEADER_CLASS}>المقاس</th>
                    <th className={TABLE_HEADER_CLASS}>التطبيق</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>اوجة الطباعة</th>
                    <th className={TABLE_HEADER_CLASS}>السعر</th>
                    <th className={TABLE_HEADER_CLASS}>سعر السلوفان</th>
                    <th className={TABLE_HEADER_CLASS}>نوع السلوفان</th>
                    <th className={TABLE_HEADER_CLASS}>سعر التطبيق</th>
                    <th className={TABLE_HEADER_CLASS}>الاجمالي</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {folderRows.length === 0 ? (
                    <tr><td colSpan={12} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : folderRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.material}</td>
                      <td className={TABLE_CELL_CLASS}>{row.measure}</td>
                      <td className={TABLE_CELL_CLASS}>{row.application}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setFolderRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setFolderRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>{row.faces}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setFolderRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.slovanPrice} onChange={(e) => setFolderRows(prev => prev.map(r => r.id === row.id ? { ...r, slovanPrice: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>{row.slovanType}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.foldingPrice} onChange={(e) => setFolderRows(prev => prev.map(r => r.id === row.id ? { ...r, foldingPrice: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>{row.total}</td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleFolderSave(row)} disabled={folderSavingId === row.id}>{folderSavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleFolderDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* الخدمات */}
        <TabsContent value="services" className="mt-4">
          <ExportButtons />
          {serviceLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>المجموعة</th>
                    <th className={TABLE_HEADER_CLASS}>الخدمة</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>السعر</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {serviceRows.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : serviceRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.group}</td>
                      <td className={TABLE_CELL_CLASS}>{row.service}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setServiceRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setServiceRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setServiceRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleServiceSave(row)} disabled={serviceSavingId === row.id}>{serviceSavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleServiceDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>

        {/* التجليد */}
        <TabsContent value="binding" className="mt-4">
          <ExportButtons />
          {bindingLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto overflow-y-auto max-h-[450px]">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
                  <tr>
                    <th className={TABLE_HEADER_CLASS}>المجموعة</th>
                    <th className={TABLE_HEADER_CLASS}>الخدمة</th>
                    <th className={TABLE_HEADER_CLASS}>الكمية من</th>
                    <th className={TABLE_HEADER_CLASS}>الي</th>
                    <th className={TABLE_HEADER_CLASS}>السعر</th>
                    <th className={TABLE_HEADER_CLASS} style={{ width: "120px" }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {bindingRows.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">لا توجد سجلات.</td></tr>
                  ) : bindingRows.map((row, idx) => (
                    <tr key={row.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                      <td className={TABLE_CELL_CLASS}>{row.group}</td>
                      <td className={TABLE_CELL_CLASS}>{row.service}</td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.from} onChange={(e) => setBindingRows(prev => prev.map(r => r.id === row.id ? { ...r, from: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.to} onChange={(e) => setBindingRows(prev => prev.map(r => r.id === row.id ? { ...r, to: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}><Input type="text" value={row.price} onChange={(e) => setBindingRows(prev => prev.map(r => r.id === row.id ? { ...r, price: e.target.value } : r))} maxLength={7} className={INPUT_CLASS} /></td>
                      <td className={TABLE_CELL_CLASS}>
                        <div className="flex gap-1 flex-wrap">
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => handleBindingSave(row)} disabled={bindingSavingId === row.id}>{bindingSavingId === row.id ? "..." : "حفظ"}</Button>
                          <Button type="button" size="sm" variant="outline" className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleBindingDelete(row)}>حذف</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
