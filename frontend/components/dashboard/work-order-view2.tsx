"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertTriangle,
  CheckCheck,
  ChevronDown,
  Eye,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  filenamePrintSettingsForMaterial,
  parseWorkOrderPdfFilename,
} from "@/lib/parse-work-order-pdf-filename"
import { useWorkOrderFormOptions } from "@/hooks/use-work-order-form-options"
import { pickLocalPdfs, shouldUseBrowserPdfPicker, stagedPdfHeaders, stagedPdfUrl, watchLocalPdfAgent, type StagedPdfFile } from "@/lib/local-pdf-agent"
import {
  NewInvoicePrintForm,
  type NewInvoicePrintFormExternalCatalog,
  type PreProductionChangeMeta,
  type PreProductionSection,
} from "@/components/dashboard/new-invoice-print-form-cards"
import type { ProductMaterialFullItem } from "@/hooks/use-work-order-form-options"
import {
  machineApi,
  type BindingPricingItem,
  type CoverSizePricingItem,
  type Machine,
  type MachinePrintSubmitMode,
  type SlovanPricingItem,
} from "@/lib/api"

const PRINT_FACES = [
  { value: "1", label: "وجه واحد" },
  { value: "2", label: "وجهين" },
]

const PRINT_COLORS_BY_MATERIAL = [
  { value: "1", label: "لون واحد" },
  { value: "2", label: "2 لون" },
  { value: "3", label: "3 لون" },
  { value: "4", label: "4 لون" },
  { value: "5", label: "5 لون" },
  { value: "6", label: "6 لون" },
  { value: "7", label: "7 لون" },
  { value: "black", label: "اسود" },
  { value: "inkjet", label: "انك جيت" },
]

const MAX_PDF_FILE_BYTES = 2 * 1024 * 1024 * 1024
const MAX_PDF_TOTAL_BYTES = 2 * 1024 * 1024 * 1024
const SLOVAN_SEP = "::"

export type PdfFaces = "1" | "2"

type View2FieldKey =
  | "quantity"
  | "materialId"
  | "sizeId"
  | "colors"
  | "slovanValue"
  | "bindingValue"
  | "packagingCoverTypeId"
  | "packagingSizeId"
  | "printMachineId"
  | "slovanMachineId"
  | "bindingMachineId"
  | "packagingMachineId"

type View2FieldErrors = Partial<Record<View2FieldKey, string>>


type View2FileEntry = {
  id: string
  file: File
  fileSize: number
  stagingToken?: string
  pages: number | null
  quantity: number
  faces: PdfFaces
  thumbUrl: string | null
  materialId: string
  sizeId: string
  colors: string
  slovanEnabled: boolean
  slovanValue: string
  slovanFaces: PdfFaces
  bindingEnabled: boolean
  /** Binding pricing row id */
  bindingValue: string
  packagingEnabled: boolean
  packagingCoverTypeId: string
  packagingSizeId: string
  /** Fields were suggested from the PDF filename — employee must still verify. */
  fromFilename?: boolean
  filenameHint?: string | null
}

/** Shared specs for «تطبيق على الكل» — excludes quantity (per-file). */
type View2GeneralSpecs = {
  faces: PdfFaces
  materialId: string
  sizeId: string
  colors: string
  slovanEnabled: boolean
  slovanValue: string
  slovanFaces: PdfFaces
  bindingEnabled: boolean
  bindingValue: string
  packagingEnabled: boolean
  packagingCoverTypeId: string
  packagingSizeId: string
}

const EMPTY_GENERAL_SPECS: View2GeneralSpecs = {
  faces: "1",
  materialId: "0",
  sizeId: "",
  colors: "1",
  slovanEnabled: false,
  slovanValue: "0",
  slovanFaces: "1",
  bindingEnabled: false,
  bindingValue: "0",
  packagingEnabled: false,
  packagingCoverTypeId: "0",
  packagingSizeId: "",
}

type SharedMachineField = "printMachineId" | "slovanMachineId" | "bindingMachineId" | "packagingMachineId"

const FIELD_ERROR_CLASS =
  "!border-red-500 !ring-2 !ring-red-400/70 !bg-red-50 shadow-[0_0_0_1px_rgba(239,68,68,0.35)]"

type PdfjsLib = {
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (src: {
    url: string
    httpHeaders?: Record<string, string>
    disableAutoFetch?: boolean
    disableStream?: boolean
  }) => {
    promise: Promise<{
      numPages: number
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number }
        render: (opts: {
          canvasContext: CanvasRenderingContext2D
          viewport: { width: number; height: number }
        }) => { promise: Promise<void> }
      }>
      destroy: () => Promise<void> | void
    }>
  }
}

let pdfjsPromise: Promise<PdfjsLib> | null = null

async function loadPdfjs(): Promise<PdfjsLib> {
  if (!pdfjsPromise) {
    // Served from /public/pdfjs — no TS module declaration (same as print form).
    // @ts-expect-error pdf.js public asset path
    pdfjsPromise = import(/* webpackIgnore: true */ "/pdfjs/pdf.mjs")
      .then((mod: { default?: PdfjsLib } & PdfjsLib) => {
        const lib = typeof mod.getDocument === "function" ? mod : (mod.default as PdfjsLib)
        lib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"
        return lib
      })
      .catch((err: unknown) => {
        pdfjsPromise = null
        throw err
      })
  }
  return pdfjsPromise
}

function pdfDocumentSource(entry: Pick<View2FileEntry, "file" | "stagingToken">): {
  url: string
  httpHeaders?: Record<string, string>
  revoke?: boolean
} {
  if (entry.stagingToken) {
    return { url: stagedPdfUrl(entry.stagingToken), httpHeaders: stagedPdfHeaders() }
  }
  return { url: URL.createObjectURL(entry.file), revoke: true }
}

async function inspectPdfSource(
  source: { url: string; httpHeaders?: Record<string, string> },
  onPages?: (pages: number) => void
): Promise<{ pages: number; thumbUrl: string | null }> {
  const pdfjs = await loadPdfjs()
  const pdf = await pdfjs.getDocument({
    url: source.url,
    httpHeaders: source.httpHeaders,
    disableAutoFetch: true,
    disableStream: !source.url.startsWith("blob:"),
  }).promise
  try {
    const pages = pdf.numPages
    onPages?.(pages)
    let thumbUrl: string | null = null
    try {
      const page = await pdf.getPage(1)
      const base = page.getViewport({ scale: 1 })
      const scale = Math.min(0.45, 180 / Math.max(base.width, 1))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement("canvas")
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext("2d")
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise
        thumbUrl = canvas.toDataURL("image/jpeg", 0.72)
      }
    } catch {
      thumbUrl = null
    }
    return { pages, thumbUrl }
  } finally {
    await pdf.destroy?.()
  }
}

async function inspectPdf(
  file: File,
  onPages?: (pages: number) => void
): Promise<{ pages: number; thumbUrl: string | null }> {
  const url = URL.createObjectURL(file)
  try {
    return await inspectPdfSource({ url }, onPages)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function PdfPreviewDialog({
  entry,
  onClose,
}: {
  entry: View2FileEntry | null
  onClose: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
    setPageCount(entry?.pages && entry.pages > 0 ? entry.pages : 0)
    setError(null)
  }, [entry])

  useEffect(() => {
    if (!entry) return
    let cancelled = false
    const source = pdfDocumentSource(entry)
    const canvas = canvasRef.current

    ;(async () => {
      setLoading(true)
      setError(null)
      let pdf: Awaited<ReturnType<PdfjsLib["getDocument"]>["promise"]> | null = null
      try {
        const pdfjs = await loadPdfjs()
        pdf = await pdfjs.getDocument({
          url: source.url,
          httpHeaders: source.httpHeaders,
          disableAutoFetch: true,
          disableStream: !source.url.startsWith("blob:"),
        }).promise
        if (cancelled) return
        setPageCount(pdf.numPages)
        const safePage = Math.min(Math.max(page, 1), pdf.numPages)
        const pdfPage = await pdf.getPage(safePage)
        const base = pdfPage.getViewport({ scale: 1 })
        const maxWidth = Math.min(900, Math.max(280, window.innerWidth - 80))
        const scale = Math.min(1.6, maxWidth / Math.max(base.width, 1))
        const viewport = pdfPage.getViewport({ scale })
        let target = canvasRef.current ?? canvas
        for (let attempt = 0; !target && attempt < 12; attempt += 1) {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
          target = canvasRef.current
        }
        if (!target) throw new Error("canvas")
        target.width = Math.ceil(viewport.width)
        target.height = Math.ceil(viewport.height)
        const ctx = target.getContext("2d")
        if (!ctx) throw new Error("canvas")
        await pdfPage.render({ canvasContext: ctx, viewport }).promise
      } catch {
        if (!cancelled) setError("تعذر عرض الملف")
      } finally {
        await pdf?.destroy?.()
        if (!cancelled) setLoading(false)
        if (source.revoke) URL.revokeObjectURL(source.url)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [entry, page])

  return (
    <Dialog open={entry != null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-4xl w-[min(96vw,56rem)] max-h-[90vh] overflow-hidden p-4 sm:p-5">
        <DialogHeader>
          <DialogTitle className="truncate pe-8 text-base">{entry?.file.name ?? "معاينة الملف"}</DialogTitle>
          <DialogDescription>
            {pageCount > 0 ? `صفحة ${page} من ${pageCount}` : "معاينة ملف PDF"}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            السابقة
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || pageCount === 0 || page >= pageCount}
            onClick={() => setPage((current) => current + 1)}
          >
            التالية
          </Button>
        </div>
        <div className="relative min-h-[240px] max-h-[70vh] overflow-auto rounded-md border bg-slate-100 flex items-start justify-center p-3">
          {loading && (
            <div className="absolute top-3 left-3 rounded-full bg-white/90 p-1.5 shadow">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {error ? (
            <p className="self-center text-sm text-red-600">{error}</p>
          ) : null}
          <canvas
            ref={canvasRef}
            className={cn("max-w-full bg-white shadow-sm", error && "hidden")}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function isPdfFile(file: File): boolean {
  const name = file.name.toLowerCase()
  if (!name.endsWith(".pdf")) return false
  const type = (file.type || "").toLowerCase()
  return type === "" || type === "application/pdf" || type === "application/x-pdf"
}

function findPriceInRange(rows: { from?: string; to?: string; price?: string }[], qty: number) {
  const numQty = Number(qty)
  for (const row of rows) {
    const from = parseFloat(String(row.from ?? 0)) || 0
    const to = parseFloat(String(row.to ?? 999999)) || 999999
    if (numQty >= from && numQty <= to) return parseFloat(String(row.price ?? 0)) || 0
  }
  return 0
}

function sheetsForEntry(entry: View2FileEntry): number {
  if (entry.pages == null) return 0
  const gross = entry.pages * Math.max(0, entry.quantity)
  return entry.faces === "2" ? Math.round(gross / 2) : gross
}

const SUMMARY_HIDDEN_LABELS = new Set([
  "machine_id",
  "printer_group_id",
  "product_id",
  "part_index",
  "pipeline_stage",
  "is_assembly",
  "stock_material_id",
  "stock_size_id",
  "stock_quantity",
  "stock_source",
  "stock_base_quantity",
  "stock_base_parts",
  "stock_base_copies",
  "الملف",
])
const SUMMARY_LABEL_ALIASES: Record<string, string> = {
  الكمية: "عدد النسخ",
  "أوجه الطباعة (نص)": "أوجه الطباعة",
  خامة: "خامة - وزن",
  مقاس: "المقاس",
  "ألوان الطباعة": "الألوان",
  "عدد الورق": "كمية الورق الفعلي",
}
const SUMMARY_LABEL_ORDER = [
  "عدد الصفحات",
  "عدد النسخ",
  "خامة - وزن",
  "المقاس",
  "الألوان",
  "أوجه الطباعة",
  "كمية الورق الفعلي",
  "عدد ورق النسخة الواحدة",
  "النوع",
  "نوع التجليد",
  "نوع التغليف",
  "مقاس التغليف",
  "الأوجه",
  "ماكينة الطباعة",
  "ماكينة السلوفان",
  "ماكينة التجليد",
  "ماكينة التغليف",
  "الماكينة",
]

function isHiddenSummaryLabel(label: string): boolean {
  const base = label.trim().replace(/[:：]\s*$/, "")
  if (SUMMARY_HIDDEN_LABELS.has(base)) return true
  if (/_id$/i.test(base)) return true
  if (/^is_[a-z0-9_]+$/i.test(base)) return true
  return false
}

function summaryLinesForPart(
  part: { label?: string; descriptionLines?: Array<{ label: string; value: string }> },
  hidePrices?: boolean
): Array<{ label: string; value: string }> {
  const raw = (part.descriptionLines ?? []).filter((line) => {
    const value = String(line.value ?? "").trim()
    if (!value) return false
    if (isHiddenSummaryLabel(line.label)) return false
    if (hidePrices && /سعر|كلكة/.test(line.label)) return false
    return true
  })
  const hasFacesText = raw.some((line) => line.label === "أوجه الطباعة (نص)")
  const hasSlovanFacesText = raw.some((line) => line.label === "الأوجه")
  const hasCopies = raw.some((line) => line.label === "عدد النسخ")
  const hasPaperQty = raw.some(
    (line) => line.label === "كمية الورق الفعلي" || line.label === "عدد الورق"
  )
  const mapped = raw
    .filter((line) => !(hasFacesText && line.label === "أوجه الطباعة"))
    .filter((line) => !(hasSlovanFacesText && line.label === "أوجه السلوفان"))
    .filter((line) => !(hasCopies && line.label === "الكمية"))
    .filter((line) => !(hasPaperQty && line.label === "الكمية الفعلية"))
    .map((line) => ({
      label: SUMMARY_LABEL_ALIASES[line.label] ?? line.label,
      value: String(line.value).trim(),
    }))
  const seen = new Set<string>()
  const unique = mapped.filter((line) => {
    const key = `${line.label}::${line.value}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return unique.sort((a, b) => {
    const ai = SUMMARY_LABEL_ORDER.indexOf(a.label)
    const bi = SUMMARY_LABEL_ORDER.indexOf(b.label)
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
  })
}

function isWideSummaryLabel(label: string): boolean {
  return /خامة|مقاس|ماكينة|النوع|تجليد|تغليف|تسعير|كمية الورق|سعر/.test(label)
}

/** Queued HP DFE job — submitted automatically after the work order saves successfully. */
export type PendingDfePrintJob = {
  file: File
  copies: number
  faces: PdfFaces
  colors: string
  machineId: number
  submitMode: MachinePrintSubmitMode
  /** PDF page count — used for estimated Indigo clicks (pages × copies) */
  pages?: number | null
  /** Local staging token — file was copied on this PC and must not be uploaded again. */
  stagingToken?: string
}

export type WorkOrderView2Props = {
  clientId: number
  externalCatalog?: NewInvoicePrintFormExternalCatalog
  orderItemsSummary?: { id: number; sections: PreProductionSection[]; itemTotal: number }[]
  onDeleteOrderItem?: (id: number) => void
  onPreProductionChange?: (sections: PreProductionSection[], meta?: PreProductionChangeMeta) => void
  priceListOverrides?: Record<string, string> | null
  hidePrices?: boolean
  onPdfFilesChange?: (files: File[]) => void
  /** إجمالي كمية الورق من الملفات (صفحات × كمية، مع نصف الصفحات لوجهين) */
  onPageCountChange?: (pageCount: number | null) => void
  /** Fired when files are committed via «اضافة البنود» — parent auto-sends after WO save */
  onPendingPrintJobs?: (jobs: PendingDfePrintJob[]) => void
}

export function WorkOrderView2({
  clientId,
  externalCatalog,
  orderItemsSummary,
  onDeleteOrderItem,
  onPreProductionChange,
  priceListOverrides,
  hidePrices = false,
  onPdfFilesChange,
  onPageCountChange,
  onPendingPrintJobs,
}: WorkOrderView2Props) {
  const {
    materialPricing,
    productMaterialsFull,
    productSizesFull,
    sizes: sizeOptions,
    materials: materialOptions,
    slovanPricing,
    bindingPricing,
    bindingTypes,
    coverSizePricing,
    coverMaterials,
    loading: optionsLoading,
  } = useWorkOrderFormOptions(true, priceListOverrides ?? undefined)

  const [detailTab, setDetailTab] = useState<"manual" | "files">("files")
  const [machinesSectionOpen, setMachinesSectionOpen] = useState(false)
  const [entries, setEntries] = useState<View2FileEntry[]>([])
  const [generalSpecs, setGeneralSpecs] = useState<View2GeneralSpecs>(EMPTY_GENERAL_SPECS)
  const [sizeError, setSizeError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, View2FieldErrors>>({})
  const [uploadZoneError, setUploadZoneError] = useState<string | null>(null)
  const [machines, setMachines] = useState<Machine[]>([])
  const [machinesLoading, setMachinesLoading] = useState(true)
  const [printMachineId, setPrintMachineId] = useState("")
  const [slovanMachineId, setSlovanMachineId] = useState("")
  const [bindingMachineId, setBindingMachineId] = useState("")
  const [packagingMachineId, setPackagingMachineId] = useState("")
  const [sharedFieldErrors, setSharedFieldErrors] = useState<
    Partial<Record<SharedMachineField, string>>
  >({})
  /** Always queue (Active) — auto-submitted after work-order save */
  const printSubmitMode: MachinePrintSubmitMode = "queue"
  const fileInputRef = useRef<HTMLInputElement>(null)
  const onPdfFilesChangeRef = useRef(onPdfFilesChange)
  const onPageCountChangeRef = useRef(onPageCountChange)
  onPdfFilesChangeRef.current = onPdfFilesChange
  onPageCountChangeRef.current = onPageCountChange
  const folderInputRef = useRef<HTMLInputElement>(null)
  const [previewEntry, setPreviewEntry] = useState<View2FileEntry | null>(null)
  const filesZoneRef = useRef<HTMLDivElement>(null)
  const machinesBarRef = useRef<HTMLDivElement>(null)
  const entryCardRefs = useRef<Map<string, HTMLLIElement>>(new Map())
  const fieldNodeRefs = useRef<Map<string, HTMLElement>>(new Map())

  const setEntryCardRef = useCallback((id: string, node: HTMLLIElement | null) => {
    if (node) entryCardRefs.current.set(id, node)
    else entryCardRefs.current.delete(id)
  }, [])

  const setFieldNodeRef = useCallback((entryId: string, field: View2FieldKey, node: HTMLElement | null) => {
    const key = `${entryId}:${field}`
    if (node) fieldNodeRefs.current.set(key, node)
    else fieldNodeRefs.current.delete(key)
  }, [])

  const scrollToErrorTarget = useCallback((el: HTMLElement | null | undefined) => {
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    try {
      el.focus({ preventScroll: true })
    } catch {
      /* ignore non-focusable */
    }
  }, [])

  const setFolderInputNode = useCallback((node: HTMLInputElement | null) => {
    folderInputRef.current = node
    if (!node) return
    node.setAttribute("webkitdirectory", "")
    node.setAttribute("directory", "")
  }, [])

  useEffect(() => {
    onPdfFilesChangeRef.current?.(entries.map((e) => e.file))
    if (entries.length === 0 || entries.some((entry) => entry.pages == null)) {
      onPageCountChangeRef.current?.(null)
      return
    }
    // Total paper sheets (ورق) across files — respects duplex faces + quantity.
    const sheets = entries.reduce((sum, entry) => sum + sheetsForEntry(entry), 0)
    onPageCountChangeRef.current?.(sheets > 0 ? sheets : null)
  }, [entries])

  useEffect(() => {
    let cancelled = false
    setMachinesLoading(true)
    machineApi
      .getAll()
      .then((res) => {
        if (cancelled) return
        const list = res.success && Array.isArray(res.data)
          ? res.data.filter((m) => m.is_active !== false)
          : []
        setMachines(list)
        const printDefault =
          list.find((m) => (m.step_type ?? "").trim() === "طباعة") ?? list[0]
        const slovanDefault =
          list.find((m) => (m.step_type ?? "").trim() === "سلوفان") ?? printDefault
        setPrintMachineId((prev) => prev || (printDefault ? String(printDefault.id) : ""))
        setSlovanMachineId((prev) => prev || (slovanDefault ? String(slovanDefault.id) : ""))
      })
      .catch(() => {
        if (!cancelled) setMachines([])
      })
      .finally(() => {
        if (!cancelled) setMachinesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Re-bind خامة when the materials catalog arrives after upload (koshi + 80g → ورق كوشيه 80).
  useEffect(() => {
    const catalog = productMaterialsFull ?? []
    if (catalog.length === 0) return
    setEntries((prev) => {
      let changed = false
      const next = prev.map((entry) => {
        if (!entry.fromFilename) return entry
        if (entry.materialId && entry.materialId !== "0") return entry
        const hint = parseWorkOrderPdfFilename(entry.file.name, catalog)
        if (!hint.materialId) return entry
        changed = true
        const print = filenamePrintSettingsForMaterial(hint, catalog.find((m) => String(m.id) === hint.materialId))
        const faces = hint.faces != null && entry.faces === hint.faces ? (print.faces ?? entry.faces) : entry.faces
        const colors = hint.colors != null && entry.colors === hint.colors ? (print.colors ?? entry.colors) : entry.colors
        return {
          ...entry,
          materialId: hint.materialId,
          faces,
          colors,
          filenameHint: print.hint ?? entry.filenameHint,
        }
      })
      return changed ? next : prev
    })
  }, [productMaterialsFull])

  const machineOptions = useMemo(
    () =>
      machines.map((m) => ({
        value: String(m.id),
        label: `${m.name}${m.step_type ? ` — ${m.step_type}` : ""}${
          m.print_connection_enabled ? " · DFE" : ""
        }`,
      })),
    [machines]
  )

  const machineById = useMemo(() => {
    const map = new Map<string, Machine>()
    for (const m of machines) map.set(String(m.id), m)
    return map
  }, [machines])

  const anySlovanEnabled = useMemo(
    () => entries.some((e) => e.slovanEnabled) || generalSpecs.slovanEnabled,
    [entries, generalSpecs.slovanEnabled]
  )
  const anyBindingEnabled = useMemo(
    () => entries.some((e) => e.bindingEnabled) || generalSpecs.bindingEnabled,
    [entries, generalSpecs.bindingEnabled]
  )
  const anyPackagingEnabled = useMemo(
    () => entries.some((e) => e.packagingEnabled) || generalSpecs.packagingEnabled,
    [entries, generalSpecs.packagingEnabled]
  )

  const materialOptionsList = useMemo(() => {
    const none = { value: "0", label: "— اختر الخامة —" }
    const mapMat = (m: { id: number; name: string; weight_grams?: number | null }) => ({
      value: String(m.id),
      label: `${m.name} - ${m.weight_grams != null ? m.weight_grams + " جرام" : "—"}`,
    })
    const fromFull = (productMaterialsFull ?? []).map(mapMat)
    const fromHook =
      fromFull.length === 0 && materialOptions.length > 0
        ? materialOptions.map((o: { value: string; label: string }) => ({
            value: o.value,
            label: o.label,
          }))
        : []
    const all = fromFull.length > 0 ? fromFull : fromHook
    return [none, ...all]
  }, [productMaterialsFull, materialOptions])

  const sizeOptionsList = useMemo(() => {
    const mapSz = (s: { id: number; name: string }) => ({ value: String(s.id), label: s.name })
    const fromFull = productSizesFull.map(mapSz)
    const fromHook =
      fromFull.length === 0 && sizeOptions.length > 0
        ? sizeOptions.map((o: { value: string; label: string }) => ({
            value: o.value,
            label: o.label,
          }))
        : []
    return fromFull.length > 0 ? fromFull : fromHook
  }, [productSizesFull, sizeOptions])

  const slovanOptionsList = useMemo(() => {
    const none = { value: "0", label: "— اختر نوع السلوفان —" }
    const seen = new Set<string>()
    const fromPricing = (slovanPricing ?? [])
      .filter((row) => {
        const key = `${row.typeId}${SLOVAN_SEP}${row.sizeId}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((row) => ({
        value: `${row.typeId}${SLOVAN_SEP}${row.sizeId}`,
        label: `${row.typeLabel ?? row.typeId} - ${row.sizeLabel ?? row.sizeId}`,
      }))
      .filter((o) => !o.label.includes("البشر") && !o.label.includes("القص"))
    return [none, ...fromPricing]
  }, [slovanPricing])

  const bindingOptionsList = useMemo(() => {
    const none = { value: "0", label: "— اختر نوع التجليد —" }
    const fromRecord = (bindingPricing as BindingPricingItem[]).map((row) => {
      const typeLabel =
        row.typeLabel ?? bindingTypes.find((o) => o.value === row.typeId)?.label ?? row.typeId
      const sizeLabel = row.sizeLabel ?? row.sizeId ?? ""
      return { value: String(row.id), label: `${typeLabel} - ${sizeLabel}` }
    })
    return [none, ...fromRecord]
  }, [bindingPricing, bindingTypes])

  const packagingCoverOptionsList = useMemo(() => {
    const none = { value: "0", label: "— اختر نوع التغليف —" }
    const opts = (coverMaterials ?? []).filter((o) => o.value && o.value !== "0")
    return [none, ...opts]
  }, [coverMaterials])

  const packagingSizeOptionsList = useMemo(() => {
    const none = { value: "", label: "— اختر مقاس التغليف —" }
    const seen = new Set<string>()
    const opts = ((coverSizePricing ?? []) as CoverSizePricingItem[])
      .filter((r) => {
        const key = String(r.sizeId ?? "")
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((r) => ({ value: String(r.sizeId), label: String(r.sizeLabel ?? r.sizeId) }))
    return [none, ...opts]
  }, [coverSizePricing])

  const materialById = useMemo(() => {
    const map = new Map<string, ProductMaterialFullItem>()
    for (const m of productMaterialsFull ?? []) map.set(String(m.id), m)
    return map
  }, [productMaterialsFull])

  const colorOptionsFor = useCallback(
    (materialId: string) => {
      if (!materialId || materialId === "0") return []
      const mat = materialById.get(materialId)
      const colors = mat?.colors
      if (!colors || typeof colors !== "object" || Object.keys(colors).length === 0) {
        return PRINT_COLORS_BY_MATERIAL
      }
      return PRINT_COLORS_BY_MATERIAL.filter((c) => (colors as Record<string, boolean>)[c.value])
    },
    [materialById]
  )

  const faceOptionsFor = useCallback(
    (materialId: string) => {
      if (!materialId || materialId === "0") return PRINT_FACES
      const mat = materialById.get(materialId)
      if (mat == null) return PRINT_FACES
      if (mat.double_face) return PRINT_FACES
      return PRINT_FACES.filter((p) => p.value === "1")
    },
    [materialById]
  )

  const generalFaceOptions = useMemo(
    () => faceOptionsFor(generalSpecs.materialId),
    [faceOptionsFor, generalSpecs.materialId]
  )

  const generalColorOptions = useMemo(
    () => colorOptionsFor(generalSpecs.materialId),
    [colorOptionsFor, generalSpecs.materialId]
  )

  const priceForEntry = useCallback(
    (entry: View2FileEntry) => {
      const sheets = sheetsForEntry(entry)
      let printTotal = 0
      let printUnit = 0
      let materialLabel = "—"
      let sizeLabel = "—"
      let colorLabel = "—"

      if (entry.materialId && entry.materialId !== "0" && entry.sizeId && sheets > 0) {
        const mat = materialById.get(entry.materialId)
        materialLabel = mat
          ? `${mat.name}${mat.weight_grams != null ? ` - ${mat.weight_grams} جرام` : ""}`
          : materialOptionsList.find((o) => o.value === entry.materialId)?.label ?? entry.materialId
        sizeLabel =
          productSizesFull.find((s) => String(s.id) === entry.sizeId)?.name ??
          sizeOptionsList.find((o) => o.value === entry.sizeId)?.label ??
          entry.sizeId
        const sizeName = sizeLabel.replace(/\s*\([^)]*\)\s*$/, "").trim() || entry.sizeId
        const pricingRow = (materialPricing ?? []).find(
          (p) =>
            String(p.product_material_id) === entry.materialId &&
            (p.size === entry.sizeId ||
              p.sizeLabel === entry.sizeId ||
              p.size === sizeName ||
              p.sizeLabel === sizeName)
        )
        printUnit = pricingRow ? parseFloat(String(pricingRow.price)) || 0 : 0
        printTotal = printUnit * sheets
        colorLabel =
          colorOptionsFor(entry.materialId).find((c) => c.value === entry.colors)?.label ??
          entry.colors ??
          "—"
      }

      let slovanTotal = 0
      let slovanUnit = 0
      let slovanLabel = "—"
      if (entry.slovanEnabled && entry.slovanValue && entry.slovanValue !== "0" && entry.quantity > 0) {
        const idx = entry.slovanValue.indexOf(SLOVAN_SEP)
        const typeId = idx >= 0 ? entry.slovanValue.slice(0, idx) : entry.slovanValue
        const sizeId = idx >= 0 ? entry.slovanValue.slice(idx + SLOVAN_SEP.length) : ""
        const rows = (slovanPricing as SlovanPricingItem[]).filter(
          (p) => p.typeId === typeId && (p.sizeId === sizeId || p.sizeLabel === sizeId)
        )
        const row = rows[0]
        slovanLabel = row
          ? `${row.typeLabel ?? typeId} - ${row.sizeLabel ?? sizeId}`
          : entry.slovanValue
        slovanUnit = rows.length ? findPriceInRange(rows, entry.quantity) : 0
        const oneFace = slovanUnit * entry.quantity
        slovanTotal = entry.slovanFaces === "2" ? oneFace * 2 : oneFace
      }

      let bindingTotal = 0
      let bindingUnit = 0
      let bindingLabel = "—"
      if (entry.bindingEnabled && entry.bindingValue && entry.bindingValue !== "0" && entry.quantity > 0) {
        const rows = (bindingPricing as BindingPricingItem[]).filter(
          (p) => String(p.id) === String(entry.bindingValue)
        )
        const row = rows[0]
        bindingLabel = row
          ? `${row.typeLabel ?? row.typeId} - ${row.sizeLabel ?? row.sizeId}`
          : bindingOptionsList.find((o) => o.value === entry.bindingValue)?.label ?? entry.bindingValue
        bindingUnit = rows.length ? findPriceInRange(rows, entry.quantity) : 0
        bindingTotal = bindingUnit * entry.quantity
      }

      let packagingTotal = 0
      let packagingUnit = 0
      let packagingLabel = "—"
      if (
        entry.packagingEnabled &&
        entry.packagingCoverTypeId &&
        entry.packagingCoverTypeId !== "0" &&
        entry.packagingSizeId &&
        entry.quantity > 0
      ) {
        const coverLabel =
          packagingCoverOptionsList.find((o) => o.value === entry.packagingCoverTypeId)?.label ??
          entry.packagingCoverTypeId
        const sizeOpt =
          packagingSizeOptionsList.find((o) => o.value === entry.packagingSizeId)?.label ??
          entry.packagingSizeId
        packagingLabel = `${coverLabel} - ${sizeOpt}`
        const rows = ((coverSizePricing ?? []) as CoverSizePricingItem[]).filter(
          (r) => String(r.sizeId) === String(entry.packagingSizeId)
        )
        packagingUnit = rows.length ? findPriceInRange(rows, entry.quantity) : 0
        packagingTotal = packagingUnit * entry.quantity
      }

      return {
        sheets,
        printUnit,
        printTotal,
        slovanUnit,
        slovanTotal,
        bindingUnit,
        bindingTotal,
        packagingUnit,
        packagingTotal,
        lineTotal: printTotal + slovanTotal + bindingTotal + packagingTotal,
        materialLabel,
        sizeLabel,
        colorLabel,
        slovanLabel,
        bindingLabel,
        packagingLabel,
      }
    },
    [
      materialById,
      materialOptionsList,
      productSizesFull,
      sizeOptionsList,
      materialPricing,
      colorOptionsFor,
      slovanPricing,
      bindingPricing,
      bindingOptionsList,
      coverSizePricing,
      packagingCoverOptionsList,
      packagingSizeOptionsList,
    ]
  )

  const pricedLines = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        price: priceForEntry(entry),
      })),
    [entries, priceForEntry]
  )

  const filesSum = useMemo(
    () => pricedLines.reduce((sum, row) => sum + row.price.lineTotal, 0),
    [pricedLines]
  )

  const clearFieldError = (id: string, field: View2FieldKey) => {
    setFieldErrors((prev) => {
      const current = prev[id]
      if (!current?.[field]) return prev
      const nextEntry = { ...current }
      delete nextEntry[field]
      const next = { ...prev }
      if (Object.keys(nextEntry).length === 0) delete next[id]
      else next[id] = nextEntry
      return next
    })
  }

  const updateEntry = (id: string, patch: Partial<View2FileEntry>) => {
    const clearedFields = Object.keys(patch) as (keyof View2FileEntry)[]
    for (const key of clearedFields) {
      if (
        key === "quantity" ||
        key === "materialId" ||
        key === "sizeId" ||
        key === "colors" ||
        key === "slovanValue" ||
        key === "bindingValue" ||
        key === "packagingCoverTypeId" ||
        key === "packagingSizeId"
      ) {
        clearFieldError(id, key as View2FieldKey)
      }
      if (key === "slovanEnabled" && patch.slovanEnabled === false) {
        clearFieldError(id, "slovanValue")
      }
      if (key === "bindingEnabled" && patch.bindingEnabled === false) {
        clearFieldError(id, "bindingValue")
      }
      if (key === "packagingEnabled" && patch.packagingEnabled === false) {
        clearFieldError(id, "packagingCoverTypeId")
        clearFieldError(id, "packagingSizeId")
      }
      if (key === "materialId") {
        clearFieldError(id, "sizeId")
        clearFieldError(id, "colors")
      }
    }
    setUploadZoneError(null)

    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== id) return entry
        const next = { ...entry, ...patch }
        if (patch.materialId != null && patch.materialId !== entry.materialId) {
          const colors = colorOptionsFor(patch.materialId)
          const faces = faceOptionsFor(patch.materialId)
          const filenameHint = entry.fromFilename
            ? parseWorkOrderPdfFilename(entry.file.name, productMaterialsFull ?? [])
            : null
          const previousPrint = filenameHint
            ? filenamePrintSettingsForMaterial(filenameHint, materialById.get(entry.materialId))
            : null
          const nextPrint = filenameHint
            ? filenamePrintSettingsForMaterial(filenameHint, materialById.get(patch.materialId))
            : null
          let desiredColors = entry.colors
          if (filenameHint?.colors && previousPrint && filenameHint.colors !== previousPrint.colors
              && entry.colors === previousPrint.colors) {
            desiredColors = filenameHint.colors
          }
          next.colors =
            filenameHint?.colors != null && colors.some((c) => c.value === desiredColors)
              ? desiredColors
              : (colors[0]?.value ?? "1")
          if (filenameHint?.faces === "2" && previousPrint?.faces === "1" && entry.faces === "1"
              && nextPrint?.faces === "2") {
            next.faces = "2"
          }
          if (!faces.some((f) => f.value === next.faces)) next.faces = "1"
          if (nextPrint) next.filenameHint = nextPrint.hint ?? entry.filenameHint
          next.sizeId = ""
        }
        if (patch.slovanEnabled === false) {
          next.slovanValue = "0"
          next.slovanFaces = "1"
        }
        if (patch.bindingEnabled === false) {
          next.bindingValue = "0"
        }
        if (patch.packagingEnabled === false) {
          next.packagingCoverTypeId = "0"
          next.packagingSizeId = ""
        }
        return next
      })
    )
  }

  const updateGeneralSpecs = (patch: Partial<View2GeneralSpecs>) => {
    setGeneralSpecs((prev) => {
      const next = { ...prev, ...patch }
      if (patch.materialId != null && patch.materialId !== prev.materialId) {
        const colors = colorOptionsFor(patch.materialId)
        const faces = faceOptionsFor(patch.materialId)
        next.colors = colors[0]?.value ?? "1"
        if (!faces.some((f) => f.value === next.faces)) next.faces = "1"
        next.sizeId = ""
      }
      if (patch.slovanEnabled === false) {
        next.slovanValue = "0"
        next.slovanFaces = "1"
      }
      if (patch.bindingEnabled === false) {
        next.bindingValue = "0"
      }
      if (patch.packagingEnabled === false) {
        next.packagingCoverTypeId = "0"
        next.packagingSizeId = ""
      }
      return next
    })
  }

  const applyGeneralSpecsToAll = () => {
    if (entries.length === 0) {
      setUploadZoneError("ارفع ملفات أولاً ثم طبّق المواصفات العامة")
      return
    }
    const specs = generalSpecs
    const facesOpts = faceOptionsFor(specs.materialId)
    const colorOpts = colorOptionsFor(specs.materialId)
    const faces: PdfFaces = facesOpts.some((f) => f.value === specs.faces) ? specs.faces : "1"
    const colors =
      colorOpts.length === 0
        ? specs.colors || "1"
        : colorOpts.some((c) => c.value === specs.colors)
          ? specs.colors
          : (colorOpts[0]?.value ?? "1")

    setUploadZoneError(null)
    setFieldErrors((prev) => {
      const next = { ...prev }
      for (const entry of entries) {
        const current = next[entry.id]
        if (!current) continue
        const cleaned = { ...current }
        delete cleaned.materialId
        delete cleaned.sizeId
        delete cleaned.colors
        delete cleaned.slovanValue
        delete cleaned.bindingValue
        delete cleaned.packagingCoverTypeId
        delete cleaned.packagingSizeId
        if (Object.keys(cleaned).length === 0) delete next[entry.id]
        else next[entry.id] = cleaned
      }
      return next
    })

    setEntries((prev) =>
      prev.map((entry) => ({
        ...entry,
        // quantity intentionally untouched
        faces,
        materialId: specs.materialId,
        sizeId: specs.sizeId,
        colors,
        slovanEnabled: specs.slovanEnabled,
        slovanValue: specs.slovanEnabled ? specs.slovanValue : "0",
        slovanFaces: specs.slovanEnabled ? specs.slovanFaces : "1",
        bindingEnabled: specs.bindingEnabled,
        bindingValue: specs.bindingEnabled ? specs.bindingValue : "0",
        packagingEnabled: specs.packagingEnabled,
        packagingCoverTypeId: specs.packagingEnabled ? specs.packagingCoverTypeId : "0",
        packagingSizeId: specs.packagingEnabled ? specs.packagingSizeId : "",
      }))
    )
  }

  const validateFileEntries = useCallback((): {
    ok: boolean
    errors: Record<string, View2FieldErrors>
    shared: Partial<Record<SharedMachineField, string>>
    firstEntryId: string | null
    firstField: View2FieldKey | null
    sharedFirst: SharedMachineField | null
    message: string | null
  } => {
    if (entries.length === 0) {
      return {
        ok: false,
        errors: {},
        shared: {},
        firstEntryId: null,
        firstField: null,
        sharedFirst: null,
        message: "ارفع ملفاً واحداً على الأقل قبل الإضافة",
      }
    }
    if (entries.some((e) => e.pages == null)) {
      return {
        ok: false,
        errors: {},
        shared: {},
        firstEntryId: entries.find((e) => e.pages == null)?.id ?? null,
        firstField: null,
        sharedFirst: null,
        message: "انتظر حتى تنتهي قراءة صفحات الملفات",
      }
    }

    const errors: Record<string, View2FieldErrors> = {}
    const shared: Partial<Record<SharedMachineField, string>> = {}
    let firstEntryId: string | null = null
    let firstField: View2FieldKey | null = null
    let sharedFirst: SharedMachineField | null = null

    const markShared = (field: SharedMachineField, message: string) => {
      shared[field] = message
      if (!sharedFirst) sharedFirst = field
    }

    const mark = (entryId: string, field: View2FieldKey, message: string) => {
      if (!errors[entryId]) errors[entryId] = {}
      errors[entryId][field] = message
      if (!firstEntryId) {
        firstEntryId = entryId
        firstField = field
      }
    }

    if (!printMachineId) {
      markShared("printMachineId", "اختر ماكينة الطباعة — مطلوبة للتتبع")
    }
    if (entries.some((e) => e.slovanEnabled) && !slovanMachineId) {
      markShared("slovanMachineId", "اختر ماكينة السلوفان — مطلوبة للتتبع")
    }
    if (entries.some((e) => e.bindingEnabled) && !bindingMachineId) {
      markShared("bindingMachineId", "اختر ماكينة التجليد — مطلوبة للتتبع")
    }
    if (entries.some((e) => e.packagingEnabled) && !packagingMachineId) {
      markShared("packagingMachineId", "اختر ماكينة التغليف — مطلوبة للتتبع")
    }

    for (const entry of entries) {
      if (!entry.quantity || entry.quantity < 1) {
        mark(entry.id, "quantity", "أدخل كمية صحيحة")
      }
      if (!entry.materialId || entry.materialId === "0") {
        mark(entry.id, "materialId", "اختر خامة الطباعة")
      }
      if (!entry.sizeId) {
        mark(entry.id, "sizeId", "اختر المقاس")
      }
      const colorOpts = colorOptionsFor(entry.materialId)
      if (entry.materialId && entry.materialId !== "0" && colorOpts.length > 0 && !entry.colors) {
        mark(entry.id, "colors", "اختر الألوان")
      }
      if (entry.slovanEnabled && (!entry.slovanValue || entry.slovanValue === "0")) {
        mark(entry.id, "slovanValue", "اختر نوع السلوفان")
      }
      if (entry.bindingEnabled && (!entry.bindingValue || entry.bindingValue === "0")) {
        mark(entry.id, "bindingValue", "اختر نوع التجليد")
      }
      if (entry.packagingEnabled) {
        if (!entry.packagingCoverTypeId || entry.packagingCoverTypeId === "0") {
          mark(entry.id, "packagingCoverTypeId", "اختر نوع التغليف")
        }
        if (!entry.packagingSizeId) {
          mark(entry.id, "packagingSizeId", "اختر مقاس التغليف")
        }
      }
    }

    if (Object.keys(shared).length > 0 || Object.keys(errors).length > 0) {
      return {
        ok: false,
        errors,
        shared,
        firstEntryId,
        firstField,
        sharedFirst,
        message: "أكمل الحقول المطلوبة المظللة بالأحمر (بما فيها الماكينات)",
      }
    }

    return {
      ok: true,
      errors: {},
      shared: {},
      firstEntryId: null,
      firstField: null,
      sharedFirst: null,
      message: null,
    }
  }, [entries, colorOptionsFor, printMachineId, slovanMachineId, bindingMachineId, packagingMachineId])

  const removeEntry = (id: string) => {
    setPreviewEntry((current) => (current?.id === id ? null : current))
    setFieldErrors((prev) => {
      if (!prev[id]) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
    setEntries((prev) => prev.filter((e) => e.id !== id))
  }

  const openPreview = (entry: View2FileEntry) => {
    setPreviewEntry(entry)
  }

  const addPdfFiles = async (list: FileList | File[]) => {
    const incoming = Array.from(list)
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (folderInputRef.current) folderInputRef.current.value = ""
    if (incoming.length === 0) return

    const pdfs = incoming.filter(isPdfFile)
    if (pdfs.length === 0) {
      setSizeError("يُقبل ملفات PDF فقط")
      setLoadError(null)
      return
    }

    const existingBytes = entries.reduce((sum, e) => sum + (e.fileSize || e.file.size), 0)
    const nextBytes = pdfs.reduce((sum, f) => sum + f.size, 0)
    if (pdfs.some((f) => f.size > MAX_PDF_FILE_BYTES)) {
      setSizeError("ملف أكبر من 2 جيجابايت")
      return
    }
    if (existingBytes + nextBytes > MAX_PDF_TOTAL_BYTES) {
      setSizeError("إجمالي الملفات أكبر من 2 جيجابايت")
      return
    }

    setSizeError(null)
    setLoadError(null)
    setUploadZoneError(null)
    setFieldErrors({})
    const catalog = productMaterialsFull ?? []
    const stubs: View2FileEntry[] = pdfs.map((file) => {
      const hint = parseWorkOrderPdfFilename(file.name, catalog)
      const print = filenamePrintSettingsForMaterial(hint, catalog.find((m) => String(m.id) === hint.materialId))
      // Size tokens (e.g. 40.30) and trailing junk after koshi are skipped.
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        fileSize: file.size,
        pages: null,
        quantity: hint.quantity ?? 1,
        faces: (print.faces ?? "1") as PdfFaces,
        thumbUrl: null,
        materialId: hint.materialId ?? "0",
        sizeId: "",
        colors: print.colors ?? "1",
        slovanEnabled: false,
        slovanValue: "0",
        slovanFaces: "1" as PdfFaces,
        bindingEnabled: false,
        bindingValue: "0",
        packagingEnabled: false,
        packagingCoverTypeId: "0",
        packagingSizeId: "",
        fromFilename: hint.hasHints,
        filenameHint: print.hint,
      }
    })
    setEntries((prev) => [...prev, ...stubs])

    await Promise.all(
      stubs.map(async (stub) => {
        try {
          const { pages, thumbUrl } = await inspectPdf(stub.file, (nextPages) => {
            setEntries((prev) =>
              prev.map((e) => (e.id === stub.id ? { ...e, pages: nextPages } : e))
            )
          })
          setEntries((prev) =>
            prev.map((e) => (e.id === stub.id ? { ...e, pages, thumbUrl } : e))
          )
        } catch {
          setLoadError("تعذر قراءة بعض الملفات")
          setEntries((prev) =>
            prev.map((e) => (e.id === stub.id ? { ...e, pages: 0 } : e))
          )
        }
      })
    )
  }

  const addStagedPdfFiles = async (files: StagedPdfFile[]) => {
    if (files.length === 0) return
    const existingBytes = entries.reduce((sum, e) => sum + (e.fileSize || e.file.size), 0)
    const nextBytes = files.reduce((sum, f) => sum + f.size, 0)
    if (files.some((f) => f.size > MAX_PDF_FILE_BYTES)) {
      setSizeError("ملف أكبر من 2 جيجابايت")
      return
    }
    if (existingBytes + nextBytes > MAX_PDF_TOTAL_BYTES) {
      setSizeError("إجمالي الملفات أكبر من 2 جيجابايت")
      return
    }

    setSizeError(null)
    setLoadError(null)
    setUploadZoneError(null)
    setFieldErrors({})
    const catalog = productMaterialsFull ?? []
    const stubs: View2FileEntry[] = files.map((staged) => {
      const hint = parseWorkOrderPdfFilename(staged.name, catalog)
      const print = filenamePrintSettingsForMaterial(hint, catalog.find((m) => String(m.id) === hint.materialId))
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file: new File([], staged.name, { type: "application/pdf" }),
        fileSize: staged.size,
        stagingToken: staged.token,
        pages: null,
        quantity: hint.quantity ?? 1,
        faces: (print.faces ?? "1") as PdfFaces,
        thumbUrl: null,
        materialId: hint.materialId ?? "0",
        sizeId: "",
        colors: print.colors ?? "1",
        slovanEnabled: false,
        slovanValue: "0",
        slovanFaces: "1" as PdfFaces,
        bindingEnabled: false,
        bindingValue: "0",
        packagingEnabled: false,
        packagingCoverTypeId: "0",
        packagingSizeId: "",
        fromFilename: hint.hasHints,
        filenameHint: print.hint,
      }
    })
    setEntries((prev) => [...prev, ...stubs])

    await Promise.all(
      stubs.map(async (stub) => {
        try {
          const { pages, thumbUrl } = await inspectPdfSource(
            { url: stagedPdfUrl(stub.stagingToken || ""), httpHeaders: stagedPdfHeaders() },
            (nextPages) => {
              setEntries((prev) =>
                prev.map((e) => (e.id === stub.id ? { ...e, pages: nextPages } : e))
              )
            }
          )
          setEntries((prev) =>
            prev.map((e) => (e.id === stub.id ? { ...e, pages, thumbUrl } : e))
          )
        } catch {
          setLoadError("تعذر قراءة بعض الملفات")
          setEntries((prev) =>
            prev.map((e) => (e.id === stub.id ? { ...e, pages: 0 } : e))
          )
        }
      })
    )
  }

  useEffect(() => watchLocalPdfAgent(), [])

  const choosePdfFiles = async (folder: boolean) => {
    setUploadZoneError(null)
    try {
      if (shouldUseBrowserPdfPicker()) {
        if (folder) folderInputRef.current?.click()
        else fileInputRef.current?.click()
        return
      }
      const picked = await pickLocalPdfs(folder)
      if (picked === "fallback") {
        if (navigator.userActivation && !navigator.userActivation.isActive) {
          setUploadZoneError("اضغط على زر الرفع مرة أخرى لاختيار الملفات")
          return
        }
        if (folder) folderInputRef.current?.click()
        else fileInputRef.current?.click()
        return
      }
      if (picked === "cancelled") return
      await addStagedPdfFiles(picked)
    } catch (error) {
      setSizeError(error instanceof Error ? error.message : "تعذر تجهيز ملفات PDF")
    }
  }

  const buildFilesSections = (): {
    sections: PreProductionSection[]
    machineBySectionIndex: Record<number, number>
  } | null => {
    if (entries.length === 0) return null
    if (entries.some((e) => e.pages == null)) return null
    const incomplete = entries.find(
      (e) =>
        !e.materialId ||
        e.materialId === "0" ||
        !e.sizeId ||
        (e.slovanEnabled && (!e.slovanValue || e.slovanValue === "0")) ||
        (e.bindingEnabled && (!e.bindingValue || e.bindingValue === "0")) ||
        (e.packagingEnabled &&
          (!e.packagingCoverTypeId ||
            e.packagingCoverTypeId === "0" ||
            !e.packagingSizeId))
    )
    if (incomplete) return null
    if (!printMachineId) return null
    if (entries.some((e) => e.slovanEnabled) && !slovanMachineId) return null
    if (entries.some((e) => e.bindingEnabled) && !bindingMachineId) return null
    if (entries.some((e) => e.packagingEnabled) && !packagingMachineId) return null

    const printMachine = machineById.get(printMachineId)
    const slovanMachine = machineById.get(slovanMachineId)
    const bindingMachine = machineById.get(bindingMachineId)
    const packagingMachine = machineById.get(packagingMachineId)

    const printParts = pricedLines.map(({ entry, price }) => {
      const lines: { label: string; value: string }[] = [
        { label: "الملف", value: entry.file.name },
        { label: "عدد الصفحات", value: String(entry.pages ?? 0) },
        { label: "الكمية", value: String(entry.quantity) },
        { label: "أوجه الطباعة", value: entry.faces === "2" ? "وجهين" : "وجه واحد" },
        { label: "كمية الورق الفعلي", value: String(price.sheets) },
        { label: "خامة - وزن", value: price.materialLabel },
        { label: "المقاس", value: price.sizeLabel },
        { label: "الألوان", value: price.colorLabel },
        { label: "سعر الورقة (الخامة)", value: `${price.printUnit.toFixed(2)} ج.م` },
        { label: "ماكينة الطباعة", value: printMachine?.name ?? printMachineId },
        { label: "machine_id", value: printMachineId },
        { label: "stock_material_id", value: String(entry.materialId) },
        { label: "stock_size_id", value: String(entry.sizeId) },
        { label: "stock_quantity", value: String(price.sheets) },
        { label: "stock_source", value: "company" },
      ]
      if (printMachine?.printer_group_id != null) {
        lines.push({ label: "printer_group_id", value: String(printMachine.printer_group_id) })
      }
      return {
        label: entry.file.name,
        descriptionLines: lines,
        quantity: Math.max(1, entry.quantity),
        unitPrice: entry.quantity > 0 ? price.printTotal / entry.quantity : price.printTotal,
        total: price.printTotal,
      }
    })

    const slovanParts = pricedLines
      .filter(({ entry, price }) => entry.slovanEnabled && price.slovanTotal > 0)
      .map(({ entry, price }) => {
        const lines: { label: string; value: string }[] = [
          { label: "الملف", value: entry.file.name },
          { label: "النوع", value: price.slovanLabel },
          { label: "الأوجه", value: entry.slovanFaces === "2" ? "وجهين" : "وجه واحد" },
          { label: "عدد النسخ", value: String(entry.quantity) },
          {
            label: "سعر السلوفان (حسب الكمية)",
            value: `${price.slovanUnit.toFixed(2)} ج.م/نسخ`,
          },
          { label: "ماكينة السلوفان", value: slovanMachine?.name ?? slovanMachineId },
          { label: "machine_id", value: slovanMachineId },
        ]
        if (slovanMachine?.printer_group_id != null) {
          lines.push({ label: "printer_group_id", value: String(slovanMachine.printer_group_id) })
        }
        return {
          label: `سلوفان — ${entry.file.name}`,
          descriptionLines: lines,
          quantity: entry.quantity,
          unitPrice: entry.quantity > 0 ? price.slovanTotal / entry.quantity : price.slovanTotal,
          total: price.slovanTotal,
        }
      })

    const bindingParts = pricedLines
      .filter(({ entry, price }) => entry.bindingEnabled && price.bindingTotal > 0)
      .map(({ entry, price }) => {
        const lines: { label: string; value: string }[] = [
          { label: "الملف", value: entry.file.name },
          { label: "نوع التجليد", value: price.bindingLabel },
          { label: "عدد النسخ", value: String(entry.quantity) },
          {
            label: "سعر التجليد (حسب الكمية)",
            value: `${price.bindingUnit.toFixed(2)} ج.م/نسخ`,
          },
          { label: "ماكينة التجليد", value: bindingMachine?.name ?? bindingMachineId },
          { label: "machine_id", value: bindingMachineId },
        ]
        if (bindingMachine?.printer_group_id != null) {
          lines.push({ label: "printer_group_id", value: String(bindingMachine.printer_group_id) })
        }
        return {
          label: `تجليد — ${entry.file.name}`,
          descriptionLines: lines,
          quantity: entry.quantity,
          unitPrice: entry.quantity > 0 ? price.bindingTotal / entry.quantity : price.bindingTotal,
          total: price.bindingTotal,
        }
      })

    const packagingParts = pricedLines
      .filter(({ entry, price }) => entry.packagingEnabled && price.packagingTotal > 0)
      .map(({ entry, price }) => {
        const lines: { label: string; value: string }[] = [
          { label: "الملف", value: entry.file.name },
          { label: "نوع التغليف", value: price.packagingLabel },
          {
            label: "مقاس التغليف",
            value:
              packagingSizeOptionsList.find((o) => o.value === entry.packagingSizeId)?.label ??
              entry.packagingSizeId,
          },
          { label: "عدد النسخ", value: String(entry.quantity) },
          {
            label: "سعر التغليف (حسب الكمية)",
            value: `${price.packagingUnit.toFixed(2)} ج.م/نسخ`,
          },
          { label: "ماكينة التغليف", value: packagingMachine?.name ?? packagingMachineId },
          { label: "machine_id", value: packagingMachineId },
        ]
        if (packagingMachine?.printer_group_id != null) {
          lines.push({ label: "printer_group_id", value: String(packagingMachine.printer_group_id) })
        }
        return {
          label: `تغليف — ${entry.file.name}`,
          descriptionLines: lines,
          quantity: entry.quantity,
          unitPrice:
            entry.quantity > 0 ? price.packagingTotal / entry.quantity : price.packagingTotal,
          total: price.packagingTotal,
        }
      })

    const sections: PreProductionSection[] = []
    const machineBySectionIndex: Record<number, number> = {}
    if (printParts.length > 0) {
      machineBySectionIndex[sections.length] = Number(printMachineId)
      sections.push({ sectionTitle: "الطباعة", parts: printParts })
    }
    if (slovanParts.length > 0) {
      machineBySectionIndex[sections.length] = Number(slovanMachineId)
      sections.push({ sectionTitle: "السلوفان", parts: slovanParts })
    }
    if (bindingParts.length > 0) {
      machineBySectionIndex[sections.length] = Number(bindingMachineId)
      sections.push({ sectionTitle: "التجليد", parts: bindingParts })
    }
    if (packagingParts.length > 0) {
      machineBySectionIndex[sections.length] = Number(packagingMachineId)
      sections.push({ sectionTitle: "التغليف", parts: packagingParts })
    }
    return sections.length > 0 ? { sections, machineBySectionIndex } : null
  }

  const handleAddFiles = () => {
    setDetailTab("files")
    const validation = validateFileEntries()
    if (!validation.ok) {
      setFieldErrors(validation.errors)
      setSharedFieldErrors(validation.shared)
      setLoadError(validation.message)
      if (entries.length === 0) {
        setUploadZoneError(validation.message)
        requestAnimationFrame(() => scrollToErrorTarget(filesZoneRef.current))
      } else if (validation.sharedFirst) {
        setUploadZoneError(null)
        setMachinesSectionOpen(true)
        requestAnimationFrame(() => scrollToErrorTarget(machinesBarRef.current))
      } else if (validation.firstEntryId && validation.firstField) {
        setUploadZoneError(null)
        requestAnimationFrame(() => {
          const fieldEl = fieldNodeRefs.current.get(
            `${validation.firstEntryId}:${validation.firstField}`
          )
          scrollToErrorTarget(fieldEl ?? entryCardRefs.current.get(validation.firstEntryId!))
        })
      } else if (validation.firstEntryId) {
        setUploadZoneError(null)
        requestAnimationFrame(() =>
          scrollToErrorTarget(entryCardRefs.current.get(validation.firstEntryId!))
        )
      }
      return
    }

    const built = buildFilesSections()
    if (!built) {
      setLoadError(
        "أكمل الخامة والمقاس والماكينات (وسلوفان/تجليد/تغليف إن وُجدت) لكل ملف قبل الإضافة"
      )
      return
    }
    if (!hidePrices && filesSum <= 0) {
      setFieldErrors({})
      setSharedFieldErrors({})
      setLoadError("لا يوجد تسعير صالح للملفات — راجع الخامة/المقاس/السلوفان")
      const firstPricedFail = pricedLines.find(({ price }) => price.lineTotal <= 0)?.entry.id
      if (firstPricedFail) {
        requestAnimationFrame(() =>
          scrollToErrorTarget(entryCardRefs.current.get(firstPricedFail))
        )
      }
      return
    }
    setLoadError(null)
    setUploadZoneError(null)
    setFieldErrors({})
    setSharedFieldErrors({})
    onPreProductionChange?.(built.sections, {
      machineBySectionIndex: built.machineBySectionIndex,
    })

    const machineIdNum = Number(printMachineId)
    if (Number.isFinite(machineIdNum) && machineIdNum > 0) {
      const jobs: PendingDfePrintJob[] = entries.map((entry) => ({
        file: entry.file,
        stagingToken: entry.stagingToken,
        copies: Math.max(1, entry.quantity),
        faces: entry.faces,
        colors: entry.colors || "1",
        machineId: machineIdNum,
        submitMode: printSubmitMode || "queue",
        pages: entry.pages,
      }))
      onPendingPrintJobs?.(jobs)
    }

    setEntries([])
  }

  const committedSummaryTotal = useMemo(
    () => (orderItemsSummary ?? []).reduce((sum, item) => sum + (item.itemTotal || 0), 0),
    [orderItemsSummary]
  )

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.9fr)]">
      {/* ── Work order details ── */}
      <div className="border-2 border-border rounded-xl bg-white overflow-hidden min-w-0">
        <div className="px-5 py-3 border-b-2 border-border bg-muted">
          <h3 className="text-base font-bold text-foreground">تفاصيل أمر الشغل</h3>
          <p className="text-xs text-muted-foreground mt-0.5">اساسي — يدوي أو بالملفات</p>
        </div>

        <div className="p-4 sm:p-5">
          <Tabs value={detailTab} onValueChange={(v) => setDetailTab(v as "manual" | "files")} dir="rtl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <TabsList className="grid w-full sm:w-[280px] grid-cols-2 bg-muted rounded-xl p-1">
                <TabsTrigger
                  value="manual"
                  className="rounded-lg data-[state=active]:bg-[#4e2775] data-[state=active]:text-white"
                >
                  يدوي
                </TabsTrigger>
                <TabsTrigger
                  value="files"
                  className="rounded-lg data-[state=active]:bg-[#4e2775] data-[state=active]:text-white"
                >
                  ملفات
                </TabsTrigger>
              </TabsList>

              {detailTab === "files" && (
                <div
                  ref={filesZoneRef}
                  className={cn(
                    "flex flex-wrap gap-2 rounded-xl p-1 transition-shadow",
                    uploadZoneError && "ring-2 ring-red-400 bg-red-50/70"
                  )}
                >
                  <Button
                    type="button"
                    variant="outline"
                    className={cn("gap-2", uploadZoneError && "border-red-500 text-red-700")}
                    onClick={() => {
                      void choosePdfFiles(false)
                    }}
                  >
                    <Upload className="h-4 w-4" />
                    رفع ملفات
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn("gap-2", uploadZoneError && "border-red-500 text-red-700")}
                    onClick={() => {
                      void choosePdfFiles(true)
                    }}
                  >
                    <FolderOpen className="h-4 w-4" />
                    رفع مجلد
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => void addPdfFiles(e.target.files ?? [])}
                  />
                  <input
                    ref={setFolderInputNode}
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => void addPdfFiles(e.target.files ?? [])}
                  />
                </div>
              )}
            </div>

            <TabsContent value="manual" className="mt-0 space-y-3">
              <p className="text-xs text-muted-foreground">
                إدخال مواصفات الطباعة يدوياً بدون رفع ملفات — نفس النموذج الحالي.
              </p>
              <NewInvoicePrintForm
                variant="print-paper"
                clientId={clientId}
                externalCatalog={externalCatalog}
                orderItemsSummary={orderItemsSummary}
                onDeleteOrderItem={onDeleteOrderItem}
                onPreProductionChange={onPreProductionChange}
                priceListOverrides={priceListOverrides}
                hidePrices={hidePrices}
                hideSummary
                hidePdfUpload
              />
            </TabsContent>

            <TabsContent value="files" className="mt-0 space-y-4">
              <p className="text-xs text-muted-foreground">
                مواصفات عامة ثم «تطبيق على الكل» (بدون الكميات)، أو تعديل كل ملف على حدة. وجهين يحسب نصف الورق في
                «صفحات × كمية». يجب اختيار الماكينات حتى يظهر الأمر في تتبع الماكينات.
              </p>
              <p className="text-xs text-muted-foreground">
                من اسم الملف يُقترح تلقائياً: الكمية (<span className="font-mono" dir="ltr">43c</span>) والوزن (
                <span className="font-mono" dir="ltr">130g</span>) والخامة (<span className="font-mono" dir="ltr">koshi</span>
                ) وعدد الأوجه (<span className="font-mono" dir="ltr">1s</span> وجه واحد، <span className="font-mono" dir="ltr">2s</span> وجهين)
                وعدد الألوان (<span className="font-mono" dir="ltr">3L</span> = 3 ألوان). المقاس مثل <span className="font-mono" dir="ltr">40.30</span> يُتخطى — راجع كل الحقول قبل الإضافة.
              </p>

              <div
                ref={machinesBarRef}
                className={cn(
                  "rounded-xl border overflow-hidden",
                  sharedFieldErrors.printMachineId ||
                    sharedFieldErrors.slovanMachineId ||
                    sharedFieldErrors.bindingMachineId ||
                    sharedFieldErrors.packagingMachineId
                    ? "border-red-400 bg-red-50/50 ring-2 ring-red-300/50"
                    : "border-border bg-muted/30"
                )}
              >
                <button
                  type="button"
                  onClick={() => setMachinesSectionOpen((open) => !open)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-right hover:bg-muted/50 transition-colors"
                  aria-expanded={machinesSectionOpen}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">الماكينات</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {printMachineId
                        ? machines.find((m) => String(m.id) === String(printMachineId))?.name || "تم اختيار ماكينة الطباعة"
                        : "اختيار ماكينات الطباعة والتشطيب"}
                    </p>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted-foreground shrink-0 transition-transform",
                      machinesSectionOpen && "rotate-180"
                    )}
                  />
                </button>
                {machinesSectionOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 pt-0">
                <div className="space-y-1">
                  <Label
                    className={cn(
                      "text-[11px]",
                      sharedFieldErrors.printMachineId
                        ? "text-red-600 font-semibold"
                        : "text-muted-foreground"
                    )}
                  >
                    ماكينة الطباعة (للتتبع)
                  </Label>
                  <SearchableSelect
                    options={[{ value: "", label: "— اختر الماكينة —" }, ...machineOptions]}
                    value={printMachineId}
                    onValueChange={(v) => {
                      setPrintMachineId(v)
                      setSharedFieldErrors((prev) => {
                        if (!prev.printMachineId) return prev
                        const next = { ...prev }
                        delete next.printMachineId
                        return next
                      })
                    }}
                    disabled={machinesLoading}
                    placeholder={machinesLoading ? "جاري التحميل..." : "— اختر الماكينة —"}
                    searchPlaceholder="بحث عن ماكينة..."
                    className={cn(sharedFieldErrors.printMachineId && FIELD_ERROR_CLASS)}
                  />
                  {sharedFieldErrors.printMachineId && (
                    <p className="text-[10px] text-red-600">{sharedFieldErrors.printMachineId}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label
                    className={cn(
                      "text-[11px]",
                      sharedFieldErrors.slovanMachineId
                        ? "text-red-600 font-semibold"
                        : "text-muted-foreground"
                    )}
                  >
                    ماكينة السلوفان {anySlovanEnabled ? "(مطلوبة)" : "(عند تفعيل سلوفان)"}
                  </Label>
                  <SearchableSelect
                    options={[{ value: "", label: "— اختر الماكينة —" }, ...machineOptions]}
                    value={slovanMachineId}
                    onValueChange={(v) => {
                      setSlovanMachineId(v)
                      setSharedFieldErrors((prev) => {
                        if (!prev.slovanMachineId) return prev
                        const next = { ...prev }
                        delete next.slovanMachineId
                        return next
                      })
                    }}
                    disabled={machinesLoading || !anySlovanEnabled}
                    placeholder={
                      !anySlovanEnabled
                        ? "فعّل سلوفان على ملف أولاً"
                        : machinesLoading
                          ? "جاري التحميل..."
                          : "— اختر الماكينة —"
                    }
                    searchPlaceholder="بحث عن ماكينة..."
                    className={cn(sharedFieldErrors.slovanMachineId && FIELD_ERROR_CLASS)}
                  />
                  {sharedFieldErrors.slovanMachineId && (
                    <p className="text-[10px] text-red-600">{sharedFieldErrors.slovanMachineId}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label
                    className={cn(
                      "text-[11px]",
                      sharedFieldErrors.bindingMachineId
                        ? "text-red-600 font-semibold"
                        : "text-muted-foreground"
                    )}
                  >
                    ماكينة التجليد {anyBindingEnabled ? "(مطلوبة)" : "(عند تفعيل التجليد)"}
                  </Label>
                  <SearchableSelect
                    options={[{ value: "", label: "— اختر الماكينة —" }, ...machineOptions]}
                    value={bindingMachineId}
                    onValueChange={(v) => {
                      setBindingMachineId(v)
                      setSharedFieldErrors((prev) => {
                        if (!prev.bindingMachineId) return prev
                        const next = { ...prev }
                        delete next.bindingMachineId
                        return next
                      })
                    }}
                    disabled={machinesLoading || !anyBindingEnabled}
                    placeholder={
                      !anyBindingEnabled
                        ? "فعّل التجليد على ملف أولاً"
                        : machinesLoading
                          ? "جاري التحميل..."
                          : "— اختر الماكينة —"
                    }
                    searchPlaceholder="بحث عن ماكينة..."
                    className={cn(sharedFieldErrors.bindingMachineId && FIELD_ERROR_CLASS)}
                  />
                  {sharedFieldErrors.bindingMachineId && (
                    <p className="text-[10px] text-red-600">{sharedFieldErrors.bindingMachineId}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label
                    className={cn(
                      "text-[11px]",
                      sharedFieldErrors.packagingMachineId
                        ? "text-red-600 font-semibold"
                        : "text-muted-foreground"
                    )}
                  >
                    ماكينة التغليف {anyPackagingEnabled ? "(مطلوبة)" : "(عند تفعيل التغليف)"}
                  </Label>
                  <SearchableSelect
                    options={[{ value: "", label: "— اختر الماكينة —" }, ...machineOptions]}
                    value={packagingMachineId}
                    onValueChange={(v) => {
                      setPackagingMachineId(v)
                      setSharedFieldErrors((prev) => {
                        if (!prev.packagingMachineId) return prev
                        const next = { ...prev }
                        delete next.packagingMachineId
                        return next
                      })
                    }}
                    disabled={machinesLoading || !anyPackagingEnabled}
                    placeholder={
                      !anyPackagingEnabled
                        ? "فعّل التغليف على ملف أولاً"
                        : machinesLoading
                          ? "جاري التحميل..."
                          : "— اختر الماكينة —"
                    }
                    searchPlaceholder="بحث عن ماكينة..."
                    className={cn(sharedFieldErrors.packagingMachineId && FIELD_ERROR_CLASS)}
                  />
                  {sharedFieldErrors.packagingMachineId && (
                    <p className="text-[10px] text-red-600">{sharedFieldErrors.packagingMachineId}</p>
                  )}
                </div>
                </div>
                )}
              </div>

              {/* General specs → apply to all files (except quantity) */}
              <div className="rounded-xl border border-[#4e2775]/30 bg-[rgba(78,39,117,0.04)] p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">مواصفات عامة</p>
                    <p className="text-[11px] text-muted-foreground">
                      عبّئ مرة واحدة ثم «تطبيق على الكل» — لا يغيّر كميات الملفات
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5 bg-[#4e2775] hover:bg-[#3d1e5c] text-white"
                    onClick={applyGeneralSpecsToAll}
                    disabled={entries.length === 0 || optionsLoading}
                  >
                    <CheckCheck className="h-4 w-4" />
                    تطبيق على الكل
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">خامة الطباعة</Label>
                    <SearchableSelect
                      options={materialOptionsList}
                      value={generalSpecs.materialId}
                      onValueChange={(v) => updateGeneralSpecs({ materialId: v })}
                      disabled={optionsLoading}
                      placeholder="— اختر الخامة —"
                      searchPlaceholder="بحث..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">المقاس</Label>
                    <SearchableSelect
                      options={[{ value: "", label: "— اختر المقاس —" }, ...sizeOptionsList]}
                      value={generalSpecs.sizeId}
                      onValueChange={(v) => updateGeneralSpecs({ sizeId: v })}
                      disabled={optionsLoading || generalSpecs.materialId === "0"}
                      placeholder="— اختر المقاس —"
                      searchPlaceholder="بحث..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">الألوان</Label>
                    <SearchableSelect
                      options={generalColorOptions}
                      value={generalSpecs.colors}
                      onValueChange={(v) => updateGeneralSpecs({ colors: v })}
                      disabled={
                        optionsLoading ||
                        generalSpecs.materialId === "0" ||
                        generalColorOptions.length === 0
                      }
                      placeholder="— اختر —"
                      searchPlaceholder="بحث..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">عدد الأوجه (للطابعة)</Label>
                    <SearchableSelect
                      options={generalFaceOptions.length > 0 ? generalFaceOptions : PRINT_FACES}
                      value={generalSpecs.faces}
                      onValueChange={(v) => updateGeneralSpecs({ faces: v as PdfFaces })}
                      disabled={optionsLoading || generalSpecs.materialId === "0"}
                      placeholder="وجه واحد"
                      searchPlaceholder="بحث..."
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 space-y-2">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={generalSpecs.slovanEnabled}
                        onCheckedChange={(v) =>
                          updateGeneralSpecs({
                            slovanEnabled: !!v,
                            slovanValue: v ? generalSpecs.slovanValue : "0",
                          })
                        }
                      />
                      سلوفان
                    </label>
                    {generalSpecs.slovanEnabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">نوع السلوفان</Label>
                          <SearchableSelect
                            options={slovanOptionsList}
                            value={generalSpecs.slovanValue}
                            onValueChange={(v) => updateGeneralSpecs({ slovanValue: v })}
                            disabled={optionsLoading}
                            placeholder="— اختر نوع السلوفان —"
                            searchPlaceholder="بحث..."
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">أوجه السلوفان</Label>
                          <SearchableSelect
                            options={PRINT_FACES}
                            value={generalSpecs.slovanFaces}
                            onValueChange={(v) =>
                              updateGeneralSpecs({ slovanFaces: v as PdfFaces })
                            }
                            placeholder="وجه واحد"
                            searchPlaceholder="بحث..."
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 space-y-2">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={generalSpecs.bindingEnabled}
                        onCheckedChange={(v) =>
                          updateGeneralSpecs({
                            bindingEnabled: !!v,
                            bindingValue: v ? generalSpecs.bindingValue : "0",
                          })
                        }
                      />
                      التجليد
                    </label>
                    {generalSpecs.bindingEnabled && (
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">نوع التجليد</Label>
                        <SearchableSelect
                          options={bindingOptionsList}
                          value={generalSpecs.bindingValue}
                          onValueChange={(v) => updateGeneralSpecs({ bindingValue: v })}
                          disabled={optionsLoading}
                          placeholder="— اختر نوع التجليد —"
                          searchPlaceholder="بحث..."
                        />
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={generalSpecs.packagingEnabled}
                        onCheckedChange={(v) =>
                          updateGeneralSpecs({
                            packagingEnabled: !!v,
                            packagingCoverTypeId: v ? generalSpecs.packagingCoverTypeId : "0",
                            packagingSizeId: v ? generalSpecs.packagingSizeId : "",
                          })
                        }
                      />
                      التغليف
                    </label>
                    {generalSpecs.packagingEnabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">نوع التغليف</Label>
                          <SearchableSelect
                            options={packagingCoverOptionsList}
                            value={generalSpecs.packagingCoverTypeId}
                            onValueChange={(v) =>
                              updateGeneralSpecs({ packagingCoverTypeId: v })
                            }
                            disabled={optionsLoading}
                            placeholder="— اختر نوع التغليف —"
                            searchPlaceholder="بحث..."
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">مقاس التغليف</Label>
                          <SearchableSelect
                            options={packagingSizeOptionsList}
                            value={generalSpecs.packagingSizeId}
                            onValueChange={(v) => updateGeneralSpecs({ packagingSizeId: v })}
                            disabled={optionsLoading}
                            placeholder="— اختر المقاس —"
                            searchPlaceholder="بحث..."
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {sizeError && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  {sizeError}
                </p>
              )}
              {(loadError || uploadZoneError) && (
                <p className="text-xs text-red-600 flex items-center gap-1 font-medium">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  {loadError || uploadZoneError}
                </p>
              )}

              {entries.length === 0 ? (
                <div
                  className={cn(
                    "rounded-xl border border-dashed bg-muted/30 px-4 py-10 text-center text-sm",
                    uploadZoneError
                      ? "border-red-400 text-red-700 bg-red-50/50"
                      : "border-border text-muted-foreground"
                  )}
                >
                  لم يتم رفع ملفات بعد
                </div>
              ) : (
                <ul className="space-y-4">
                  {pricedLines.map(({ entry, price }) => {
                    const loading = entry.pages == null
                    const gross =
                      entry.pages == null ? null : entry.pages * Math.max(0, entry.quantity)
                    const pageTotal =
                      gross == null ? null : entry.faces === "2" ? Math.round(gross / 2) : gross
                    const facesOpts = faceOptionsFor(entry.materialId)
                    const colorOpts = colorOptionsFor(entry.materialId)
                    const errs = fieldErrors[entry.id] ?? {}
                    const cardHasError = Object.keys(errs).length > 0

                    return (
                      <li
                        key={entry.id}
                        ref={(node) => setEntryCardRef(entry.id, node)}
                        className={cn(
                          "rounded-xl border bg-white overflow-hidden shadow-sm transition-shadow",
                          cardHasError
                            ? "border-red-400 ring-2 ring-red-300/60 shadow-red-100"
                            : "border-border"
                        )}
                      >
                        <div className="flex flex-col sm:flex-row gap-0">
                          {/* Screenshot / preview */}
                          <button
                            type="button"
                            className="sm:w-36 shrink-0 bg-slate-100 border-b sm:border-b-0 sm:border-l border-border flex items-center justify-center min-h-[140px]"
                            onClick={() => openPreview(entry)}
                            title="عرض"
                          >
                            {loading && !entry.thumbUrl ? (
                              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            ) : entry.thumbUrl ? (
                              <img
                                src={entry.thumbUrl}
                                alt={entry.file.name}
                                className="max-h-44 w-full object-contain bg-white"
                              />
                            ) : (
                              <FileText className="h-10 w-10 text-muted-foreground" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0 p-3 space-y-3">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
                                title={entry.file.name}
                              >
                                {entry.file.name}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8 shrink-0"
                                onClick={() => openPreview(entry)}
                                title="عرض"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8 shrink-0 text-red-600"
                                onClick={() => removeEntry(entry.id)}
                                title="حذف"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                            {entry.fromFilename && entry.filenameHint && (
                              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-md px-2 py-1">
                                من اسم الملف: {entry.filenameHint} — راجع المقاس وباقي الحقول
                              </p>
                            )}

                            <div className="grid grid-cols-3 gap-2 items-end">
                              <div className="space-y-1 min-w-0">
                                <span className="block text-[11px] text-muted-foreground">عدد الصفحات</span>
                                <span className="block text-sm tabular-nums">
                                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : entry.pages}
                                </span>
                              </div>
                              <div
                                className="space-y-1 min-w-0"
                                ref={(node) => setFieldNodeRef(entry.id, "quantity", node)}
                              >
                                <span
                                  className={cn(
                                    "block text-[11px]",
                                    errs.quantity ? "text-red-600 font-semibold" : "text-muted-foreground"
                                  )}
                                >
                                  الكمية
                                </span>
                                <Input
                                  type="number"
                                  min={1}
                                  step={1}
                                  value={entry.quantity > 0 ? entry.quantity : ""}
                                  disabled={loading}
                                  aria-invalid={Boolean(errs.quantity)}
                                  onChange={(e) => {
                                    const n = parseInt(e.target.value, 10)
                                    if (!Number.isFinite(n) || n < 1) {
                                      updateEntry(entry.id, { quantity: 0 })
                                      return
                                    }
                                    updateEntry(entry.id, { quantity: n })
                                  }}
                                  onBlur={() => {
                                    if (entry.quantity < 1) updateEntry(entry.id, { quantity: 1 })
                                  }}
                                  className={cn("h-8", errs.quantity && FIELD_ERROR_CLASS)}
                                />
                                {errs.quantity && (
                                  <p className="text-[10px] text-red-600">{errs.quantity}</p>
                                )}
                              </div>
                              <div className="space-y-1 min-w-0">
                                <span className="block text-[11px] text-muted-foreground">
                                  صفحات × كمية
                                  {entry.faces === "2" ? " (وجهين)" : ""}
                                </span>
                                <span className="block text-sm tabular-nums font-medium">
                                  {pageTotal == null ? "—" : pageTotal}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                              <div
                                className="space-y-1"
                                ref={(node) => setFieldNodeRef(entry.id, "materialId", node)}
                              >
                                <Label
                                  className={cn(
                                    "text-[11px]",
                                    errs.materialId ? "text-red-600 font-semibold" : "text-muted-foreground"
                                  )}
                                >
                                  خامة الطباعة
                                </Label>
                                <SearchableSelect
                                  options={materialOptionsList}
                                  value={entry.materialId}
                                  onValueChange={(v) => updateEntry(entry.id, { materialId: v })}
                                  disabled={optionsLoading}
                                  placeholder="— اختر الخامة —"
                                  searchPlaceholder="بحث..."
                                  className={cn(errs.materialId && FIELD_ERROR_CLASS)}
                                />
                                {errs.materialId && (
                                  <p className="text-[10px] text-red-600">{errs.materialId}</p>
                                )}
                              </div>
                              <div
                                className="space-y-1"
                                ref={(node) => setFieldNodeRef(entry.id, "sizeId", node)}
                              >
                                <Label
                                  className={cn(
                                    "text-[11px]",
                                    errs.sizeId ? "text-red-600 font-semibold" : "text-muted-foreground"
                                  )}
                                >
                                  المقاس
                                </Label>
                                <SearchableSelect
                                  options={[{ value: "", label: "— اختر المقاس —" }, ...sizeOptionsList]}
                                  value={entry.sizeId}
                                  onValueChange={(v) => updateEntry(entry.id, { sizeId: v })}
                                  disabled={optionsLoading || entry.materialId === "0"}
                                  placeholder="— اختر المقاس —"
                                  searchPlaceholder="بحث..."
                                  className={cn(errs.sizeId && FIELD_ERROR_CLASS)}
                                />
                                {errs.sizeId && (
                                  <p className="text-[10px] text-red-600">{errs.sizeId}</p>
                                )}
                              </div>
                              <div
                                className="space-y-1"
                                ref={(node) => setFieldNodeRef(entry.id, "colors", node)}
                              >
                                <Label
                                  className={cn(
                                    "text-[11px]",
                                    errs.colors ? "text-red-600 font-semibold" : "text-muted-foreground"
                                  )}
                                >
                                  الألوان
                                </Label>
                                <SearchableSelect
                                  options={colorOpts}
                                  value={entry.colors}
                                  onValueChange={(v) => updateEntry(entry.id, { colors: v })}
                                  disabled={optionsLoading || entry.materialId === "0" || colorOpts.length === 0}
                                  placeholder="— اختر —"
                                  searchPlaceholder="بحث..."
                                  className={cn(errs.colors && FIELD_ERROR_CLASS)}
                                />
                                {errs.colors && (
                                  <p className="text-[10px] text-red-600">{errs.colors}</p>
                                )}
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] text-muted-foreground">
                                  عدد الأوجه (للطابعة)
                                </Label>
                                <SearchableSelect
                                  options={facesOpts.length > 0 ? facesOpts : PRINT_FACES}
                                  value={entry.faces}
                                  onValueChange={(v) =>
                                    updateEntry(entry.id, { faces: v as PdfFaces })
                                  }
                                  disabled={optionsLoading || entry.materialId === "0"}
                                  placeholder="وجه واحد"
                                  searchPlaceholder="بحث..."
                                />
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div
                                className={cn(
                                  "rounded-lg border p-3 space-y-2",
                                  errs.slovanValue
                                    ? "border-red-400 bg-red-50/70 ring-2 ring-red-300/50"
                                    : "border-amber-200 bg-amber-50/60"
                                )}
                              >
                                <label className="flex items-center gap-2 text-sm cursor-pointer">
                                  <Checkbox
                                    checked={entry.slovanEnabled}
                                    onCheckedChange={(v) =>
                                      updateEntry(entry.id, {
                                        slovanEnabled: !!v,
                                        slovanValue: v ? entry.slovanValue : "0",
                                      })
                                    }
                                  />
                                  سلوفان
                                </label>
                                {entry.slovanEnabled && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 animate-in fade-in">
                                    <div
                                      className="space-y-1"
                                      ref={(node) => setFieldNodeRef(entry.id, "slovanValue", node)}
                                    >
                                      <Label
                                        className={cn(
                                          "text-[11px]",
                                          errs.slovanValue
                                            ? "text-red-600 font-semibold"
                                            : "text-muted-foreground"
                                        )}
                                      >
                                        نوع السلوفان (حسب الكمية)
                                      </Label>
                                      <SearchableSelect
                                        options={slovanOptionsList}
                                        value={entry.slovanValue}
                                        onValueChange={(v) =>
                                          updateEntry(entry.id, { slovanValue: v })
                                        }
                                        disabled={optionsLoading}
                                        placeholder="— اختر نوع السلوفان —"
                                        searchPlaceholder="بحث..."
                                        className={cn(errs.slovanValue && FIELD_ERROR_CLASS)}
                                      />
                                      {errs.slovanValue && (
                                        <p className="text-[10px] text-red-600">{errs.slovanValue}</p>
                                      )}
                                    </div>
                                    <div className="space-y-1">
                                      <Label className="text-[11px] text-muted-foreground">
                                        أوجه السلوفان
                                      </Label>
                                      <SearchableSelect
                                        options={PRINT_FACES}
                                        value={entry.slovanFaces}
                                        onValueChange={(v) =>
                                          updateEntry(entry.id, { slovanFaces: v as PdfFaces })
                                        }
                                        placeholder="وجه واحد"
                                        searchPlaceholder="بحث..."
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div
                                className={cn(
                                  "rounded-lg border p-3 space-y-2",
                                  errs.bindingValue
                                    ? "border-red-400 bg-red-50/70 ring-2 ring-red-300/50"
                                    : "border-sky-200 bg-sky-50/60"
                                )}
                              >
                                <label className="flex items-center gap-2 text-sm cursor-pointer">
                                  <Checkbox
                                    checked={entry.bindingEnabled}
                                    onCheckedChange={(v) =>
                                      updateEntry(entry.id, {
                                        bindingEnabled: !!v,
                                        bindingValue: v ? entry.bindingValue : "0",
                                      })
                                    }
                                  />
                                  التجليد
                                </label>
                                {entry.bindingEnabled && (
                                  <div
                                    className="space-y-1 animate-in fade-in"
                                    ref={(node) => setFieldNodeRef(entry.id, "bindingValue", node)}
                                  >
                                    <Label
                                      className={cn(
                                        "text-[11px]",
                                        errs.bindingValue
                                          ? "text-red-600 font-semibold"
                                          : "text-muted-foreground"
                                      )}
                                    >
                                      نوع التجليد (حسب الكمية)
                                    </Label>
                                    <SearchableSelect
                                      options={bindingOptionsList}
                                      value={entry.bindingValue}
                                      onValueChange={(v) =>
                                        updateEntry(entry.id, { bindingValue: v })
                                      }
                                      disabled={optionsLoading}
                                      placeholder="— اختر نوع التجليد —"
                                      searchPlaceholder="بحث..."
                                      className={cn(errs.bindingValue && FIELD_ERROR_CLASS)}
                                    />
                                    {errs.bindingValue && (
                                      <p className="text-[10px] text-red-600">{errs.bindingValue}</p>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div
                                className={cn(
                                  "rounded-lg border p-3 space-y-2",
                                  errs.packagingCoverTypeId || errs.packagingSizeId
                                    ? "border-red-400 bg-red-50/70 ring-2 ring-red-300/50"
                                    : "border-emerald-200 bg-emerald-50/60"
                                )}
                              >
                                <label className="flex items-center gap-2 text-sm cursor-pointer">
                                  <Checkbox
                                    checked={entry.packagingEnabled}
                                    onCheckedChange={(v) =>
                                      updateEntry(entry.id, {
                                        packagingEnabled: !!v,
                                        packagingCoverTypeId: v
                                          ? entry.packagingCoverTypeId
                                          : "0",
                                        packagingSizeId: v ? entry.packagingSizeId : "",
                                      })
                                    }
                                  />
                                  التغليف
                                </label>
                                {entry.packagingEnabled && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 animate-in fade-in">
                                    <div
                                      className="space-y-1"
                                      ref={(node) =>
                                        setFieldNodeRef(entry.id, "packagingCoverTypeId", node)
                                      }
                                    >
                                      <Label
                                        className={cn(
                                          "text-[11px]",
                                          errs.packagingCoverTypeId
                                            ? "text-red-600 font-semibold"
                                            : "text-muted-foreground"
                                        )}
                                      >
                                        نوع التغليف
                                      </Label>
                                      <SearchableSelect
                                        options={packagingCoverOptionsList}
                                        value={entry.packagingCoverTypeId}
                                        onValueChange={(v) =>
                                          updateEntry(entry.id, { packagingCoverTypeId: v })
                                        }
                                        disabled={optionsLoading}
                                        placeholder="— اختر نوع التغليف —"
                                        searchPlaceholder="بحث..."
                                        className={cn(
                                          errs.packagingCoverTypeId && FIELD_ERROR_CLASS
                                        )}
                                      />
                                      {errs.packagingCoverTypeId && (
                                        <p className="text-[10px] text-red-600">
                                          {errs.packagingCoverTypeId}
                                        </p>
                                      )}
                                    </div>
                                    <div
                                      className="space-y-1"
                                      ref={(node) =>
                                        setFieldNodeRef(entry.id, "packagingSizeId", node)
                                      }
                                    >
                                      <Label
                                        className={cn(
                                          "text-[11px]",
                                          errs.packagingSizeId
                                            ? "text-red-600 font-semibold"
                                            : "text-muted-foreground"
                                        )}
                                      >
                                        مقاس التغليف
                                      </Label>
                                      <SearchableSelect
                                        options={packagingSizeOptionsList}
                                        value={entry.packagingSizeId}
                                        onValueChange={(v) =>
                                          updateEntry(entry.id, { packagingSizeId: v })
                                        }
                                        disabled={optionsLoading}
                                        placeholder="— اختر المقاس —"
                                        searchPlaceholder="بحث..."
                                        className={cn(errs.packagingSizeId && FIELD_ERROR_CLASS)}
                                      />
                                      {errs.packagingSizeId && (
                                        <p className="text-[10px] text-red-600">
                                          {errs.packagingSizeId}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {!hidePrices && (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-border pt-2">
                                <span className="text-muted-foreground">
                                  طباعة: {price.printTotal.toFixed(2)}
                                  {entry.slovanEnabled
                                    ? ` + سلوفان: ${price.slovanTotal.toFixed(2)}`
                                    : ""}
                                  {entry.bindingEnabled
                                    ? ` + تجليد: ${price.bindingTotal.toFixed(2)}`
                                    : ""}
                                  {entry.packagingEnabled
                                    ? ` + تغليف: ${price.packagingTotal.toFixed(2)}`
                                    : ""}
                                </span>
                                <span className="font-semibold tabular-nums text-foreground">
                                  {price.lineTotal.toFixed(2)} ج.م
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}

              {entries.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                  {!hidePrices && (
                    <p className="text-sm font-semibold tabular-nums">
                      مجموع الملفات: {filesSum.toFixed(2)} ج.م
                    </p>
                  )}
                  <Button
                    type="button"
                    className="gap-2 bg-[#4e2775] hover:bg-[#3d1e5c] text-white"
                    onClick={handleAddFiles}
                    disabled={entries.some((e) => e.pages == null)}
                  >
                    <Plus className="h-4 w-4" />
                    اضافة البنود
                  </Button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ── Summary ── */}
      <div className="border-2 border-emerald-500 rounded-xl bg-white h-fit max-h-[calc(100vh-7rem)] overflow-y-auto xl:sticky xl:top-4">
        <div className="px-5 py-3 border-b-2 border-emerald-500 bg-emerald-50">
          <h3 className="text-base font-bold text-foreground">الملخص</h3>
        </div>
        <div className="p-5 pb-24 space-y-4 min-h-[160px]">
          {detailTab === "files" && entries.length > 0 && !hidePrices && (
            <div className="rounded-lg bg-muted/50 px-3 py-2 space-y-1">
              <p className="text-xs text-muted-foreground">مجموع الملفات الحالية (قبل الإضافة)</p>
              <p className="text-lg font-bold tabular-nums text-foreground">{filesSum.toFixed(2)} ج.م</p>
              <ul className="mt-2 space-y-2 max-h-56 overflow-y-auto">
                {pricedLines.map(({ entry, price }) => (
                  <li key={entry.id} className="rounded-md bg-white/70 px-2 py-1.5 space-y-1">
                    <div className="flex justify-between gap-2 text-xs text-foreground">
                      <span className="truncate font-medium" title={entry.file.name}>
                        {entry.file.name}
                      </span>
                      <span className="tabular-nums shrink-0">{price.lineTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {entry.pages ?? "—"} صفحة
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {entry.quantity} نسخة
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {price.sheets} ورقة
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {price.colorLabel}
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground truncate max-w-full">
                        {price.materialLabel}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">البنود المضافة</p>
            {!orderItemsSummary || orderItemsSummary.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                لا توجد بنود مضافة بعد.
              </p>
            ) : (
              <ul className="space-y-3">
                {orderItemsSummary.map((item, itemIndex) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-border bg-muted/20 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/70 bg-white">
                      <p className="text-xs font-semibold text-foreground">بند {itemIndex + 1}</p>
                      <div className="flex items-center gap-1">
                        {!hidePrices && (
                          <span className="text-xs font-bold tabular-nums text-foreground">
                            {item.itemTotal.toFixed(2)} ج.م
                          </span>
                        )}
                        {onDeleteOrderItem && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-red-600"
                            onClick={() => onDeleteOrderItem(item.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="p-2.5 space-y-2">
                      {item.sections.map((sec, i) => (
                        <div key={i} className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#4e2775]">{sec.sectionTitle}</p>
                          {sec.parts.map((part, pi) => {
                            const lines = summaryLinesForPart(part, hidePrices)
                            return (
                              <div key={pi} className="rounded-lg border border-border/80 bg-white px-2.5 py-2 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-semibold text-foreground break-all">{part.label}</p>
                                  {!hidePrices && (
                                    <span className="text-[11px] font-semibold tabular-nums shrink-0">
                                      {Number(part.total || 0).toFixed(2)} ج.م
                                    </span>
                                  )}
                                </div>
                                {lines.length > 0 ? (
                                  <dl className="grid grid-cols-2 gap-1.5">
                                    {lines.map((line) => (
                                      <div
                                        key={`${line.label}-${line.value}`}
                                        className={cn(
                                          "rounded-md bg-[#f7f3fb] px-2 py-1 min-w-0",
                                          isWideSummaryLabel(line.label) && "col-span-2"
                                        )}
                                      >
                                        <dt className="text-[10px] text-muted-foreground">{line.label}</dt>
                                        <dd className="text-[11px] font-semibold text-foreground break-words">{line.value}</dd>
                                      </div>
                                    ))}
                                  </dl>
                                ) : (
                                  <p className="text-[11px] text-muted-foreground">
                                    الكمية: {part.quantity}
                                  </p>
                                )}
                                {part.notes ? (
                                  <p className="text-[11px] text-muted-foreground">ملاحظات: {part.notes}</p>
                                ) : null}
                              </div>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!hidePrices && (
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-sm font-medium text-muted-foreground">إجمالي البنود</span>
              <span className="text-base font-bold tabular-nums">
                {committedSummaryTotal.toFixed(2)} ج.م
              </span>
            </div>
          )}
        </div>
      </div>
      <PdfPreviewDialog entry={previewEntry} onClose={() => setPreviewEntry(null)} />
    </div>
  )
}
