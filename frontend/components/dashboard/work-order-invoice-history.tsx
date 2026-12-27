"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import { useRouter } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import { ar } from "date-fns/locale"
import { usePermissions } from "@/hooks/use-permissions"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { workOrderApi, workOrderItemApi, clientApi, type WorkOrder, type WorkOrderSection, type WorkOrderPart, type WorkOrderItem } from "@/lib/api"
import type { Client } from "@/lib/api"
import { printExecutionBarcodes, printItemBarcodes } from "@/lib/work-order-item-barcodes"
import { JobProfitPanel } from "@/components/dashboard/finance/finance-panels"
import {
  collectSectionCopiesHint,
  hideWorkOrderDescriptionLine,
  openWorkOrderLinearBarcodePrintWindow,
  openWorkOrderPdfAuthenticatedTab,
  reprintOperationBarcodes,
  sectionTotal,
} from "@/lib/work-order-print-actions"
import {
  FileText,
  Search,
  Printer,
  Package,
  Pencil,
  Plus,
  Trash2,
  Download,
  FileDown,
  GitBranch,
  PlayCircle,
  Loader2,
  MoreHorizontal,
  Eye,
  ScanBarcode,
  Receipt,
  QrCode,
  ChevronLeft,
} from "lucide-react"
import { ClientInventoryDialog } from "@/components/dashboard/client-inventory-dialog"
import { StockMovementsTable } from "@/components/dashboard/stock-movements-table"
import { WorkOrderItemsExecutionView } from "@/components/dashboard/work-order-items-execution-view"
import { WorkOrderPlacementBadge } from "@/components/inventory/WorkOrderPlacementBadge"
import {
  printWorkOrder,
  exportWorkOrderToPdf,
  exportWorkOrderTableToPdf,
  exportWorkOrderTableToExcel,
  type WorkOrderTableRow,
} from "@/lib/work-order-print"
import { exportWorkOrderProcessMapPdf } from "@/lib/work-order-process-map-pdf"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { useWorkOrderFormOptions } from "@/hooks/use-work-order-form-options"
import { generateWorkOrderSteps } from "@/lib/work-order-steps"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { normalizeWorkOrderItemProcessSteps } from "@/lib/work-order-item-process-steps"
// import Link from "next/link" // Hidden per business requirement - تشغيل العملية

const FACE_OPTIONS = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

/** Option that can replace a part when selected (part uses quantity from current row) */
interface PartOption {
  value: string
  label: string
  part: Omit<WorkOrderPart, "quantity" | "total">
}

function cloneSections(sections: WorkOrderSection[]): WorkOrderSection[] {
  return sections.map((s) => ({
    sectionTitle: s.sectionTitle,
    parts: (s.parts || []).map((p) => ({
      label: p.label,
      descriptionLines: p.descriptionLines,
      quantity: Number(p.quantity),
      unitPrice: Number(p.unitPrice),
      total: Number(p.total),
    })),
  }))
}

function findPriceInRange(rows: { from?: string; to?: string; price?: string }[], qty: number): number {
  const numQty = Number(qty)
  for (const row of rows) {
    const from = parseFloat(String((row as Record<string, unknown>).quantity_from ?? row.from ?? 0)) || 0
    const to = parseFloat(String((row as Record<string, unknown>).quantity_to ?? row.to ?? 999999)) || 999999
    const price = parseFloat(String(row.price ?? 0)) || 0
    if (numQty >= from && numQty <= to) return price
  }
  return rows[0] ? parseFloat(String(rows[0].price ?? 0)) || 0 : 0
}

function OrderRowStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "مسودة", cls: "bg-muted text-muted-foreground" },
    confirmed: { label: "مؤكد", cls: "bg-blue-100 text-blue-700 dark:bg-blue-900/35 dark:text-blue-300" },
    completed: { label: "مكتمل", cls: "bg-green-100 text-green-700 dark:bg-green-900/35 dark:text-green-300" },
    cancelled: { label: "ملغى", cls: "bg-red-100 text-red-700 dark:bg-red-900/35 dark:text-red-300" },
    pending: { label: "في الانتظار", cls: "bg-yellow-100 text-yellow-900 dark:bg-yellow-900/30 dark:text-yellow-200" },
  }
  const v = map[status] ?? { label: status || "—", cls: "bg-muted text-muted-foreground" }
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", v.cls)}>{v.label}</span>
}

function ClientTypePill({ commerceType }: { commerceType?: string }) {
  const label = commerceType === "press" ? "مطبعة" : commerceType === "individual" ? "فردي" : null
  if (!label) return null
  return (
    <span className="mt-0.5 inline-flex rounded-full bg-muted/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
      {label}
    </span>
  )
}

/** Returns delivery label and whether it is visually overdue. */
function deliveryInfo(order: WorkOrder): { label: string; overdue: boolean } {
  if (!order.delivery_date) return { label: "غير محدد", overdue: false }
  const end = new Date(order.delivery_date)
  if (Number.isNaN(end.getTime())) return { label: order.delivery_date, overdue: false }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  const overdue =
    end.getTime() < today.getTime() && order.status !== "completed" && order.status !== "cancelled"
  return {
    label: end.toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }),
    overdue,
  }
}

interface WorkOrderInvoiceHistoryProps {
  /** When true, hide all prices and totals; show only quantities (e.g. for employee dashboard) */
  hidePrices?: boolean
  /** When true, hide the Edit button (shown only to users with operations.workOrders.edit permission) */
  hideEdit?: boolean
  /** When true, hide the Delete button (shown only to users with operations.workOrders.delete permission) */
  hideDelete?: boolean
}

export function WorkOrderInvoiceHistory({ hidePrices = false, hideEdit = false, hideDelete = false }: WorkOrderInvoiceHistoryProps) {
  const router = useRouter()
  const { isAdmin, hasPermission } = usePermissions()
  const [orders, setOrders] = useState<WorkOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<WorkOrder | null>(null)
  const [viewDetailLoading, setViewDetailLoading] = useState(false)
  const [startingExecution, setStartingExecution] = useState(false)
  const [executingOrderId, setExecutingOrderId] = useState<number | null>(null)
  const [completingStepId, setCompletingStepId] = useState<string | null>(null)
  const [trackerError, setTrackerError] = useState<string | null>(null)
  const [viewOpen, setViewOpen] = useState(false)
  const [editOrder, setEditOrder] = useState<WorkOrder | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const options = useWorkOrderFormOptions(editOpen)
  const {
    slovanTypes,
    slovanPricing,
    productMaterialsFull,
    productSizesFull,
    sizes: sizeOptions,
    rigTypes,
    rigPricing,
    bindingPricing,
    bindingTypes,
    coverSizePricing,
  } = options

  const [editStatus, setEditStatus] = useState("")
  const [editClientId, setEditClientId] = useState<string>("")
  const [editDeliveryDate, setEditDeliveryDate] = useState("")
  const [editNotes, setEditNotes] = useState("")
  const [editSections, setEditSections] = useState<WorkOrderSection[]>([])
  const [editPdfFile, setEditPdfFile] = useState<File | null>(null)
  const [editPdfError, setEditPdfError] = useState<string | null>(null)
  const [clients, setClients] = useState<Client[]>([])
  const [savingStatus, setSavingStatus] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set())
  const [expandedDetailById, setExpandedDetailById] = useState<Record<number, WorkOrder>>({})
  const [expandedLoadingId, setExpandedLoadingId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 })
  const [inventoryClient, setInventoryClient] = useState<{ id: number; name: string } | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deletingOrder, setDeletingOrder] = useState<WorkOrder | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [viewItems, setViewItems] = useState<WorkOrderItem[]>([])
  const [viewItemsLoading, setViewItemsLoading] = useState(false)
  const [processMapBusy, setProcessMapBusy] = useState(false)

  // Part options per section for "edit by selection" (e.g. وجه واحد / وجهين)
  const slovanPartOptions = useMemo((): PartOption[] => {
    const list: PartOption[] = []
    const types = (slovanTypes || []).filter((t) => t.value !== "0")
    for (const t of types) {
      const rows = (slovanPricing || []).filter((p) => String((p as { typeId?: string }).typeId) === t.value)
      const basePrice = rows.length > 0 ? findPriceInRange(rows as unknown as { from?: string; to?: string; price?: string }[], 1) : 0
      for (const face of FACE_OPTIONS) {
        const mult = face.value === "2" ? 2 : 1
        const unitPrice = basePrice * mult
        const faceLabel = face.value === "2" ? "وجهين" : "وجه واحد"
        list.push({
          value: `${t.value}_${face.value}`,
          label: `${t.label} (${face.label})`,
          part: {
            label: face.value === "2" ? `${t.label} (وجهين)` : t.label,
            descriptionLines: [
              { label: "النوع", value: t.label },
              { label: "الأوجه", value: faceLabel },
              { label: "سعر الوحدة", value: `${unitPrice.toFixed(2)} ج.م` },
            ],
            unitPrice,
          },
        })
      }
    }
    return list
  }, [slovanTypes, slovanPricing])

  const printPartOptions = useMemo((): PartOption[] => {
    const list: PartOption[] = []
    const materials = productMaterialsFull || []
    const sizeOpts = sizeOptions || []
    const sizesFull = productSizesFull || []
    for (const row of materials) {
      const unitPrice = row.price != null ? Number(row.price) : 0
      if (unitPrice <= 0) continue
      const sizeRaw = Array.isArray(row.selected_sizes) && row.selected_sizes.length > 0 ? row.selected_sizes[0] : null
      const sizeLabel = sizeRaw
        ? (sizeOpts.find((s) => s.value === sizeRaw || s.label === sizeRaw)?.label ??
           (() => {
             const sz = sizesFull.find((s) => s.name === sizeRaw || String(s.id) === sizeRaw)
             return sz?.farkh_type?.trim() ? `${sz.name} ( ${sz.farkh_type} )` : sizeRaw
           })())
        : "—"
      const colors = row.colors ? (Object.keys(row.colors).filter((k) => row.colors![k]).length > 0 ? `${Object.keys(row.colors).filter((k) => row.colors![k]).length} لون` : "لون واحد") : "—"
      const faces = row.double_face ? "وجهين" : "وجه واحد"
      list.push({
        value: String(row.id),
        label: `${row.name} · ${sizeLabel} · ${unitPrice.toFixed(2)} ج.م`,
        part: {
          label: `${row.name} — ${sizeLabel} — ${unitPrice.toFixed(2)} ج.م — ${colors} — ${faces}`,
          descriptionLines: [
            { label: "الخامة", value: row.name },
            { label: "المقاس", value: sizeLabel },
            { label: "سعر الوحدة", value: `${unitPrice.toFixed(2)} ج.م` },
            { label: "الألوان", value: colors },
            { label: "أوجه الطباعة", value: faces },
          ],
          unitPrice,
        },
      })
    }
    return list
  }, [productMaterialsFull, sizeOptions, productSizesFull])

  const rigPartOptions = useMemo((): PartOption[] => {
    const list: PartOption[] = []
    const types = (rigTypes || []).filter((t) => t.value !== "0")
    for (const t of types) {
      const rows = (rigPricing || []).filter((p) => String((p as { typeId?: string }).typeId) === t.value)
      const unitPrice = rows.length > 0 ? findPriceInRange(rows as unknown as { from?: string; to?: string; price?: string }[], 1) : 0
      list.push({
        value: t.value,
        label: `${t.label} · ${unitPrice.toFixed(2)} ج.م`,
        part: {
          label: t.label,
          descriptionLines: [
            { label: "النوع", value: t.label },
            { label: "سعر الوحدة", value: `${unitPrice.toFixed(2)} ج.م` },
          ],
          unitPrice,
        },
      })
    }
    return list
  }, [rigTypes, rigPricing])

  const bindingPartOptions = useMemo((): PartOption[] => {
    const list: PartOption[] = []
    const bindingOpts = bindingTypes || []
    const sizesFull = productSizesFull || []
    for (const row of bindingPricing || []) {
      const typeLabel = (row as { typeLabel?: string }).typeLabel ?? bindingOpts.find((o) => o.value === (row as { typeId?: string }).typeId)?.label ?? (row as { typeId?: string }).typeId ?? ""
      const sizeRaw = (row as { sizeLabel?: string }).sizeLabel ?? (row as { sizeId?: string }).sizeId ?? ""
      const sz = sizeRaw ? sizesFull.find((s) => s.name === sizeRaw || String(s.id) === sizeRaw) : null
      const sizeLabel = sz?.farkh_type?.trim() ? `${sz.name} ( ${sz.farkh_type} )` : sizeRaw
      const unitPrice = findPriceInRange([row] as unknown as { from?: string; to?: string; price?: string }[], 1)
      list.push({
        value: String((row as unknown as { id?: number }).id ?? row),
        label: `${typeLabel} ${sizeLabel} · ${unitPrice.toFixed(2)} ج.م`,
        part: {
          label: `${typeLabel} — ${sizeLabel} — ${unitPrice.toFixed(2)} ج.م`,
          descriptionLines: [
            { label: "النوع", value: typeLabel },
            { label: "المقاس", value: sizeLabel },
            { label: "سعر الوحدة", value: `${unitPrice.toFixed(2)} ج.م` },
          ],
          unitPrice,
        },
      })
    }
    return list
  }, [bindingPricing, bindingTypes, productSizesFull])

  const coverPartOptions = useMemo((): PartOption[] => {
    const list: PartOption[] = []
    const sizesFull = productSizesFull || []
    for (const row of coverSizePricing || []) {
      const sizeRaw = (row as { sizeLabel?: string }).sizeLabel ?? (row as { sizeId?: string }).sizeId ?? "—"
      const sz = sizeRaw && sizeRaw !== "—" ? sizesFull.find((s) => s.name === sizeRaw || String(s.id) === sizeRaw) : null
      const sizeLabel = sz?.farkh_type?.trim() ? `${sz.name} ( ${sz.farkh_type} )` : sizeRaw
      const unitPrice = findPriceInRange([row] as unknown as { from?: string; to?: string; price?: string }[], 1)
      list.push({
        value: String((row as unknown as { id?: number }).id ?? row),
        label: `${sizeLabel} · ${unitPrice.toFixed(2)} ج.م`,
        part: {
          label: `${sizeLabel} — ${unitPrice.toFixed(2)} ج.م`,
          descriptionLines: [
            { label: "المقاس", value: sizeLabel },
            { label: "سعر الوحدة", value: `${unitPrice.toFixed(2)} ج.م` },
          ],
          unitPrice,
        },
      })
    }
    return list
  }, [coverSizePricing, productSizesFull])

  const getPartOptionsForSection = (sectionTitle: string): PartOption[] => {
    switch (sectionTitle) {
      case "السلوفان": return slovanPartOptions
      case "الطباعة": return printPartOptions
      case "الريجة": return rigPartOptions
      case "التجليد": return bindingPartOptions
      case "الغلاف": return coverPartOptions
      default: return []
    }
  }

  useEffect(() => {
    const tid = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 320)
    return () => window.clearTimeout(tid)
  }, [searchQuery])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter])

  const load = async () => {
    setLoading(true)
    const res = await workOrderApi.getAll({
      per_page: 20,
      page,
      search: debouncedSearch.trim() ? debouncedSearch.trim() : undefined,
      status: statusFilter === "all" ? undefined : statusFilter,
    })
    setLoading(false)
    if (res.success && res.data) {
      const items = res.data.items || []
      setOrders(items)
      setPagination(res.data.pagination || { current_page: 1, last_page: 1, per_page: 20, total: 0 })
      // Background: ask DFE for clicks on rows still showing "—"
      const needClicks = items
        .filter((o) => o.printer_impressions == null)
        .slice(0, 5)
      if (needClicks.length > 0) {
        void (async () => {
          let changed = false
          for (const o of needClicks) {
            try {
              const syncRes = await workOrderApi.syncPrintImpressions(o.id)
              if (
                syncRes.success &&
                syncRes.data &&
                (syncRes.data.printer_impressions != null ||
                  syncRes.data.printer_estimated_impressions != null ||
                  syncRes.data.printer_counter_before != null ||
                  syncRes.data.printer_counter_after != null)
              ) {
                changed = true
                setOrders((prev) =>
                  prev.map((row) =>
                    row.id === o.id
                      ? {
                          ...row,
                          printer_impressions: syncRes.data!.printer_impressions,
                          printer_estimated_impressions:
                            syncRes.data!.printer_estimated_impressions,
                          printer_counter_before:
                            syncRes.data!.printer_counter_before,
                          printer_counter_after:
                            syncRes.data!.printer_counter_after,
                        }
                      : row
                  )
                )
              }
            } catch {
              /* ignore background sync errors */
            }
          }
          if (changed) {
            /* already patched rows above */
          }
        })()
      }
    }
  }

  useEffect(() => {
    load()
  }, [page, debouncedSearch, statusFilter])

  const toggleExpand = async (order: WorkOrder) => {
    const opening = !expandedIds.has(order.id)
    const next = new Set(expandedIds)
    if (opening) next.add(order.id)
    else next.delete(order.id)
    setExpandedIds(next)
    if (!opening) return
    if (expandedDetailById[order.id]) return
    setExpandedLoadingId(order.id)
    const res = await workOrderApi.get(order.id)
    setExpandedLoadingId(null)
    if (res.success && res.data) {
      setExpandedDetailById((prev) => ({ ...prev, [order.id]: res.data! }))
    }
  }

  const copyInvoiceNumber = async (invoiceNumber: string) => {
    try {
      await navigator.clipboard?.writeText(invoiceNumber)
      ;(window as unknown as { showToast?: (m: string, t?: string) => void }).showToast?.("تم النسخ", "success")
    } catch {
      /* ignore */
    }
  }

  const openView = async (order: WorkOrder) => {
    setViewOpen(true)
    setViewDetailLoading(true)
    setTrackerError(null)
    setSelected(order)
    setViewItems([])
    setViewItemsLoading(true)
    const [detailRes, itemsRes] = await Promise.all([
      workOrderApi.get(order.id),
      workOrderItemApi.getByWorkOrder(order.id),
    ])
    setViewDetailLoading(false)
    setViewItemsLoading(false)
    if (detailRes.success && detailRes.data) {
      setSelected(detailRes.data)
    }
    if (itemsRes.success && itemsRes.data) {
      setViewItems(itemsRes.data)
    }
  }

  const updateOrderInList = (order: WorkOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...order } : o)))
  }

  const [reprintingBarcodes, setReprintingBarcodes] = useState(false)

  const reprintItemBarcodes = async () => {
    if (!selected) return
    setReprintingBarcodes(true)
    setTrackerError(null)
    const ok = await reprintOperationBarcodes(selected.id)
    const res = await workOrderApi.get(selected.id)
    setReprintingBarcodes(false)
    if (res.success && res.data) {
      setSelected(res.data)
      updateOrderInList(res.data)
    }
    if (!ok) {
      setTrackerError("لا توجد باركودات محفوظة لهذا الأمر. تأكد من بدء التنفيذ أولاً.")
    }
  }

  const startExecution = async () => {
    if (!selected || startingExecution) return
    setStartingExecution(true)
    setTrackerError(null)
    const res = await workOrderApi.startExecution(selected.id)
    setStartingExecution(false)
    if (res.success && res.data) {
      setSelected(res.data)
      updateOrderInList(res.data)
      if (res.data.execution_barcode_start && res.data.execution_barcode_done) {
        await printExecutionBarcodes({
          invoice_number: res.data.invoice_number,
          barcode_start: res.data.execution_barcode_start,
          barcode_done: res.data.execution_barcode_done,
        })
      } else if (res.data.item_barcodes && res.data.item_barcodes.length > 0) {
        const firstStepOnly = res.data.item_barcodes.filter(
          (b) => !b.item_status || b.item_status === 'pending'
        )
        if (firstStepOnly.length > 0) await printItemBarcodes(firstStepOnly)
      }
      return
    }
    setTrackerError(res.message || "فشل بدء التنفيذ")
  }

  const completeExecutionStep = async (stepId: string) => {
    if (!selected || completingStepId) return
    setCompletingStepId(stepId)
    setTrackerError(null)
    const previous = selected
    const res = await workOrderApi.completeExecutionStep(selected.id, stepId)
    setCompletingStepId(null)
    if (res.success && res.data) {
      setSelected(res.data)
      updateOrderInList(res.data)
      const bars = res.data.item_barcodes
      if (
        bars &&
        bars.length > 0 &&
        !res.data.execution_barcode_start &&
        !res.data.execution_barcode_done
      ) {
        const pending = bars.filter((b) => !b.item_status || b.item_status === "pending")
        if (pending.length > 0) await printItemBarcodes(pending)
      }
      return
    }
    setSelected(previous)
    setTrackerError(res.message || "فشل إتمام الخطوة")
  }

  const loadClients = useCallback(async () => {
    const res = await clientApi.getAll()
    if (res.success && res.data) setClients(res.data)
  }, [])

  const openEdit = async (order: WorkOrder) => {
    const res = await workOrderApi.get(order.id)
    const fullOrder = res.success && res.data ? res.data : order
    setEditOrder(fullOrder)
    setEditStatus(fullOrder.status || "draft")
    setEditClientId(String(fullOrder.client_id ?? ""))
    setEditDeliveryDate(fullOrder.delivery_date ? fullOrder.delivery_date.slice(0, 16) : "")
    setEditNotes(fullOrder.notes ?? "")
    setEditSections(cloneSections(fullOrder.sections || []))
    setEditPdfFile(null)
    setEditPdfError(null)
    setEditOpen(true)
    if (clients.length === 0) loadClients()
  }

  const MAX_EDIT_PDF_BYTES = 2 * 1024 * 1024 * 1024

  const onEditPdfSelected = (file: File | null) => {
    setEditPdfError(null)
    if (!file) {
      setEditPdfFile(null)
      return
    }
    const name = file.name.toLowerCase()
    const looksPdf =
      name.endsWith(".pdf") &&
      (file.type === "" || file.type === "application/pdf" || file.type === "application/x-pdf")
    if (!looksPdf) {
      setEditPdfFile(null)
      setEditPdfError("يُقبل ملف PDF فقط")
      return
    }
    if (file.size <= 0) {
      setEditPdfFile(null)
      setEditPdfError("ملف PDF فارغ")
      return
    }
    if (file.size > MAX_EDIT_PDF_BYTES) {
      setEditPdfFile(null)
      setEditPdfError("حجم ملف PDF يجب أن يكون أقل من 2 جيجابايت")
      return
    }
    setEditPdfFile(file)
  }

  const handleDelete = (order: WorkOrder) => {
    setDeletingOrder(order)
    setDeleteConfirmOpen(true)
  }

  const handlePendingApprove = async (orderId: number) => {
    setExecutingOrderId(orderId)
    try {
      let res = await workOrderApi.pendingApprove(orderId)
      if (
        !res.success &&
        (res.can_override_balance ||
          res.error_code === 'insufficient_balance' ||
          /الرصيد غير كاف|تجاوز حد الائتمان/i.test(res.message || ''))
      ) {
        const ok = window.confirm(
          `${res.message || 'رصيد العميل غير كافٍ.'}\n\nتجاوز الاعتماد؟ سيتم تسجيل مستحق تحصيل عاجل.`
        )
        if (ok) {
          res = await workOrderApi.pendingApprove(orderId, {
            allow_balance_override: true,
            override_note: 'تجاوز رصيد بواسطة المحاسب — مطلوب التحصيل في أسرع وقت',
          })
        }
      }
      if (res.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: 'confirmed' } : o))
        )
        if (selected?.id === orderId) {
          setSelected((prev) => prev ? { ...prev, status: 'confirmed' } : prev)
        }
        if ((window as any).showToast) (window as any).showToast(res.message || 'تم اعتماد أمر الشغل بنجاح', 'success')
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message || 'فشل اعتماد أمر الشغل', 'error')
      }
    } catch {
      if ((window as any).showToast) (window as any).showToast('فشل اعتماد أمر الشغل', 'error')
    } finally {
      setExecutingOrderId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deletingOrder) return
    setIsDeleting(true)
    const res = await workOrderApi.delete(deletingOrder.id)
    setIsDeleting(false)
    if (res.success) {
      setOrders((prev) => prev.filter((o) => o.id !== deletingOrder.id))
      setDeleteConfirmOpen(false)
      setDeletingOrder(null)
      if (selected?.id === deletingOrder.id) {
        setViewOpen(false)
        setSelected(null)
      }
      if ((window as any).showToast) (window as any).showToast("تم حذف أمر الشغل بنجاح", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل الحذف", "error")
    }
  }

  const updatePart = (sectionIdx: number, partIdx: number, field: "quantity" | "unitPrice" | "label", value: number | string) => {
    setEditSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIdx) return s
        return {
          ...s,
          parts: s.parts.map((p, j) => {
            if (j !== partIdx) return p
            if (field === "label") return { ...p, label: String(value) }
            const q = field === "quantity" ? (value as number) : p.quantity
            const u = field === "unitPrice" ? (value as number) : p.unitPrice
            let descriptionLines = p.descriptionLines
            if (field === "quantity" && descriptionLines?.some((line) => line.label === "stock_material_id")) {
              const get = (label: string) => descriptionLines?.find((line) => line.label === label)?.value
              const baseStock = Number(get("stock_base_quantity") ?? get("stock_quantity") ?? 0)
              const baseParts = Number(get("stock_base_parts") ?? p.quantity ?? 0)
              if (baseParts > 0 && Number.isFinite(baseStock)) {
                const nextStock = Math.max(0, Math.ceil((baseStock * Math.max(0, Number(q) || 0)) / baseParts - 1e-9))
                const nextCopies = Math.max(0, Number(q) || 0)
                const isDynamic = descriptionLines.some((line) => line.label === "الكمية الفعلية")
                const baseCopies = Number(get("stock_base_copies") ?? get("عدد النسخ") ?? get("الكمية") ?? baseParts)
                descriptionLines = descriptionLines
                  .filter((line) => !["stock_base_quantity", "stock_base_parts", "stock_base_copies"].includes(line.label))
                  .map((line) => {
                    if (["stock_quantity", "كمية الورق الفعلي", "عدد الورق", "الكمية الفعلية"].includes(line.label)) {
                      return { ...line, value: String(nextStock) }
                    }
                    if (line.label === "عدد النسخ" || (line.label === "الكمية" && get("الملف") !== undefined)) {
                      const copies = isDynamic ? Math.ceil((baseCopies * nextCopies) / baseParts - 1e-9) : nextCopies
                      return { ...line, value: String(copies) }
                    }
                    return line
                  })
                descriptionLines.push(
                  { label: "stock_base_quantity", value: String(baseStock) },
                  { label: "stock_base_parts", value: String(baseParts) },
                  { label: "stock_base_copies", value: String(baseCopies) },
                )
              }
            }
            return { ...p, quantity: q, unitPrice: u, total: Math.round(q * u * 100) / 100, descriptionLines }
          }),
        }
      })
    )
  }

  const addPart = (sectionIdx: number) => {
    setEditSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIdx) return s
        return {
          ...s,
          parts: [...s.parts, { label: "بند جديد", quantity: 1, unitPrice: 0, total: 0 }],
        }
      })
    )
  }

  const removePart = (sectionIdx: number, partIdx: number) => {
    setEditSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIdx) return s
        const next = s.parts.filter((_, j) => j !== partIdx)
        return { ...s, parts: next }
      })
    )
  }

  const replacePartWithOption = (sectionIdx: number, partIdx: number, optionValue: string) => {
    const section = editSections[sectionIdx]
    if (!section) return
    const part = section.parts[partIdx]
    if (!part) return
    const options = getPartOptionsForSection(section.sectionTitle)
    const opt = options.find((o) => o.value === optionValue)
    if (!opt) return
    const q = part.quantity
    const newPart: WorkOrderPart = {
      ...opt.part,
      quantity: q,
      total: Math.round(q * opt.part.unitPrice * 100) / 100,
    }
    setEditSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIdx) return s
        return {
          ...s,
          parts: s.parts.map((p, j) => (j === partIdx ? newPart : p)),
        }
      })
    )
  }

  const handleSaveEdit = async () => {
    if (!editOrder?.id) return
    if (editPdfError) {
      if ((window as any).showToast) (window as any).showToast(editPdfError, "error")
      return
    }
    const sectionsWithTotal = editSections.map((s) => ({
      ...s,
      parts: s.parts.map((p) => ({
        ...p,
        label: (p.label || "").trim() || "بند جديد",
        total: Math.round(p.quantity * p.unitPrice * 100) / 100,
      })),
    }))
    const payload = {
      status: editStatus,
      client_id: editClientId ? parseInt(editClientId, 10) : undefined,
      delivery_date: editDeliveryDate || null,
      notes: editNotes || null,
      sections: sectionsWithTotal,
    }
    setSavingStatus(true)
    const res = editPdfFile
      ? await workOrderApi.updateWithPdf(editOrder.id, (() => {
          const formData = new FormData()
          formData.append("data", JSON.stringify(payload))
          formData.append("pdf_file", editPdfFile, editPdfFile.name)
          return formData
        })())
      : await workOrderApi.update(editOrder.id, payload)
    setSavingStatus(false)
    if (res.success) {
      setEditOpen(false)
      setEditOrder(null)
      setEditPdfFile(null)
      setEditPdfError(null)
      load()
      if ((window as any).showToast) (window as any).showToast("تم تحديث أمر الشغل بنجاح", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message || "فشل التحديث", "error")
    }
  }

  const formatDate = (d: string | null | undefined) =>
    d ? new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }) : "—"

  /** الحالة based on work order production steps */
  const productionStatusLabel: Record<string, string> = {
    not_started: "لم يبدأ",
    in_progress: "جاري التنفيذ",
    completed: "مكتمل",
  }

  const tableColSpan = 8 + (hidePrices ? 0 : 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">سجل أوامر الشغل</h2>
          <p className="text-muted-foreground">عرض وتصفح جميع أوامر الشغل المحفوظة مع تفاصيلها</p>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="بحث برقم الأمر أو اسم العميل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border-border bg-background pr-9 text-sm"
              dir="rtl"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 w-full shrink-0 rounded-lg border-border bg-background text-sm sm:w-40"
            dir="rtl"
          >
            <option value="all">كل الحالات</option>
            <option value="draft">مسودة</option>
            <option value="confirmed">مؤكد</option>
            <option value="completed">مكتمل</option>
            <option value="pending">في الانتظار</option>
            <option value="cancelled">ملغى</option>
          </Select>
        </div>
        {orders.length > 0 && !hidePrices && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 border-border"
              onClick={() => {
                const rows: WorkOrderTableRow[] = orders.map((o) => ({
                  id: o.id,
                  invoice_number: o.invoice_number,
                  client_name: o.client?.name ?? "—",
                  created_at: formatDate(o.created_at),
                  total: Number(o.total),
                  status: productionStatusLabel[o.execution_status ?? o.production_status ?? "not_started"] ?? "لم يبدأ",
                }))
                exportWorkOrderTableToPdf(rows)
              }}
            >
              <FileDown className="h-4 w-4" />
              تصدير PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 border-border"
              onClick={() => {
                const rows: WorkOrderTableRow[] = orders.map((o) => ({
                  id: o.id,
                  invoice_number: o.invoice_number,
                  client_name: o.client?.name ?? "—",
                  created_at: formatDate(o.created_at),
                  total: Number(o.total),
                  status: productionStatusLabel[o.execution_status ?? o.production_status ?? "not_started"] ?? "لم يبدأ",
                }))
                exportWorkOrderTableToExcel(rows)
              }}
            >
              <Download className="h-4 w-4" />
              تصدير Excel
            </Button>
          </div>
        )}
      </div>

      <Card className="border border-border bg-white overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 flex justify-center">
              <div className="h-8 w-8 border-2 border-border border-t-primary rounded-full animate-spin" />
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              لا توجد أوامر شغل. يمكنك إضافة أمر شغل جديد من «إضافة امر شغل» بعد اختيار عميل.
            </div>
          ) : (
            <TooltipProvider delayDuration={300}>
              <div className="overflow-x-auto" dir="rtl">
                <table className="w-full text-right border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted">
                      <th className="w-10 py-3 px-2" aria-label="توسيع" />
                      <th className="py-3 px-3 font-bold text-foreground">رقم الأمر</th>
                      <th className="py-3 px-3 font-bold text-foreground">العميل</th>
                      <th className="py-3 px-3 font-bold text-foreground">التاريخ</th>
                      <th className="py-3 px-3 font-bold text-foreground">التسليم</th>
                      {!hidePrices && (
                        <th className="py-3 px-3 font-bold text-foreground text-left tabular-nums">الإجمالي</th>
                      )}
                      <th className="py-3 px-3 font-bold text-foreground">الحالة</th>
                      <th className="py-3 px-3 font-bold text-foreground">التنفيذ</th>
                      <th className="py-3 px-3 font-bold text-foreground whitespace-nowrap">كلكات الطابعة</th>
                      <th className="py-3 px-3 font-bold text-foreground whitespace-nowrap">عداد الماكينة</th>
                      <th className="w-12 py-3 px-2 font-bold text-foreground"> </th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const exec = order.execution_status ?? order.production_status ?? "not_started"
                      const del = deliveryInfo(order)
                      const detail = expandedDetailById[order.id]
                      const isOpen = expandedIds.has(order.id)
                      return (
                        <React.Fragment key={order.id}>
                          <tr
                            className={cn(
                              "border-b border-border transition-colors hover:bg-muted/50 cursor-pointer",
                              isOpen && "bg-muted/30"
                            )}
                            onClick={() => void toggleExpand(order)}
                          >
                            <td className="py-2 px-2 align-middle" onClick={(e) => e.stopPropagation()}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                aria-expanded={isOpen}
                                onClick={() => void toggleExpand(order)}
                              >
                                <ChevronLeft
                                  className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-[-90deg]")}
                                />
                              </Button>
                            </td>
                            <td className="py-2 px-3 align-middle">
                              <button
                                type="button"
                                className="font-bold text-primary hover:underline text-right"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  void copyInvoiceNumber(order.invoice_number)
                                  router.push(`/work-order/${encodeURIComponent(order.invoice_number)}`)
                                }}
                              >
                                {order.invoice_number}
                              </button>
                            </td>
                            <td className="py-2 px-3 align-middle">
                              <div className="flex flex-col items-start gap-0.5">
                                <span className="font-medium text-foreground">{order.client?.name ?? "—"}</span>
                                <ClientTypePill commerceType={order.client?.commerce_type} />
                              </div>
                            </td>
                            <td className="py-2 px-3 align-middle text-muted-foreground">
                              {order.created_at ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="cursor-default border-b border-dotted border-border">
                                      {formatDate(order.created_at)}
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent side="top" className="max-w-xs text-right text-xs">
                                    {formatDistanceToNow(new Date(order.created_at), { locale: ar, addSuffix: true })}
                                  </TooltipContent>
                                </Tooltip>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-2 px-3 align-middle">
                              <span
                                className={cn(
                                  "font-medium",
                                  del.overdue ? "text-red-600 dark:text-red-400" : "text-foreground"
                                )}
                              >
                                {del.label}
                              </span>
                            </td>
                            {!hidePrices && (
                              <td className="py-2 px-3 align-middle text-left font-bold tabular-nums text-foreground">
                                {order.total != null ? `${Number(order.total).toFixed(2)} ج.م` : "—"}
                              </td>
                            )}
                            <td className="py-2 px-3 align-middle">
                              <OrderRowStatusBadge status={order.status} />
                            </td>
                            <td className="py-2 px-3 align-middle">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                                  exec === "completed"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : exec === "in_progress"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-muted text-foreground"
                                )}
                              >
                                {productionStatusLabel[exec] ?? "لم يبدأ"}
                              </span>
                            </td>
                            <td className="py-2 px-3 align-middle tabular-nums text-foreground">
                              {order.printer_impressions != null
                                ? order.printer_impressions
                                : order.printer_estimated_impressions != null
                                  ? (
                                      <span
                                        className="text-muted-foreground"
                                        title="تقديري حتى اكتمال الطباعة"
                                      >
                                        ~{order.printer_estimated_impressions}
                                      </span>
                                    )
                                  : "—"}
                            </td>
                            <td className="py-2 px-3 align-middle tabular-nums text-foreground text-xs">
                              {order.printer_counter_before != null ||
                              order.printer_counter_after != null ? (
                                <div className="flex flex-col gap-0.5" title="عداد الإنتاج قبل وبعد الطباعة">
                                  <span>
                                    قبل:{" "}
                                    {order.printer_counter_before != null
                                      ? order.printer_counter_before.toLocaleString("en-US")
                                      : "—"}
                                  </span>
                                  <span>
                                    بعد:{" "}
                                    {order.printer_counter_after != null
                                      ? order.printer_counter_after.toLocaleString("en-US")
                                      : "—"}
                                  </span>
                                </div>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-2 px-1 align-middle" onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu dir="rtl">
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-7 w-7">
                                    <MoreHorizontal className="h-3.5 w-3.5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52">
                                  <DropdownMenuItem
                                    className="gap-2"
                                    onClick={() => router.push(`/work-order/${encodeURIComponent(order.invoice_number)}`)}
                                  >
                                    <Eye className="h-3.5 w-3.5 shrink-0" />
                                    عرض التفاصيل
                                  </DropdownMenuItem>
                                  <DropdownMenuItem className="gap-2" onClick={() => void openView(order)}>
                                    <FileText className="h-3.5 w-3.5 shrink-0" />
                                    عرض التنفيذ والمراحل
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="gap-2"
                                    onClick={() => void reprintOperationBarcodes(order.id)}
                                  >
                                    <ScanBarcode className="h-3.5 w-3.5 shrink-0" />
                                    إعادة طباعة بارکودات العمليات
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="gap-2"
                                    onClick={() => void openWorkOrderPdfAuthenticatedTab(order.id)}
                                  >
                                    <Receipt className="h-3.5 w-3.5 shrink-0" />
                                    طباعة الإيصال
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="gap-2"
                                    disabled={!order.barcode_value}
                                    onClick={() => openWorkOrderLinearBarcodePrintWindow(order)}
                                  >
                                    <QrCode className="h-3.5 w-3.5 shrink-0" />
                                    طباعة باركود أمر الشغل
                                  </DropdownMenuItem>
                                  {order.status === "pending" &&
                                    (isAdmin || hasPermission("clients.contract_school_followup")) && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          className="gap-2 text-blue-700 focus:text-blue-800"
                                          disabled={executingOrderId === order.id}
                                          onClick={() => void handlePendingApprove(order.id)}
                                        >
                                          {executingOrderId === order.id ? (
                                            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                          ) : (
                                            <PlayCircle className="h-3.5 w-3.5 shrink-0" />
                                          )}
                                          اعتماد أمر الشغل
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  {!hideEdit && ["draft", "confirmed"].includes(order.status) && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem className="gap-2" onClick={() => void openEdit(order)}>
                                        <Pencil className="h-3.5 w-3.5 shrink-0" />
                                        تعديل
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                  {!hideDelete && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        className="gap-2 text-red-600 focus:text-red-700"
                                        onClick={() => handleDelete(order)}
                                      >
                                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                        حذف
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="border-b border-border bg-muted/20">
                              <td colSpan={tableColSpan} className="p-0">
                                <div className="border-t border-border/40 px-4 py-4 sm:px-6">
                                  {expandedLoadingId === order.id ? (
                                    <div className="flex justify-center py-6">
                                      <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
                                    </div>
                                  ) : (
                                    <>
                                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                        {(detail?.sections ?? []).map((section, i) => {
                                          const copiesHint = collectSectionCopiesHint(section)
                                          return (
                                            <div
                                              key={i}
                                              className="flex items-start gap-2 rounded-lg border border-border/40 bg-background px-3 py-2 text-sm"
                                            >
                                              <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                  <p className="text-xs font-medium text-foreground">
                                                    {section.sectionTitle}
                                                  </p>
                                                  {copiesHint ? (
                                                    <span className="text-[11px] text-muted-foreground">
                                                      · عدد النسخ {copiesHint}
                                                    </span>
                                                  ) : null}
                                                </div>
                                                <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                                                  {(section.parts ?? []).map((p) => p.label).join(" · ") || "—"}
                                                </p>
                                              </div>
                                              {!hidePrices && (
                                                <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                                                  {sectionTotal(section).toFixed(2)} ج.م
                                                </span>
                                              )}
                                            </div>
                                          )
                                        })}
                                      </div>
                                      {(detail?.notes ?? order.notes) && (
                                        <p className="mt-3 border-t border-border/30 pt-3 text-xs text-muted-foreground">
                                          <span className="font-medium text-foreground">ملاحظات: </span>
                                          {detail?.notes ?? order.notes}
                                        </p>
                                      )}
                                    </>
                                  )}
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
            </TooltipProvider>
          )}
          {pagination.last_page > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted">
              <span className="text-sm text-muted-foreground">
                صفحة {pagination.current_page} من {pagination.last_page} — {pagination.total} أمر شغل
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  السابق
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.last_page}
                  onClick={() => setPage((p) => p + 1)}
                >
                  التالي
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {inventoryClient && (
        <ClientInventoryDialog
          open={!!inventoryClient}
          onOpenChange={(open) => !open && setInventoryClient(null)}
          clientId={inventoryClient.id}
          clientName={inventoryClient.name}
        />
      )}

      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-border shadow-xl">
          {selected && (
            <>
              <DialogHeader className="border-b border-border pb-4 flex flex-row items-center justify-between gap-4">
                <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
                  <FileText className="h-6 w-6 text-foreground" />
                  فاتورة {selected.invoice_number}
                </DialogTitle>
                <div className="flex items-center gap-2 flex-wrap">
                  {!hideEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-border text-foreground hover:bg-muted"
                      onClick={() => {
                        setViewOpen(false)
                        openEdit(selected)
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      تعديل
                    </Button>
                  )}
                  {!hideDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-red-200 text-red-600 hover:bg-red-50"
                      onClick={() => handleDelete(selected)}
                    >
                      <Trash2 className="h-4 w-4" />
                      حذف
                    </Button>
                  )}
                  {selected.pdf_file_path && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-border"
                      onClick={() => workOrderApi.openPdfInNewTab(selected.id)}
                    >
                      <FileText className="h-4 w-4" />
                      عرض PDF
                    </Button>
                  )}
                  {!hidePrices && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5 border-border"
                        onClick={() => void printWorkOrder(selected)}
                      >
                        <Printer className="h-4 w-4" />
                        طباعة
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5 border-border"
                        onClick={() => void exportWorkOrderToPdf(selected)}
                      >
                        <FileDown className="h-4 w-4" />
                        تصدير PDF
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 border-border"
                    disabled={processMapBusy || viewDetailLoading}
                    onClick={() => {
                      void (async () => {
                        setProcessMapBusy(true)
                        try {
                          await exportWorkOrderProcessMapPdf(
                            selected,
                            viewItems.length > 0 ? viewItems : undefined
                          )
                        } catch (e) {
                          console.error(e)
                          if (typeof window !== "undefined") {
                            window.alert("تعذر إنشاء ملف خارطة المسار. حاول مرة أخرى.")
                          }
                        } finally {
                          setProcessMapBusy(false)
                        }
                      })()
                    }}
                  >
                    <GitBranch className="h-4 w-4" />
                    {processMapBusy ? "جاري التصدير…" : "تصدير خارطة المسار"}
                  </Button>
                </div>
              </DialogHeader>
              <StockMovementsTable workOrderId={selected.id} title="حركات مخزون الفاتورة" />
              <div className="space-y-6 pt-4">
                {viewDetailLoading ? (
                  <div className="flex justify-center py-12">
                    <div className="h-10 w-10 border-2 border-border border-t-primary rounded-full animate-spin" />
                  </div>
                ) : (
                  <>
                <JobProfitPanel workOrderId={selected.id} />
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">العميل:</span>{" "}
                    <span className="font-medium text-foreground">{selected.client?.name ?? "—"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">التاريخ:</span>{" "}
                    <span className="font-medium text-foreground">{formatDate(selected.created_at)}</span>
                  </div>
                  {!hidePrices && (
                    <div>
                      <span className="text-muted-foreground">المجموع:</span>{" "}
                      <span className="font-bold text-foreground">
                        {Number(selected.total).toLocaleString()} ج.م
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="text-muted-foreground">الحالة:</span>{" "}
                    <span className="font-medium">{productionStatusLabel[selected.execution_status ?? selected.production_status ?? "not_started"] ?? "لم يبدأ"}</span>
                  </div>
                </div>

                <div className="border-t pt-4 mt-4">
                  <p className="text-sm font-medium text-muted-foreground mb-3">مواقع الحجز في الرفوف</p>
                  <WorkOrderPlacementBadge workOrder={selected} />
                </div>

                <div className="border border-border rounded-lg p-4 bg-muted/30 space-y-4">
                  {trackerError && (
                    <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                      {trackerError}
                    </div>
                  )}

                  {(selected.execution_status ?? "not_started") === "not_started" && (
                    <Button
                      type="button"
                      onClick={startExecution}
                      disabled={startingExecution}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {startingExecution ? "جاري البدء..." : "بدأ التنفيذ"}
                    </Button>
                  )}

                  {(selected.execution_status === "in_progress" || selected.execution_status === "completed") &&
                    (selected.items_initialized ||
                      (selected.item_barcodes?.length ?? 0) > 0 ||
                      (selected.steps_progress ?? []).some((s) => (s as { item_id?: unknown }).item_id != null)) && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void reprintItemBarcodes()}
                      disabled={reprintingBarcodes}
                      className="flex items-center gap-2"
                    >
                      <Printer className="h-4 w-4" />
                      {reprintingBarcodes ? "جاري التحميل..." : "إعادة طباعة الباركودات"}
                    </Button>
                  )}

                  {/* Per-item execution view — shown when work order has items and execution has started */}
                  {((selected.execution_status === "in_progress") || (selected.execution_status === "completed")) &&
                   (selected.steps_progress ?? []).some(
                      (s) => (s as { item_id?: unknown }).item_id != null
                    ) && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground mb-2">مراحل التنفيذ حسب العنصر:</p>
                      <WorkOrderItemsExecutionView
                        workOrderId={selected.id}
                        workOrderNumber={selected.invoice_number}
                        interactive={true}
                        onStepCompleted={() => {
                          workOrderApi.get(selected.id).then((res) => {
                            if (res.success && res.data) {
                              setSelected(res.data)
                              updateOrderInList(res.data)
                            }
                          }).catch(() => {})
                        }}
                      />
                    </div>
                  )}

                  {/* Legacy flat step row — only for work orders WITHOUT per-item tracking */}
                  {((selected.execution_status === "in_progress") || (selected.execution_status === "completed")) &&
                   !(selected.steps_progress ?? []).some(
                      (s) => (s as { item_id?: unknown }).item_id != null
                    ) && (
                    <>
                      {(() => {
                        const generated = generateWorkOrderSteps(selected)
                        const stepsToRender = (selected.steps_progress || []).length > 0
                          ? (selected.steps_progress || [])
                          : generated.map((step) => ({ ...step, status: "pending" as const, completedAt: null }))
                        if (stepsToRender.length === 0) {
                          return <div className="text-sm text-muted-foreground">لا توجد خطوات متاحة حالياً.</div>
                        }
                        return (
                        <TooltipProvider delayDuration={300}>
                        <div className="flex items-start gap-2 overflow-x-auto pb-1 flex-row-reverse">
                          {stepsToRender.map((step, idx, arr) => {
                            const titleText = String((step as { title?: string }).title ?? "")
                            return (
                            <div key={step.id} className="flex items-center gap-2 shrink-0 max-w-[7.5rem]">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    disabled={step.status !== "available" || completingStepId === step.id}
                                    onClick={() => step.status === "available" && completeExecutionStep(step.id)}
                                    className={`h-12 w-12 shrink-0 rounded-md border flex items-center justify-center text-sm font-bold transition-colors ${
                                      step.status === "completed"
                                        ? "bg-emerald-600 border-emerald-600 text-white"
                                        : step.status === "available"
                                        ? "bg-primary border-primary text-white cursor-pointer"
                                        : "bg-muted border-border text-muted-foreground cursor-not-allowed"
                                    }`}
                                  >
                                    {step.status === "completed" ? "✓" : completingStepId === step.id ? "..." : idx + 1}
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs text-right">
                                  <p className="text-xs leading-relaxed">{titleText || `خطوة ${idx + 1}`}</p>
                                </TooltipContent>
                              </Tooltip>
                              <div className="text-xs text-center min-w-0 flex-1 leading-5 truncate" title={titleText}>
                                {titleText}
                              </div>
                              {idx < arr.length - 1 && <div className="h-0.5 w-6 bg-border shrink-0" />}
                            </div>
                            )
                          })}
                        </div>
                        </TooltipProvider>
                        )
                      })()}
                    </>
                  )}

                  {(selected.execution_status === "completed") && (
                    <div className="inline-flex items-center gap-2 rounded-md bg-emerald-100 text-emerald-800 px-3 py-1 text-sm font-semibold">
                      تم التنفيذ ✓
                    </div>
                  )}
                </div>
                {selected.sections?.some((s) => s.sectionTitle === "الطباعة") && selected.inventory_deduction != null && (
                  <div className="text-sm">
                    <span className="font-medium text-foreground">
                      {selected.inventory_deduction.deduct_from_client
                        ? "تم استخدام الخامة من مخازن العميل"
                        : "تم استخدام الخامة من مخازن الشركة"}
                    </span>
                  </div>
                )}
                {selected.notes && (
                  <div>
                    <div className="text-muted-foreground text-sm mb-1">ملاحظات</div>
                    <p className="text-foreground bg-muted p-3 rounded-lg">{selected.notes}</p>
                  </div>
                )}
                {/* ملخص البنود (أقسام أمر الشغل) */}
                {selected.sections && selected.sections.length > 0 && (
                  <div className="border-t border-border pt-4">
                    <h4 className="font-bold text-foreground mb-3">ملخص البنود</h4>
                    <div className="space-y-4">
                      {selected.sections.map((section, sIdx) => (
                        <div key={sIdx} className="border border-border rounded-lg overflow-hidden">
                          <div className="bg-muted px-3 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">{section.sectionTitle}</span>
                            {collectSectionCopiesHint(section) ? (
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                عدد النسخ: {collectSectionCopiesHint(section)}
                              </span>
                            ) : null}
                          </div>
                          {section.sectionTitle === "الطباعة" && (() => {
                            const sectSum = section.parts?.reduce((sum, p) => sum + (p.total || 0), 0) ?? 0
                            if (selected.inventory_deduction != null) {
                              return (
                                <div className="px-3 py-1.5 bg-muted border-b border-border text-sm">
                                  <span className="font-medium text-foreground">
                                    {selected.inventory_deduction.deduct_from_client
                                      ? "تم استخدام الخامة من مخازن العميل"
                                      : "تم استخدام الخامة من مخازن الشركة"}
                                  </span>
                                </div>
                              )
                            } else if (sectSum === 0) {
                              return (
                                <div className="px-3 py-1.5 bg-muted border-b border-border text-sm">
                                  <span className="font-medium text-foreground">تم استخدام الخامة (إجمالي القسم = 0 ج.م)</span>
                                </div>
                              )
                            }
                            return null
                          })()}
                          <div className="divide-y divide-border">
                            {(section.parts || []).map((part, pIdx) => (
                              <div key={pIdx} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                                <div className="min-w-0">
                                  {part.descriptionLines && part.descriptionLines.length > 0 ? (
                                    <ul className="space-y-0.5 text-xs text-foreground">
                                      {part.descriptionLines
                                        .filter(
                                          (line) =>
                                            !hideWorkOrderDescriptionLine(line.label) &&
                                            (!hidePrices || line.label !== "سعر الوحدة")
                                        )
                                        .map((line, i) => (
                                          <li key={i}><span className="text-foreground">{line.label}:</span> {line.value}</li>
                                        ))}
                                    </ul>
                                  ) : (
                                    <p className="font-medium text-foreground">{part.label}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="text-muted-foreground">الكمية: <strong>{part.quantity}</strong></span>
                                  {!hidePrices && (
                                    <>
                                      <span className="text-muted-foreground">سعر الوحدة: <strong>{Number(part.unitPrice).toLocaleString()} ج.م</strong></span>
                                      <span className="text-foreground font-semibold">الإجمالي: {Number(part.total).toLocaleString()} ج.م</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                          {!hidePrices && section.parts && section.parts.length > 0 && (
                            <div className="px-3 py-2 bg-muted border-t border-border text-right text-sm font-bold text-foreground">
                              مجموع القسم: {Number(section.parts.reduce((sum, p) => sum + p.total, 0)).toLocaleString()} ج.م
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* عناصر وتتبع التنفيذ */}
                {(viewItemsLoading || viewItems.length > 0) && (
                  <div className="border-t border-border pt-4">
                    <h4 className="font-bold text-foreground mb-3 flex items-center gap-2">
                      <Package className="h-4 w-4 text-indigo-500" />
                      عناصر وتتبع التنفيذ
                    </h4>
                    {viewItemsLoading ? (
                      <div className="flex justify-center py-4">
                        <div className="h-6 w-6 border-2 border-border border-t-indigo-500 rounded-full animate-spin" />
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {viewItems.map((item) => (
                          <div key={item.id} className="rounded-lg border border-border overflow-hidden">
                            <div className="flex items-center justify-between px-3 py-2 bg-muted border-b border-border">
                              <div className="flex items-center gap-2">
                                {item.machine && (
                                  <span
                                    className="rounded px-2 py-0.5 text-xs font-bold text-white"
                                    style={{ backgroundColor: item.machine.color }}
                                  >
                                    {item.machine.name}
                                  </span>
                                )}
                                <span className="font-semibold text-foreground text-sm">{item.item_name}</span>
                                {item.quantity > 1 && (
                                  <span className="text-xs text-muted-foreground">× {item.quantity}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                {item.machine_slot_label && (
                                  <span className="text-xs font-mono text-muted-foreground border border-border rounded px-1.5 py-0.5">
                                    {item.machine_slot_label}
                                  </span>
                                )}
                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                  item.item_status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : item.item_status === 'in_progress'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}>
                                  {item.item_status === 'completed' ? 'مكتمل' : item.item_status === 'in_progress' ? 'قيد التنفيذ' : 'في الانتظار'}
                                </span>
                              </div>
                            </div>
                            {/* Read-only process steps */}
                            <div className="px-3 py-2 flex items-center gap-1 overflow-x-auto" dir="ltr">
                              {normalizeWorkOrderItemProcessSteps(item.process_steps).map((step, idx) => (
                                <div key={`${item.id}-${step.id}-${idx}`} className="flex items-center">
                                  {idx > 0 && (
                                    <div className={`h-0.5 w-5 shrink-0 ${step.status === 'completed' ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                                  )}
                                  <div className="flex flex-col items-center gap-0.5 min-w-[60px] px-1">
                                    <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                                      step.status === 'completed'
                                        ? 'bg-emerald-500 text-white'
                                        : step.status === 'available'
                                        ? 'bg-amber-400 text-white'
                                        : 'bg-slate-200 text-slate-400'
                                    }`}>
                                      {step.status === 'completed' ? '✓' : idx + 1}
                                    </div>
                                    <span className="text-[9px] text-center text-muted-foreground max-w-[56px] truncate">{step.name}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                  {/* مواقع الحجز في المخازن */}
                  {selected?.product_slot_reservations && (
                    <div className="mt-6 space-y-4" dir="rtl">

                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                          مواقع الحجز في المخازن
                        </h3>
                        {selected.product_slot_reservations.main_slot && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500 dark:text-gray-400">المكان النهائي:</span>
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 text-sm font-semibold border border-green-200 dark:border-green-800">
                              {selected.product_slot_reservations.main_slot.slot_label}
                            </span>
                          </div>
                        )}
                      </div>

                      {(selected.product_slot_reservations.products ?? []).map((prod, pi) => (
                        <div key={pi} className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">

                          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                            <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center justify-center flex-shrink-0">
                              {pi + 1}
                            </div>
                            <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                              {prod.product_name}
                            </span>
                            <span className="mr-auto text-xs text-gray-400 dark:text-gray-600">
                              {prod.steps.length} مراحل
                            </span>
                          </div>

                          <div className="px-4 py-3 flex flex-wrap items-center gap-2">
                            {prod.steps.map((step, si) => (
                              <React.Fragment key={step.step_key}>
                                <div className="flex flex-col items-center gap-1 min-w-[90px]">
                                  <span className="text-[10px] font-medium text-gray-400 dark:text-gray-600 uppercase tracking-wide">
                                    {step.step_label}
                                  </span>
                                  <div className={cn(
                                    'px-3 py-2 rounded-lg text-sm font-semibold text-center w-full',
                                    step.slot_label
                                      ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                      : 'bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-600 border border-dashed border-gray-200 dark:border-gray-700'
                                  )}>
                                    {step.slot_label ?? '—'}
                                  </div>
                                </div>
                                {si < prod.steps.length - 1 && (
                                  <span className="text-gray-300 dark:text-gray-700 text-lg select-none mt-3">←</span>
                                )}
                              </React.Fragment>
                            ))}

                            {selected.product_slot_reservations!.main_slot && prod.steps.length > 0 && (
                              <>
                                <span className="text-gray-300 dark:text-gray-700 text-lg select-none mt-3">←</span>
                                <div className="flex flex-col items-center gap-1 min-w-[90px]">
                                  <span className="text-[10px] font-medium text-gray-400 dark:text-gray-600 uppercase tracking-wide">
                                    الرف الرئيسي
                                  </span>
                                  <div className="px-3 py-2 rounded-lg text-sm font-semibold text-center w-full bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800">
                                    {selected.product_slot_reservations!.main_slot.slot_label}
                                  </div>
                                </div>
                              </>
                            )}
                          </div>

                        </div>
                      ))}

                    </div>
                  )}
                  </>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={(open) => { if (!open && !isDeleting) { setDeleteConfirmOpen(false); setDeletingOrder(null) } }}>
        <DialogContent className="max-w-md bg-white border border-border shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-600" />
              تأكيد الحذف
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 text-foreground text-sm leading-relaxed">
            هل أنت متأكد من حذف أمر الشغل{" "}
            <span className="font-bold text-foreground">{deletingOrder?.invoice_number}</span>؟{" "}
            لا يمكن التراجع عن هذا الإجراء.
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => { setDeleteConfirmOpen(false); setDeletingOrder(null) }}
              disabled={isDeleting}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "جاري الحذف..." : "حذف"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit work order dialog – full edit (client, delivery, notes, status, sections/parts) */}
      <Dialog open={editOpen} onOpenChange={(open) => {
        setEditOpen(open)
        if (!open) {
          setEditOrder(null)
          setEditPdfFile(null)
          setEditPdfError(null)
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col bg-white border border-border shadow-xl">
          {editOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-foreground">تعديل أمر الشغل {editOrder.invoice_number}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2 overflow-y-auto flex-1 min-h-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-foreground">العميل</Label>
                    <Select
                      value={editClientId}
                      onChange={(e) => setEditClientId(e.target.value)}
                      className="w-full bg-white border-border"
                    >
                      <option value="">— اختر العميل —</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ""}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-foreground">الحالة</Label>
                    <Select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full bg-white border-border"
                    >
                      <option value="draft">مسودة</option>
                      <option value="confirmed">مؤكدة</option>
                      <option value="completed">مكتملة</option>
                      <option value="cancelled">ملغاة</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground">ميعاد التسليم</Label>
                  <Input
                    type="datetime-local"
                    value={editDeliveryDate}
                    onChange={(e) => setEditDeliveryDate(e.target.value)}
                    className="w-full bg-white border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground">ملاحظات</Label>
                  <Textarea
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="ملاحظات أمر الشغل..."
                    rows={2}
                    className="w-full bg-white border-border resize-none"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground">ملف PDF (حد أقصى 2 جيجابايت)</Label>
                  {editOrder.pdf_file_path && !editPdfFile && (
                    <p className="text-xs text-muted-foreground">يوجد ملف مرفق حالياً — اختيار ملف جديد يستبدله</p>
                  )}
                  <Input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="w-full bg-white border-border file:mr-2 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm file:text-foreground"
                    onChange={(e) => onEditPdfSelected(e.target.files?.[0] ?? null)}
                  />
                  {editPdfFile && (
                    <p className="text-xs text-foreground truncate">
                      سيتم الرفع: {editPdfFile.name} ({(editPdfFile.size / (1024 * 1024)).toFixed(2)} ميجا)
                    </p>
                  )}
                  {editPdfError && <p className="text-xs text-red-600">{editPdfError}</p>}
                </div>
                {/* أقسام وبنود أمر الشغل */}
                {editSections.length > 0 && (
                  <div className="space-y-4 border-t border-border pt-4">
                    <h3 className="font-bold text-foreground text-base">أقسام وبنود أمر الشغل</h3>
                    {editSections.map((section, sectionIdx) => (
                      <div key={sectionIdx} className="border border-border rounded-lg overflow-hidden">
                        <div className="bg-muted px-3 py-2 border-b border-border flex items-center justify-between">
                          <span className="font-semibold text-foreground">{section.sectionTitle}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1 text-xs h-7 border-border"
                            onClick={() => addPart(sectionIdx)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            إضافة بند
                          </Button>
                        </div>
                        <div className="divide-y divide-border">
                          {(section.parts || []).map((part, partIdx) => (
                            <div key={partIdx} className="p-3 space-y-2">
                              <div className="flex items-start gap-2">
                                <div className="flex-1 min-w-0 space-y-1">
                                  <Label className="text-xs text-muted-foreground">البيان</Label>
                                  <Input
                                    value={part.label}
                                    onChange={(e) => updatePart(sectionIdx, partIdx, "label", e.target.value)}
                                    className="h-8 text-sm bg-white border-border"
                                    placeholder="البيان"
                                  />
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0 flex-shrink-0 mt-5"
                                  onClick={() => removePart(sectionIdx, partIdx)}
                                  title="حذف هذا البند"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                              <div className={`grid gap-2 ${hidePrices ? "grid-cols-1" : "grid-cols-3"}`}>
                                <div className="space-y-1">
                                  <Label className="text-xs text-muted-foreground">الكمية</Label>
                                  <Input
                                    type="number"
                                    min="0"
                                    value={part.quantity}
                                    onChange={(e) => updatePart(sectionIdx, partIdx, "quantity", parseFloat(e.target.value) || 0)}
                                    className="h-8 text-sm bg-white border-border"
                                  />
                                </div>
                                {!hidePrices && (
                                  <>
                                    <div className="space-y-1">
                                      <Label className="text-xs text-muted-foreground">سعر الوحدة (ج.م)</Label>
                                      <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={part.unitPrice}
                                        onChange={(e) => updatePart(sectionIdx, partIdx, "unitPrice", parseFloat(e.target.value) || 0)}
                                        className="h-8 text-sm bg-white border-border"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <Label className="text-xs text-muted-foreground">الإجمالي</Label>
                                      <Input
                                        value={`${(part.quantity * part.unitPrice).toFixed(2)} ج.م`}
                                        readOnly
                                        className="h-8 text-sm bg-muted border-border text-muted-foreground"
                                      />
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                          {section.parts.length === 0 && (
                            <div className="p-4 text-center text-sm text-muted-foreground">
                              لا توجد بنود. انقر «إضافة بند» لإضافة بند جديد.
                            </div>
                          )}
                        </div>
                        {!hidePrices && (
                          <div className="px-3 py-2 bg-muted border-t border-border text-right text-sm font-bold text-foreground">
                            مجموع القسم:{" "}
                            {section.parts
                              .reduce((sum, p) => sum + p.quantity * p.unitPrice, 0)
                              .toLocaleString("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{" "}
                            ج.م
                          </div>
                        )}
                      </div>
                    ))}
                    {!hidePrices && (
                      <div className="text-right text-base font-bold text-foreground border-t border-border pt-3">
                        المجموع الكلي:{" "}
                        {editSections
                          .reduce((total, s) => total + s.parts.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0), 0)
                          .toLocaleString("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{" "}
                        ج.م
                      </div>
                    )}
                  </div>
                )}
              </div>
              <DialogFooter className="gap-2 pt-2 border-t border-border flex-shrink-0">
                <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                  إلغاء
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={savingStatus}
                  className="bg-primary hover:bg-[#7d4db5] text-white transition-all duration-200 hover:shadow-[0_4px_15px_rgba(78,39,117,0.35)]"
                >
                  {savingStatus ? "جاري الحفظ..." : "حفظ التعديلات"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
