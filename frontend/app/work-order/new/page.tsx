"use client"

import React, { Fragment, useState, useEffect, useRef, useCallback, useMemo } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import { 
  ArrowRight, 
  User, 
  Receipt, 
  Save, 
  Package, 
  FileText,
  Phone,
  CheckCircle2,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Search,
  Check,
} from "lucide-react"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { type PreProductionSection, type PreProductionPartRow, type InventoryDeductionSpec } from "@/components/dashboard/new-invoice-print-form-cards"
import {
  WorkOrderView2,
  type PendingDfePrintJob,
} from "@/components/dashboard/work-order-view2"
import type { WorkOrderServiceLineInput } from "@/components/dashboard/work-order-live-summary"
import { SearchableMultiSelect } from "@/components/ui/searchable-multi-select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  workOrderApi,
  clientApi,
  formatPriceProfileLabel,
  productApi,
  productSizeApi,
  productMaterialApi,
  slovanPricingApi,
  rigPricingApi,
  productBindingApi,
  bindingPricingApi,
  productCoverApi,
  coverSizePricingApi,
  printerGroupApi,
  serviceGroupsApi,
  machineApi,
  type Product,
  type ProductItem,
  type SlovanPricingItem,
  type RigPricingItem,
  type BindingPricingItem,
  type CoverSizePricingItem,
  type PrinterGroup,
  type ServiceGroupItem,
  type WorkOrderItemInput,
  type Client,
  type ClientWorkOrderContext,
  type CreateWorkOrderData,
} from "@/lib/api"
import { printExecutionBarcodes, printItemBarcodes } from "@/lib/work-order-item-barcodes"
import { prefetchCashierReceiptAssets, printWorkOrderReceiptWithCashier } from "@/lib/work-order-print"
import {
  WorkOrderSuccessModal,
  type WorkOrderSaveStep,
  type WorkOrderSaveStepState,
} from "@/components/dashboard/work-order-success-modal"
import { cn } from "@/lib/utils"
import {
  flattenProductionStepsOrder,
  formatProductionStepsOrderDisplay,
  normalizeProductionStepsOrder,
} from "@/lib/production-steps-order"

function productHasPrintStep(product: Product): boolean {
  const flat = flattenProductionStepsOrder(product.production_steps_order)
  if (flat.includes("طباعة")) return true
  if (product.printer_group && String(product.printer_group).trim() !== "") return true
  const parts = product.parts ?? []
  return parts.some((p) => {
    const pg =
      (p as { printer_group?: string | null }).printer_group ??
      (p as { printer_group_name?: string | null }).printer_group_name
    if (pg && String(pg).trim() !== "") return true
    const flags = (p as { steps_flags?: { tiba3a?: boolean } }).steps_flags
    if (flags?.tiba3a === true) return true
    const pt = (p as { print_types?: string[] }).print_types
    return Array.isArray(pt) && pt.some((t: string) => String(t).trim() !== "")
  })
}

/** Reserved for multi-print line items when wired; empty keeps legacy `preProductionSections` path */
const EMPTY_PRINT_ITEMS: ReadonlyArray<{ label?: string; total?: number }> = []

const STORAGE_KEY = "newInvoiceClient"

function showAppToast(message: string, type: string): void {
  if (typeof window === "undefined") return
  const w = window as Window & { showToast?: (m: string, t: string) => void }
  w.showToast?.(message, type)
}

const NOTES_MAX_LEN = 5000

function formatStockFailure(res: { message?: string; item?: string; available?: number; required?: number }): string | null {
  if (res.item != null && res.available != null && res.required != null) {
    return `المخزون غير كافٍ: ${res.item}. المتاح ${res.available}، المطلوب ${res.required}.`
  }
  return null
}

function formatValidationErrors(errors?: Record<string, string[]>): string | null {
  if (!errors) return null
  const lines: string[] = []
  for (const [key, msgs] of Object.entries(errors)) {
    if (Array.isArray(msgs) && msgs.length > 0 && msgs[0]) {
      lines.push(`${key}: ${msgs[0]}`)
    }
  }
  return lines.length > 0 ? lines.join(" — ") : null
}

/** Matches backend ClientPricingService::assertBalanceAllowsCharge */
function isClientBalanceInsufficient(opts: {
  amount: number
  balance: number
  commerceType?: 'individual' | 'press'
  creditLimit?: number
}): boolean {
  const amount = Math.round(opts.amount * 100) / 100
  if (amount <= 0) return false
  const balance = Math.round(opts.balance * 100) / 100
  const projected = Math.round((balance - amount) * 100) / 100
  if ((opts.commerceType ?? 'individual') === 'individual') {
    return projected < -0.001
  }
  const floor = -Math.abs(opts.creditLimit ?? 0)
  return projected < floor - 0.001
}

/**
 * Laravel requires every part to include label, quantity, unitPrice, total.
 * JSON.stringify removes keys set to `undefined`, so missing fields cause 422.
 */
function normalizeSectionsForWorkOrderApi(sections: PreProductionSection[]): PreProductionSection[] {
  return sections.map((sec) => {
    const titleRaw = sec.sectionTitle != null ? String(sec.sectionTitle) : ""
    const sectionTitle = titleRaw.trim() ? titleRaw.trim() : "—"
    const partsList = Array.isArray(sec.parts) ? sec.parts : []
    return {
      sectionTitle,
      parts: partsList.map((part) => {
        const q = Number(part.quantity)
        const quantity = Number.isFinite(q) && q >= 0 ? q : 0
        const u = Number(part.unitPrice)
        const unitPrice = Number.isFinite(u) && u >= 0 ? u : 0
        const t = Number(part.total)
        const total = Number.isFinite(t) && t >= 0 ? t : 0
        const label =
          part.label != null && String(part.label).trim() !== "" ? String(part.label).trim() : "—"
        // Do not spread `part` — extra/undefined keys break JSON + Laravel `required|numeric` after middleware.
        const base: PreProductionPartRow = { label, quantity, unitPrice, total }
        if (Array.isArray(part.descriptionLines) && part.descriptionLines.length > 0) {
          base.descriptionLines = part.descriptionLines.map((line) => ({
            label: String(line.label ?? ""),
            value: String(line.value ?? ""),
          }))
        }
        if (part.notes != null && String(part.notes).trim() !== "") {
          base.notes = String(part.notes).trim()
        }
        return base
      }),
    }
  })
}

/** خدمة options (المجموعة / الخدمة) — from service groups dropdown */
const SERVICE_OPTIONS = [
  { value: "28", label: "طباعة ID" },
  { value: "30", label: "قص" },
  { value: "32", label: "ريجة" },
  { value: "35", label: "اوفست" },
  { value: "36", label: "فرق حساب" },
  { value: "37", label: "شبلونة دهبي" },
  { value: "39", label: "تغليف حراري" },
  { value: "40", label: "تصميم" },
  { value: "41", label: "تكعيب" },
  { value: "42", label: "اوبر" },
  { value: "43", label: "علب كروت فاضية" },
  { value: "44", label: "خامة بدون طباعة" },
  { value: "45", label: "جيب فولدر" },
  { value: "46", label: "خدمة مقدمة للعميل" },
  { value: "47", label: "فلاير a4" },
  { value: "48", label: "برشور a4" },
  { value: "49", label: "رول اب" },
  { value: "50", label: "خدمة شحن" },
  { value: "51", label: "البوم" },
  { value: "52", label: "رترو" },
  { value: "53", label: "كلاسيك" },
  { value: "55", label: "فريم" },
  { value: "56", label: "العيسوي هارد كفر" },
  { value: "57", label: "طباعة ملابس ربع جاير - 200 جرام" },
  { value: "58", label: "طباعة ملابس ربع 70% - 200 جرام" },
  { value: "59", label: "طباعة ملابس ربع جاير 250" },
  { value: "60", label: "طباعة ملابس ربع 70% 250" },
  { value: "61", label: "طباعة ملابس 130جرام جاير" },
  { value: "62", label: "طباعة ملابس 130 جرام 70%" },
  { value: "63", label: "بلاطة" },
  { value: "64", label: "طباعة ملابس 200جرام جاير" },
  { value: "65", label: "تعبئة" },
  { value: "66", label: "طباعة خارجية" },
  { value: "67", label: "طباعة صورة 200 جرام بدون سلوفان" },
  { value: "68", label: "طباعة صورة بسلوفان 200 جرام" },
  { value: "69", label: "طباعة صورة بدون بسلوفان 250" },
  { value: "70", label: "طباعة صورة بسلوفان 250 جرام" },
  { value: "71", label: "طباعة استيكر" },
  { value: "72", label: "استيكر تشريح سادة" },
  { value: "73", label: "استيكر تشريح" },
  { value: "74", label: "طباعة الوان kyocera" },
  { value: "75", label: "90 جرام" },
  { value: "76", label: "ضريبة" },
  { value: "77", label: "طباعة صور 150جرام جاير" },
  { value: "78", label: "طباعة 200جرام" },
  { value: "79", label: "طباعة 250 جرام" },
]

/** When المجموعة is "طباعة ID" (28), الخدمة shows these options (from ddlServices). */
const PRINTING_SERVICE_OPTIONS = [
  { value: "1018", label: "طباعة وجه واحد" },
  { value: "1019", label: "طباعة وجهين " },
]

/** When المجموعة is "قص" (30). */
const CUT_SERVICE_OPTIONS = [
  { value: "1014", label: "قص بالنزلة" },
  { value: "1015", label: "قص مفتوح " },
]

/** When المجموعة is "ريجة" (32). */
const RIGA_SERVICE_OPTIONS = [
  { value: "1027", label: "2 ريجة" },
  { value: "1028", label: "3 ريجة" },
  { value: "1029", label: "4 ريجة" },
  { value: "1026", label: "ريجة 1" },
]

/** When المجموعة is "اوفست" (35). */
const OFFSET_SERVICE_OPTIONS = [
  { value: "1036", label: "اوفست " },
]

/** When المجموعة is "فرق حساب" (36). */
const DIFF_CALC_SERVICE_OPTIONS = [
  { value: "1044", label: "فرق حساب بالزيادة" },
]

/** When المجموعة is "شبلونة دهبي" (37). */
const SHABLONA_SERVICE_OPTIONS = [
  { value: "1040", label: "شبلونة كعب فقط" },
  { value: "1038", label: "شبلونة وجه واحد + كعب" },
  { value: "1043", label: "شبلونة وجه واحد بدون كعب " },
  { value: "1041", label: "شبلونة وجهين بدون كعب " },
  { value: "1039", label: "شبلونة وجهين+ كعب" },
]

/** When المجموعة is "تغليف حراري" (39). */
const THERMAL_LAMINATION_SERVICE_OPTIONS = [
  { value: "1045", label: "تغليف حراري a3" },
  { value: "1046", label: "تغليف حراري a4" },
]

const GROUP_SERVICE_MAP: Record<string, { value: string; label: string }[]> = {
  "28": PRINTING_SERVICE_OPTIONS,
  "30": CUT_SERVICE_OPTIONS,
  "32": RIGA_SERVICE_OPTIONS,
  "35": OFFSET_SERVICE_OPTIONS,
  "36": DIFF_CALC_SERVICE_OPTIONS,
  "37": SHABLONA_SERVICE_OPTIONS,
  "39": THERMAL_LAMINATION_SERVICE_OPTIONS,
}

/** Get الخدمة options for a row based on selected المجموعة. */
function getServiceOptionsForGroup(groupValue: string): { value: string; label: string }[] {
  const mapped = GROUP_SERVICE_MAP[groupValue]
  if (mapped) return mapped
  return SERVICE_OPTIONS
}

/**
 * يربط بند أمر الشغل بمجموعة الطابعات من أقسام ما قبل الإنتاج (مراحل الإنتاج).
 * — قسم «ماكينة الطباعة»: اسم المجموعة في parts[0].label
 * — قسم «الطباعة»: المجموعة من القسم التالي إن كان «ماكينة الطباعة»، أو من سطر وصف «ماكينة الطباعة»
 */
function resolvePrinterGroupIdForSection(
  section: PreProductionSection,
  sectionIndex: number,
  sections: PreProductionSection[],
  catalog: PrinterGroup[]
): number | undefined {
  if (!catalog.length) return undefined

  const byName = (raw: string | undefined | null): number | undefined => {
    if (raw == null || raw === "" || raw === "—") return undefined
    const n = raw.split("—")[0].trim()
    if (!n) return undefined
    const hit = catalog.find((g) => g.name.trim() === n)
    return hit?.id
  }

  if (section.sectionTitle === "ماكينة الطباعة") {
    return byName(section.parts[0]?.label)
  }

  const isMainPrint =
    section.sectionTitle === "الطباعة" ||
    (section.sectionTitle.includes("الطباعة") && !section.sectionTitle.includes("ماكينة"))

  if (isMainPrint) {
    const next = sections[sectionIndex + 1]
    if (next?.sectionTitle === "ماكينة الطباعة") {
      return byName(next.parts[0]?.label)
    }
    const desc = section.parts[0]?.descriptionLines
    const line = desc?.find((l) => l.label === "ماكينة الطباعة")
    if (line?.value) return byName(line.value)
  }

  return undefined
}

/** بند «الطباعة» في الفاتورة — يجب أن يتطابق مع تسمية البند في نموذج الطباعة */
const PRINT_INVOICE_LINE_LABEL = "الطباعة"

/** بند طباعة واحد بعد كل ضغطة «اضافة» — الأقسام من NewInvoicePrintForm */
interface OrderItemRow {
  id: number
  sections: PreProductionSection[]
  itemTotal: number
  /** true عند «خصم من مخزون العميل» — سعر سطر الطباعة يسمح أن يكون صفراً */
  inventoryDeduct?: boolean
  /** منتج ديناميكي: واجهة التسعير التفصيلي غير مربوطة بعد */
  skipLinePricingValidation?: boolean
}

/** مفتاح تعيين الماكينة: لكل قسم داخل بند طباعة — يفصل بين بنود متعددة بنفس عنوان القسم */
function resolveMachineAssignmentKey(section: PreProductionSection, orderItems: OrderItemRow[]): string | null {
  for (const oi of orderItems) {
    const idx = oi.sections.indexOf(section)
    if (idx !== -1) return `${oi.id}:${idx}`
  }
  return null
}

/** كل بند في طبقات pre-production (مواصفات الطباعة) يجب أن يملك total > 0 من التسعير باستثناء سطر الورق عند المخزون. */
function validatePreProductionLinePricing(orderItems: OrderItemRow[]): string | null {
  for (const oi of orderItems) {
    if (oi.skipLinePricingValidation) continue
    for (const sec of oi.sections) {
      for (const p of sec.parts) {
        const t = Number(p.total) || 0
        if (t > 0) continue
        if (
          oi.inventoryDeduct &&
          sec.sectionTitle === "الطباعة" &&
          p.label === PRINT_INVOICE_LINE_LABEL
        ) {
          continue
        }
        return `بند بلا سعر صالح: ${sec.sectionTitle} — ${p.label}. راجع التسعير في الإعدادات أو أزل الخيار.`
      }
    }
  }
  return null
}

/** Pricing data for product details (materials, slovan, rig, binding, covers, printer groups) */
interface ProductPricingDetails {
  materials: ProductItem[]
  slovanPricing: SlovanPricingItem[]
  rigPricing: RigPricingItem[]
  bindings: ProductItem[]
  bindingPricing: BindingPricingItem[]
  covers: ProductItem[]
  coverPricing: CoverSizePricingItem[]
  printerGroups: PrinterGroup[]
}

interface ClientInfo {
  id: number
  name: string
  code?: string
  email?: string
  phone?: string
  mobile?: string
  company?: string
  address?: string
}

export default function NewWorkOrderPage() {
  const router = useRouter()
  const [client, setClient] = useState<ClientInfo | null>(null)
  const [clientsList, setClientsList] = useState<Client[]>([])
  const [clientsLoading, setClientsLoading] = useState(false)
  const [clientPickerOpen, setClientPickerOpen] = useState(false)
  const [clientSearch, setClientSearch] = useState("")
  const [printOption, setPrintOption] = useState<"print-paper" | "binding-cover">("print-paper")
  const [serviceOption, setServiceOption] = useState<"services" | "binding" | "slovan">("services")
  const [apiServiceGroups, setApiServiceGroups] = useState<ServiceGroupItem[] | null>(null)
  /** Full client details (commerce_type, balance, credit limit) — fetched when client is set */
  const [clientDetails, setClientDetails] = useState<{
    commerce_type?: 'individual' | 'press'
    discount_percentage?: number
    balance?: number
    balance_credit_limit?: number
  } | null>(null)
  /** Press client pre-execution context (balance + inventory) */
  const [clientContext, setClientContext] = useState<ClientWorkOrderContext | null>(null)
  /** Modal shown when client balance is insufficient */
  const [showInsufficientBalanceModal, setShowInsufficientBalanceModal] = useState(false)
  const [saveProgressOpen, setSaveProgressOpen] = useState(false)
  const [saveProgressSaved, setSaveProgressSaved] = useState(false)
  const [successInvoiceNumber, setSuccessInvoiceNumber] = useState("")
  const [saveProgressPercent, setSaveProgressPercent] = useState(0)
  const [saveProgressLabel, setSaveProgressLabel] = useState("جاري حفظ أمر الشغل")
  const [saveProgressSteps, setSaveProgressSteps] = useState<WorkOrderSaveStep[]>([])
  /** Holds the fully-built payload + pdf file waiting for user confirmation */
  const pendingSaveRef = useRef<{ payload: CreateWorkOrderData & Record<string, unknown>; pdfFile: File | null; localPdfToken?: string } | null>(null)
  const [inventorySource, setInventorySource] = useState<'company' | 'client'>('company')
  const [selectedClientInventoryId, setSelectedClientInventoryId] = useState<number | null>(null)
  const [clientInventoryQuantity, setClientInventoryQuantity] = useState("")
  const [stockError, setStockError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [sheetDeductQty, setSheetDeductQty] = useState("")
  const [sheetSizes, setSheetSizes] = useState<{ id: number; name: string; farkh_type?: string | null }[]>([])
  /** Total paper sheets (ورق) calculated from uploaded PDF files */
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null)
  /** Keep sheet deduct in sync with file paper total until the user edits it manually */
  const sheetDeductAutoRef = useRef(true)
  const [invoiceNotes, setInvoiceNotes] = useState("")
  /** تاريخ التسليم — مطلوب للحفظ */
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().split('T')[0])
  /** إرسال أمر الشغل دون ملفات مرفقة */
  const [withoutFiles, setWithoutFiles] = useState(false)
  /** عند التفعيل: استخدام أسعار قائمة العميل إن وُجدت؛ عند الإيقاف: أسعار النموذج الأساسية */
  const [preferClientPriceList, setPreferClientPriceList] = useState(true)
  /** PDF files for the work order — multiple allowed, max 2GB total; only first is sent to API */
  const [pdfFiles, setPdfFiles] = useState<File[]>([])
  /** HP DFE jobs queued when files are committed — auto-submitted after successful WO save */
  const [pendingDfeJobs, setPendingDfeJobs] = useState<PendingDfePrintJob[]>([])
  const pendingDfeJobsRef = useRef<PendingDfePrintJob[]>([])
  pendingDfeJobsRef.current = pendingDfeJobs
  /** كل ضغطة «اضافة» في نموذج الطباعة تضيف بنداً؛ النموذج يُفرغ تلقائياً لإدخال جديد */
  const [orderItems, setOrderItems] = useState<OrderItemRow[]>([])
  /** خصومات مخزون — تُسجّل مع كل إضافة عند طباعة ورق */
  const [inventoryDeductions, setInventoryDeductions] = useState<InventoryDeductionSpec[]>([])
  const preProductionSections = orderItems.flatMap((i) => i.sections)
  const [additionalParts, setAdditionalParts] = useState<PreProductionPartRow[]>([])

  /** خدمات tab: خدمة rows (المجموعة، الخدمة، السعر، الكمية، ملف) */
  const [serviceItems, setServiceItems] = useState<{
    group: string
    service: string
    unitPrice: number
    quantity: number
    file: File | null
  }[]>([])

  /** منتجات جاهزة tab: selected products with quantity, editable unit price, notes, and full details + pricing */
  const [selectedProducts, setSelectedProducts] = useState<{
    productId: number
    product: Product | null
    quantity: number
    unitPrice: number
    notes: string
    pricing: ProductPricingDetails | null
  }[]>([])
  const [productsList, setProductsList] = useState<Product[]>([])
  const [printSheetCounts, setPrintSheetCounts] = useState<Record<number, number>>({})
  const [productsLoading, setProductsLoading] = useState(false)
  const [loadingProductIds, setLoadingProductIds] = useState<Set<number>>(new Set())
  const [expandedProductIds, setExpandedProductIds] = useState<Set<number>>(new Set())
  const [hidePrices, setHidePrices] = useState(false)
  /** Client-specific price overrides — auto-applied when client has price_list_items */
  const [priceListOverrides, setPriceListOverrides] = useState<Record<string, string>>({})
  const [clientPricesLoading, setClientPricesLoading] = useState(false)

  /** Pass-through so نموذج الطباعة does not re-fetch the same product/service-group APIs */
  const newInvoicePrintFormCatalog = useMemo(
    () => ({
      products: productsList,
      serviceGroups: apiServiceGroups,
      productsLoading: productsLoading,
    }),
    [productsList, apiServiceGroups, productsLoading]
  )

  const servicesSection: PreProductionSection | null =
    serviceItems.length > 0
      ? {
          sectionTitle: "خدمات",
          parts: serviceItems.map((s) => {
            const svc = String(s.service || "").trim()
            let label = SERVICE_OPTIONS.find((o) => o.value === svc)?.label ?? (svc || "خدمة")
            if (svc && apiServiceGroups?.length) {
              const group = apiServiceGroups.find((x) => String(x.value) === String(s.group))
              const inGroup = group?.services.find((x) => String(x.value) === svc || String(x.id) === svc)
              const hit =
                inGroup ??
                apiServiceGroups.flatMap((g) => g.services).find((x) => String(x.value) === svc || String(x.id) === svc)
              if (hit?.name) label = hit.name
            }
            const unit =
              preferClientPriceList && priceListOverrides[`service_${s.service}`] != null
                ? Number(priceListOverrides[`service_${s.service}`])
                : s.unitPrice
            return {
              label,
              quantity: s.quantity,
              unitPrice: unit,
              total: Math.round(s.quantity * unit * 100) / 100,
            }
          }),
        }
      : null

  const productsSection: PreProductionSection | null =
    selectedProducts.filter((p) => p.product).length > 0
      ? {
          sectionTitle: "منتجات جاهزة",
          parts: selectedProducts
            .filter((p) => p.product)
            .map((p) => {
              const productId = (p.product as Product).id
              const unit =
                preferClientPriceList && priceListOverrides[`product_${productId}`] != null
                  ? Number(priceListOverrides[`product_${productId}`])
                  : p.unitPrice
              const total = Math.round(p.quantity * unit * 100) / 100
              const prod = p.product as Product
              const stepsVal =
                Array.isArray(prod.production_steps_order) && prod.production_steps_order.length > 0
                  ? formatProductionStepsOrderDisplay(prod.production_steps_order)
                  : "الطباعة"
              const sheetCount = printSheetCounts[productId]
              const descLines: { label: string; value: string }[] = [
                { label: "مراحل الإنتاج", value: stepsVal },
              ]
              if (sheetCount && sheetCount > 0) {
                descLines.push({ label: "عدد ورق الطباعة", value: String(sheetCount) })
              }
              return {
                label: prod.name,
                descriptionLines: descLines,
                quantity: p.quantity,
                unitPrice: unit,
                total,
                notes: p.notes || undefined,
              }
            }),
        }
      : null

  const additionalSection: PreProductionSection | null =
    additionalParts.length > 0 ? { sectionTitle: "بنود إضافية", parts: additionalParts } : null

  const allSections: PreProductionSection[] = [
    ...preProductionSections,
    ...(servicesSection ? [servicesSection] : []),
    ...(productsSection ? [productsSection] : []),
    ...(additionalSection ? [additionalSection] : []),
  ]

  const grandTotal = useMemo(() => {
    const sectionsSum = allSections.reduce(
      (sum, s) => sum + s.parts.reduce((pSum, p) => pSum + p.total, 0),
      0
    )
    const paperPartTotalToExclude =
      inventoryDeductions.some((d) => d.deduct_from_client)
        ? (() => {
            const printSection = allSections.find((s) => s.sectionTitle === "الطباعة")
            const firstPart = printSection?.parts?.[0]
            return firstPart ? Number(firstPart.total) : 0
          })()
        : 0
    return Math.max(0, sectionsSum - paperPartTotalToExclude)
  }, [allSections, inventoryDeductions])

  const handleAdditionalPartChange = (partIdx: number, field: "label" | "unitPrice", value: string | number) => {
    setAdditionalParts((prev) =>
      prev.map((p, i) => {
        if (i !== partIdx) return p
        if (field === "label") return { ...p, label: String(value) }
        const u = Number(value) || 0
        return { ...p, unitPrice: u, total: Math.round(p.quantity * u * 100) / 100 }
      })
    )
  }

  const addAdditionalPart = () => {
    setAdditionalParts((prev) => [...prev, { label: "بند جديد", quantity: 1, unitPrice: 0, total: 0 }])
  }

  const removeAdditionalPart = (partIdx: number) => {
    setAdditionalParts((prev) => prev.filter((_, i) => i !== partIdx))
  }

  const addServiceItem = () => {
    setServiceItems((prev) => [
      ...prev,
      { group: "", service: "", unitPrice: 0, quantity: 1, file: null },
    ])
  }
  const removeServiceItem = (idx: number) => {
    setServiceItems((prev) => prev.filter((_, i) => i !== idx))
  }
  const updateServiceItem = (
    idx: number,
    field: "group" | "service" | "unitPrice" | "quantity" | "file",
    value: string | number | File | null
  ) => {
    setServiceItems((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s
        if (field === "file") return { ...s, file: value as File | null }
        if (field === "group") {
          const newGroup = String(value)
          const allowedServices = getServiceOptionsForGroupRow(newGroup).map((o) => o.value)
          const keepService = s.service && allowedServices.includes(s.service)
          const newService = keepService ? s.service : ""
          const unitPrice = newService ? getServiceUnitPrice(newGroup, newService) : 0
          return { ...s, group: newGroup, service: newService, unitPrice }
        }
        if (field === "service") {
          const newService = String(value)
          const unitPrice = getServiceUnitPrice(s.group, newService)
          return { ...s, service: newService, unitPrice }
        }
        if (field === "quantity") return { ...s, quantity: Number(value) || 0 }
        return { ...s, unitPrice: Number(value) || 0 }
      })
    )
  }

  const fetchProductDetailsAndPricing = (id: number, product: Product) => {
    setLoadingProductIds((prev) => new Set(prev).add(id))
    ;(async () => {
      try {
        const [productRes, matRes, slovanRes, rigRes, bindRes, bindPriceRes, coverRes, coverPriceRes, pgRes] = await Promise.all([
          productApi.get(id),
          productMaterialApi.getAll(),
          slovanPricingApi.getAll(),
          rigPricingApi.getAll(),
          productBindingApi.getAll(),
          bindingPricingApi.getAll(),
          productCoverApi.getAll(),
          coverSizePricingApi.getAll(),
          printerGroupApi.getAll(),
        ])
        const fullProduct: Product | null = productRes.success && productRes.data ? productRes.data : product
        const pricing: ProductPricingDetails = {
          materials: matRes.success && matRes.data ? matRes.data : [],
          slovanPricing: slovanRes.success && slovanRes.data && Array.isArray(slovanRes.data) ? slovanRes.data : [],
          rigPricing: rigRes.success && rigRes.data && Array.isArray(rigRes.data) ? rigRes.data : [],
          bindings: bindRes.success && bindRes.data ? bindRes.data : [],
          bindingPricing: bindPriceRes.success && bindPriceRes.data && Array.isArray(bindPriceRes.data) ? bindPriceRes.data : [],
          covers: coverRes.success && coverRes.data ? coverRes.data : [],
          coverPricing: coverPriceRes.success && coverPriceRes.data && Array.isArray(coverPriceRes.data) ? coverPriceRes.data : [],
          printerGroups: pgRes.success && pgRes.data ? pgRes.data : [],
        }
        setSelectedProducts((prev) =>
          prev.map((p) =>
            p.productId === id
              ? {
                  ...p,
                  product: fullProduct,
                  unitPrice: fullProduct?.total_price ?? p.unitPrice,
                  pricing,
                }
              : p
          )
        )
      } finally {
        setLoadingProductIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
    })()
  }

  const addSelectedProduct = (product: Product) => {
    const id = product.id
    setSelectedProducts((prev) => [
      ...prev,
      {
        productId: id,
        product,
        quantity: 1,
        unitPrice: product.total_price ?? 0,
        notes: "",
        pricing: null,
      },
    ])
    fetchProductDetailsAndPricing(id, product)
  }

  const handleReadyProductsChange = (ids: string[]) => {
    const nextIds = ids.map(Number)
    const currentIds = new Set(selectedProducts.map((p) => p.productId))
    const toAddIds = nextIds.filter((id) => !currentIds.has(id))
    setSelectedProducts((prev) => {
      const keep = prev.filter((p) => nextIds.includes(p.productId))
      const newEntries = toAddIds
        .map((id) => {
          const product = productsList.find((p) => p.id === id)
          if (!product) return null
          return {
            productId: id,
            product,
            quantity: 1,
            unitPrice: product.total_price ?? 0,
            notes: "",
            pricing: null as ProductPricingDetails | null,
          }
        })
        .filter((x): x is NonNullable<typeof x> => x != null)
      return [...keep, ...newEntries]
    })
    setExpandedProductIds((prev) => {
      const next = new Set(prev)
      selectedProducts.forEach((p) => {
        if (!nextIds.includes(p.productId)) next.delete(p.productId)
      })
      return next
    })
    toAddIds.forEach((id) => {
      const product = productsList.find((p) => p.id === id)
      if (product) fetchProductDetailsAndPricing(id, product)
    })
  }
  const setSelectedProductQuantity = (productId: number, quantity: number) => {
    setSelectedProducts((prev) =>
      prev.map((p) => (p.productId === productId ? { ...p, quantity: quantity >= 0 ? quantity : 0 } : p))
    )
  }
  const setSelectedProductNotes = (productId: number, notes: string) => {
    setSelectedProducts((prev) => prev.map((p) => (p.productId === productId ? { ...p, notes } : p)))
  }
  const setSelectedProductUnitPrice = (productId: number, unitPrice: number) => {
    setSelectedProducts((prev) => prev.map((p) => (p.productId === productId ? { ...p, unitPrice: unitPrice >= 0 ? unitPrice : 0 } : p)))
  }
  const removeSelectedProduct = (productId: number) => {
    setSelectedProducts((prev) => prev.filter((p) => p.productId !== productId))
  }

  useEffect(() => {
    const load = async () => {
      setProductsLoading(true)
      const res = await productApi.getAll()
      if (res.success && res.data) setProductsList(res.data)
      setProductsLoading(false)
    }
    load()
  }, [])

  useEffect(() => {
    serviceGroupsApi
      .getAll()
      .then((res) => {
        if (res.success && res.data != null) {
          setApiServiceGroups(Array.isArray(res.data) ? res.data : [])
        } else {
          setApiServiceGroups([])
        }
      })
      .catch(() => {
        setApiServiceGroups([])
      })
  }, [])

  const serviceGroupOptions = React.useMemo(
    () => (apiServiceGroups?.length ? apiServiceGroups.map((g) => ({ value: g.value, label: g.name })) : SERVICE_OPTIONS),
    [apiServiceGroups]
  )
  const getServiceOptionsForGroupRow = React.useCallback(
    (groupValue: string) => {
      if (apiServiceGroups?.length) {
        const g = apiServiceGroups.find((x) => x.value === groupValue)
        if (g) return g.services.map((s) => ({ value: s.value, label: s.name }))
      }
      const mapped = GROUP_SERVICE_MAP[groupValue]
      if (mapped) return mapped
      return SERVICE_OPTIONS
    },
    [apiServiceGroups]
  )

  const getServiceUnitPrice = React.useCallback(
    (groupValue: string, serviceValue: string): number => {
      if (!apiServiceGroups?.length || !groupValue || !serviceValue) return 0
      const g = apiServiceGroups.find((x) => x.value === groupValue)
      if (!g) return 0
      const s = g.services.find((x) => x.value === serviceValue)
      if (!s?.price) return 0
      const n = parseFloat(String(s.price))
      return Number.isFinite(n) ? n : 0
    },
    [apiServiceGroups]
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY)
      if (raw) {
        const data = JSON.parse(raw) as ClientInfo
        setClient(data)
      } else {
        router.replace("/")
      }
    } catch {
      router.replace("/")
    }
  }, [router])

  useEffect(() => {
    setClientsLoading(true)
    clientApi
      .getAll()
      .then((res) => {
        if (res.success && res.data) setClientsList(res.data)
      })
      .catch(() => setClientsList([]))
      .finally(() => setClientsLoading(false))
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}")
      const role = (user?.role || "").toString().toLowerCase()
      setHidePrices(role === "employee")
    } catch {
      setHidePrices(false)
    }
  }, [])

  const handleBack = () => {
    router.back()
  }

  const resetInvoiceForm = () => {
    setPrintOption("print-paper")
    setServiceOption("services")
    setClientDetails(null)
    setClientContext(null)
    setShowInsufficientBalanceModal(false)
    pendingSaveRef.current = null
    setInventorySource("company")
    setSelectedClientInventoryId(null)
    setClientInventoryQuantity("")
    setStockError(null)
    setSaveError(null)
    setSheetDeductQty("")
    sheetDeductAutoRef.current = true
    setPdfPageCount(null)
    setInvoiceNotes("")
    setDeliveryDate(new Date().toISOString().split("T")[0])
    setWithoutFiles(false)
    setPreferClientPriceList(true)
    setPdfFiles([])
    setPendingDfeJobs([])
    pendingDfeJobsRef.current = []
    setOrderItems([])
    setInventoryDeductions([])
    setAdditionalParts([])
    setServiceItems([])
    setSelectedProducts([])
    setPrintSheetCounts({})
    setLoadingProductIds(new Set())
    setExpandedProductIds(new Set())
    setPriceListOverrides({})
    setMachineAssignments({})
  }

  const handleChangeClient = (next: Client) => {
    if (client?.id === next.id) {
      setClientPickerOpen(false)
      setClientSearch("")
      return
    }
    const info: ClientInfo = {
      id: next.id,
      name: next.name,
      code: next.code,
      email: next.email,
      phone: next.phone,
      mobile: next.mobile,
      company: next.company,
      address: next.address,
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(info))
    } catch {
      /* ignore quota errors */
    }
    resetInvoiceForm()
    setClient(info)
    setClientPickerOpen(false)
    setClientSearch("")
  }

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase()
    if (!q) return clientsList
    return clientsList.filter((c) =>
      [c.name, c.code, c.company, c.mobile, c.phone, c.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    )
  }, [clientsList, clientSearch])

  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void prefetchCashierReceiptAssets()
  }, [])

  /** machineAssignments: maps sectionTitle → machine_id for operator tracking */
  const [machineAssignments, setMachineAssignments] = useState<Record<string, number>>({})

  /** كتالوج مجموعات الطابعات — لربط بنود أمر الشغل بمجموعة (مراحل الإنتاج) */
  const [printerGroupsCatalog, setPrinterGroupsCatalog] = useState<PrinterGroup[]>([])

  useEffect(() => {
    printerGroupApi
      .getAll()
      .then((res) => {
        if (res.success && res.data) setPrinterGroupsCatalog(res.data)
      })
      .catch(() => { /* optional */ })
  }, [])

  const serviceLabelForRow = useCallback(
    (row: WorkOrderServiceLineInput): string => {
      const svc = row.service ? String(row.service) : ""
      const grp = row.group ? String(row.group) : ""
      if (!svc) return "خدمة"

      if (apiServiceGroups?.length) {
        const g = apiServiceGroups.find((x) => String(x.value) === grp)
        const inGroup = g?.services.find(
          (x) => String(x.value) === svc || String(x.id) === svc
        )
        if (inGroup?.name) return inGroup.name
        for (const ag of apiServiceGroups) {
          const hit = ag.services.find(
            (x) => String(x.value) === svc || String(x.id) === svc
          )
          if (hit?.name) return hit.name
        }
      }

      for (const opts of Object.values(GROUP_SERVICE_MAP)) {
        const hit = opts.find((o) => String(o.value) === svc)
        if (hit) return hit.label
      }
      const flat = SERVICE_OPTIONS.find((o) => String(o.value) === svc)
      if (flat) return flat.label
      return svc
    },
    [apiServiceGroups]
  )

  /** Fetch full client details (commerce_type, balance, price_list_items) and auto-apply client prices */
  useEffect(() => {
    if (!client?.id) {
      setClientDetails(null)
      setPriceListOverrides({})
      return
    }
    setClientPricesLoading(true)
    clientApi.getById(client.id).then((res) => {
      setClientPricesLoading(false)
      if (res.success && res.data) {
        setClientDetails({
          commerce_type: res.data.commerce_type === 'press' ? 'press' : 'individual',
          discount_percentage:
            res.data.discount_percentage != null ? Number(res.data.discount_percentage) : undefined,
          balance: res.data.balance != null ? Number(res.data.balance) : undefined,
          balance_credit_limit:
            res.data.balance_credit_limit != null ? Number(res.data.balance_credit_limit) : 0,
        })
        // Auto-apply client special prices if they exist
        if (res.data.price_list_items && Array.isArray(res.data.price_list_items) && res.data.price_list_items.length > 0) {
          const overrides: Record<string, string> = {}
          res.data.price_list_items.forEach((item: { key: string; price?: string }) => {
            if (item.key && item.price != null && item.price !== "") overrides[item.key] = String(item.price)
          })
          setPriceListOverrides(overrides)
        } else {
          setPriceListOverrides({})
        }
      } else {
        setClientDetails(null)
        setPriceListOverrides({})
      }
    }).catch(() => {
      setClientPricesLoading(false)
      setClientDetails(null)
      setPriceListOverrides({})
    })
  }, [client?.id])

  /** Fetch press client context (balance + inventory) when a press client is selected */
  useEffect(() => {
    if (clientDetails?.commerce_type === 'press' && client?.id) {
      clientApi.workOrderContext(client.id).then((res) => {
        if (res.success && res.data) setClientContext(res.data)
        else setClientContext(null)
      }).catch(() => setClientContext(null))
    } else {
      setClientContext(null)
      setInventorySource('company')
      setSelectedClientInventoryId(null)
    }
  }, [clientDetails?.commerce_type, client?.id])

  useEffect(() => {
    productSizeApi.getAll().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setSheetSizes(res.data as { id: number; name: string; farkh_type?: string | null }[])
      }
    }).catch(() => setSheetSizes([]))
  }, [])

  // Auto-fill inventory paper deduct from total sheets calculated off uploaded PDFs.
  useEffect(() => {
    if (!sheetDeductAutoRef.current) return
    if (pdfPageCount != null && pdfPageCount > 0) {
      setSheetDeductQty(String(pdfPageCount))
    } else if (pdfFiles.length === 0) {
      setSheetDeductQty("")
    }
  }, [pdfPageCount, pdfFiles.length])

  const handlePendingPrintJobs = useCallback((jobs: PendingDfePrintJob[]) => {
    if (jobs.length === 0) return
    setPendingDfeJobs((prev) => [...prev, ...jobs])
    setPdfFiles((prev) => {
      const names = new Set(prev.map((f) => `${f.name}:${f.size}:${f.lastModified}`))
      let changed = false
      const merged = [...prev]
      for (const job of jobs) {
        const key = job.stagingToken
          ? `staged:${job.stagingToken}`
          : `${job.file.name}:${job.file.size}:${job.file.lastModified}`
        if (!names.has(key)) {
          names.add(key)
          merged.push(job.file)
          changed = true
        }
      }
      return changed ? merged : prev
    })
  }, [])

  const setSaveStep = useCallback((key: string, state: WorkOrderSaveStepState) => {
    setSaveProgressSteps((prev) => prev.map((step) => (step.key === key ? { ...step, state } : step)))
  }, [])

  const beginSaveProgress = useCallback((steps: WorkOrderSaveStep[], label: string) => {
    setSaveProgressSaved(false)
    setSuccessInvoiceNumber("")
    setSaveProgressPercent(4)
    setSaveProgressLabel(label)
    setSaveProgressSteps(steps)
    setSaveProgressOpen(true)
  }, [])

  const closeSaveProgress = useCallback(() => {
    setSaveProgressOpen(false)
    setSaveProgressSaved(false)
    setSaveProgressPercent(0)
    setSaveProgressSteps([])
  }, [])

  const submitPendingDfeJobs = useCallback(async (
    workOrderId?: number,
    onProgress?: (percent: number, label: string) => void
  ): Promise<void> => {
    const jobs = pendingDfeJobsRef.current
    if (jobs.length === 0) return

    let okCount = 0
    const failures: string[] = []
    for (let index = 0; index < jobs.length; index++) {
      const job = jobs[index]!
      const jobName = job.file.name.replace(/\.pdf$/i, "")
      const formData = new FormData()
      if (!job.stagingToken) {
        formData.append("pdf", job.file, job.file.name)
      }
      formData.append("job_name", jobName)
      formData.append("copies", String(Math.max(1, job.copies)))
      formData.append("faces", job.faces)
      formData.append("colors", job.colors || "1")
      formData.append("submit_mode", job.submitMode || "queue")
      if (workOrderId && workOrderId > 0) {
        formData.append("work_order_id", String(workOrderId))
      }
      const pages = job.pages != null && job.pages > 0 ? job.pages : null
      if (pages != null) {
        // Clicks = عدد الألوان × صفحات الملف × الكمية
        const colorFactor = (() => {
          const c = String(job.colors || "1").toLowerCase()
          if (c === "black" || c === "inkjet" || c === "اسود" || c === "أسود") return 1
          const n = Number(c)
          return Number.isFinite(n) && n > 0 ? Math.min(7, Math.floor(n)) : 1
        })()
        formData.append("pages", String(pages))
        formData.append(
          "estimated_impressions",
          String(colorFactor * pages * Math.max(1, job.copies))
        )
      }
      try {
        onProgress?.(
          Math.round((index / jobs.length) * 100),
          `جاري نسخ ${job.file.name} إلى الماكينة`
        )
        const pages = job.pages != null && job.pages > 0 ? job.pages : undefined
        const colorFactor = (() => {
          const c = String(job.colors || "1").toLowerCase()
          if (c === "black" || c === "inkjet" || c === "اسود" || c === "أسود") return 1
          const n = Number(c)
          return Number.isFinite(n) && n > 0 ? Math.min(7, Math.floor(n)) : 1
        })()
        const printPayload = {
          job_name: jobName,
          copies: Math.max(1, job.copies),
          faces: job.faces,
          colors: job.colors || "1",
          submit_mode: job.submitMode || "queue",
          pages,
          estimated_impressions: pages ? colorFactor * pages * Math.max(1, job.copies) : undefined,
        }
        let printRes = workOrderId && workOrderId > 0 && index === 0
          ? await machineApi.submitStoredPrintJob(job.machineId, {
              work_order_id: workOrderId,
              ...printPayload,
            })
          : null
        const storedMissing = (printRes?.message || "").includes("غير محفوظ")
        if ((!printRes || storedMissing) && job.stagingToken) {
          printRes = await machineApi.submitStagedPrintJob(job.machineId, {
            staging_token: job.stagingToken,
            work_order_id: workOrderId && workOrderId > 0 ? workOrderId : undefined,
            ...printPayload,
          })
        } else if (!printRes || storedMissing) {
          printRes = await machineApi.submitPrintJob(job.machineId, formData, (uploadPct) => {
            const overall = Math.round(((index + uploadPct / 100) / jobs.length) * 100)
            onProgress?.(overall, `جاري رفع ${job.file.name} (${uploadPct}%)`)
          })
        }
        if (printRes.success) {
          onProgress?.(
            Math.round(((index + 1) / jobs.length) * 100),
            `تم إرسال ${job.file.name} من الملف المحفوظ`
          )
        }
        if (printRes.success) okCount += 1
        else failures.push(`${job.file.name}: ${printRes.message || "فشل الإرسال"}`)
      } catch {
        failures.push(`${job.file.name}: تعذر الاتصال بخادم الطباعة`)
      }
      onProgress?.(Math.round(((index + 1) / jobs.length) * 100), `تم إرسال ${index + 1} من ${jobs.length}`)
    }

    setPendingDfeJobs([])
    if (failures.length === 0) {
      showAppToast(`تم إرسال ${okCount} ملف تلقائياً إلى طابور الطابعة`, "success")
    } else {
      showAppToast(
        `حفظ أمر الشغل تم — إرسال الطابعة: نجح ${okCount}، فشل: ${failures.join(" | ")}`,
        "warning"
      )
    }
  }, [])

  const handleSave = async (asDraft = false) => {
    if (!client?.id) return
    const hasAnyItem =
      orderItems.length > 0 ||
      serviceItems.some((s) => s.service) ||
      selectedProducts.length > 0 ||
      additionalParts.length > 0
    if (!hasAnyItem) {
      showAppToast("يرجى إضافة عنصر واحد على الأقل من أي تبويب", "error")
      return
    }
    if (!deliveryDate.trim()) {
      showAppToast("يرجى تحديد تاريخ التسليم", "error")
      return
    }
    if (allSections.length === 0) {
      showAppToast("أضف على الأقل بنداً واحداً", "error")
      return
    }
    const preLineErr = validatePreProductionLinePricing(orderItems)
    if (preLineErr) {
      showAppToast(preLineErr, "error")
      return
    }
    if (clientDetails?.commerce_type === "press" && inventorySource === "client") {
      const qty = parseInt(clientInventoryQuantity, 10)
      const selectedItem = clientContext?.client_inventory.find((item) => item.id === selectedClientInventoryId)
      if (!selectedClientInventoryId || !selectedItem?.unit || !Number.isFinite(qty) || qty < 1) {
        showAppToast("أدخل كمية الخامة ووحدتها من مخزون العميل قبل الحفظ", "error")
        return
      }
    }
    setSaving(true)
    const hasPdf = pdfFiles.length > 0
    const hasDfeJobs = !asDraft && pendingDfeJobsRef.current.length > 0
    beginSaveProgress(
      [
        { key: "save", label: hasPdf ? "حفظ أمر الشغل والملف" : "حفظ أمر الشغل", state: "run" },
        { key: "execution", label: "بدء التنفيذ", state: asDraft ? "skip" : "wait" },
        { key: "receipt", label: "طباعة إيصال العميل", state: asDraft ? "skip" : "wait" },
        { key: "printer", label: "إرسال الملفات للطابعة", state: hasDfeJobs ? "wait" : "skip" },
        { key: "barcodes", label: "طباعة باركود التنفيذ", state: asDraft ? "skip" : "wait" },
      ],
      hasPdf
        ? (pendingDfeJobsRef.current.some((job) => job.stagingToken) ? "جاري حفظ أمر الشغل ونقل الملف" : "جاري رفع الملف وحفظ أمر الشغل")
        : "جاري حفظ أمر الشغل"
    )

    const sectionsPayload = normalizeSectionsForWorkOrderApi(allSections)

    // Build work_order_items from sections that have a machine assigned
    const sectionsWithParts = allSections
      .map((section, sectionIndex) => ({ section, sectionIndex }))
      .filter(({ section }) => section.parts && section.parts.length > 0)

    const workOrderItems: WorkOrderItemInput[] = sectionsWithParts
      .map(({ section, sectionIndex }, idx) => {
        const assignKey =
          resolveMachineAssignmentKey(section, orderItems) ?? `title:${section.sectionTitle}`
        const machineId =
          machineAssignments[assignKey] ?? machineAssignments[section.sectionTitle] ?? 0

        const printerGroupId = resolvePrinterGroupIdForSection(
          section,
          sectionIndex,
          allSections,
          printerGroupsCatalog
        )

        return {
          machine_id: machineId,
          item_name: section.sectionTitle,
          quantity: section.parts.reduce((sum, p) => sum + (p.quantity ?? 1), 0),
          process_steps: [section.sectionTitle],
          sort_order: idx,
          ...(printerGroupId != null ? { printer_group_id: printerGroupId } : {}),
        }
      })
      // Allow items with printer_group_id even without a machine assignment (group-only tracking)
      .filter((item) => item.machine_id > 0 || (item.printer_group_id != null && item.printer_group_id > 0))

    if (workOrderItems.length > 0 && workOrderItems.length < sectionsWithParts.length) {
      showAppToast("تنبيه: بعض الأقسام لم يتم تعيين ماكينة لها — لن يتم تتبعها.", "warning")
    }

    // Laravel validates delivery_date with the `date` rule — use YYYY-MM-DD only (datetime strings often return 422).
    const deliveryDatePayload = deliveryDate.trim() || undefined

    const notesPayload = invoiceNotes.trim() || undefined
    const notesCapped =
      notesPayload != null && notesPayload.length > NOTES_MAX_LEN
        ? notesPayload.slice(0, NOTES_MAX_LEN)
        : notesPayload

    const totalPayload =
      Number.isFinite(grandTotal) && !Number.isNaN(grandTotal) ? Math.round(grandTotal * 100) / 100 : 0

    const readyProducts = (selectedProducts ?? [])
      .filter((sp) => typeof sp.productId === "number" && sp.productId > 0)
      .map((sp) => {
        const full = productsList.find((p) => p.id === sp.productId)
        const sc =
          full && productHasPrintStep(full) ? printSheetCounts[sp.productId] ?? 0 : 0
        return {
          product_id: sp.productId,
          quantity: Math.max(1, Math.floor(Number(sp.quantity) || 1)),
          ...(sc > 0 ? { sheet_count: sc } : {}),
        }
      })

    const readyProductItems = (selectedProducts ?? [])
      .filter((sp) => typeof sp.productId === "number" && sp.productId > 0)
      .map((sp) => {
        const full = productsList.find((p) => p.id === sp.productId)
        const hasPrint = Boolean(full && productHasPrintStep(full))
        const sc = hasPrint ? printSheetCounts[sp.productId] ?? 0 : 0
        return {
          product_id: sp.productId,
          quantity: Math.max(1, Math.floor(Number(sp.quantity) || 1)),
          sheet_count: hasPrint && sc > 0 ? sc : null,
        }
      })

    const payload: {
      client_id: number
      delivery_date?: string
      notes?: string
      without_files: boolean
      print_option: typeof printOption
      service_option: typeof serviceOption
      sections: PreProductionSection[]
      total: number
      inventory_deductions?: InventoryDeductionSpec[]
      work_order_items?: WorkOrderItemInput[]
      ready_products?: { product_id: number; quantity: number; sheet_count?: number }[]
      ready_product_items?: { product_id: number; quantity: number; sheet_count: number | null }[]
      payment_type?: 'instant' | 'from_balance'
      inventory_source?: 'company' | 'client'
      client_inventory_id?: number | null
      client_inventory_quantity?: number
      client_inventory_unit?: string
      page_count?: number
      status?: "draft" | "pending"
      pending_reason?: "insufficient_balance"
      pending_note?: string
    } = {
      client_id: Math.trunc(Number(client.id)),
      delivery_date: deliveryDatePayload,
      notes: notesCapped,
      without_files: withoutFiles,
      print_option: printOption,
      service_option: serviceOption,
      sections: sectionsPayload,
      total: totalPayload,
    }
    if (clientDetails?.commerce_type === 'press') {
      payload.payment_type = 'from_balance'
      payload.inventory_source = inventorySource
      payload.client_inventory_id = inventorySource === 'client' ? selectedClientInventoryId : null
      if (inventorySource === 'client' && selectedClientInventoryId) {
        const selectedItem = clientContext?.client_inventory.find((item) => item.id === selectedClientInventoryId)
        const qty = parseInt(clientInventoryQuantity, 10)
        if (Number.isFinite(qty) && qty > 0) payload.client_inventory_quantity = qty
        if (selectedItem?.unit) payload.client_inventory_unit = selectedItem.unit
      }
    }
    if (pdfPageCount && pdfPageCount > 0) payload.page_count = pdfPageCount
    const sheetQty = parseInt(sheetDeductQty, 10)
    const sheetSize = sheetSizes.find((size) => Boolean(size.farkh_type))
    const sheetLines = sheetQty > 0 && sheetSize
      ? [{ farkh_type: String(sheetSize.farkh_type), product_size_id: sheetSize.id, sheet_quantity: sheetQty }]
      : []
    const deductionLines = [...inventoryDeductions, ...sheetLines]
    if (deductionLines.length > 0) payload.inventory_deductions = deductionLines
    if (asDraft) payload.status = "draft"
    if (workOrderItems.length > 0) payload.work_order_items = workOrderItems
    if (readyProducts.length > 0) {
      payload.ready_products = readyProducts
      payload.ready_product_items = readyProductItems
    }
    // Only send the first PDF file to the API (backend supports one file)
    const firstPdf = pdfFiles.length > 0 ? pdfFiles[0] : null
    const firstLocalPdfToken = pendingDfeJobsRef.current.find((job) => job.stagingToken)?.stagingToken || ""

    const balance =
      clientContext?.balance ??
      (clientDetails?.balance != null ? clientDetails.balance : null)
    const creditLimit =
      clientContext?.balance_credit_limit ??
      clientDetails?.balance_credit_limit ??
      0
    const balanceBlocked =
      !asDraft &&
      balance != null &&
      isClientBalanceInsufficient({
        amount: totalPayload,
        balance,
        commerceType: clientDetails?.commerce_type,
        creditLimit,
      })

    if (balanceBlocked) {
      pendingSaveRef.current = {
        payload: payload as CreateWorkOrderData & Record<string, unknown>,
        pdfFile: firstPdf,
        localPdfToken: firstLocalPdfToken,
      }
      setSaving(false)
      closeSaveProgress()
      setShowInsufficientBalanceModal(true)
      return
    }

    if (firstLocalPdfToken) {
      setSaveProgressLabel("جاري حفظ أمر الشغل ونقل الملف")
      setSaveProgressPercent(18)
    } else if (firstPdf) {
      setSaveProgressLabel("جاري رفع الملف")
    }
    let res: Awaited<ReturnType<typeof workOrderApi.create>>
    let serverWaitTimer: number | null = null
    try {
      res = firstLocalPdfToken
        ? await workOrderApi.create({ ...payload, local_pdf_token: firstLocalPdfToken } as CreateWorkOrderData)
        : firstPdf
        ? await workOrderApi.createWithPdf((() => {
            const formData = new FormData()
            formData.append("data", JSON.stringify(payload))
            formData.append("pdf_file", firstPdf, firstPdf.name)
            return formData
          })(), (uploadPct) => {
            setSaveProgressPercent(6 + Math.round(uploadPct * 0.26))
            setSaveProgressLabel(
              uploadPct >= 100 ? "جاري معالجة الحفظ على السيرفر" : `جاري رفع الملف (${uploadPct}%)`
            )
            if (uploadPct >= 100 && serverWaitTimer == null) {
              const startedAt = Date.now()
              serverWaitTimer = window.setInterval(() => {
                const extra = Math.min(5, Math.floor((Date.now() - startedAt) / 1000))
                setSaveProgressPercent((prev) => Math.max(prev, 32 + extra))
              }, 1000)
            }
          })
        : await workOrderApi.create(payload)
    } catch (error) {
      setSaving(false)
      closeSaveProgress()
      const shown = error instanceof Error ? error.message : "فشل حفظ الفاتورة"
      setSaveError(shown)
      showAppToast(shown, "error")
      return
    } finally {
      if (serverWaitTimer != null) window.clearInterval(serverWaitTimer)
    }
    if (res.success && res.data) {
      setStockError(null)
      const createdId = res.data.id
      const inv = res.data.invoice_number
      const createdStatus = res.data.status
      const completedSave = !asDraft && createdStatus !== "draft" && createdStatus !== "pending"
      if (!completedSave) setSaving(false)
      const successShownAt = Date.now()
      setSaveStep("save", "done")
      setSaveProgressSaved(true)
      setSuccessInvoiceNumber(inv)
      setSaveProgressPercent(38)
      setSaveProgressLabel("تم حفظ أمر الشغل")
      if (createdStatus === "pending") {
        setSaveStep("execution", "skip")
        setSaveStep("receipt", "skip")
        setSaveStep("barcodes", "skip")
      }
      if (asDraft || createdStatus === "draft") {
        setSaveStep("execution", "skip")
        setSaveStep("receipt", "skip")
        setSaveStep("printer", "skip")
        setSaveStep("barcodes", "skip")
      }

      const dfePromise =
        !asDraft && createdStatus !== "draft" && pendingDfeJobsRef.current.length > 0
          ? (async () => {
              setSaveStep("printer", "run")
              setSaveProgressLabel("جاري نسخ الملف للماكينة")
              try {
                await submitPendingDfeJobs(createdId, (pct, label) => {
                  setSaveProgressPercent(50 + Math.round(pct * 0.3))
                  setSaveProgressLabel(label)
                })
                setSaveStep("printer", "done")
              } catch {
                setSaveStep("printer", "fail")
              }
            })()
          : Promise.resolve().then(() => {
              setPendingDfeJobs([])
              setSaveStep("printer", "skip")
            })

      // Backend already starts execution on normal confirmed saves.
      // Print barcodes from create response; only call /start if somehow still not_started.
      if (!asDraft && createdStatus !== "pending" && createdStatus !== "draft") {
        let execData = res.data
        const alreadyStarted =
          (execData.execution_status ?? "not_started") !== "not_started" ||
          Boolean(execData.execution_barcode_start)
        setSaveStep("execution", alreadyStarted ? "done" : "run")
        setSaveProgressPercent(44)
        let startError = ""
        if (!alreadyStarted) {
          setSaveProgressLabel("جاري بدء التنفيذ")
          try {
            const execRes = await workOrderApi.startExecution(createdId)
            if (execRes.success && execRes.data) {
              execData = execRes.data
            } else if ((execRes.message || "").includes("تم بدء التنفيذ بالفعل")) {
              const refreshed = await workOrderApi.get(createdId)
              if (refreshed.data) execData = refreshed.data
            } else {
              startError = execRes.message || res.message || ""
            }
          } catch (error) {
            startError = error instanceof Error ? error.message : ""
          }
        }
        const startedOk =
          (execData.execution_status ?? "not_started") !== "not_started" ||
          Boolean(execData.execution_barcode_start)
        setSaveStep("execution", startedOk ? "done" : "fail")
        showAppToast(
          startedOk
            ? res.message || "تم حفظ الفاتورة وبدء التنفيذ بنجاح"
            : `تم حفظ الفاتورة — تعذر بدء التنفيذ التلقائي${startError ? `: ${startError}` : ""}`,
          startedOk ? "success" : "warning"
        )

        // Cashier receipt uses only the local print agent. Barcode jobs stay on QZ
        // and must not open the browser dialog, which can hit the same receipt printer.
        const receiptPromise = completedSave
          ? (async () => {
              setSaveStep("receipt", "run")
              setSaveProgressLabel("جاري طباعة إيصال العميل")
              setSaveProgressPercent((prev) => Math.max(prev, 52))
              try {
                const createdOrder = res.data
                if (!createdOrder) throw new Error("missing-created-order")
                const fetched =
                  Array.isArray(createdOrder.sections) && createdOrder.sections.length > 0
                    ? createdOrder
                    : ((await workOrderApi.get(createdId)).data ?? createdOrder)
                await Promise.race([
                  printWorkOrderReceiptWithCashier(fetched),
                  new Promise<never>((_, reject) => {
                    window.setTimeout(() => reject(new Error("receipt-print-timeout")), 15000)
                  }),
                ])
                setSaveStep("receipt", "done")
              } catch {
                setSaveStep("receipt", "fail")
                showAppToast("تم الحفظ — تعذر طباعة إيصال العميل", "warning")
              }
            })()
          : Promise.resolve().then(() => setSaveStep("receipt", "skip"))

        await Promise.all([receiptPromise, dfePromise])

        setSaveStep("barcodes", "run")
        setSaveProgressLabel("جاري طباعة باركود التنفيذ")
        setSaveProgressPercent(86)
        try {
          if (execData.execution_barcode_start && execData.execution_barcode_done) {
            await printExecutionBarcodes({
              invoice_number: execData.invoice_number,
              barcode_start: execData.execution_barcode_start,
              barcode_done: execData.execution_barcode_done,
            }, { allowBrowserFallback: false })
          } else if (execData.item_barcodes && execData.item_barcodes.length > 0) {
            const firstStepBars = execData.item_barcodes.filter(
              (b) => !b.item_status || b.item_status === "pending"
            )
            if (firstStepBars.length > 0) {
              await printItemBarcodes(firstStepBars, { allowBrowserFallback: false })
            }
          }
          setSaveStep("barcodes", "done")
        } catch {
          setSaveStep("barcodes", "fail")
          showAppToast("تم حفظ الفاتورة — تعذر طباعة باركود التنفيذ", "warning")
        }
      } else {
        if (createdStatus === "pending") {
          showAppToast("تم حفظ الفاتورة — في انتظار اعتماد المحاسب", "success")
        }
        await dfePromise
      }

      setSaveProgressPercent(100)
      setSaveProgressLabel("اكتمل الحفظ")

      sessionStorage.removeItem(STORAGE_KEY)
      setOrderItems([])
      setInventoryDeductions([])
      setServiceItems([])
      setSelectedProducts([])
      setPrintSheetCounts({})
      setAdditionalParts([])
      setInvoiceNotes("")
      setDeliveryDate(new Date().toISOString().split('T')[0])
      setWithoutFiles(false)
      setPdfFiles([])
      setPdfPageCount(null)
      setSheetDeductQty("")
      sheetDeductAutoRef.current = true
      if (typeof window !== "undefined") {
        localStorage.setItem("lastActiveMainTab", "operations")
        localStorage.setItem("lastActiveSubtab", "work-orders")
        localStorage.setItem("lastActiveNestedSubtab", "invoice-history")
      }
      if (completedSave) {
        const remaining = 700 - (Date.now() - successShownAt)
        if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining))
        router.push("/operations/work-orders/invoice-history")
        return
      }
      router.push(`/work-order/${encodeURIComponent(inv)}?fresh=1&wid=${createdId}`)
    } else {
      setSaving(false)
      closeSaveProgress()
      const validationHint = formatValidationErrors(res.errors)
      const stockText = formatStockFailure(res)
      const shown = stockText ?? validationHint ?? res.message ?? "فشل حفظ الفاتورة"
      const balanceMsg = `${shown} ${JSON.stringify(res.errors ?? {})}`
      if (/الرصيد غير كاف|تجاوز حد الائتمان|balance/i.test(balanceMsg)) {
        pendingSaveRef.current = {
          payload: payload as CreateWorkOrderData & Record<string, unknown>,
          pdfFile: firstPdf,
          localPdfToken: firstLocalPdfToken,
        }
        setStockError(null)
        setSaveError(null)
        closeSaveProgress()
        setShowInsufficientBalanceModal(true)
        return
      }
      setStockError(stockText)
      setSaveError(shown)
      showAppToast(shown, "error")
    }
  }

  /**
   * Called when the user confirms saving despite insufficient balance.
   * Saves the work order as pending (no charge / no execution) so it appears
   * in "أوامر الشغل المعلقة" for the accountant to review and approve.
   */
  const handleConfirmInsufficientBalance = async () => {
    const pending = pendingSaveRef.current
    if (!pending) return
    setShowInsufficientBalanceModal(false)
    pendingSaveRef.current = null
    setSaving(true)
    const { payload: basePayload, pdfFile, localPdfToken } = pending
    beginSaveProgress(
      [
        { key: "save", label: pdfFile ? "حفظ أمر الشغل ورفع الملف" : "حفظ أمر الشغل", state: "run" },
        { key: "printer", label: "إرسال الملفات للطابعة", state: pendingDfeJobsRef.current.length > 0 ? "wait" : "skip" },
      ],
      "جاري حفظ أمر الشغل وترحيله للمحاسب"
    )

    const payload = {
      ...basePayload,
      status: 'pending' as const,
      pending_reason: 'insufficient_balance' as const,
      pending_note: 'رصيد العميل غير كافٍ — بانتظار مراجعة المحاسب والاعتماد',
    }
    const res = localPdfToken
      ? await workOrderApi.create({ ...payload, local_pdf_token: localPdfToken } as CreateWorkOrderData)
      : pdfFile
      ? await workOrderApi.createWithPdf((() => {
          const formData = new FormData()
          formData.append("data", JSON.stringify(payload))
          formData.append("pdf_file", pdfFile, pdfFile.name)
          return formData
        })(), (uploadPct) => {
          setSaveProgressPercent(8 + Math.round(uploadPct * 0.4))
          setSaveProgressLabel(
            uploadPct >= 100 ? "جاري معالجة الحفظ على السيرفر" : `جاري رفع الملف (${uploadPct}%)`
          )
        })
      : await workOrderApi.create(payload as CreateWorkOrderData)

    setSaving(false)
    if (res.success && res.data) {
      setStockError(null)
      const createdId = res.data.id
      const inv = res.data.invoice_number
      setSaveStep("save", "done")
      setSaveProgressSaved(true)
      setSuccessInvoiceNumber(inv)
      setSaveProgressPercent(55)
      showAppToast("تم حفظ أمر الشغل وترحيله للمحاسب — في انتظار المراجعة والتنفيذ", "success")
      // Still queue print jobs so production can start once approved / operator loads held jobs.
      if (pendingDfeJobsRef.current.length > 0) {
        setSaveStep("printer", "run")
        await submitPendingDfeJobs(createdId, (pct, label) => {
          setSaveProgressPercent(55 + Math.round(pct * 0.4))
          setSaveProgressLabel(label)
        })
        setSaveStep("printer", "done")
      }
      setSaveProgressPercent(100)
      setSaveProgressLabel("اكتمل الحفظ")
      sessionStorage.removeItem(STORAGE_KEY)
      setOrderItems([])
      setInventoryDeductions([])
      setServiceItems([])
      setSelectedProducts([])
      setPrintSheetCounts({})
      setAdditionalParts([])
      setInvoiceNotes("")
      setDeliveryDate(new Date().toISOString().split('T')[0])
      setWithoutFiles(false)
      setPdfFiles([])
      setPdfPageCount(null)
      setSheetDeductQty("")
      sheetDeductAutoRef.current = true
      if (typeof window !== "undefined") {
        localStorage.setItem("lastActiveMainTab", "pending-work-orders")
        localStorage.removeItem("lastActiveSubtab")
        localStorage.removeItem("lastActiveNestedSubtab")
      }
      router.push(`/work-order/${encodeURIComponent(inv)}?fresh=1&wid=${createdId}`)
    } else {
      closeSaveProgress()
      const validationHint = formatValidationErrors(res.errors)
      const stockText = formatStockFailure(res)
      const shown = stockText ?? validationHint ?? res.message ?? "فشل حفظ الفاتورة"
      setStockError(stockText)
      setSaveError(shown)
      showAppToast(shown, "error")
    }
  }

  const printItemCount = orderItems.length
  const serviceItemCount = serviceItems.filter((s) => s.service).length
  const productItemCount = selectedProducts.length

  const STEP_LABELS_MAP: Record<string, string> = {
    طباعة: "الطباعة",
    تجليد: "التجليد",
    غلاف: "الغلاف",
    سلوفان: "السلوفان",
    ريجة: "الريجة",
  }

  const formReadyToSave = allSections.length > 0 && deliveryDate.trim().length > 0

  const summaryEmpty =
    orderItems.length === 0 &&
    !serviceItems.some((s) => s.service) &&
    selectedProducts.length === 0 &&
    additionalParts.length === 0

  const serviceUnitForSummary = useCallback(
    (s: (typeof serviceItems)[0]) =>
      preferClientPriceList && s.service && priceListOverrides[`service_${s.service}`] != null
        ? Number(priceListOverrides[`service_${s.service}`])
        : s.unitPrice,
    [preferClientPriceList, priceListOverrides]
  )

  const productUnitForSummary = useCallback(
    (productId: number, fallback: number) =>
      preferClientPriceList && priceListOverrides[`product_${productId}`] != null
        ? Number(priceListOverrides[`product_${productId}`])
        : fallback,
    [preferClientPriceList, priceListOverrides]
  )

  const safePrintItems = EMPTY_PRINT_ITEMS

  const { printGroups, serviceLines, productLines, totalItemCount, grandTotalAll } = useMemo(() => {
    type PrintLineRow = { label: string; quantity: number; total: number }
    type PrintGroup = { id: number; index: number; lines: PrintLineRow[] }

    const { printGroups, printLines } = ((): { printGroups: PrintGroup[]; printLines: PrintLineRow[] } => {
      if (safePrintItems.length > 0) {
        const groups: PrintGroup[] = safePrintItems.map((item, idx) => ({
          id: idx,
          index: idx + 1,
          lines: [
            {
              label: item.label || "عنصر طباعة",
              quantity: 1,
              total: typeof item.total === "number" ? item.total : 0,
            },
          ],
        }))
        return { printGroups: groups, printLines: groups.flatMap((g) => g.lines) }
      }
      const groups: PrintGroup[] = orderItems.map((oi, idx) => ({
        id: oi.id,
        index: idx + 1,
        lines: oi.sections.flatMap((section) =>
          (section.parts ?? []).map((part) => ({
            label: part.label || section.sectionTitle,
            quantity: part.quantity ?? 1,
            total: part.total ?? 0,
          }))
        ),
      }))
      return { printGroups: groups, printLines: groups.flatMap((g) => g.lines) }
    })()

    const serviceLines = (serviceItems ?? [])
      .filter((s) => s.service)
      .map((s) => {
        const u = serviceUnitForSummary(s)
        const qty = s.quantity ?? 1
        return {
          label: serviceLabelForRow({
            group: s.group,
            service: s.service,
            unitPrice: u,
            quantity: qty,
          }),
          quantity: qty,
          total: Math.round(u * qty * 100) / 100,
        }
      })

    const productLines = (selectedProducts ?? []).map((sp) => {
      const product = (productsList ?? []).find((p) => p.id === sp.productId) ?? sp.product
      const unitPrice = productUnitForSummary(sp.productId, sp.unitPrice ?? product?.total_price ?? 0)
      const qty = sp.quantity ?? 1
      const stepsOrder = normalizeProductionStepsOrder(product?.production_steps_order)
      return {
        label: product?.name ?? "منتج",
        quantity: qty,
        total: Math.round(Number(unitPrice) * qty * 100) / 100,
        stepsOrder,
      }
    })

    const totalItemCount = printLines.length + serviceLines.length + productLines.length
    const grandTotalAll = [...printLines, ...serviceLines, ...productLines].reduce(
      (acc, l) => acc + (l.total ?? 0),
      0
    )

    return { printGroups, serviceLines, productLines, totalItemCount, grandTotalAll }
  }, [
    orderItems,
    safePrintItems,
    serviceItems,
    selectedProducts,
    productsList,
    serviceUnitForSummary,
    productUnitForSummary,
    serviceLabelForRow,
  ])

  if (client === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f0eaf8]">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-zinc-600 mx-auto"></div>
          <p className="text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    )
  }

  return (
    <Fragment>
    <div className="min-h-screen bg-[#f4eef9] p-4 sm:p-6 lg:p-8 pb-24 sm:pb-24 lg:pb-24" dir="rtl">
      <div className=" mx-auto space-y-4">

        {/* Header + compact navbar tabs */}
        <Tabs key={client.id} defaultValue="view2" dir="rtl" className="space-y-4">
        <div className="grid grid-cols-[1fr_auto] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 gradient-card-primary rounded-xl shadow-md shrink-0">
              <Receipt className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">إضافة امر شغل جديد</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">قم بإدخال الخدمات المطلوبة</p>
            </div>
          </div>
          <div className="col-span-2 lg:col-span-1 flex justify-center order-last lg:order-none">
            <TabsList className="h-9 w-auto gap-0.5 rounded-full bg-white p-1 shadow-sm border border-border/60">
              <TabsTrigger
                value="view2"
                className="h-7 rounded-full px-3 text-xs gap-1.5 data-[state=active]:bg-[#4e2775] data-[state=active]:text-white"
              >
                <FileText className="h-3.5 w-3.5" />
                اساسي
                {printItemCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[1.1rem] h-4 px-1 rounded-full bg-white/20 text-[10px] font-medium">
                    {printItemCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="bonds"
                className="h-7 rounded-full px-3 text-xs gap-1.5 data-[state=active]:bg-[#4e2775] data-[state=active]:text-white"
              >
                <FileText className="h-3.5 w-3.5" />
                خدمات
                {serviceItemCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[1.1rem] h-4 px-1 rounded-full bg-white/20 text-[10px] font-medium">
                    {serviceItemCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="products"
                className="h-7 rounded-full px-3 text-xs gap-1.5 data-[state=active]:bg-[#4e2775] data-[state=active]:text-white"
              >
                <Package className="h-3.5 w-3.5" />
                منتجات جاهزة
                {productItemCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[1.1rem] h-4 px-1 rounded-full bg-white/20 text-[10px] font-medium">
                    {productItemCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              className="gap-2 border-border hover:bg-[#f5f0fa] shadow-sm shrink-0"
            >
              <ArrowRight className="h-4 w-4" />
              رجوع
            </Button>
          </div>
        </div>

        {/* Client + pricing in one card */}
        <Card className="border-0 bg-white shadow-lg rounded-2xl overflow-hidden">
          <CardContent className="p-0">
            <div className="px-4 sm:px-5 py-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Popover
                open={clientPickerOpen}
                onOpenChange={(open) => {
                  setClientPickerOpen(open)
                  if (!open) setClientSearch("")
                }}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="col-span-2 lg:col-span-1 flex items-center gap-3 rounded-xl bg-gradient-to-l from-[#efe6f8] to-[#f8f4fc] px-3 py-3 min-w-0 text-right ring-1 ring-[#4e2775]/10 shadow-sm hover:ring-[#4e2775]/25 hover:shadow-md transition-all"
                  >
                    <div className="h-11 w-11 rounded-xl bg-[#4e2775] text-white flex items-center justify-center text-base font-bold shrink-0 shadow-sm shadow-[#4e2775]/30">
                      {(client.name || "ع").trim().charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-muted-foreground">اسم العميل</p>
                      <p className="text-sm font-bold text-foreground truncate">{client.name}</p>
                      {client.company && (
                        <p className="text-xs text-muted-foreground truncate">{client.company}</p>
                      )}
                    </div>
                    <span className="h-8 w-8 rounded-lg bg-white/80 text-[#4e2775] flex items-center justify-center shrink-0 ring-1 ring-[#4e2775]/10">
                      <ChevronDown className={cn("h-4 w-4 transition-transform", clientPickerOpen && "rotate-180")} />
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[min(92vw,320px)] p-0 overflow-hidden rounded-xl" dir="rtl">
                  <div className="relative p-2.5 border-b border-border bg-[#faf7fd]">
                    <Search className="pointer-events-none absolute right-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو الكود أو الموبايل..."
                      className="h-9 pr-9 text-sm bg-white"
                      autoFocus
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto p-1.5">
                    {clientsLoading ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">جاري تحميل العملاء...</p>
                    ) : filteredClients.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">لا توجد نتائج</p>
                    ) : (
                      filteredClients.map((c) => {
                        const selected = c.id === client.id
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleChangeClient(c)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm text-right transition-colors",
                              selected
                                ? "bg-[#4e2775] text-white"
                                : "text-foreground hover:bg-[#f6f1fb]"
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block font-semibold truncate">{c.name}</span>
                              <span className={cn("block text-[11px] truncate", selected ? "text-white/75" : "text-muted-foreground")}>
                                {[c.code, c.company, c.mobile].filter(Boolean).join(" · ") || "—"}
                              </span>
                            </span>
                            {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        )
                      })
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              <div className="flex items-center gap-2.5 rounded-xl bg-[#f6f1fb] px-3 py-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-white flex items-center justify-center shrink-0">
                  <Receipt className="h-4 w-4 text-[#4e2775]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">كود العميل</p>
                  <p className="text-sm font-semibold text-foreground truncate">{client.code || "—"}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-[#f6f1fb] px-3 py-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-white flex items-center justify-center shrink-0">
                  <Phone className="h-4 w-4 text-[#4e2775]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">الموبايل</p>
                  <p className="text-sm font-semibold text-foreground break-all" dir="ltr">{client.mobile || "—"}</p>
                </div>
              </div>

              <div className="col-span-2 lg:col-span-1 flex items-center gap-2.5 rounded-xl bg-violet-50 px-3 py-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-white flex items-center justify-center shrink-0">
                  <Receipt className="h-4 w-4 text-violet-700" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-violet-600">ملف السعر</p>
                  <p className="text-sm font-semibold text-violet-800 truncate">
                    {clientDetails?.commerce_type
                      ? formatPriceProfileLabel(
                          clientDetails.commerce_type === "press"
                            ? `wholesale${
                                clientDetails.discount_percentage && clientDetails.discount_percentage > 0
                                  ? ` -${clientDetails.discount_percentage}%`
                                  : ""
                              }`
                            : "retail"
                        )
                      : "—"}
                  </p>
                  {Object.keys(priceListOverrides).length > 0 && (
                    <p className="text-[11px] font-medium text-emerald-700 truncate">أسعار خاصة مُفعَّلة</p>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-border/70 bg-[#faf7fd] px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <Checkbox
                  id="prefer-client-price-list"
                  checked={preferClientPriceList}
                  onCheckedChange={(v) => setPreferClientPriceList(!!v)}
                  disabled={Object.keys(priceListOverrides).length === 0 || clientPricesLoading}
                  className="border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <Label htmlFor="prefer-client-price-list" className="cursor-pointer text-sm font-semibold text-foreground">
                  استخدام أسعار قائمة العميل
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                {Object.keys(priceListOverrides).length > 0
                  ? "قائمة أسعار العميل مفعّلة — يمكنك إيقافها لعرض المجاميع بالأسعار الأساسية فقط."
                  : "لا توجد قائمة أسعار خاصة لهذا العميل — يُستخدم التسعير الأساسي."}
              </p>
            </div>
          </CardContent>
        </Card>

          <TabsContent value="view2" className="space-y-4 mt-0">
            <Card className="border-0 shadow-xl rounded-2xl overflow-hidden">
              <div className="bg-[#f0eaf8] px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-zinc-700 rounded-lg">
                    <FileText className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground">اساسي</h3>
                    <p className="text-sm text-muted-foreground">
                      عمودان: التفاصيل (يدوي / ملفات) والملخص — لكل ملف خامة ومقاس وألوان وسلوفان اختياري
                    </p>
                  </div>
                </div>
              </div>
              <CardContent className="p-6 bg-white">
                <WorkOrderView2
                  key={client.id}
                  clientId={client.id}
                  externalCatalog={newInvoicePrintFormCatalog}
                  orderItemsSummary={orderItems}
                  onDeleteOrderItem={(id) => {
                    setOrderItems((prev) => prev.filter((i) => i.id !== id))
                    setMachineAssignments((prev) => {
                      const next = { ...prev }
                      for (const k of Object.keys(next)) {
                        if (k.startsWith(`${id}:`)) delete next[k]
                      }
                      return next
                    })
                  }}
                  onPreProductionChange={(sections, meta) => {
                    const itemId = Date.now()
                    const itemTotal = sections.reduce(
                      (sum, s) => sum + s.parts.reduce((p, x) => p + x.total, 0),
                      0
                    )
                    setOrderItems((prev) => [
                      ...prev,
                      {
                        id: itemId,
                        sections,
                        itemTotal,
                        inventoryDeduct: Boolean(meta?.inventoryDeduct),
                        skipLinePricingValidation: Boolean(meta?.skipLinePricingValidation),
                      },
                    ])
                    const byIdx = meta?.machineBySectionIndex
                    if (byIdx && Object.keys(byIdx).length > 0) {
                      setMachineAssignments((prev) => {
                        const next = { ...prev }
                        for (const [idx, machineId] of Object.entries(byIdx)) {
                          const mid = Number(machineId)
                          if (Number.isFinite(mid) && mid > 0) {
                            next[`${itemId}:${idx}`] = mid
                          }
                        }
                        return next
                      })
                    }
                  }}
                  priceListOverrides={Object.keys(priceListOverrides).length > 0 ? priceListOverrides : null}
                  onPendingPrintJobs={handlePendingPrintJobs}
                  onPageCountChange={(count) => {
                    if (count != null) {
                      setPdfPageCount(count)
                      return
                    }
                    // View2 clears its file list after the lines are added; keep the counted total.
                    if (pendingDfeJobsRef.current.length === 0 && pdfFiles.length === 0) {
                      setPdfPageCount(null)
                    }
                  }}
                  hidePrices={hidePrices}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bonds" className="space-y-4 mt-0">
            <Card className="border-0 shadow-xl rounded-2xl overflow-hidden">
              <div className="bg-[#f0eaf8] px-6 py-4 border-b border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-zinc-700 rounded-lg">
                      <FileText className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-foreground">خدمات</h3>
                      <p className="text-sm text-muted-foreground">
                        {hidePrices ? "المجموعة — الخدمة — الكمية — حمل الملف" : "المجموعة — الخدمة — السعر — الكمية — حمل الملف"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <CardContent className="p-6 bg-white space-y-6">
                {serviceItems.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border-2 border-dashed border-border rounded-xl">
                    <p className="font-medium mb-2">لا توجد خدمات</p>
                    <p className="text-sm mb-4">اضغط &quot;اضافة خدمة&quot; لإضافة خدمة جديدة</p>
                    <Button type="button" variant="outline" onClick={addServiceItem} className="gap-2">
                      <Plus className="h-4 w-4" />
                      اضافة خدمة
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {serviceItems.map((row, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-border bg-muted/50" dir="rtl">
                        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 items-end ${hidePrices ? "lg:grid-cols-5" : "lg:grid-cols-6"}`}>
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">المجموعة</Label>
                            <SearchableSelect
                              options={[{ value: "", label: "— اختر المجموعة —" }, ...serviceGroupOptions]}
                              value={row.group}
                              onValueChange={(v) => updateServiceItem(idx, "group", v)}
                              placeholder="— اختر المجموعة —"
                              searchPlaceholder="بحث..."
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">الخدمة</Label>
                            <SearchableSelect
                              options={[{ value: "", label: "— اختر الخدمة —" }, ...getServiceOptionsForGroupRow(row.group)]}
                              value={row.service}
                              onValueChange={(v) => updateServiceItem(idx, "service", v)}
                              placeholder="— اختر الخدمة —"
                              searchPlaceholder="بحث عن خدمة..."
                            />
                          </div>
                          {!hidePrices && (
                            <div className="space-y-1.5">
                              <Label className="text-xs text-muted-foreground">السعر</Label>
                              <Input
                                type="number"
                                min={0}
                                step={0.01}
                                inputMode="numeric"
                                value={row.unitPrice}
                                onChange={(e) => updateServiceItem(idx, "unitPrice", e.target.value)}
                                placeholder="0"
                                className="bg-white border-border"
                              />
                            </div>
                          )}
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">الكمية</Label>
                            <Input
                              type="number"
                              min={0}
                              step={1}
                              inputMode="numeric"
                              value={row.quantity}
                              onChange={(e) => updateServiceItem(idx, "quantity", e.target.value)}
                              className="bg-white border-border"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">حمل الملف</Label>
                            <Input
                              type="file"
                              className="bg-white border-border file:mr-2 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm file:text-foreground"
                              onChange={(e) => updateServiceItem(idx, "file", e.target.files?.[0] ?? null)}
                            />
                            {row.file && <p className="text-xs text-muted-foreground truncate">{row.file.name}</p>}
                          </div>
                          <div className="flex items-end justify-start">
                            <Button type="button" variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => removeServiceItem(idx)} title="حذف">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    <Button type="button" variant="outline" onClick={addServiceItem} className="gap-2 border-slate-300">
                      <Plus className="h-4 w-4" />
                      اضافة خدمة
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden bg-white shadow-sm" dir="rtl">
              <div className="bg-gray-50 dark:bg-gray-900 px-5 py-3 border-b border-gray-200 dark:border-gray-700">
                <span className="text-sm font-medium text-gray-800 dark:text-gray-200">ملخص بنود الخدمات</span>
              </div>
              <div className="px-5 py-3">
                {serviceLines.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-gray-600 text-center py-4">لا يوجد</p>
                ) : (
                  <>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-400">الخدمات</span>
                      <span className="text-xs text-gray-400">({serviceLines.length})</span>
                    </div>
                    <div className="space-y-1 pr-4">
                      {serviceLines.map((line, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                          <span className="text-gray-700 dark:text-gray-300 truncate flex-1 min-w-0">{line.label}</span>
                          <span className="text-gray-400 text-xs shrink-0">×{line.quantity}</span>
                          {!hidePrices && (
                            <span className="text-gray-800 dark:text-gray-200 font-mono text-xs shrink-0">
                              {Number(line.total).toFixed(2)} ج.م
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
              {!hidePrices && serviceLines.length > 0 && (
                <div className="bg-gray-50 dark:bg-gray-900 px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">المجموع الفرعي</span>
                  <span className="text-base font-semibold text-gray-900 dark:text-gray-100 font-mono">
                    {serviceLines.reduce((acc, l) => acc + (l.total ?? 0), 0).toFixed(2)} ج.م
                  </span>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="products" className="space-y-4 mt-0">
            <Card className="border-0 shadow-xl rounded-2xl overflow-hidden">
              <div className="bg-[#f0eaf8] px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-zinc-700 rounded-lg">
                    <Package className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground">منتجات جاهزة</h3>
                    <p className="text-sm text-muted-foreground">اختر منتجات (متعدد) ثم حدد الكمية والملاحظات</p>
                  </div>
                </div>
              </div>
              <CardContent className="p-6 bg-white space-y-6">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground">اختر المنتجات</Label>
                  {productsLoading ? (
                    <p className="text-muted-foreground py-4">جاري تحميل المنتجات...</p>
                  ) : (
                    <SearchableMultiSelect
                      options={productsList.map((p) => ({ value: String(p.id), label: p.name }))}
                      value={selectedProducts.map((p) => String(p.productId))}
                      onValueChange={handleReadyProductsChange}
                      placeholder="اختر المنتجات (متعدد)"
                      searchPlaceholder="بحث عن منتج..."
                      selectedCountLabel="منتجات مختارة"
                      maxHeight={18}
                    />
                  )}
                </div>

                {selectedProducts.length > 0 && (
                  <div className="border-t border-border pt-6">
                    <h4 className="text-base font-bold text-foreground mb-3">المنتجات المختارة</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-right border-collapse">
                        <thead>
                          <tr className="border-b-2 border-border bg-muted">
                            <th className="py-3 px-2 w-10"></th>
                            <th className="py-3 px-4 font-bold text-sm text-foreground">اسم المنتج</th>
                            <th className="py-3 px-4 font-bold text-sm text-foreground w-28">الكمية</th>
                            {!hidePrices && (
                              <th className="py-3 px-4 font-bold text-sm text-foreground w-32">سعر الوحدة (ج.م)</th>
                            )}
                            <th className="py-3 px-4 font-bold text-sm text-foreground">ملاحظات</th>
                            <th className="py-3 px-4 w-12"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedProducts.map((sp) => {
                            const isExpanded = expandedProductIds.has(sp.productId)
                            const pr = sp.product
                            const pricing = sp.pricing
                            const hasDetails = pricing && pr && (
                              (pr.materials?.length) || (pr.slovan?.length) || (pr.rig?.length) ||
                              (pr.binding?.length) || (pr.covers?.length) || pr.printer_group
                            )
                            return (
                              <React.Fragment key={sp.productId}>
                                <tr className="border-b border-border">
                                  <td className="py-3 px-2">
                                    {hasDetails ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-muted-foreground"
                                        onClick={() => setExpandedProductIds((prev) => {
                                          const next = new Set(prev)
                                          if (next.has(sp.productId)) next.delete(sp.productId)
                                          else next.add(sp.productId)
                                          return next
                                        })}
                                      >
                                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                      </Button>
                                    ) : null}
                                  </td>
                                  <td className="py-3 px-4 font-medium text-foreground">
                                    <div>
                                      {sp.product ? sp.product.name : "—"}
                                      {loadingProductIds.has(sp.productId) && (
                                        <span className="text-xs text-muted-foreground font-normal block mt-0.5">جاري تحميل التفاصيل...</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4">
                                    <Input
                                      type="number"
                                      min={1}
                                      step={1}
                                      inputMode="numeric"
                                      value={sp.quantity}
                                      onChange={(e) => setSelectedProductQuantity(sp.productId, parseInt(e.target.value, 10) || 1)}
                                      className="h-10 w-full text-center bg-white border-border"
                                    />
                                  </td>
                                  {!hidePrices && (
                                    <td className="py-3 px-4">
                                      <Input
                                        type="number"
                                        min={0}
                                        step={0.01}
                                        inputMode="numeric"
                                        value={sp.unitPrice}
                                        onChange={(e) => setSelectedProductUnitPrice(sp.productId, parseFloat(e.target.value) || 0)}
                                        className="h-10 w-full text-center bg-white border-border"
                                      />
                                    </td>
                                  )}
                                  <td className="py-3 px-4">
                                    <Input
                                      value={sp.notes}
                                      onChange={(e) => setSelectedProductNotes(sp.productId, e.target.value)}
                                      placeholder="ملاحظات"
                                      className="h-10 bg-white border-border"
                                    />
                                  </td>
                                  <td className="py-3 px-4">
                                    <Button type="button" variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => removeSelectedProduct(sp.productId)}>
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </td>
                                </tr>
                                <tr className="border-b border-border">
                                  <td colSpan={hidePrices ? 5 : 6} className="py-2 px-4 pb-3">
                                    {(() => {
                                      const fullProduct = productsList.find((p) => p.id === sp.productId) ?? sp.product
                                      const stepsOrder = normalizeProductionStepsOrder(
                                        fullProduct?.production_steps_order
                                      )
                                      return (
                                        <>
                                          <div className="flex items-center gap-1 flex-wrap mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                                            <span className="text-xs text-gray-400 ml-2">مراحل الإنتاج:</span>
                                            {stepsOrder.map((entry, ei) => (
                                              <Fragment key={`${sp.productId}-slot-${ei}`}>
                                                {ei > 0 && (
                                                  <svg
                                                    width="12"
                                                    height="12"
                                                    viewBox="0 0 12 12"
                                                    fill="none"
                                                    className="text-gray-300 dark:text-gray-700 shrink-0"
                                                    aria-hidden
                                                  >
                                                    <path
                                                      d="M2 6h8M7 3l3 3-3 3"
                                                      stroke="currentColor"
                                                      strokeWidth="1.5"
                                                      strokeLinecap="round"
                                                      strokeLinejoin="round"
                                                    />
                                                  </svg>
                                                )}
                                                <span className="inline-flex items-center gap-0.5 flex-wrap">
                                                  {(typeof entry === "string" ? [entry] : entry).map((key, ki) => (
                                                    <Fragment key={`${sp.productId}-${ei}-${key}-${ki}`}>
                                                      {ki > 0 && (
                                                        <span className="text-[9px] font-bold text-violet-500 px-0.5">
                                                          +
                                                        </span>
                                                      )}
                                                      <span className="text-xs px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-medium border border-blue-100 dark:border-blue-900">
                                                        {STEP_LABELS_MAP[key] ?? key}
                                                      </span>
                                                    </Fragment>
                                                  ))}
                                                </span>
                                              </Fragment>
                                            ))}
                                          </div>
                                          {fullProduct && productHasPrintStep(fullProduct) ? (
                                            <div className="flex items-center gap-2 mt-3" dir="rtl">
                                              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap">
                                                عدد ورق الطباعة
                                              </label>
                                              <input
                                                type="number"
                                                min={1}
                                                value={printSheetCounts[sp.productId] ?? ""}
                                                onChange={(e) =>
                                                  setPrintSheetCounts((prev) => ({
                                                    ...prev,
                                                    [sp.productId]: parseInt(e.target.value, 10) || 0,
                                                  }))
                                                }
                                                placeholder="عدد الورق"
                                                className="h-8 w-28 rounded-lg border border-gray-200 dark:border-gray-700 px-3 text-sm text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                              />
                                              <span className="text-xs text-gray-400">ورقة</span>
                                            </div>
                                          ) : null}
                                        </>
                                      )
                                    })()}
                                  </td>
                                </tr>
                                {isExpanded && hasDetails && pricing && pr && (
                                  <tr key={`${sp.productId}-details`} className="border-b border-border bg-muted/70">
                                    <td colSpan={hidePrices ? 5 : 6} className="py-4 px-4">
                                      <div className="text-right space-y-3">
                                        <h5 className="text-sm font-bold text-foreground mb-2">
                                          تفاصيل المنتج{!hidePrices && " — سعر كل بند"}
                                        </h5>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                          {pr.materials && pr.materials.length > 0 && (
                                            <div className="rounded-lg bg-white border border-border p-3">
                                              <div className="text-xs font-semibold text-muted-foreground mb-1">الخامات</div>
                                              <ul className="space-y-0.5 text-sm text-foreground">
                                                {pr.materials.map((name, idx) => {
                                                  const mat = pricing.materials.find((m) => m.name === name)
                                                  const priceStr = !hidePrices && mat?.price != null ? ` — ${Number(mat.price).toFixed(2)} ج.م` : ""
                                                  return <li key={idx}>{name}{priceStr}</li>
                                                })}
                                              </ul>
                                            </div>
                                          )}
                                          {pr.slovan && pr.slovan.length > 0 && (
                                            <div className="rounded-lg bg-white border border-border p-3">
                                              <div className="text-xs font-semibold text-muted-foreground mb-1">السلوفان</div>
                                              <ul className="space-y-0.5 text-sm text-foreground">
                                                {pr.slovan.map((item, idx) => {
                                                  const row = pricing.slovanPricing.find(
                                                    (r) => `${r.typeLabel} ${r.sizeLabel}` === item || `${r.typeLabel}  ${r.sizeLabel}` === item
                                                  )
                                                  const priceStr = !hidePrices && row ? ` — ${Number(row.price).toFixed(2)} ج.م` : ""
                                                  return <li key={idx}>{item}{priceStr}</li>
                                                })}
                                              </ul>
                                            </div>
                                          )}
                                          {pr.rig && pr.rig.length > 0 && (
                                            <div className="rounded-lg bg-white border border-border p-3">
                                              <div className="text-xs font-semibold text-muted-foreground mb-1">الريجة</div>
                                              <ul className="space-y-0.5 text-sm text-foreground">
                                                {pr.rig.map((item, idx) => {
                                                  const row = pricing.rigPricing.find((r) => r.typeLabel === item)
                                                  const priceStr = !hidePrices && row ? ` — ${Number(row.price).toFixed(2)} ج.م` : ""
                                                  return <li key={idx}>{item}{priceStr}</li>
                                                })}
                                              </ul>
                                            </div>
                                          )}
                                          {pr.binding && pr.binding.length > 0 && (
                                            <div className="rounded-lg bg-white border border-border p-3">
                                              <div className="text-xs font-semibold text-muted-foreground mb-1">التجليد</div>
                                              <ul className="space-y-0.5 text-sm text-foreground">
                                                {pr.binding.map((bind, idx) => {
                                                  const b = pricing.bindings.find((x) => x.name === bind)
                                                  const bp = pricing.bindingPricing.find(
                                                    (r) => `${r.typeLabel} ${r.sizeLabel}` === bind || `${r.typeLabel}  ${r.sizeLabel}` === bind
                                                  )
                                                  const priceStr = !hidePrices && (b?.price != null || bp) ? ` — ${(b?.price != null ? Number(b.price) : bp ? Number(bp.price) : 0).toFixed(2)} ج.م` : ""
                                                  return <li key={idx}>{bind}{priceStr}</li>
                                                })}
                                              </ul>
                                            </div>
                                          )}
                                          {pr.covers && pr.covers.length > 0 && (
                                            <div className="rounded-lg bg-white border border-border p-3">
                                              <div className="text-xs font-semibold text-muted-foreground mb-1">الغلاف</div>
                                              <ul className="space-y-0.5 text-sm text-foreground">
                                                {pr.covers.map((cover, idx) => {
                                                  const cov = pricing.covers.find((c) => c.name === cover)
                                                  const covPrice = pricing.coverPricing.find((r) => r.sizeLabel === cover)
                                                  const priceStr = !hidePrices && (cov?.price != null || covPrice) ? ` — ${(cov?.price != null ? Number(cov.price) : covPrice ? Number(covPrice.price) : 0).toFixed(2)} ج.م` : ""
                                                  return <li key={idx}>{cover}{priceStr}</li>
                                                })}
                                              </ul>
                                            </div>
                                          )}
                                          {pr.printer_group && (
                                            <div className="rounded-lg bg-white border border-border p-3">
                                              <div className="text-xs font-semibold text-muted-foreground mb-1">مجموعة الطابعات</div>
                                              <div className="text-sm text-foreground">
                                                {pr.printer_group}
                                                {!hidePrices && pricing.printerGroups.find((g) => g.name === pr.printer_group)?.price != null
                                                  ? ` — ${Number(pricing.printerGroups.find((g) => g.name === pr.printer_group)!.price).toFixed(2)} ج.م (لكل كلكة)`
                                                  : ""}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden bg-white shadow-sm" dir="rtl">
              <div className="bg-gray-50 dark:bg-gray-900 px-5 py-3 border-b border-gray-200 dark:border-gray-700">
                <span className="text-sm font-medium text-gray-800 dark:text-gray-200">ملخص بنود المنتجات</span>
              </div>
              <div className="px-5 py-3">
                {productLines.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-gray-600 text-center py-4">لا يوجد</p>
                ) : (
                  <>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-400">المنتجات الجاهزة</span>
                      <span className="text-xs text-gray-400">({productLines.length})</span>
                    </div>
                    <div className="space-y-2 pr-4">
                      {productLines.map((line, idx) => (
                        <div key={idx}>
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="text-gray-700 dark:text-gray-300 truncate flex-1 min-w-0">{line.label}</span>
                            <span className="text-gray-400 text-xs shrink-0">×{line.quantity}</span>
                            {!hidePrices && (
                              <span className="text-gray-800 dark:text-gray-200 font-mono text-xs shrink-0">
                                {Number(line.total).toFixed(2)} ج.م
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                            {normalizeProductionStepsOrder(line.stepsOrder).map((entry, ei) => (
                              <Fragment key={`${idx}-slot-${ei}`}>
                                {ei > 0 && (
                                  <span className="text-gray-300 dark:text-gray-700 text-[10px]">←</span>
                                )}
                                <span className="inline-flex items-center gap-0.5 flex-wrap">
                                  {(typeof entry === "string" ? [entry] : entry).map((key, ki) => (
                                    <Fragment key={`${idx}-${ei}-${key}-${ki}`}>
                                      {ki > 0 && (
                                        <span className="text-violet-500 text-[9px] font-bold px-0.5">+</span>
                                      )}
                                      <span
                                        className={cn(
                                          "text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950",
                                          "text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900"
                                        )}
                                      >
                                        {STEP_LABELS_MAP[key] ?? key}
                                      </span>
                                    </Fragment>
                                  ))}
                                </span>
                              </Fragment>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
              {!hidePrices && productLines.length > 0 && (
                <div className="bg-gray-50 dark:bg-gray-900 px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">المجموع الفرعي</span>
                  <span className="text-base font-semibold text-gray-900 dark:text-gray-100 font-mono">
                    {productLines.reduce((acc, l) => acc + (l.total ?? 0), 0).toFixed(2)} ج.م
                  </span>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* التسليم والملاحظات والبنود الإضافية في صف واحد */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" dir="rtl">
          <Card className="border-0 bg-white shadow-xl rounded-2xl overflow-hidden lg:col-span-5">
            <CardContent className="p-5 h-full flex flex-col gap-4 bg-muted/30" dir="rtl">
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-foreground">تاريخ التسليم</Label>
                <Input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="bg-white border-border"
                />
              </div>
              <div className="flex flex-col gap-3 flex-1">
                <div className="flex items-center gap-2 text-foreground">
                  <FileText className="h-4 w-4" />
                  <Label className="font-semibold">ملاحظات الفاتورة</Label>
                </div>
                <Textarea
                  value={invoiceNotes}
                  onChange={(e) => setInvoiceNotes(e.target.value)}
                  placeholder="أدخل أي ملاحظات أو تعليمات خاصة بالفاتورة..."
                  className="bg-white border-2 border-border rounded-xl resize-none focus:border-zinc-600 focus:ring-2 focus:ring-zinc-200 min-h-[120px] flex-1"
                />
              </div>
              <div className="flex items-center gap-3">
                <Checkbox
                  id="without-files-wo"
                  checked={withoutFiles}
                  onCheckedChange={(v) => setWithoutFiles(!!v)}
                  className="border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <Label htmlFor="without-files-wo" className="cursor-pointer font-medium text-foreground">
                  بدون ملفات مرفقة
                </Label>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-xl rounded-2xl overflow-hidden lg:col-span-7 flex flex-col">
            <div className="bg-[#f0eaf8] px-5 py-3 border-b border-border">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-zinc-700 rounded-lg shrink-0">
                    <Plus className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">بنود إضافية</h3>
                    <p className="text-xs text-muted-foreground">أضف بنوداً يدوية إضافية للفاتورة</p>
                  </div>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addAdditionalPart} className="gap-1.5 shrink-0 bg-white">
                  <Plus className="h-4 w-4" />
                  اضافة بند
                </Button>
              </div>
            </div>
            <CardContent className="p-4 bg-white space-y-3 flex-1">
              {additionalParts.length === 0 ? (
                <div className="h-full min-h-[140px] flex items-center justify-center text-center text-muted-foreground border-2 border-dashed border-border rounded-xl">
                  <p className="text-sm">لا توجد بنود إضافية</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[280px] overflow-y-auto pe-1">
                  {additionalParts.map((part, idx) => (
                    <div key={idx} className="space-y-2 p-3 border border-border rounded-xl bg-muted/50" dir="rtl">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">البيان</Label>
                        <Input
                          value={part.label}
                          onChange={(e) => handleAdditionalPartChange(idx, "label", e.target.value)}
                          placeholder="وصف البند"
                          className="bg-white border-border"
                        />
                      </div>
                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">الكمية</Label>
                          <Input
                            type="number"
                            min={1}
                            step={1}
                            inputMode="numeric"
                            value={part.quantity}
                            onChange={(e) => {
                              const q = parseInt(e.target.value, 10) || 1
                              setAdditionalParts((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, quantity: q, total: Math.round(q * p.unitPrice * 100) / 100 } : p
                                )
                              )
                            }}
                            className="bg-white border-border"
                          />
                        </div>
                        {!hidePrices ? (
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">سعر الوحدة</Label>
                            <Input
                              type="number"
                              min={0}
                              step={0.01}
                              inputMode="numeric"
                              value={part.unitPrice}
                              data-testid="extra-unit-price"
                              onChange={(e) => handleAdditionalPartChange(idx, "unitPrice", e.target.value)}
                              className="bg-white border-border"
                            />
                          </div>
                        ) : (
                          <div />
                        )}
                        <Button type="button" variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => removeAdditionalPart(idx)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* عرض نهائي لبنود الفاتورة قبل الحفظ (غير قابل للطي) */}
        <Card className="border-0 bg-white shadow-xl rounded-2xl overflow-hidden">
          <CardContent className="p-6 space-y-4" dir="rtl">
            <h2 className="text-xl font-bold text-foreground text-right w-full">ملخص أمر الشغل</h2>
            <div className="border-t border-border w-full" />
            {summaryEmpty ? (
              <p className="text-center text-muted-foreground py-8">لا توجد عناصر بعد</p>
            ) : (
              <div className="space-y-6 text-right">
                <div className="space-y-2">
                  <h3 className="font-bold text-foreground text-lg text-right">ملخص أمر الشغل العام</h3>
                  {totalItemCount > 0 && (
                    <div className="rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden" dir="rtl">
                      <div className="grid grid-cols-3 border-b border-gray-200 dark:border-gray-700">
                        {[
                          { label: "الطباعة", count: printGroups.length, accent: "border-b-2 border-blue-500" },
                          { label: "الخدمات", count: serviceLines.length, accent: "border-b-2 border-purple-500" },
                          { label: "المنتجات", count: productLines.length, accent: "border-b-2 border-green-500" },
                        ].map((col, i) => (
                          <div
                            key={i}
                            className={cn(
                              "px-4 py-3 bg-gray-50 dark:bg-gray-900 text-center",
                              i < 2 && "border-l border-gray-200 dark:border-gray-700",
                              col.accent
                            )}
                          >
                            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">{col.label}</span>
                            {col.count > 0 && (
                              <span className="mr-2 inline-flex items-center justify-center w-5 h-5 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-xs font-medium">
                                {col.count}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-gray-100 dark:divide-gray-800 min-h-[80px]">
                        <div className="p-3 space-y-3">
                          {printGroups.length === 0 ? (
                            <p className="text-xs text-gray-400 dark:text-gray-600 text-center py-4">لا يوجد</p>
                          ) : (
                            printGroups.map((group) => (
                              <div
                                key={group.id}
                                className="rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/30 p-2 space-y-1.5 last:mb-0"
                              >
                                <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 text-right border-b border-gray-100 dark:border-gray-800 pb-1.5">
                                  بند طباعة {group.index}
                                  {group.lines.length > 0 && (
                                    <span className="mr-1 font-normal text-gray-400">
                                      ({group.lines.length} سطر)
                                    </span>
                                  )}
                                </p>
                                {group.lines.length === 0 ? (
                                  <p className="text-xs text-gray-400 text-center py-1">لا توجد بنود في هذا البند</p>
                                ) : (
                                  group.lines.map((line, lineIdx) => (
                                    <div
                                      key={lineIdx}
                                      className="flex items-start justify-between gap-2 text-sm py-1.5 border-b border-gray-100/80 dark:border-gray-800/80 last:border-0"
                                    >
                                      <div className="flex items-start gap-2 flex-1 min-w-0 text-right">
                                        <span className="text-[11px] font-mono text-gray-400 shrink-0 tabular-nums w-5">
                                          {lineIdx + 1}.
                                        </span>
                                        <span className="text-gray-700 dark:text-gray-300 leading-tight flex-1">
                                          {line.label}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 flex-shrink-0">
                                        <span className="text-xs text-gray-400">×{line.quantity}</span>
                                        {!hidePrices && (
                                          <span className="text-xs font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                            {Number(line.total).toFixed(2)}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            ))
                          )}
                        </div>
                        <div className="p-3 space-y-1.5">
                          {serviceLines.length === 0 ? (
                            <p className="text-xs text-gray-400 dark:text-gray-600 text-center py-4">لا يوجد</p>
                          ) : (
                            serviceLines.map((line, i) => (
                              <div
                                key={i}
                                className="flex items-start justify-between gap-2 text-sm py-1.5 border-b border-gray-50 dark:border-gray-800 last:border-0"
                              >
                                <span className="text-gray-700 dark:text-gray-300 leading-tight flex-1 text-right">
                                  {line.label}
                                </span>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <span className="text-xs text-gray-400">×{line.quantity}</span>
                                  {!hidePrices && (
                                    <span className="text-xs font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                      {Number(line.total).toFixed(2)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                        <div className="p-3 space-y-1.5">
                          {productLines.length === 0 ? (
                            <p className="text-xs text-gray-400 dark:text-gray-600 text-center py-4">لا يوجد</p>
                          ) : (
                            productLines.map((line, i) => (
                              <div
                                key={i}
                                className="flex items-start justify-between gap-2 text-sm py-1.5 border-b border-gray-50 dark:border-gray-800 last:border-0"
                              >
                                <span className="text-gray-700 dark:text-gray-300 leading-tight flex-1 text-right">
                                  {line.label}
                                </span>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <span className="text-xs text-gray-400">×{line.quantity}</span>
                                  {!hidePrices && (
                                    <span className="text-xs font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                      {Number(line.total).toFixed(2)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                      {!hidePrices && (
                        <div
                          className="px-5 py-3 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center"
                          dir="rtl"
                        >
                          <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            الإجمالي ({totalItemCount} عنصر)
                          </span>
                          <span className="text-base font-semibold font-mono text-gray-900 dark:text-gray-100">
                            {grandTotalAll.toFixed(2)} ج.م
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {totalItemCount === 0 && (
                    <div
                      className="rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 py-8 text-center text-sm text-gray-400 dark:text-gray-600"
                      dir="rtl"
                    >
                      لا توجد عناصر — أضف بنوداً من تبويب اساسي أو الخدمات أو المنتجات
                    </div>
                  )}
                </div>

                {additionalParts.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-bold text-foreground text-lg">بنود إضافية</h3>
                    <ul className="space-y-2">
                      {additionalParts.map((part, idx) => (
                        <li
                          key={idx}
                          className="flex flex-wrap justify-between gap-2 border-b border-border pb-2 text-sm"
                        >
                          <span className="text-foreground">{part.label}</span>
                          <span className="text-muted-foreground">الكمية: {part.quantity}</span>
                          {!hidePrices && (
                            <span className="font-semibold text-foreground">
                              {Number(part.total).toLocaleString()} ج.م
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {!hidePrices && clientDetails?.commerce_type === 'press' && clientContext && (
                  <div className="rounded-xl border border-border bg-card p-4 space-y-4 text-right" dir="rtl">
                    <h3 className="font-semibold text-sm text-foreground">إعدادات أمر الشغل — مطبعة</h3>

                    {/* Inventory source */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">مصدر المخزون</label>
                      <RadioGroup value={inventorySource} onValueChange={(v) => setInventorySource(v as 'company' | 'client')} dir="rtl" className="flex gap-3">
                        <div className="flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer flex-1 hover:bg-muted/40">
                          <RadioGroupItem value="company" id="inv-company" />
                          <label htmlFor="inv-company" className="text-sm cursor-pointer">مخزون الشركة</label>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer flex-1 hover:bg-muted/40">
                          <RadioGroupItem value="client" id="inv-client" />
                          <label htmlFor="inv-client" className="text-sm cursor-pointer">مخزون العميل</label>
                        </div>
                      </RadioGroup>
                    </div>

                    {/* Client inventory item selection */}
                    {inventorySource === 'client' && (
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">اختر الخامة من مخزون العميل</label>
                        {clientContext.client_inventory.length === 0 ? (
                          <p className="text-sm text-muted-foreground">لا يوجد مخزون مسجل لهذا العميل</p>
                        ) : (
                          <div className="space-y-1.5">
                            {stockError && (
                              <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{stockError}</p>
                            )}
                            <div className="space-y-1">
                              <label className="text-xs font-semibold text-muted-foreground">الكمية المطلوب خصمها</label>
                              <input
                                type="number"
                                min={1}
                                value={clientInventoryQuantity}
                                onChange={(e) => setClientInventoryQuantity(e.target.value)}
                                className="w-full rounded-lg border px-3 py-2 text-sm"
                                placeholder="أدخل الكمية بوحدة الخامة كما هي"
                              />
                            </div>
                            {clientContext.client_inventory.map(item => (
                              <div
                                key={item.id}
                                onClick={() => setSelectedClientInventoryId(
                                  selectedClientInventoryId === item.id ? null : item.id
                                )}
                                className={`flex items-center justify-between rounded-lg border p-2.5 cursor-pointer transition-colors ${
                                  selectedClientInventoryId === item.id
                                    ? 'border-primary bg-primary/5'
                                    : 'hover:bg-muted/40'
                                } ${item.is_low_stock ? 'border-orange-300 bg-orange-50 dark:bg-orange-900/10' : ''}`}
                              >
                                <div>
                                  <p className="text-sm font-medium">{item.item_name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    متاح: <span className={`font-semibold ${item.is_low_stock ? 'text-orange-600' : ''}`}>
                                      {item.quantity} {item.unit}
                                    </span>
                                  </p>
                                </div>
                                {item.is_low_stock && (
                                  <span className="text-[10px] bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 px-1.5 py-0.5 rounded-full font-medium">
                                    مخزون منخفض
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {clientDetails?.balance != null &&
          isClientBalanceInsufficient({
            amount: grandTotal,
            balance: clientDetails.balance,
            commerceType: clientDetails.commerce_type,
            creditLimit: clientDetails.balance_credit_limit ?? 0,
          }) && (
          <p data-testid="balance-warning" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            تنبيه: رصيد العميل غير كافٍ لتأكيد الأمر مباشرة.
            الرصيد الحالي {clientDetails.balance.toFixed(2)} ج.م
            {clientDetails.commerce_type === 'press'
              ? ` (حد الائتمان ${(clientDetails.balance_credit_limit ?? 0).toFixed(2)} ج.م)`
              : ''}
            . عند الحفظ سيتم ترحيل الأمر للمحاسب للمراجعة قبل التنفيذ.
          </p>
        )}
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2" data-testid="sheet-deduct">
          <p className="text-sm font-semibold text-slate-800">خصم ورق من المخزون</p>
          {pdfFiles.length > 0 && (
            <p className="text-sm text-violet-800 bg-violet-50 border border-violet-100 rounded-lg px-3 py-2" data-testid="pdf-paper-total">
              {pdfPageCount == null
                ? "جاري حساب إجمالي عدد الورق من الملفات المرفوعة..."
                : `إجمالي عدد الورق من الملفات المرفوعة: ${pdfPageCount} ورقة`}
            </p>
          )}
          <Input
            type="number"
            min={0}
            placeholder="كمية الورق، اتركها فارغة إن لم يُخصم ورق"
            value={sheetDeductQty}
            onChange={(e) => {
              sheetDeductAutoRef.current = false
              setSheetDeductQty(e.target.value)
            }}
          />
          <p className="text-xs text-slate-500">
            {sheetSizes.find((size) => size.farkh_type)?.name ?? "لا يوجد مقاس"} / {sheetSizes.find((size) => size.farkh_type)?.farkh_type ?? "—"}
            {pdfFiles.length > 0 ? " — يُحسب تلقائياً من ملفات PDF ويمكن تعديله يدوياً" : ""}
          </p>
        </div>
      </div>
    </div>

        {/* حفظ الفاتورة — شريط ثابت في منتصف أسفل الصفحة */}
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100vw-1.5rem)] max-w-[42rem] -translate-x-1/2 sm:w-fit" dir="rtl">
          <div className="w-full max-w-full overflow-hidden rounded-full border border-border/70 bg-white/95 backdrop-blur-md shadow-[0_10px_30px_rgba(78,39,117,0.16)] px-2.5 py-2 space-y-1.5 sm:px-3">
            {saveError && (
              <p data-testid="save-error" className="rounded-full border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-800 text-center">{saveError}</p>
            )}
            <div className="flex items-center justify-between gap-2 sm:gap-3 min-w-0">
              <div className="min-w-[7.5rem] shrink-0 border-s border-border/70 ps-3 text-right">
                {!hidePrices && (
                  <>
                    <p className="text-[11px] leading-none text-muted-foreground">المجموع الإجمالي</p>
                    <p className="mt-1 text-base sm:text-lg font-bold tabular-nums text-[#4e2775] leading-none">
                      {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م
                    </p>
                  </>
                )}
              </div>
              {!formReadyToSave && !saving && (
                <p className="hidden sm:block min-w-0 flex-1 text-[11px] text-amber-600 font-medium text-center truncate">
                  {allSections.length === 0
                    ? "أضف بنداً واحداً على الأقل قبل الحفظ"
                    : "يرجى تحديد تاريخ التسليم قبل الحفظ"}
                </p>
              )}
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  onClick={() => void handleSave(false)}
                  disabled={saving || !formReadyToSave}
                  className="btn-primary-gradient shadow-sm hover:shadow-md transition-all duration-200 h-9 px-3 text-xs font-bold rounded-full gap-1.5 disabled:opacity-70 sm:px-4 sm:text-sm sm:gap-2"
                >
                  {saving ? (
                    <>
                      <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      جاري الحفظ...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      حفظ الفاتورة
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleSave(true)}
                  disabled={saving || !formReadyToSave}
                  data-testid="save-draft"
                  className="h-9 px-2.5 text-xs rounded-full sm:px-3 sm:text-sm"
                >
                  حفظ كمسودة
                </Button>
              </div>
            </div>
            {!formReadyToSave && !saving && (
              <p className="sm:hidden text-[11px] text-amber-600 font-medium text-center truncate">
                {allSections.length === 0
                  ? "أضف بنداً واحداً على الأقل قبل الحفظ"
                  : "يرجى تحديد تاريخ التسليم قبل الحفظ"}
              </p>
            )}
          </div>
        </div>

    <WorkOrderSuccessModal
      open={saveProgressOpen}
      invoiceNumber={successInvoiceNumber}
      saved={saveProgressSaved}
      percent={saveProgressPercent}
      currentLabel={saveProgressLabel}
      steps={saveProgressSteps}
    />

    {/* ── Insufficient balance confirmation modal ── */}
    <Dialog open={showInsufficientBalanceModal} onOpenChange={(open) => {
      if (!open) {
        setShowInsufficientBalanceModal(false)
        pendingSaveRef.current = null
      }
    }}>
      <DialogContent dir="rtl" className="max-w-md">
        <DialogHeader className="items-center text-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
            <AlertTriangle className="h-7 w-7 text-amber-600" />
          </div>
          <DialogTitle className="text-lg font-bold text-slate-900">
            رصيد العميل غير كافٍ
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-2 text-center">
              <p className="text-sm text-slate-600">
                رصيد العميل غير كافٍ لتغطية تكلفة هذا الأمر.
              </p>
              {(() => {
                const balance =
                  clientContext?.balance ??
                  (clientDetails?.balance != null ? clientDetails.balance : null)
                if (balance == null) return null
                const orderTotal = Number.isFinite(grandTotal) ? grandTotal : 0
                const creditLimit =
                  clientContext?.balance_credit_limit ??
                  clientDetails?.balance_credit_limit ??
                  0
                const isPress = clientDetails?.commerce_type === 'press'
                const allowedFloor = isPress ? -Math.abs(creditLimit) : 0
                const projected = Math.round((balance - orderTotal) * 100) / 100
                const shortfall = Math.max(0, Math.round((allowedFloor - projected) * 100) / 100)
                return (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-600">إجمالي الأمر:</span>
                      <span className="font-bold text-slate-900">{orderTotal.toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">رصيد العميل:</span>
                      <span className="font-bold text-red-600">{balance.toFixed(2)} ج.م</span>
                    </div>
                    {isPress && (
                      <div className="flex justify-between">
                        <span className="text-slate-600">حد الائتمان:</span>
                        <span className="font-semibold text-slate-800">{creditLimit.toFixed(2)} ج.م</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-amber-200 pt-1 mt-1">
                      <span className="text-slate-600">العجز:</span>
                      <span className="font-bold text-red-700">{shortfall.toFixed(2)} ج.م</span>
                    </div>
                  </div>
                )
              })()}
              <p className="text-xs text-slate-500 pt-1">
                سيتم حفظ الأمر كمعلق بدون خصم رصيد وبدون تنفيذ، حتى يعتمد المحاسب.
              </p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-col mt-2">
          <Button
            type="button"
            onClick={() => void handleConfirmInsufficientBalance()}
            disabled={saving}
            className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2"
          >
            {saving ? (
              <>
                <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                جاري الحفظ...
              </>
            ) : (
              "تأكيد امر الشغل وترحيل للمحاسب"
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowInsufficientBalanceModal(false)
              pendingSaveRef.current = null
            }}
            disabled={saving}
            className="w-full"
          >
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </Fragment>
  )
}
