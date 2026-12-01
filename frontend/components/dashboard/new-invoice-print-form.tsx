"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus } from "lucide-react"
import { useWorkOrderFormOptions } from "@/hooks/use-work-order-form-options"
import { productMaterialApi, type PrintingMaterialFull } from "@/lib/api"

// Static options (not from DB)
const PRINT_FACES = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

const PRINT_COLORS = [
  { value: "5", label: "3 لون" },
  { value: "2", label: "لون واحد" },
  { value: "3", label: "2 لون" },
  { value: "6", label: "4 لون" },
  { value: "7", label: "5 لون" },
  { value: "8", label: "6 لون" },
  { value: "9", label: "7 لون" },
  { value: "1", label: "اسود" },
]

// الريجة (rig) replaces الانثناء — options loaded from API (rigTypes)

/** Part row for pre-production section (إعدادات ما قبل الانتاج) */
export interface PreProductionPartRow {
  label: string
  quantity: number
  unitPrice: number
  total: number
}

/** Section with detailed prices for invoice */
export interface PreProductionSection {
  sectionTitle: string
  parts: PreProductionPartRow[]
}

interface NewInvoicePrintFormProps {
  variant: "print-paper" | "binding-cover"
  clientId: number
  onPreProductionChange?: (sections: PreProductionSection[]) => void
}

export function NewInvoicePrintForm({ variant, clientId, onPreProductionChange }: NewInvoicePrintFormProps) {
  const {
    materials: materialOptions,
    sizes: sizeOptions,
    coverSizes: _coverSizeOptions,
    printers: printerOptions,
    slovanTypes: slovanOptions,
    rigTypes: rigOptions,
    bindingTypes: bindingOptions,
    coverMaterials: _coverMaterialOptions,
    materialPricing,
    printPricing,
    productMaterialsFull,
    slovanPricing,
    rigPricing,
    bindingPricing,
    coverPricing,
    coverSizePricing,
    loading: optionsLoading,
    error: optionsError,
  } = useWorkOrderFormOptions()

  const [pageCount, setPageCount] = useState("1")
  const [copyCount, setCopyCount] = useState("1")
  const [discountMaterial, setDiscountMaterial] = useState(false)
  const [material, setMaterial] = useState("")
  const [size, setSize] = useState("")
  const [printFaces, setPrintFaces] = useState("1")
  const [printer, setPrinter] = useState("")
  const [printColors, setPrintColors] = useState("5")
  const [selectedPrintPricingId, setSelectedPrintPricingId] = useState("0")
  const [slovan, setSlovan] = useState("0")
  const [slovanFaces, setSlovanFaces] = useState("1")
  const [rig, setRig] = useState("0")
  const [binding, setBinding] = useState("0")
  const [selectedCoverPricingId, setSelectedCoverPricingId] = useState("0")
  const [coverQty, setCoverQty] = useState("1")
  const [coverNotes, setCoverNotes] = useState("")
  const [folderPath, setFolderPath] = useState("")
  const [notes, setNotes] = useState("")

  const [materialDetail, setMaterialDetail] = useState<PrintingMaterialFull | null>(null)
  const [loadingMaterialDetail, setLoadingMaterialDetail] = useState(false)

  const paperCount = (() => {
    const p = parseInt(pageCount, 10) || 0
    const c = parseInt(copyCount, 10) || 0
    return p * c > 0 ? String(p * c) : "1"
  })()

  useEffect(() => {
    if (!material) {
      setMaterialDetail(null)
      return
    }
    setSize("")
    let cancelled = false
    setLoadingMaterialDetail(true)
    productMaterialApi.get(Number(material)).then((res) => {
      if (cancelled) return
      setLoadingMaterialDetail(false)
      if (res.success && res.data) setMaterialDetail(res.data as PrintingMaterialFull)
      else setMaterialDetail(null)
    }).catch(() => {
      if (!cancelled) {
        setLoadingMaterialDetail(false)
        setMaterialDetail(null)
      }
    })
    return () => { cancelled = true }
  }, [material])

  // All مقاسات are available for all خامات in work order
  const sizeOptionsForMaterial = useMemo(() => {
    if (!material) return []
    if (!materialDetail) return []
    return sizeOptions
  }, [material, materialDetail, sizeOptions])

  const printFaceOptionsForMaterial = useMemo(() => {
    if (!material || !materialDetail) return []
    if (materialDetail.double_face) return PRINT_FACES
    return PRINT_FACES.filter((p) => p.value === "1")
  }, [material, materialDetail])

  const printColorOptionsForMaterial = useMemo(() => {
    if (!material || !materialDetail) return []
    const colors = materialDetail.colors
    if (!colors || typeof colors !== "object" || Object.keys(colors).length === 0) return PRINT_COLORS
    return PRINT_COLORS.filter((c) => (colors as Record<string, boolean>)[c.value])
  }, [material, materialDetail])

  // Slovan select: show "Name  S{id}  {price}" (e.g. Slovan 1  S1  120.00)
  const slovanOptionsWithPrice = useMemo(() => {
    return slovanOptions.map((opt) => {
      const row = slovanPricing.find((p) => p.typeId === opt.value)
      const price = row ? (parseFloat(String(row.price)) || 0).toFixed(2) : "0.00"
      return { value: opt.value, label: `${opt.label}  S${opt.value}  ${price}` }
    })
  }, [slovanOptions, slovanPricing])

  // Rig (الريجة) select: type and price only
  const rigOptionsWithPrice = useMemo(() => {
    return rigOptions.map((opt) => {
      const row = rigPricing.find((p) => p.typeId === opt.value)
      const price = row ? (parseFloat(String(row.price)) || 0).toFixed(2) : "0.00"
      return { value: opt.value, label: opt.value === "0" ? opt.label : `${opt.label}  ${price}` }
    })
  }, [rigOptions, rigPricing])

  // Binding (التجليد) سجل التسعير — one option per pricing row: "typeLabel  sizeLabel  price" e.g. سوفت كافر  A5  150.00
  const bindingOptionsFromPricing = useMemo(() => {
    const none = { value: "0", label: bindingOptions.find((o) => o.value === "0")?.label ?? "بدون تجليد" }
    const fromRecord = bindingPricing.map((row) => {
      const typeLabel = row.typeLabel ?? bindingOptions.find((o) => o.value === row.typeId)?.label ?? row.typeId
      const sizeLabel = row.sizeLabel ?? row.sizeId ?? ""
      const price = (parseFloat(String(row.price)) || 0).toFixed(2)
      return { value: String(row.id), label: `${typeLabel}  ${sizeLabel}  ${price}` }
    })
    return [none, ...fromRecord]
  }, [bindingOptions, bindingPricing])

  // Format colors object to display string (e.g. "4 لون، 5 لون، 6 لون")
  const formatMaterialColors = (colors: Record<string, boolean> | null | undefined) => {
    if (!colors || typeof colors !== "object") return "—"
    const labels = PRINT_COLORS.filter((c) => colors[c.value]).map((c) => c.label)
    return labels.length > 0 ? labels.join("، ") : "—"
  }
  const formatMaterialFaces = (doubleFace: boolean | null | undefined) =>
    doubleFace ? "وجهين" : "وجه واحد"

  // الطباعة (سجل التسعير) — from قائمة الخامات (product materials): خامة | مقاس | سعر | ألوان | أوجه
  const printOptionsFromProductMaterials = useMemo(() => {
    const none = { value: "0", label: "— اختر من سجل التسعير —" }
    const fromMaterials = (productMaterialsFull ?? []).map((row) => {
      const sizeRaw = Array.isArray(row.selected_sizes) && row.selected_sizes.length > 0 ? row.selected_sizes[0] : null
      const sizeLabel = sizeRaw
        ? (sizeOptions.find((s) => s.value === sizeRaw || s.label === sizeRaw)?.label ?? sizeRaw)
        : "—"
      const pricePart = (row.price != null ? Number(row.price) : 0).toFixed(2)
      const colorsPart = formatMaterialColors(row.colors)
      const facesPart = formatMaterialFaces(row.double_face)
      const label = `${row.name}  |  ${sizeLabel}  |  ${pricePart} ج.م  |  ${colorsPart}  |  ${facesPart}`
      return { value: String(row.id), label }
    })
    return [none, ...fromMaterials]
  }, [productMaterialsFull, sizeOptions])

  // الغلاف (سجل التسعير) — from تسعير الغلاف (cover-size-pricing) in اعدادات ما قبل الانتاج: مقاس | سعر
  const coverOptionsFromPricing = useMemo(() => {
    const none = { value: "0", label: "— بدون غلاف —" }
    const rows = coverSizePricing ?? []
    const fromRecord = rows.map((row) => {
      const sz = row.sizeLabel ?? row.sizeId ?? "—"
      const pricePart = (parseFloat(String(row.price ?? 0)) || 0).toFixed(2)
      const label = `${sz}  |  ${pricePart} ج.م`
      return { value: String(row.id), label }
    })
    return [none, ...fromRecord]
  }, [coverSizePricing])

  useEffect(() => {
    if (optionsLoading || materialOptions.length === 0) return
    if (!material) setMaterial(materialOptions[0]?.value ?? "")
  }, [optionsLoading, materialOptions, material])

  useEffect(() => {
    if (sizeOptionsForMaterial.length > 0 && !size) setSize(sizeOptionsForMaterial[0].value)
  }, [sizeOptionsForMaterial, size])

  useEffect(() => {
    if (optionsLoading || printerOptions.length === 0) return
    if (!printer) setPrinter(printerOptions[0]?.value ?? "")
  }, [optionsLoading, printerOptions, printer])

  useEffect(() => {
    if (sizeOptionsForMaterial.length === 0) return
    const valid = sizeOptionsForMaterial.some((o) => o.value === size)
    if (!valid) setSize(sizeOptionsForMaterial[0]?.value ?? "")
  }, [sizeOptionsForMaterial, size])

  useEffect(() => {
    const valid = printFaceOptionsForMaterial.some((o) => o.value === printFaces)
    if (!valid) setPrintFaces("1")
  }, [printFaceOptionsForMaterial, printFaces])

  useEffect(() => {
    const valid = printColorOptionsForMaterial.some((o) => o.value === printColors)
    if (!valid) setPrintColors(printColorOptionsForMaterial[0]?.value ?? "5")
  }, [printColorOptionsForMaterial, printColors])

  // Refs to avoid useEffect dependency array changing size (React requires constant deps length)
  const preProductionDepsRef = useRef({
    onPreProductionChange,
    optionsLoading,
    material,
    size,
    materialOptions,
    sizeOptionsForMaterial,
    materialPricing,
    materialDetail,
    productMaterialsFull,
    sizeOptions,
    selectedPrintPricingId,
    slovanPricing,
    rigPricing,
    bindingPricing,
    coverPricing,
    coverSizePricing,
    paperCount,
    copyCount,
    slovan,
    slovanFaces,
    slovanOptions,
    rig,
    rigOptions,
    binding,
    bindingOptions,
    discountMaterial,
    selectedCoverPricingId,
    coverQty,
  })
  preProductionDepsRef.current = {
    onPreProductionChange,
    optionsLoading,
    material,
    size,
    materialOptions,
    sizeOptionsForMaterial,
    materialPricing,
    materialDetail,
    productMaterialsFull,
    sizeOptions,
    selectedPrintPricingId,
    slovanPricing,
    rigPricing,
    bindingPricing,
    coverPricing,
    coverSizePricing,
    paperCount,
    copyCount,
    slovan,
    slovanFaces,
    slovanOptions,
    rig,
    rigOptions,
    binding,
    bindingOptions,
    discountMaterial,
    selectedCoverPricingId,
    coverQty,
  }

  // Build pre-production sections (إعدادات ما قبل الانتاج) with detailed prices for invoice
  useEffect(() => {
    const d = preProductionDepsRef.current
    if (!d.onPreProductionChange || d.optionsLoading) return

    const sections: PreProductionSection[] = []
    const paperQty = parseInt(d.paperCount, 10) || 0
    const copies = parseInt(d.copyCount, 10) || 0
    const sizeLabel = d.sizeOptionsForMaterial.find((o) => o.value === d.size)?.label ?? d.size
    const materialLabel = d.materialOptions.find((o) => o.value === d.material)?.label ?? ""

    const findPriceInRange = (rows: { from?: string; to?: string; price?: string }[], qty: number) => {
      const numQty = Number(qty)
      for (const row of rows) {
        const from = parseFloat(String(row.from ?? 0)) || 0
        const to = parseFloat(String(row.to ?? 999999)) || 999999
        if (numQty >= from && numQty <= to) return parseFloat(String(row.price ?? 0)) || 0
      }
      return 0
    }

    // 1. خامات الطباعة — Material + size
    if (d.material && d.size) {
      const matRow = d.materialPricing.find(
        (p) => String(p.product_material_id) === d.material && (p.size === d.size || p.sizeLabel === sizeLabel)
      )
      const unitPrice = d.discountMaterial ? 0 : (parseFloat(String(matRow?.price ?? 0)) || 0)
      const total = paperQty * unitPrice
      sections.push({
        sectionTitle: "خامات الطباعة",
        parts: [
          {
            label: `${materialLabel} — مقاس ${sizeLabel}`,
            quantity: paperQty,
            unitPrice,
            total,
          },
        ],
      })
    }

    // 2. الطباعة — من قائمة الخامات (سجل التسعير): خامة  مقاس  سعر  ألوان  أوجه
    if (d.selectedPrintPricingId !== "0" && d.selectedPrintPricingId && paperQty > 0) {
      const printMat = (d.productMaterialsFull ?? []).find((p) => String(p.id) === String(d.selectedPrintPricingId))
      if (printMat) {
        const unitPrice = printMat.price != null ? Number(printMat.price) : 0
        if (unitPrice > 0) {
          const sizeRaw = Array.isArray(printMat.selected_sizes) && printMat.selected_sizes.length > 0 ? printMat.selected_sizes[0] : null
          const szLabel = sizeRaw ? (d.sizeOptions.find((s) => s.value === sizeRaw || s.label === sizeRaw)?.label ?? sizeRaw) : "—"
          const colorsPart = formatMaterialColors(printMat.colors)
          const facesPart = formatMaterialFaces(printMat.double_face)
          const printLabel = `${printMat.name}  |  ${szLabel}  |  ${unitPrice.toFixed(2)} ج.م  |  ${colorsPart}  |  ${facesPart}`
          sections.push({
            sectionTitle: "الطباعة",
            parts: [
              {
                label: printLabel,
                quantity: paperQty,
                unitPrice,
                total: paperQty * unitPrice,
              },
            ],
          })
        }
      }
    }

    // 3. السلوفان — إذا اختير "وجهين" يُضاعف سعر السلوفان
    if (d.slovan !== "0" && d.slovan && paperQty > 0) {
      const slovanLabel = d.slovanOptions.find((o) => o.value === d.slovan)?.label ?? ""
      const slovanRow = d.slovanPricing.find(
        (p) => p.typeId === d.slovan && (p.sizeId === d.size || p.sizeLabel === sizeLabel)
      )
      const baseUnitPrice = slovanRow ? findPriceInRange([slovanRow], paperQty) : 0
      const faceMultiplier = d.slovanFaces === "2" ? 2 : 1
      const unitPrice = baseUnitPrice * faceMultiplier
      const total = paperQty * unitPrice
      sections.push({
        sectionTitle: "السلوفان",
        parts: [
          {
            label: d.slovanFaces === "2" ? `${slovanLabel} (وجهين)` : slovanLabel,
            quantity: paperQty,
            unitPrice,
            total,
          },
        ],
      })
    }

    // 4. الريجة (نوع + سعر فقط)
    if (d.rig !== "0" && d.rig && paperQty > 0) {
      const rigLabel = d.rigOptions.find((o) => o.value === d.rig)?.label ?? ""
      const rigRows = d.rigPricing.filter((p) => p.typeId === d.rig)
      const unitPrice = findPriceInRange(rigRows, paperQty)
      const total = paperQty * unitPrice
      sections.push({
        sectionTitle: "الريجة",
        parts: [
          {
            label: rigLabel,
            quantity: paperQty,
            unitPrice,
            total,
          },
        ],
      })
    }

    // 5. التجليد — سجل التسعير: نوع  مقاس  سعر
    if (d.binding !== "0" && d.binding && copies > 0) {
      const bindingRow = d.bindingPricing.find((p) => String(p.id) === String(d.binding))
      if (bindingRow) {
        const unitPrice = findPriceInRange([bindingRow], copies)
        const typeLabel = bindingRow.typeLabel ?? d.bindingOptions.find((o) => o.value === bindingRow.typeId)?.label ?? bindingRow.typeId
        const bindingSizeLabel = bindingRow.sizeLabel ?? bindingRow.sizeId ?? ""
        const bindingLabel = `${typeLabel}  ${bindingSizeLabel}  ${unitPrice.toFixed(2)}`
        sections.push({
          sectionTitle: "التجليد",
          parts: [
            {
              label: bindingLabel,
              quantity: copies,
              unitPrice,
              total: copies * unitPrice,
            },
          ],
        })
      }
    }

    // 6. الغلاف — من تسعير الغلاف (cover-size-pricing) في اعدادات ما قبل الانتاج: مقاس  سعر
    if (d.selectedCoverPricingId !== "0" && d.selectedCoverPricingId) {
      const coverRows = d.coverSizePricing ?? []
      const coverRow = coverRows.find((p) => String(p.id) === String(d.selectedCoverPricingId))
      if (coverRow) {
        const qty = parseInt(String(d.coverQty), 10) || 0
        if (qty > 0) {
          const unitPrice = findPriceInRange([coverRow], qty)
          const sizeLabel = coverRow.sizeLabel ?? coverRow.sizeId ?? "—"
          const coverLabel = `${sizeLabel}  |  ${unitPrice.toFixed(2)} ج.م`
          sections.push({
            sectionTitle: "الغلاف",
            parts: [
              {
                label: coverLabel,
                quantity: qty,
                unitPrice,
                total: qty * unitPrice,
              },
            ],
          })
        }
      }
    }

    d.onPreProductionChange(sections)
    // Fixed-length dependency array so React does not warn about changing size
  }, [
    onPreProductionChange,
    optionsLoading,
    material,
    size,
    selectedPrintPricingId,
    paperCount,
    copyCount,
    slovan,
    slovanFaces,
    rig,
    binding,
    discountMaterial,
    selectedCoverPricingId,
    coverQty,
  ])

  const handleAddProduct = () => {
    if ((window as any).showToast) {
      ;(window as any).showToast("تمت إضافة المنتج (واجهة تجريبية)", "success")
    }
  }

  if (optionsError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 text-sm">
        {optionsError}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {optionsLoading && (
        <p className="text-slate-500 text-sm">جاري تحميل الخيارات والأسعار...</p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* مواصفات المنتج */}
        <Card className="border border-slate-200 bg-white">
          <CardHeader className="py-3 px-4 border-b border-slate-100">
            <CardTitle className="text-base font-semibold text-slate-900">مواصفات المنتج</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>عدد صفحات الملف</Label>
              <Input
                type="text"
                value={pageCount}
                onChange={(e) => setPageCount(e.target.value)}
                maxLength={7}
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>عدد النسخ</Label>
              <Input
                type="text"
                value={copyCount}
                onChange={(e) => setCopyCount(e.target.value)}
                maxLength={7}
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>كمية الورق</Label>
              <Input type="text" value={paperCount} readOnly className="bg-slate-50 border-slate-200" />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="discount-material"
                checked={discountMaterial}
                onCheckedChange={(v) => setDiscountMaterial(!!v)}
              />
              <Label htmlFor="discount-material" className="cursor-pointer">خصم سعر الخامة</Label>
            </div>
            <div className="space-y-2">
              <Label>الطباعة (سجل التسعير)</Label>
              <Select
                value={selectedPrintPricingId}
                onChange={(e) => setSelectedPrintPricingId(e.target.value)}
                className="bg-white border-slate-200"
                disabled={optionsLoading}
              >
                {printOptionsFromProductMaterials.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* الفنش */}
        <Card className="border border-slate-200 bg-white">
          <CardHeader className="py-3 px-4 border-b border-slate-100">
            <CardTitle className="text-base font-semibold text-slate-900">الفنش</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>نوع السلوفان</Label>
              <Select value={slovan} onChange={(e) => setSlovan(e.target.value)} className="bg-white border-slate-200" disabled={optionsLoading}>
                {slovanOptionsWithPrice.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label>اوجه السلوفان</Label>
              <Select value={slovanFaces} onChange={(e) => setSlovanFaces(e.target.value)} className="bg-white border-slate-200">
                {PRINT_FACES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label>الريجة</Label>
              <Select value={rig} onChange={(e) => setRig(e.target.value)} className="bg-white border-slate-200" disabled={optionsLoading}>
                {rigOptionsWithPrice.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label>التجليد</Label>
              <Select value={binding} onChange={(e) => setBinding(e.target.value)} className="bg-white border-slate-200" disabled={optionsLoading}>
                {bindingOptionsFromPricing.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* الغلاف — من سجل التسعير (مثل السلوفان والريجة) */}
        <Card className="border border-slate-200 bg-white">
          <CardHeader className="py-3 px-4 border-b border-slate-100">
            <CardTitle className="text-base font-semibold text-slate-900">الغلاف</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>الغلاف (سجل التسعير)</Label>
              <Select
                value={selectedCoverPricingId}
                onChange={(e) => setSelectedCoverPricingId(e.target.value)}
                className="bg-white border-slate-200"
                disabled={optionsLoading}
              >
                {coverOptionsFromPricing.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
            {selectedCoverPricingId !== "0" && (
              <div className="space-y-2">
                <Label>الكمية</Label>
                <Input
                  type="text"
                  value={coverQty}
                  onChange={(e) => setCoverQty(e.target.value)}
                  maxLength={7}
                  className="bg-white border-slate-200"
                />
              </div>
            )}
            <div className="space-y-2">
              <Input type="text" value={coverNotes} onChange={(e) => setCoverNotes(e.target.value)} placeholder="ملاحظات الغلاف" maxLength={250} className="bg-white border-slate-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* مسار فولدر + ملاحظات + زر إضافة */}
      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-4 space-y-4">
          <div className="space-y-2">
            <Label>مسار فولدر الطباعة</Label>
            <Input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              className="bg-white border-slate-200 text-left font-mono"
              dir="ltr"
            />
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[200px] space-y-2">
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
            <Button type="button" onClick={handleAddProduct} className="bg-slate-900 hover:bg-slate-800 text-white gap-2">
              <Plus className="h-4 w-4" />
              إضافة منتج
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
