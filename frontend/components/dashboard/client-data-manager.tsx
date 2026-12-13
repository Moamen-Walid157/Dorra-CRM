"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { AdvancedDataTable } from "./advanced-data-table"
import { ClientFinancePanel, JobProfitPanel } from "./finance/finance-panels"
import { DeleteDialog } from "./delete-dialog"
import { Select } from "@/components/ui/select"
import { SectionLoader } from "@/components/ui/section-loader"
import {
  Client,
  clientApi,
  CreateClientData,
  type ClientBalanceLogEntry,
  type CommerceType,
  ClientSegment,
  clientSegmentApi,
  StudentFaculty,
  studentFacultyApi,
  HowKnowUs,
  howKnowUsApi,
  workOrderApi,
  formatPriceProfileLabel,
  productApi,
  materialPricingApi,
  generalPrintPricingApi,
  generalCopyPricingApi,
  generalScanPricingApi,
  slovanPricingApi,
  bindingPricingApi,
  coverSizePricingApi,
  rigPricingApi,
  servicesPricingApi,
  printerGroupApi,
} from "@/lib/api"
import type { WorkOrder } from "@/lib/api"
import { hideWorkOrderDescriptionLine } from "@/lib/work-order-description-filters"
import { Plus, Eye, Database, Receipt, FileText, AlertTriangle, ListOrdered, Trash2, Pencil, History, CheckCircle2, MessageCircle } from "lucide-react"
import { ClientInventoryDialog } from "@/components/dashboard/client-inventory-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const CLASSIFICATION_OPTIONS = [
  { value: "A", label: "A" },
  { value: "B", label: "B" },
  { value: "C", label: "C" },
  { value: "D", label: "D" },
]

const NEW_INVOICE_CLIENT_STORAGE_KEY = "newInvoiceClient"

const WORK_ORDER_STATUS_LABEL: Record<string, string> = {
  draft: "مسودة",
  confirmed: "مؤكدة",
  completed: "مكتملة",
  cancelled: "ملغاة",
}

export type ClientPriceListItem = { key: string; label: string; price: string; mainPrice?: string }

function getTodayDateString(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function getDefaultFormData() {
  return {
    code: "",
    name: "",
    email: "",
    company: "",
    mobile: "",
    client_segment_id: "" as string | number,
    discount_percentage: "",
    balance_credit_limit: "",
    commerce_type: "individual" as CommerceType,
    price_list_items: [] as ClientPriceListItem[],
    student_faculty_id: "" as string | number,
    classification: "",
    how_know_us_id: "" as string | number,
    balance: "",
    expire_balance_date: getTodayDateString(),
  }
}

function commerceTypeLabel(type: string | null | undefined): { text: string; className: string } {
  if (type === "press") return { text: "مطبعة", className: "bg-amber-100 text-amber-800" }
  return { text: "فردي", className: "bg-sky-100 text-sky-800" }
}

function readIsAdminFromStorage(): boolean {
  if (typeof window === "undefined") return false
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}")
    return String(user?.role ?? "").toLowerCase() === "admin"
  } catch {
    return false
  }
}

export interface ClientDataManagerProps {
  /** When user clicks "ادارة مخزون العميل", call this to go to inventory management with client pre-selected */
  onGoToClientInventory?: (clientId: number, clientName: string) => void
  /** When true, hide all prices and totals (e.g. for employee dashboard) */
  hidePrices?: boolean
}

export function ClientDataManager({ onGoToClientInventory, hidePrices = false }: ClientDataManagerProps) {
  const router = useRouter()
  const [clients, setClients] = useState<Client[]>([])
  const [segments, setSegments] = useState<ClientSegment[]>([])
  const [faculties, setFaculties] = useState<StudentFaculty[]>([])
  const [howKnowUsList, setHowKnowUsList] = useState<HowKnowUs[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [deletingClient, setDeletingClient] = useState<Client | null>(null)
  const [viewClient, setViewClient] = useState<Client | null>(null)
  const [clientWorkOrders, setClientWorkOrders] = useState<WorkOrder[]>([])
  const [loadingWorkOrders, setLoadingWorkOrders] = useState(false)
  const [clientInventoryOpen, setClientInventoryOpen] = useState(false)
  const [viewWorkOrder, setViewWorkOrder] = useState<WorkOrder | null>(null)
  const [viewWorkOrderLoading, setViewWorkOrderLoading] = useState(false)
  const [formData, setFormData] = useState(getDefaultFormData)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [addPriceItemOpen, setAddPriceItemOpen] = useState(false)
  const [allPriceItems, setAllPriceItems] = useState<{ key: string; label: string; mainPrice: string; category: string }[]>([])
  const [loadingAllPriceItems, setLoadingAllPriceItems] = useState(false)
  const [addPriceItemSearch, setAddPriceItemSearch] = useState("")
  const [addPriceItemSelected, setAddPriceItemSelected] = useState<Set<string>>(new Set())
  const [balanceLogs, setBalanceLogs] = useState<ClientBalanceLogEntry[]>([])
  const [balanceLogsLoading, setBalanceLogsLoading] = useState(false)
  const [commerceFilter, setCommerceFilter] = useState<"all" | CommerceType>("all")
  const [codePreviewNote, setCodePreviewNote] = useState("الكود النهائي يُؤكد عند الحفظ")
  const [codePreviewLoading, setCodePreviewLoading] = useState(false)
  const [codePreviewTick, setCodePreviewTick] = useState(0)
  const [isAdmin] = useState(() => readIsAdminFromStorage())

  const CATEGORY_LABELS: Record<string, string> = {
    material: "خامات الطباعة",
    print: "الطباعة",
    copy: "التصوير",
    scan: "السكانر",
    slovan: "السلوفان",
    binding: "التجليد",
    cover: "الغلاف",
    rig: "الريجة",
    service: "الخدمات",
    printer: "مجموعة الماكينات",
    product: "المنتجات",
  }

  const loadAllPriceItems = useCallback(async () => {
    setLoadingAllPriceItems(true)
    try {
      const [matRes, printRes, copyRes, scanRes, slovanRes, bindingRes, coverRes, rigRes, servicesRes, pgRes, productsRes] = await Promise.all([
        materialPricingApi.getAll(),
        generalPrintPricingApi.getAll(),
        generalCopyPricingApi.getAll(),
        generalScanPricingApi.getAll(),
        slovanPricingApi.getAll(),
        bindingPricingApi.getAll(),
        coverSizePricingApi.getAll(),
        rigPricingApi.getAll(),
        servicesPricingApi.getAll(),
        printerGroupApi.getAll(),
        productApi.getAll(),
      ])
      const rows: { key: string; label: string; mainPrice: string; category: string }[] = []
      if (matRes.success && matRes.data?.length) {
        matRes.data.forEach((item: any) => rows.push({ key: `material_${item.id}`, label: [item.materialLabel ?? item.material_label, item.sizeLabel ?? item.size].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.material }))
      }
      if (printRes.success && printRes.data?.length) (printRes.data as any[]).forEach((item) => rows.push({ key: `print_${item.id}`, label: [item.sizeLabel, item.colorLabel].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.print }))
      if (copyRes.success && copyRes.data?.length) (copyRes.data as any[]).forEach((item) => rows.push({ key: `copy_${item.id}`, label: [item.sizeLabel, item.colorLabel].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.copy }))
      if (scanRes.success && scanRes.data?.length) (scanRes.data as any[]).forEach((item) => rows.push({ key: `scan_${item.id}`, label: [item.sizeLabel, item.colorLabel].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.scan }))
      if (slovanRes.success && slovanRes.data?.length) (slovanRes.data as any[]).forEach((item) => rows.push({ key: `slovan_${item.id}`, label: [item.typeLabel, item.sizeLabel].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.slovan }))
      if (bindingRes.success && bindingRes.data?.length) (bindingRes.data as any[]).forEach((item) => rows.push({ key: `binding_${item.id}`, label: [item.typeLabel, item.sizeLabel].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.binding }))
      if (coverRes.success && coverRes.data?.length) (coverRes.data as any[]).forEach((item) => rows.push({ key: `cover_${item.id}`, label: item.sizeLabel ?? String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.cover }))
      if (rigRes.success && rigRes.data?.length) (rigRes.data as any[]).forEach((item) => rows.push({ key: `rig_${item.id}`, label: item.typeLabel ?? String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.rig }))
      if (servicesRes.success && servicesRes.data?.length) (servicesRes.data as any[]).forEach((item) => rows.push({ key: `service_${item.id}`, label: [item.group, item.service].filter(Boolean).join(" - ") || String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.service }))
      if (pgRes.success && pgRes.data?.length) pgRes.data.forEach((item: any) => rows.push({ key: `printer_${item.id}`, label: item.name ?? String(item.id), mainPrice: String(item.price ?? ""), category: CATEGORY_LABELS.printer }))
      if (productsRes.success && productsRes.data?.length) productsRes.data.forEach((p: any) => rows.push({ key: `product_${p.id}`, label: p.name ?? String(p.id), mainPrice: p.total_price != null ? String(p.total_price) : "", category: CATEGORY_LABELS.product }))
      setAllPriceItems(rows)
    } finally {
      setLoadingAllPriceItems(false)
    }
  }, [])

  useEffect(() => {
    if (!viewClient?.id) {
      setClientWorkOrders([])
      return
    }
    setLoadingWorkOrders(true)
    workOrderApi.getAll({ client_id: viewClient.id, per_page: 20 }).then((res) => {
      setLoadingWorkOrders(false)
      if (res.success && res.data?.items) setClientWorkOrders(res.data.items)
      else setClientWorkOrders([])
    })
  }, [viewClient?.id])

  useEffect(() => {
    if (!viewClient?.id) {
      setBalanceLogs([])
      return
    }
    setBalanceLogsLoading(true)
    clientApi.getBalanceLogs(viewClient.id).then((res) => {
      setBalanceLogsLoading(false)
      if (res.success && Array.isArray(res.data)) setBalanceLogs(res.data)
      else setBalanceLogs([])
    })
  }, [viewClient?.id])

  const loadClients = async () => {
    const res = await clientApi.getAll()
    if (res.success && res.data) setClients(res.data)
  }

  const loadOptions = async () => {
    setIsLoading(true)
    try {
      const [clientsRes, segmentsRes, facultiesRes, howRes] = await Promise.all([
        clientApi.getAll(),
        clientSegmentApi.getAll(),
        studentFacultyApi.getAll(),
        howKnowUsApi.getAll(),
      ])
      if (clientsRes.success && clientsRes.data) setClients(clientsRes.data)
      if (segmentsRes.success && segmentsRes.data) setSegments(segmentsRes.data)
      if (facultiesRes.success && facultiesRes.data) setFaculties(facultiesRes.data)
      if (howRes.success && howRes.data) setHowKnowUsList(howRes.data)
    } catch (e) {
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء تحميل البيانات", "error")
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadOptions()
  }, [])

  useEffect(() => {
    if (addPriceItemOpen) loadAllPriceItems()
  }, [addPriceItemOpen, loadAllPriceItems])

  // Preview next code when adding (not editing) and commerce_type changes
  useEffect(() => {
    if (editingClient) return
    let cancelled = false
    const fetchPreview = async () => {
      setCodePreviewLoading(true)
      try {
        const res = await clientApi.nextCode(formData.commerce_type)
        if (cancelled) return
        if (res.success && res.data?.preview_code) {
          setFormData((prev) => ({ ...prev, code: res.data!.preview_code }))
          setCodePreviewNote(res.data.note || "الكود النهائي يُؤكد عند الحفظ")
        }
      } finally {
        if (!cancelled) setCodePreviewLoading(false)
      }
    }
    void fetchPreview()
    return () => {
      cancelled = true
    }
  }, [formData.commerce_type, editingClient, codePreviewTick])

  const handleEdit = (client: Client) => {
    setEditingClient(client)
    const commerce: CommerceType = client.commerce_type === "press" ? "press" : "individual"

    setFormData({
      code: client.code ?? "",
      name: client.name ?? "",
      email: client.email ?? "",
      company: client.company ?? "",
      mobile: client.mobile ?? "",
      client_segment_id: client.client_segment_id ?? "",
      discount_percentage: client.discount_percentage != null ? String(client.discount_percentage) : "",
      balance_credit_limit: client.balance_credit_limit != null ? String(client.balance_credit_limit) : "",
      commerce_type: commerce,
      price_list_items: Array.isArray(client.price_list_items) ? client.price_list_items.map((x: { key: string; label?: string; price?: string; mainPrice?: string }) => ({ key: x.key, label: x.label || x.key, price: x.price ?? "", mainPrice: x.mainPrice ?? "" })) : [],
      student_faculty_id: client.student_faculty_id ?? "",
      classification: client.classification ?? "",
      how_know_us_id: client.how_know_us_id ?? "",
      balance: client.balance != null ? String(client.balance) : "",
      expire_balance_date: client.expire_balance_date ? String(client.expire_balance_date).slice(0, 10) : "",
    })
  }

  const handleDelete = (client: Client) => {
    setDeletingClient(client)
  }

  const buildPayload = (): CreateClientData => {
    const isPress = formData.commerce_type === "press"
    const discount = isPress && formData.discount_percentage.trim()
      ? parseFloat(formData.discount_percentage)
      : isPress
        ? 0
        : undefined
    const creditLimit = isPress && formData.balance_credit_limit.trim()
      ? parseFloat(formData.balance_credit_limit)
      : undefined
    const balance = formData.balance.trim() ? parseFloat(formData.balance) : undefined
    const payload: CreateClientData = {
      name: formData.name.trim(),
      email: formData.email.trim() || undefined,
      company: formData.company.trim() || undefined,
      mobile: formData.mobile.trim() || undefined,
      client_segment_id: formData.client_segment_id ? Number(formData.client_segment_id) : undefined,
      commerce_type: formData.commerce_type,
      price_list_items: formData.price_list_items.length ? formData.price_list_items : undefined,
      student_faculty_id: formData.student_faculty_id ? Number(formData.student_faculty_id) : undefined,
      classification: formData.classification || undefined,
      how_know_us_id: formData.how_know_us_id ? Number(formData.how_know_us_id) : undefined,
      balance,
      expire_balance_date: formData.expire_balance_date.trim() || undefined,
    }
    if (isPress) {
      payload.discount_percentage = Number.isFinite(discount as number) ? (discount as number) : 0
      if (isAdmin && creditLimit != null && Number.isFinite(creditLimit)) {
        payload.balance_credit_limit = creditLimit
      }
    } else {
      payload.discount_percentage = 0
      if (isAdmin) payload.balance_credit_limit = 0
    }
    return payload
  }

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال الاسم", "error")
      }
      return
    }
    const emailTrim = formData.email.trim()
    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      ;(window as any).showToast?.("صيغة البريد الإلكتروني غير صحيحة", "error")
      return
    }
    setIsSubmitting(true)
    try {
      const payload = buildPayload()
      if (editingClient) {
        const res = await clientApi.update(editingClient.id, payload)
        if (res.success) {
          const code = res.data?.code
          ;(window as any).showToast?.(
            code ? `تم التحديث بنجاح — الكود: ${code}` : "تم التحديث بنجاح",
            "success"
          )
          setEditingClient(null)
          setFormData(getDefaultFormData())
          await loadClients()
        } else {
          ;(window as any).showToast?.(res.message || "فشل التحديث", "error")
        }
      } else {
        // Never send code on create — server allocates from commerce_type
        const { code: _omit, ...createPayload } = payload as CreateClientData & { code?: string }
        const res = await clientApi.create(createPayload)
        if (res.success) {
          const code = res.data?.code
          ;(window as any).showToast?.(
            code ? `تم إضافة العميل بنجاح — الكود: ${code}` : "تم الإضافة بنجاح",
            "success"
          )
          setFormData(getDefaultFormData())
          setCodePreviewTick((t) => t + 1)
          await loadClients()
        } else {
          ;(window as any).showToast?.(res.message || "فشل الإضافة", "error")
        }
      }
    } catch (e) {
      ;(window as any).showToast?.("حدث خطأ أثناء الحفظ", "error")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingClient) return
    try {
      const res = await clientApi.delete(deletingClient.id)
      if (res.success) {
        ;(window as any).showToast?.("تم الحذف بنجاح", "success")
        setDeletingClient(null)
        await loadClients()
      } else {
        ;(window as any).showToast?.(res.message || "فشل الحذف", "error")
      }
    } catch (e) {
      ;(window as any).showToast?.("حدث خطأ أثناء الحذف", "error")
    }
  }

  const filteredClients = commerceFilter === "all"
    ? clients
    : clients.filter((c) => (c.commerce_type ?? "individual") === commerceFilter)

  const tableData = filteredClients.map((c) => {
    const commerce = commerceTypeLabel(c.commerce_type)
    return {
      id: c.id,
      code: c.code ?? "-",
      name: c.name,
      email: c.email?.trim() ? c.email : "-",
      company: c.company ?? "-",
      mobile: c.mobile ?? c.phone ?? "-",
      segment: c.client_segment?.name ?? "-",
      commerce_type: {
        type: "badge" as const,
        text: commerce.text,
        variant: c.commerce_type === "press" ? "warning" : "secondary-soft",
      },
      price_list: Array.isArray(c.price_list_items) && c.price_list_items.length > 0 ? `${c.price_list_items.length} بنود` : "-",
      faculty: c.student_faculty?.name ?? "-",
      classification: c.classification ?? "-",
      how_know_us: c.how_know_us?.method ?? "-",
      balance: c.balance != null ? String(c.balance) : "-",
      expire_balance_date: c.expire_balance_date ? new Date(c.expire_balance_date).toLocaleDateString("ar-EG") : "-",
      date: c.created_at ? new Date(c.created_at).toLocaleDateString("ar-EG") : "-",
      _original: c,
    }
  })

  const formFields = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      <div className="space-y-2">
        <Label>الكود {editingClient ? "" : "(معاينة)"}</Label>
        <Input
          type="text"
          value={formData.code}
          placeholder={codePreviewLoading ? "جاري التحميل..." : "الكود"}
          className="bg-slate-50 border-slate-200 text-slate-700"
          readOnly
        />
        {!editingClient && (
          <p className="text-xs text-slate-500">{codePreviewNote}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label>الاسم <span className="text-red-500">*</span></Label>
        <Input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="الاسم"
          className="bg-white border-slate-200"
        />
      </div>
      <div className="space-y-2">
        <Label>البريد الإلكتروني</Label>
        <Input
          type="email"
          autoComplete="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          placeholder="name@example.com"
          dir="ltr"
          className="bg-white border-slate-200 text-left"
        />
      </div>
      <div className="space-y-2">
        <Label>الشركة</Label>
        <Input
          type="text"
          value={formData.company}
          onChange={(e) => setFormData({ ...formData, company: e.target.value })}
          placeholder="الشركة"
          className="bg-white border-slate-200"
        />
      </div>
      <div className="space-y-2">
        <Label>المحمول</Label>
        <Input
          type="text"
          value={formData.mobile}
          onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
          placeholder="المحمول"
          className="bg-white border-slate-200"
        />
      </div>
      <div className="space-y-2">
        <Label>الشريحة</Label>
        <Select
          value={String(formData.client_segment_id)}
          onChange={(e) => setFormData({ ...formData, client_segment_id: e.target.value ? Number(e.target.value) : "" })}
          className="bg-white border-slate-200"
        >
          <option value="">-- اختر --</option>
          {segments.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label>الجامعة</Label>
        <Select
          value={String(formData.student_faculty_id)}
          onChange={(e) => setFormData({ ...formData, student_faculty_id: e.target.value ? Number(e.target.value) : "" })}
          className="bg-white border-slate-200"
        >
          <option value="">-- اختر --</option>
          {faculties.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label>التصنيف</Label>
        <Select
          value={formData.classification}
          onChange={(e) => setFormData({ ...formData, classification: e.target.value })}
          className="bg-white border-slate-200"
        >
          <option value="">-- اختر --</option>
          {CLASSIFICATION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label>كيف تعرفت علينا</Label>
        <Select
          value={String(formData.how_know_us_id)}
          onChange={(e) => setFormData({ ...formData, how_know_us_id: e.target.value ? Number(e.target.value) : "" })}
          className="bg-white border-slate-200"
        >
          <option value="">-- اختر --</option>
          {howKnowUsList.map((h) => (
            <option key={h.id} value={h.id}>{h.method}</option>
          ))}
        </Select>
      </div>
      <div className="col-span-full space-y-3 border border-slate-200 rounded-lg p-4 bg-slate-50/50">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <ListOrdered className="h-4 w-4" />
            قائمة اسعار العميل
          </h4>
          <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => { setAddPriceItemOpen(true); setAddPriceItemSelected(new Set()); setAddPriceItemSearch(""); }}>
            <Plus className="h-4 w-4" />
            إضافة بند
          </Button>
        </div>
        {formData.price_list_items.length === 0 ? (
          <p className="text-slate-500 text-sm">لا توجد بنود. اضغط إضافة بند لاختيار من إعدادات ما قبل الانتاج والمنتجات.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-100 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold text-slate-700">البند</th>
                  <th className="py-2 px-3 font-semibold text-slate-700 w-28">سعر الوحدة الاصلي</th>
                  <th className="py-2 px-3 font-semibold text-slate-700 w-32">سعر القائمة</th>
                  <th className="py-2 px-3 w-16"></th>
                </tr>
              </thead>
              <tbody>
                {formData.price_list_items.map((row, idx) => (
                  <tr key={row.key} className="border-b border-slate-100">
                    <td className="py-2 px-3 text-slate-800">{row.label}</td>
                    <td className="py-2 px-3 text-slate-600">{row.mainPrice || "—"}</td>
                    <td className="py-2 px-3">
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={row.price}
                        onChange={(e) => {
                          const next = [...formData.price_list_items]
                          next[idx] = { ...next[idx], price: e.target.value }
                          setFormData({ ...formData, price_list_items: next })
                        }}
                        className="h-8 bg-white border-slate-200"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => setFormData({ ...formData, price_list_items: formData.price_list_items.filter((_, i) => i !== idx) })}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Commerce type only — نوع العميل (عادي/تعاقد/مدارس) removed */}
      <div className="col-span-full space-y-2">
        <Label className="text-sm font-semibold text-foreground">نوع التعامل التجاري</Label>
        <RadioGroup
          value={formData.commerce_type}
          onValueChange={(val: CommerceType) =>
            setFormData({
              ...formData,
              commerce_type: val,
              ...(val !== "press"
                ? { discount_percentage: "", balance_credit_limit: "" }
                : {}),
            })
          }
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          dir="rtl"
        >
          <div className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50 transition-colors">
            <RadioGroupItem value="individual" id="commerce-individual" />
            <label htmlFor="commerce-individual" className="flex flex-col cursor-pointer flex-1">
              <span className="font-medium text-sm">فردي</span>
              <span className="text-xs text-muted-foreground">تسعير تجزئة وتنفيذ فوري — بدون خصم جملة أو حد ائتمان</span>
            </label>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50 transition-colors">
            <RadioGroupItem value="press" id="commerce-press" />
            <label htmlFor="commerce-press" className="flex flex-col cursor-pointer flex-1">
              <span className="font-medium text-sm">مطبعة</span>
              <span className="text-xs text-muted-foreground">تسعير جملة مع خصم وحد ائتمان — رصيد ومخزون العميل عند أمر الشغل</span>
            </label>
          </div>
        </RadioGroup>
      </div>

      {formData.commerce_type === "press" && (
        <>
          <div className="space-y-2">
            <Label>نسبة الخصم (%)</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={formData.discount_percentage}
              onChange={(e) => setFormData({ ...formData, discount_percentage: e.target.value })}
              placeholder="0"
              className="bg-white border-slate-200"
            />
            <p className="text-xs text-slate-500">تُطبَّق على أسعار الجملة للمطابع</p>
          </div>
          <div className="space-y-2">
            <Label>حد الائتمان (رصيد سالب مسموح)</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={formData.balance_credit_limit}
              onChange={(e) => setFormData({ ...formData, balance_credit_limit: e.target.value })}
              placeholder="0"
              className="bg-white border-slate-200"
              readOnly={!isAdmin}
              disabled={!isAdmin}
            />
            <p className="text-xs text-slate-500">
              {isAdmin ? "قابل للتعديل للأدمن فقط" : "عرض فقط — التعديل متاح للأدمن"}
            </p>
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label>الرصيد</Label>
        <Input
          type="text"
          inputMode="decimal"
          value={formData.balance}
          onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
          placeholder="0"
          className="bg-white border-slate-200"
        />
      </div>
      <div className="space-y-2">
        <Label>تاريخ انتهاء الرصيد</Label>
        <Input
          type="date"
          value={formData.expire_balance_date}
          onChange={(e) => setFormData({ ...formData, expire_balance_date: e.target.value })}
          className="bg-white border-slate-200"
        />
      </div>
    </div>
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-900">بيانات العملاء</h2>
        <SectionLoader variant="compact" className="py-8" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">بيانات العملاء</h2>
        <p className="text-slate-600">إضافة وعرض بيانات العملاء</p>
      </div>

      <Card className="border border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-slate-900">إضافة عميل</CardTitle>
          <CardDescription className="text-slate-600">أدخل بيانات العميل</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {formFields}
          <Button
            onClick={handleSubmit}
            disabled={!formData.name.trim() || isSubmitting}
            className="bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4 ml-2" />
            {isSubmitting ? "جاري الحفظ..." : "إضافة"}
          </Button>
        </CardContent>
      </Card>

      {/* Add item to client price list */}
      <Dialog open={addPriceItemOpen} onOpenChange={setAddPriceItemOpen}>
        <DialogContent className="bg-white border border-slate-200 max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-slate-900">إضافة بند إلى قائمة اسعار العميل</DialogTitle>
            <DialogDescription className="text-slate-600">اختر البنود من القائمة (من إعدادات ما قبل الانتاج والمنتجات). السعر الافتراضي يُملأ تلقائياً ويمكن تعديله لاحقاً.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col flex-1 min-h-0 gap-3">
            <Input
              placeholder="بحث بالاسم..."
              value={addPriceItemSearch}
              onChange={(e) => setAddPriceItemSearch(e.target.value)}
              className="bg-white border-slate-200"
            />
            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg bg-slate-50">
              {loadingAllPriceItems ? (
                <div className="p-6 text-center text-slate-500">جاري تحميل البنود...</div>
              ) : (() => {
                const existingKeys = new Set(formData.price_list_items.map((p) => p.key))
                const searchLower = addPriceItemSearch.trim().toLowerCase()
                const filtered = allPriceItems
                  .filter((r) => !existingKeys.has(r.key))
                  .filter((r) => !searchLower || r.label.toLowerCase().includes(searchLower))
                const categoryOrder = ["material", "print", "copy", "scan", "slovan", "binding", "cover", "rig", "service", "printer", "product"]
                const byCategory = categoryOrder.map((cat) => ({
                  category: CATEGORY_LABELS[cat] ?? cat,
                  items: filtered.filter((r) => r.category === (CATEGORY_LABELS[cat] ?? cat)),
                })).filter((g) => g.items.length > 0)
                return (
                  <ul className="divide-y divide-slate-200">
                    {byCategory.map((group) => (
                      <li key={group.category}>
                        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-3 py-2 bg-slate-200/90 border-b border-slate-300">
                          <span className="font-semibold text-slate-800">{group.category}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => setAddPriceItemSelected((prev) => {
                              const next = new Set(prev)
                              group.items.forEach((r) => next.add(r.key))
                              return next
                            })}
                          >
                            اضافة الكل
                          </Button>
                        </div>
                        <ul className="divide-y divide-slate-100">
                          {group.items.map((r) => (
                            <li key={r.key} className="flex items-center gap-3 px-3 py-2 hover:bg-slate-100">
                              <input
                                type="checkbox"
                                checked={addPriceItemSelected.has(r.key)}
                                onChange={() => {
                                  setAddPriceItemSelected((prev) => {
                                    const next = new Set(prev)
                                    if (next.has(r.key)) next.delete(r.key)
                                    else next.add(r.key)
                                    return next
                                  })
                                }}
                                className="rounded border-slate-300"
                              />
                              <span className="flex-1 text-sm text-slate-800">{r.label}</span>
                              <span className="text-xs text-slate-500">سعر الوحدة الاصلي: {r.mainPrice || "—"}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                    {byCategory.length === 0 && <li className="p-6 text-center text-slate-500">لا توجد بنود متاحة (إما مضافة مسبقاً أو لا تطابق البحث).</li>}
                  </ul>
                )
              })()}
            </div>
          </div>
          <DialogFooter className="gap-2 flex-shrink-0">
            <Button variant="outline" onClick={() => setAddPriceItemOpen(false)}>إلغاء</Button>
            <Button
              variant="outline"
              onClick={() => {
                const existingKeys = new Set(formData.price_list_items.map((p) => p.key))
                const searchLower = addPriceItemSearch.trim().toLowerCase()
                const available = allPriceItems
                  .filter((r) => !existingKeys.has(r.key))
                  .filter((r) => !searchLower || r.label.toLowerCase().includes(searchLower))
                setAddPriceItemSelected((prev) => {
                  const next = new Set(prev)
                  available.forEach((r) => next.add(r.key))
                  return next
                })
              }}
            >
              اضافة الكل
            </Button>
            <Button
              onClick={() => {
                const toAdd = allPriceItems.filter((r) => addPriceItemSelected.has(r.key)).map((r) => ({ key: r.key, label: r.label, price: r.mainPrice || "", mainPrice: r.mainPrice || "" }))
                const existingKeys = new Set(formData.price_list_items.map((p) => p.key))
                const newItems = formData.price_list_items.concat(toAdd.filter((x) => !existingKeys.has(x.key)))
                setFormData({ ...formData, price_list_items: newItems })
                setAddPriceItemOpen(false)
                setAddPriceItemSelected(new Set())
                setAddPriceItemSearch("")
              }}
            >
              إضافة المحدد
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5 min-w-[180px]">
              <Label className="text-sm text-slate-700">تصفية بنوع التعامل</Label>
              <Select
                value={commerceFilter}
                onChange={(e) => setCommerceFilter(e.target.value as "all" | CommerceType)}
                className="bg-white border-slate-200"
              >
                <option value="all">الكل</option>
                <option value="individual">فردي</option>
                <option value="press">مطبعة</option>
              </Select>
            </div>
            <p className="text-xs text-slate-500 pb-2">
              المعروض: {filteredClients.length} من {clients.length}
            </p>
          </div>
          <AdvancedDataTable
            title="قائمة العملاء"
            tableId="client-data-table"
            actionsColumnHeader="التشغيل"
            columns={[
              { header: "الكود", accessor: "code" },
              { header: "الاسم", accessor: "name" },
              { header: "البريد", accessor: "email" },
              { header: "الشركة", accessor: "company" },
              { header: "المحمول", accessor: "mobile" },
              { header: "الشريحة", accessor: "segment" },
              { header: "التعامل", accessor: "commerce_type" },
              { header: "قائمة الاسعار", accessor: "price_list" },
              { header: "الجامعة", accessor: "faculty" },
              { header: "التصنيف", accessor: "classification" },
              { header: "كيف تعرف علينا", accessor: "how_know_us" },
              { header: "الرصيد", accessor: "balance" },
              { header: "تاريخ انتهاء الرصيد", accessor: "expire_balance_date" },
              { header: "التاريخ", accessor: "date" },
            ]}
            data={tableData}
            onView={(row) => setViewClient((row._original as Client) ?? null)}
          />
        </CardContent>
      </Card>

      {/* Client profile modal (عرض) */}
      <Dialog open={!!viewClient} onOpenChange={(open) => !open && setViewClient(null)}>
        <DialogContent className="bg-white border border-slate-200 max-w-4xl max-h-[90vh] overflow-y-auto">
          {viewClient && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <DialogTitle className="text-slate-900 flex items-center gap-2">
                      <Eye className="h-5 w-5 text-slate-600" />
                      بيانات العميل — {viewClient.name}
                    </DialogTitle>
                    <DialogDescription className="text-slate-600">معلومات العميل وآخر أوامر الشغل</DialogDescription>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1"
                      onClick={() => {
                        handleEdit(viewClient)
                        setViewClient(null)
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      تعديل
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                      onClick={() => {
                        setDeletingClient(viewClient)
                        setViewClient(null)
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      حذف
                    </Button>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-6 pt-2">
                {viewClient.expire_balance_date && new Date(viewClient.expire_balance_date) <= new Date() && (
                  <div className="flex items-center gap-3 p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                    <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">انتهاء تاريخ الرصيد</p>
                      <p className="text-sm">تاريخ انتهاء الرصيد ({viewClient.expire_balance_date ? new Date(viewClient.expire_balance_date).toLocaleDateString("ar-EG") : ""}) قد تم. يرجى مراجعة رصيد العميل وتحديث تاريخ الانتهاء إن لزم.</p>
                    </div>
                  </div>
                )}
                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-3">معلومات العميل</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                    <div><span className="text-slate-500">الكود:</span> <span className="text-slate-800">{viewClient.code ?? "—"}</span></div>
                    <div><span className="text-slate-500">الاسم:</span> <span className="text-slate-800 font-medium">{viewClient.name}</span></div>
                    <div><span className="text-slate-500">الشركة:</span> <span className="text-slate-800">{viewClient.company ?? "—"}</span></div>
                    <div><span className="text-slate-500">المحمول:</span> <span className="text-slate-800">{viewClient.mobile ?? viewClient.phone ?? "—"}</span></div>
                    <div><span className="text-slate-500">البريد:</span> <span className="text-slate-800">{viewClient.email ?? "—"}</span></div>
                    {viewClient.telegram_chat_id ? (
                      <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>تم ربط حساب Telegram</span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <MessageCircle className="h-4 w-4 shrink-0" />
                        <span>لم يتم ربط Telegram بعد</span>
                        <span className="text-xs opacity-60">(يُرسل العميل رقم هاتفه إلى @Dorra_bot)</span>
                      </div>
                    )}
                    <div><span className="text-slate-500">الشريحة:</span> <span className="text-slate-800">{viewClient.client_segment?.name ?? "—"}</span></div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">التعامل:</span>
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${commerceTypeLabel(viewClient.commerce_type).className}`}>
                        {commerceTypeLabel(viewClient.commerce_type).text}
                      </span>
                    </div>
                    {viewClient.commerce_type === "press" && (
                      <>
                        <div><span className="text-slate-500">نسبة الخصم:</span> <span className="text-slate-800">{viewClient.discount_percentage != null ? `${viewClient.discount_percentage}%` : "—"}</span></div>
                        <div><span className="text-slate-500">حد الائتمان:</span> <span className="text-slate-800">{viewClient.balance_credit_limit != null ? String(viewClient.balance_credit_limit) : "—"}</span></div>
                      </>
                    )}
                    <div><span className="text-slate-500">الرصيد:</span> <span className="text-slate-800">{viewClient.balance != null ? viewClient.balance : "—"}</span></div>
                    <div><span className="text-slate-500">تاريخ انتهاء الرصيد:</span> <span className="text-slate-800">{viewClient.expire_balance_date ? new Date(viewClient.expire_balance_date).toLocaleDateString("ar-EG") : "—"}</span></div>
                  </div>
                </div>

                <ClientFinancePanel clientId={viewClient.id} />
                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <History className="h-4 w-4" />
                    سجل حركة الرصيد
                  </h4>
                    {balanceLogsLoading ? (
                      <div className="py-4 flex justify-center"><div className="h-6 w-6 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" /></div>
                    ) : balanceLogs.length === 0 ? (
                      <p className="text-slate-500 text-sm py-2">لا توجد حركات رصيد مسجلة</p>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-right text-sm">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                              <th className="py-2 px-3 font-semibold text-slate-700">التاريخ</th>
                              <th className="py-2 px-3 font-semibold text-slate-700">السبب</th>
                              <th className="py-2 px-3 font-semibold text-slate-700">المبلغ</th>
                              <th className="py-2 px-3 font-semibold text-slate-700">الرصيد بعد</th>
                              <th className="py-2 px-3 font-semibold text-slate-700">ملاحظات</th>
                            </tr>
                          </thead>
                          <tbody>
                            {balanceLogs.map((log) => (
                              <tr key={log.id} className="border-b border-slate-100">
                                <td className="py-2 px-3 text-slate-700">{log.created_at ? new Date(log.created_at).toLocaleString("ar-EG") : "—"}</td>
                                <td className="py-2 px-3 text-slate-700">{log.reason === "work_order" ? "فاتورة / أمر شغل" : log.reason === "manual" ? "تعديل يدوي" : log.reason}</td>
                                <td className={`py-2 px-3 font-medium ${Number(log.amount_delta) < 0 ? "text-red-600" : "text-emerald-600"}`}>
                                  {Number(log.amount_delta) >= 0 ? "+" : ""}{Number(log.amount_delta).toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-slate-800">{Number(log.balance_after).toLocaleString()}</td>
                                <td className="py-2 px-3 text-slate-600">{log.notes ?? "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                </div>

                {Array.isArray(viewClient.price_list_items) && viewClient.price_list_items.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                      <ListOrdered className="h-4 w-4" />
                      قائمة اسعار العميل
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-right text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="py-2 px-3 font-semibold text-slate-700">البند</th>
                            <th className="py-2 px-3 font-semibold text-slate-700">سعر الوحدة الاصلي</th>
                            <th className="py-2 px-3 font-semibold text-slate-700">سعر القائمة</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewClient.price_list_items.map((row) => (
                            <tr key={row.key} className="border-b border-slate-100">
                              <td className="py-2 px-3 text-slate-800">{row.label}</td>
                              <td className="py-2 px-3 text-slate-600">{row.mainPrice ?? "—"}</td>
                              <td className="py-2 px-3 font-medium text-slate-800">{row.price || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-3">آخر أوامر الشغل</h4>
                  {loadingWorkOrders ? (
                    <div className="py-6 flex justify-center"><div className="h-8 w-8 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" /></div>
                  ) : clientWorkOrders.length === 0 ? (
                    <p className="text-slate-500 text-sm py-4">لا توجد أوامر شغل لهذا العميل</p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-right text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="py-2 px-3 font-semibold text-slate-700">رقم الفاتورة</th>
                            <th className="py-2 px-3 font-semibold text-slate-700">التاريخ</th>
                            {!hidePrices && (
                              <th className="py-2 px-3 font-semibold text-slate-700">المجموع</th>
                            )}
                            <th className="py-2 px-3 font-semibold text-slate-700">الحالة</th>
                            <th className="py-2 px-3 font-semibold text-slate-700 w-20">عرض</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clientWorkOrders.map((wo) => (
                            <tr key={wo.id} className="border-b border-slate-100">
                              <td className="py-2 px-3 text-slate-800">{wo.invoice_number ?? "—"}</td>
                              <td className="py-2 px-3 text-slate-600">{wo.created_at ? new Date(wo.created_at).toLocaleDateString("ar-EG") : "—"}</td>
                              {!hidePrices && (
                                <td className="py-2 px-3 font-medium text-slate-800">{Number(wo.total).toLocaleString()} ج.م</td>
                              )}
                              <td className="py-2 px-3">
                                <span className={`inline-flex px-2 py-0.5 rounded text-xs ${wo.status === "completed" ? "bg-emerald-100 text-emerald-800" : wo.status === "cancelled" ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"}`}>
                                  {wo.status === "completed" ? "مكتملة" : wo.status === "cancelled" ? "ملغاة" : wo.status === "confirmed" ? "مؤكدة" : "مسودة"}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 gap-1 border-slate-300 text-slate-700"
                                  disabled={viewWorkOrderLoading}
                                  onClick={() => {
                                    setViewWorkOrderLoading(true)
                                    workOrderApi.get(wo.id).then((res) => {
                                      setViewWorkOrderLoading(false)
                                      if (res.success && res.data) setViewWorkOrder(res.data)
                                    })
                                  }}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  عرض
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200">
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2 border-slate-300 text-slate-700"
                    onClick={() => {
                      if (onGoToClientInventory) {
                        onGoToClientInventory(viewClient.id, viewClient.name ?? `العميل #${viewClient.id}`)
                        setViewClient(null)
                      } else {
                        setClientInventoryOpen(true)
                      }
                    }}
                  >
                    <Database className="h-4 w-4" />
                    ادارة مخزون العميل
                  </Button>
                  <Button
                    type="button"
                    className="gap-2 bg-slate-900 text-white hover:bg-slate-800"
                    onClick={() => {
                      try {
                        sessionStorage.setItem(NEW_INVOICE_CLIENT_STORAGE_KEY, JSON.stringify({
                          id: viewClient.id,
                          name: viewClient.name,
                          code: viewClient.code,
                          email: viewClient.email,
                          phone: viewClient.phone,
                          mobile: viewClient.mobile,
                          company: viewClient.company,
                          address: viewClient.address,
                        }))
                        setViewClient(null)
                        router.push("/work-order/new")
                      } catch (e) {
                        if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء فتح الصفحة", "error")
                      }
                    }}
                  >
                    <Receipt className="h-4 w-4" />
                    اضافة امر شغل
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Work order view dialog (from آخر أوامر الشغل) */}
      <Dialog open={!!viewWorkOrder} onOpenChange={(open) => !open && setViewWorkOrder(null)}>
        <DialogContent className="bg-white border border-slate-200 max-w-4xl max-h-[90vh] overflow-y-auto">
          {viewWorkOrder && (
            <>
              <DialogHeader className="flex flex-row items-center justify-between gap-4">
                <DialogTitle className="text-slate-900 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-slate-600" />
                  فاتورة {viewWorkOrder.invoice_number}
                </DialogTitle>
                {viewWorkOrder.pdf_file_path && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 border-slate-300"
                    onClick={() => workOrderApi.openPdfInNewTab(viewWorkOrder.id)}
                  >
                    <FileText className="h-4 w-4" />
                    عرض PDF
                  </Button>
                )}
              </DialogHeader>
              <div className="space-y-6 pt-2">
                    <JobProfitPanel workOrderId={viewWorkOrder.id} />
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div><span className="text-slate-500">العميل:</span> <span className="font-medium text-slate-900">{viewWorkOrder.client?.name ?? "—"}</span></div>
                      <div><span className="text-slate-500">التاريخ:</span> <span className="font-medium text-slate-900">{viewWorkOrder.created_at ? new Date(viewWorkOrder.created_at).toLocaleDateString("ar-EG") : "—"}</span></div>
                      {!hidePrices && (
                        <div><span className="text-slate-500">المجموع:</span> <span className="font-bold text-slate-900">{Number(viewWorkOrder.total).toLocaleString()} ج.م</span></div>
                      )}
                      {viewWorkOrder.price_profile && (
                        <div>
                          <span className="text-slate-500">ملف السعر:</span>{" "}
                          <span className="font-medium text-violet-800">
                            {formatPriceProfileLabel(viewWorkOrder.price_profile) ?? viewWorkOrder.price_profile}
                          </span>
                        </div>
                      )}
                      <div><span className="text-slate-500">الحالة:</span> <span className="font-medium">{WORK_ORDER_STATUS_LABEL[viewWorkOrder.status] ?? viewWorkOrder.status}</span></div>
                    </div>
                    {viewWorkOrder.sections?.some((s) => s.sectionTitle === "الطباعة") && viewWorkOrder.inventory_deduction != null && (
                      <div className="text-sm">
                        <span className="font-medium text-slate-900">
                          {viewWorkOrder.inventory_deduction.deduct_from_client
                            ? "تم استخدام الخامة من مخازن العميل"
                            : "تم استخدام الخامة من مخازن الشركة"}
                        </span>
                      </div>
                    )}
                    {viewWorkOrder.notes && (
                      <div>
                        <div className="text-slate-500 text-sm mb-1">ملاحظات</div>
                        <p className="text-slate-800 bg-slate-50 p-3 rounded-lg">{viewWorkOrder.notes}</p>
                      </div>
                    )}
                    {viewWorkOrder.sections && viewWorkOrder.sections.length > 0 && (
                      <div className="border-t border-slate-200 pt-4">
                        <h4 className="font-bold text-slate-900 mb-3">ملخص البنود</h4>
                        <div className="space-y-4">
                          {viewWorkOrder.sections.map((section, sIdx) => (
                            <div key={sIdx} className="border border-slate-200 rounded-lg overflow-hidden">
                              <div className="bg-slate-100 px-3 py-2 border-b border-slate-200">
                                <span className="font-semibold text-slate-800">{section.sectionTitle}</span>
                              </div>
                              {section.sectionTitle === "الطباعة" && (() => {
                                const sectionTotal = section.parts?.reduce((sum, p) => sum + (Number(p.total) || 0), 0) ?? 0
                                if (viewWorkOrder.inventory_deduction != null) {
                                  return (
                                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-sm">
                                      <span className="font-medium text-slate-900">
                                        {viewWorkOrder.inventory_deduction.deduct_from_client
                                          ? "تم استخدام الخامة من مخازن العميل"
                                          : "تم استخدام الخامة من مخازن الشركة"}
                                      </span>
                                    </div>
                                  )
                                } else if (sectionTotal === 0) {
                                  return (
                                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-sm">
                                      <span className="font-medium text-slate-900">تم استخدام الخامة (إجمالي القسم = 0 ج.م)</span>
                                    </div>
                                  )
                                }
                                return null
                              })()}
                              <div className="divide-y divide-slate-100">
                                {(section.parts || []).map((part, pIdx) => (
                                  <div key={pIdx} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <div className="min-w-0">
                                      {(part as any).descriptionLines && (part as any).descriptionLines.length > 0 ? (
                                        <ul className="space-y-0.5 text-xs text-slate-900">
                                          {((part as any).descriptionLines as Array<{ label: string; value: string }>)
                                            .filter((line) => !hideWorkOrderDescriptionLine(line.label) && (!hidePrices || line.label !== "سعر الوحدة"))
                                            .map((line, i) => (
                                              <li key={i}><span className="text-slate-900">{line.label}:</span> {line.value}</li>
                                            ))}
                                        </ul>
                                      ) : (
                                        <p className="font-medium text-slate-900">{part.label}</p>
                                      )}
                                    </div>
                                    {hidePrices ? (
                                      <span className="text-slate-700">الكمية: {Number(part.quantity)}</span>
                                    ) : (
                                      <span className="text-slate-700">{Number(part.quantity)} × {Number(part.unitPrice).toLocaleString()} = {Number(part.total).toLocaleString()} ج.م</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {viewClient && (
        <ClientInventoryDialog
          open={clientInventoryOpen}
          onOpenChange={setClientInventoryOpen}
          clientId={viewClient.id}
          clientName={viewClient.name ?? `العميل #${viewClient.id}`}
        />
      )}

      <Dialog
        open={!!editingClient}
        onOpenChange={(open) => {
          if (!open) {
            setEditingClient(null)
            setFormData(getDefaultFormData())
          }
        }}
      >
        <DialogContent className="bg-white border border-slate-200 max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-slate-900">تعديل العميل</DialogTitle>
            <DialogDescription className="text-slate-600">تعديل بيانات العميل</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {formFields}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditingClient(null); setFormData(getDefaultFormData()) }} disabled={isSubmitting}>
              إلغاء
            </Button>
            <Button onClick={handleSubmit} disabled={!formData.name.trim() || isSubmitting} className="bg-slate-900 text-white hover:bg-slate-800">
              {isSubmitting ? "جاري الحفظ..." : "حفظ التغييرات"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {deletingClient && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingClient(null)}
          onConfirm={handleConfirmDelete}
          title="تأكيد الحذف"
          description={`هل أنت متأكد من حذف العميل "${deletingClient.name}"؟`}
        />
      )}
    </div>
  )
}
