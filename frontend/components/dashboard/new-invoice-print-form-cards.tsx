"use client"

import { materialInventoryApi } from "@/lib/material-inventory"

import { useState, useEffect, useMemo, useRef, useCallback, memo, type ReactNode } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { AlertTriangle, Eye, FolderOpen, Loader2, Plus, Trash2, Upload, X } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  formatWorkOrderPdfFilenameHint,
  parseWorkOrderPdfFilename,
} from "@/lib/parse-work-order-pdf-filename"
import { useWorkOrderFormOptions } from "@/hooks/use-work-order-form-options"
import {
  productMaterialApi,
  serviceGroupsApi,
  productApi,
  machineApi,
  type PrintingMaterialFull,
  type ServiceGroupItem,
  type Product,
  type ProductPartSerialized,
  type ProductPartStepsFlags,
  type Machine,
} from "@/lib/api"
import { Badge } from "@/components/ui/badge"

// Static options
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

/** Color options with ids matching خامات الطباعة (material.colors keys) for الطباعة سجل التسعير */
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

/** Max size of one PDF (matches the API limit). */
const MAX_PDF_FILE_BYTES = 2 * 1024 * 1024 * 1024
/** Max combined size of PDFs attached on this line. */
const MAX_PDF_TOTAL_BYTES = 2 * 1024 * 1024 * 1024

type PdfFaces = "1" | "2"

type WorkOrderPdfEntry = {
  id: string
  file: File
  /** null while the page count is still being read */
  pages: number | null
  quantity: number
  /** 1 = وجه واحد، 2 = وجهين */
  faces: PdfFaces
  /** Suggested from filename — employee must verify (size is never auto-filled). */
  fromFilename?: boolean
  filenameHint?: string | null
}

type PdfPaperSummary = {
  impressions: number
  sheets: number
  allDuplex: boolean
  anyDuplex: boolean
}

function summarizePdfPaper(entries: WorkOrderPdfEntry[]): PdfPaperSummary | null {
  if (entries.length === 0 || entries.some((entry) => entry.pages == null)) return null
  let impressions = 0
  let sheets = 0
  let duplexCount = 0
  for (const entry of entries) {
    const count = (entry.pages ?? 0) * Math.max(0, entry.quantity)
    impressions += count
    sheets += entry.faces === "2" ? Math.round(count / 2) : count
    if (entry.faces === "2") duplexCount += 1
  }
  return {
    impressions,
    sheets,
    allDuplex: duplexCount === entries.length,
    anyDuplex: duplexCount > 0,
  }
}

function paperQtyFromCounts(rawPaper: number, printFaces: string, pdfPaper: PdfPaperSummary | null): number {
  if (pdfPaper) return pdfPaper.sheets
  return printFaces === "2" && rawPaper > 0 ? Math.round(rawPaper / 2) : rawPaper
}

/** Duplex sheets are printed twice, so the click rate follows pages ÷ physical sheets. */
function clickMultiplier(printFaces: string, pdfPaper: PdfPaperSummary | null): number {
  if (pdfPaper && pdfPaper.sheets > 0) return pdfPaper.impressions / pdfPaper.sheets
  return printFaces === "2" ? 2 : 1
}

function facesLabel(printFaces: string, pdfPaper: PdfPaperSummary | null): string {
  if (pdfPaper) {
    if (pdfPaper.allDuplex) return "وجهين"
    if (pdfPaper.anyDuplex) return "وجه واحد ووجهين"
    return "وجه واحد"
  }
  return printFaces === "2" ? "وجهين" : "وجه واحد"
}

function formatClickPerSheet(amount: number, base: number, times: number): string {
  const amountText = `${amount.toFixed(2)} ج.م`
  if (times === 2) return `${amountText} (${base.toFixed(2)} × 2 وجهين)`
  if (times !== 1) return `${amountText} (حسب وجه كل ملف)`
  return amountText
}

function isPdfFile(file: File): boolean {
  const name = file.name.toLowerCase()
  if (!name.endsWith(".pdf")) return false
  const type = (file.type || "").toLowerCase()
  return type === "" || type === "application/pdf" || type === "application/x-pdf"
}

type PdfjsModule = {
  version: string
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (src: { data: Uint8Array }) => { promise: Promise<{ numPages: number; destroy: () => Promise<void> | void }> }
}

let pdfjsModulePromise: Promise<PdfjsModule> | null = null

async function loadPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsModulePromise) {
    // Load the real ESM build. Webpack's bundle of this file throws
    // "Object.defineProperty called on non-object" and then every PDF fails.
    pdfjsModulePromise = import(
      /* webpackIgnore: true */
      "/pdfjs/pdf.mjs"
    ).then((loaded) => {
      const mod = loaded as PdfjsModule & { default?: PdfjsModule }
      const pdfjsLib = typeof mod.getDocument === "function" ? mod : mod.default
      if (!pdfjsLib?.getDocument || !pdfjsLib.GlobalWorkerOptions) {
        throw new Error("pdfjs module did not load")
      }
      pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"
      return pdfjsLib
    }).catch((error: unknown) => {
      pdfjsModulePromise = null
      throw error
    })
  }
  return pdfjsModulePromise
}

async function countPdfPages(file: File): Promise<number> {
  const pdfjsLib = await loadPdfjs()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjsLib.getDocument({ data }).promise
  try {
    return pdf.numPages
  } finally {
    await pdf.destroy?.()
  }
}

/** Block non-numeric key presses for number-only inputs */
const blockNonNumeric = (e: React.KeyboardEvent<HTMLInputElement>) => {
  // Allow: Backspace, Delete, Tab, Escape, Enter, arrows, Home, End, decimal point, minus
  const allowed = [
    "Backspace", "Delete", "Tab", "Escape", "Enter",
    "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
    "Home", "End", ".", ",",
  ]
  // Allow Ctrl/Cmd combos (copy/paste/select-all)
  if (e.ctrlKey || e.metaKey) return
  if (allowed.includes(e.key)) return
  // Block if not a digit
  if (!/^\d$/.test(e.key)) e.preventDefault()
}

const MANUAL_ORDER_STEP_KEYS = ["طباعة", "سلوفان"] as const
type ManualOrderStepKey = (typeof MANUAL_ORDER_STEP_KEYS)[number]

function appendOptionalMachineLines(
  lines: { label: string; value: string }[],
  humanLabel: string,
  machineId: number | null,
  allMachines: Machine[]
): void {
  if (machineId == null) return
  const m = allMachines.find((x) => x.id === machineId)
  if (m) {
    lines.push({ label: humanLabel, value: m.name })
  }
  lines.push({ label: "machine_id", value: String(machineId) })
}

const MANUAL_STEP_SECTION_TITLES: Record<ManualOrderStepKey, string> = {
  طباعة: "الطباعة",
  سلوفان: "السلوفان",
}

// ─── Dynamic product mode (selector + columns from product.parts / assembly) ─

type FinishStepKey = "slofan" | "rega" | "tajleed" | "qas_taarish" | "bashr" | "raqabet_jawda"

/** First active machine per `step_type` (array order wins). */
function buildMachineByStepTypeMap(machines: Machine[]): Record<string, Machine> {
  const map: Record<string, Machine> = {}
  for (const m of machines) {
    if (m.is_active === false) continue
    const raw = m.step_type
    if (raw == null || String(raw).trim() === "") continue
    const st = String(raw).trim()
    if (!map[st]) map[st] = m
  }
  if (map["تعليف"] && !map["تغليف"]) map["تغليف"] = map["تعليف"]
  if (map["تغليف"] && !map["تعليف"]) map["تعليف"] = map["تغليف"]
  return map
}

function machineForFinishStepKey(map: Record<string, Machine>, sk: FinishStepKey): Machine | null {
  switch (sk) {
    case "slofan":
      return map["سلوفان"] ?? null
    case "rega":
      return map["ريجة"] ?? null
    case "tajleed":
      return map["تجليد"] ?? null
    case "qas_taarish":
    case "bashr":
      return map["اخرى"] ?? null
    default:
      return null
  }
}

function machineForTaghlefPackaging(map: Record<string, Machine>): Machine | null {
  return map["تعليف"] ?? map["تغليف"] ?? null
}

type DynamicGroupKey = string

type DynamicGroupValues = Record<DynamicGroupKey, Record<string, string | number | null>>

/** Gross paper count = صفحات × نسخ per طباعة group */
function readPrintingGrossPaperFromVals(v: Record<string, string | number | null | undefined>): number {
  const pRaw = v.print_pages
  const cRaw = v.print_copies
  const p = typeof pRaw === "number" ? pRaw : parseInt(String(pRaw ?? ""), 10)
  const c = typeof cRaw === "number" ? cRaw : parseInt(String(cRaw ?? ""), 10)
  const pp = Number.isFinite(p) ? p : 0
  const cc = Number.isFinite(c) ? c : 0
  return pp * cc
}

/** Effective quantity for pricing / فنش (وجهين → نصف الأوراق) */
function readPrintingEffectiveQtyFromVals(v: Record<string, string | number | null | undefined>): number {
  const gross = readPrintingGrossPaperFromVals(v)
  if (gross <= 0) return 0
  const faces = String(v.print_faces ?? "1")
  return faces === "2" ? Math.round(gross / 2) : gross
}

const TIBA3A_LABEL = "الطباعة"
const TAGHLEF_LABEL = "التغليف"

/** Map Arabic labels from product `steps_order` to English finish keys */
function finishLabelToStepKey(label: string, scope: "part" | "assembly"): FinishStepKey | null {
  const t = label.trim()
  if (t === "السلوفان") return "slofan"
  if (t === "الريجة") return "rega"
  if (t === "التجليد") return "tajleed"
  if (t === "القص تعريش") return "qas_taarish"
  if (t === "البشر") return "bashr"
  if (t === "رقابة الجودة") return scope === "assembly" ? "raqabet_jawda" : null
  return null
}

function stepKeyToArabicLabel(key: FinishStepKey): string {
  switch (key) {
    case "slofan":
      return "السلوفان"
    case "rega":
      return "الريجة"
    case "tajleed":
      return "التجليد"
    case "qas_taarish":
      return "القص تعريش"
    case "bashr":
      return "البشر"
    case "raqabet_jawda":
      return "رقابة الجودة"
    default:
      return key
  }
}

/**
 * Step labels that belong to machine type "اخرى" (القص / البشر family).
 * These are shown once at the bottom of the summary card instead of per-section.
 */
const OKHARA_STEP_LABELS = new Set(["القص تعريش", "البشر"])

function readPartFlags(p: ProductPartSerialized | undefined): ProductPartStepsFlags {
  const d: ProductPartStepsFlags = {
    bashr: false,
    tiba3a: false,
    slofan: false,
    rega: false,
    tajleed: false,
    taghlef: false,
    qas_taarish: false,
  }
  const f = p?.steps_flags
  if (!f || typeof f !== "object") return d
  const fr = f as unknown as Record<string, unknown>
  for (const k of Object.keys(d) as (keyof ProductPartStepsFlags)[]) {
    if (typeof fr[k] === "boolean") {
      d[k] = fr[k] as boolean
    }
  }
  return d
}

function readAssemblyFlags(product: Product): ProductPartStepsFlags & { raqabet_jawda: boolean } {
  const d: ProductPartStepsFlags & { raqabet_jawda: boolean } = {
    bashr: false,
    tiba3a: false,
    slofan: false,
    rega: false,
    tajleed: false,
    taghlef: false,
    qas_taarish: false,
    raqabet_jawda: false,
  }
  const f = product.assembly?.steps_flags
  if (!f || typeof f !== "object") return d
  const o = f as unknown as Record<string, unknown>
  for (const k of Object.keys(d) as (keyof typeof d)[]) {
    if (typeof o[k] === "boolean") {
      d[k] = o[k] as boolean
    }
  }
  return d
}

/** Safe flag lookup for part finish steps (رقابة الجودة is assembly-only). */
function partFinishFlagOn(flags: ProductPartStepsFlags, sk: FinishStepKey): boolean {
  switch (sk) {
    case "raqabet_jawda":
      return false
    case "bashr":
      return flags.bashr
    case "slofan":
      return flags.slofan
    case "rega":
      return flags.rega
    case "tajleed":
      return flags.tajleed
    case "qas_taarish":
      return flags.qas_taarish
    default:
      return false
  }
}

function assemblyFinishFlagOn(
  af: ProductPartStepsFlags & { raqabet_jawda: boolean },
  sk: FinishStepKey
): boolean {
  switch (sk) {
    case "raqabet_jawda":
      return af.raqabet_jawda
    case "bashr":
      return af.bashr
    case "slofan":
      return af.slofan
    case "rega":
      return af.rega
    case "tajleed":
      return af.tajleed
    case "qas_taarish":
      return af.qas_taarish
    default:
      return false
  }
}

function partTitle(productName: string, part: ProductPartSerialized | undefined, index: number): string {
  const desc = part?.description?.trim()
  return desc ? `${productName} — ${desc}` : `${productName} — الجزء ${index + 1}`
}

function assemblyTitle(productName: string): string {
  return `${productName} — التجميع`
}

function collectDynamicGroupKeys(product: Product): DynamicGroupKey[] {
  const keys: DynamicGroupKey[] = []
  const parts = product.parts ?? []
  parts.forEach((_, i) => {
    const p = parts[i]
    const flags = readPartFlags(p)
    if (flags.tiba3a) keys.push(`part_${i}_tiba3a`)
    const order = p?.steps_order ?? []
    let taghlefInOrder = false
    for (const label of order) {
      if (label.trim() === "التغليف") {
        if (flags.taghlef) { keys.push(`part_${i}_taghlef`); taghlefInOrder = true }
        continue
      }
      const sk = finishLabelToStepKey(label, "part")
      if (!sk || !partFinishFlagOn(flags, sk)) continue
      if (sk === "qas_taarish" || sk === "bashr") continue
      keys.push(`part_${i}_${sk}`)
    }
    // Fallback: taghlef not in steps_order → append at end
    if (flags.taghlef && !taghlefInOrder) keys.push(`part_${i}_taghlef`)
  })
  const af = readAssemblyFlags(product)
  const a = product.assembly
  if (af.tiba3a) keys.push("assembly_tiba3a")
  const aOrder = a?.steps_order ?? []
  let aTaghlefInOrder = false
  for (const label of aOrder) {
    if (label.trim() === "التغليف") {
      if (af.taghlef) { keys.push("assembly_taghlef"); aTaghlefInOrder = true }
      continue
    }
    const sk = finishLabelToStepKey(label, "assembly")
    if (!sk || !assemblyFinishFlagOn(af, sk)) continue
    if (sk === "qas_taarish" || sk === "bashr") continue
    keys.push(`assembly_${sk}`)
  }
  // Fallback: assembly taghlef not in steps_order → append at end
  if (af.taghlef && !aTaghlefInOrder) keys.push("assembly_taghlef")
  return keys
}

function emptyDynamicValuesForProduct(product: Product): DynamicGroupValues {
  const o: DynamicGroupValues = {}
  for (const k of collectDynamicGroupKeys(product)) {
    if (k.endsWith("_tiba3a")) {
      o[k] = { print_pages: "1", print_copies: "1" }
    } else {
      o[k] = {}
    }
  }
  return o
}

function hasDynamicPrintingColumn(product: Product): boolean {
  const parts = product.parts ?? []
  if (parts.some((p) => readPartFlags(p).tiba3a)) return true
  return readAssemblyFlags(product).tiba3a
}

function hasDynamicFinishColumn(product: Product): boolean {
  const parts = product.parts ?? []
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    const flags = readPartFlags(p)
    const order = p?.steps_order ?? []
    for (const label of order) {
      const sk = finishLabelToStepKey(label, "part")
      if (!sk || !partFinishFlagOn(flags, sk)) continue
      if (sk === "qas_taarish" || sk === "bashr") continue
      return true
    }
  }
  const af = readAssemblyFlags(product)
  const aOrder = product.assembly?.steps_order ?? []
  for (const label of aOrder) {
    const sk = finishLabelToStepKey(label, "assembly")
    if (!sk || !assemblyFinishFlagOn(af, sk)) continue
    if (sk === "qas_taarish" || sk === "bashr") continue
    return true
  }
  return false
}

function hasDynamicPackagingColumn(product: Product): boolean {
  const parts = product.parts ?? []
  if (parts.some((p) => readPartFlags(p).taghlef)) return true
  return readAssemblyFlags(product).taghlef
}

function inheritQtyForPart(values: DynamicGroupValues, partIndex: number): number {
  const v = values[`part_${partIndex}_tiba3a`] ?? {}
  return readPrintingEffectiveQtyFromVals(v)
}

function inheritQtyAssembly(values: DynamicGroupValues, product: Product): number {
  const av = values.assembly_tiba3a ?? {}
  const n = readPrintingEffectiveQtyFromVals(av)
  if (n > 0) return n
  const parts = product.parts ?? []
  for (let i = 0; i < parts.length; i++) {
    const q = inheritQtyForPart(values, i)
    if (q > 0) return q
  }
  return 0
}

/** مجموعة «قص» في إعدادات الخدمات (قيمة 30 في السيدر أو الاسم "قص"/"القص") */
function findCutServiceGroupFromSettings(groups: ServiceGroupItem[]): ServiceGroupItem | undefined {
  for (const g of groups) {
    const n = (g.name || "").trim()
    if (n === "القص" || n === "قص" || String(g.value) === "30") return g
  }
  return groups.find((g) => (g.name || "").includes("قص"))
}

/** مجموعة «بشر» في إعدادات الخدمات */
function findBashrServiceGroupFromSettings(groups: ServiceGroupItem[]): ServiceGroupItem | undefined {
  for (const g of groups) {
    const n = (g.name || "").trim()
    if (n === "البشر" || n === "بشر" || n.includes("بشر")) return g
  }
  return groups.find((g) => (g.name || "").toLowerCase().includes("بشر"))
}

/**
 * Exactly one خدمة with `pin_price` in the group → fixed auto unit price (× نسخ المنتج في أمر الشغل).
 * `services_pricing` table is separate (quantity bands); إعدادات الخدمات uses `service_groups` + `services`.
 */
function resolvePinnedAutoServiceCost(group: ServiceGroupItem | undefined): { name: string; price: number } | null {
  if (!group?.services?.length) return null
  const pinned = group.services.filter((s) => s.pin_price === true)
  if (pinned.length !== 1) return null
  const p = pinned[0]
  const price = parseFloat(String(p.price ?? 0)) || 0
  return { name: p.name, price }
}

/** Optional label-value pairs for structured display in invoice */
export interface PreProductionDescriptionLine {
  label: string
  value: string
}

/** Backend metadata — hidden in invoice summary (see work-order-invoice-history filter) */
function appendMetadataToDescriptionLines(
  lines: PreProductionDescriptionLine[],
  v: Record<string, string | number | null | undefined>,
  opts?: { includePrinterGroup?: boolean }
): PreProductionDescriptionLine[] {
  const out = [...lines]
  if (opts?.includePrinterGroup && v.printer_group_id != null && String(v.printer_group_id).trim() !== "") {
    out.push({ label: "printer_group_id", value: String(v.printer_group_id) })
  }
  if (v.machine_id != null && String(v.machine_id).trim() !== "") {
    out.push({ label: "machine_id", value: String(v.machine_id) })
  }
  return out
}

/** مزامنة موجات الإنتاج بين الأجزاء (يُقرأ في الخادم لتعيين sort_order) */
function appendProductionPipelineMeta(
  lines: PreProductionDescriptionLine[],
  productId: number,
  partIndex: number,
  pipelineStage: number,
  opts?: { isAssembly?: boolean }
): PreProductionDescriptionLine[] {
  const extra: PreProductionDescriptionLine[] = [
    { label: "product_id", value: String(productId) },
    { label: "part_index", value: String(partIndex) },
    { label: "pipeline_stage", value: String(pipelineStage) },
  ]
  if (opts?.isAssembly) {
    extra.push({ label: "is_assembly", value: "1" })
  }
  return [...lines, ...extra]
}

/** Part row for pre-production section */
export interface PreProductionPartRow {
  label: string
  /** When set, invoice shows these label: value lines instead of raw label */
  descriptionLines?: PreProductionDescriptionLine[]
  quantity: number
  unitPrice: number
  total: number
  notes?: string
}

/** Section with detailed prices for invoice */
export interface PreProductionSection {
  sectionTitle: string
  parts: PreProductionPartRow[]
}

const INTERNAL_INVOICE_METADATA_LABELS = new Set([
  "machine_id",
  "product_id",
  "part_index",
  "pipeline_stage",
  "is_assembly",
  "printer_group_id",
  "stock_material_id",
  "stock_size_id",
  "stock_quantity",
  "stock_source",
  "stock_base_quantity",
  "stock_base_parts",
  "stock_base_copies",
])

function isInternalInvoiceMetadataLine(d: PreProductionDescriptionLine): boolean {
  const base = d.label.trim().replace(/[:：]\s*$/, "")
  const baseLower = base.toLowerCase()
  if (INTERNAL_INVOICE_METADATA_LABELS.has(d.label)) return true
  if (INTERNAL_INVOICE_METADATA_LABELS.has(base)) return true
  if (/_id$/i.test(base)) return true
  if (/^is_[a-z0-9_]+$/.test(baseLower)) return true
  return false
}

/**
 * Subtext for «ملخص أمر الشغل»: step label + machine name.
 * Format: "اسم الخطوة • اسم الماكينة"
 */
function summarizePreProductionPartListLine(
  part: PreProductionPartRow,
  _sectionTitle: string
): string {
  const out: string[] = []
  if (part.label) out.push(part.label)

  const lines = (part.descriptionLines ?? []).filter(
    (d) => d.value != null && String(d.value).trim() !== "" && !isInternalInvoiceMetadataLine(d)
  )
  for (const d of lines) {
    if (
      d.label === "الماكينة" ||
      d.label === "تسعير الماكينة" ||
      d.label === "ماكينة الطباعة"
    ) {
      const t = String(d.value).trim()
      if (t && t !== "—" && !out.includes(t)) out.push(t)
      continue
    }
    if (d.label.startsWith("ماكينة") && !d.label.includes("كلكة") && !d.label.startsWith("سعر")) {
      const t = String(d.value).trim()
      if (t && t !== "—" && !out.includes(t)) out.push(t)
    }
  }
  return out.length > 0 ? out.join(" • ") : part.label || "—"
}

export interface InventoryDeductionSpec {
  farkh_type: string
  product_size_id: number
  sheet_quantity: number
  /** When true: deduct from client inventory and exclude this part price from invoice total */
  deduct_from_client?: boolean
}

/** Helper: look up a description line value by label */
function getDescriptionValue(
  part: { descriptionLines?: Array<{ label: string; value: string }> },
  label: string
): string | undefined {
  return part.descriptionLines?.find((l) => l.label === label)?.value
}

/** Meta for one «إضافة» — e.g. print line priced at 0 when using client paper stock */
export type PreProductionChangeMeta = {
  inventoryDeduct?: boolean
  /** من مسار «منتج ديناميكي» — التسعير في الصف غير مُكمل في الواجهة حالياً */
  skipLinePricingValidation?: boolean
  /** View 2: machine_id per section index in the added batch (for تتبع الماكينات) */
  machineBySectionIndex?: Record<number, number>
}

/**
 * When the parent page already loads `productApi.getAll()` and `serviceGroupsApi.getAll()`, pass them here
 * to avoid duplicating the same network work (faster new work order screen).
 */
export type NewInvoicePrintFormExternalCatalog = {
  products: Product[]
  /** null = parent still loading service groups; [] = loaded empty */
  serviceGroups: ServiceGroupItem[] | null
  productsLoading: boolean
}

interface NewInvoicePrintFormProps {
  variant: "print-paper" | "binding-cover"
  clientId: number
  /** When add is clicked, each batch is shown in summary (titles only) and in detailed tabs below */
  orderItemsSummary?: { id: number; sections: PreProductionSection[]; itemTotal: number }[]
  onDeleteOrderItem?: (id: number) => void
  onPreProductionChange?: (sections: PreProductionSection[], meta?: PreProductionChangeMeta) => void
  onInventoryDeduction?: (spec: InventoryDeductionSpec | null) => void
  /** عند اختيار قائمة اسعار في أمر الشغل: تطبق اسعار القائمة على البنود (تأثير على المجموع) */
  priceListOverrides?: Record<string, string> | null
  /** عند اختيار ملفات PDF: يرسل الملف الأول للأب ليتم حفظه في التخزين */
  onPdfFilesChange?: (files: File[]) => void
  /** إجمالي كمية الورق المحسوبة من الملفات (مع مراعاة الأوجه والنسخ) */
  onPageCountChange?: (pageCount: number | null) => void
  /** المجموعة الافتراضية لماكينة الطباعة للبند الحالي وبعد كل «إضافة» */
  defaultPrinterGroupId?: string
  /** إخفاء عمود «ملخص أمر الشغل» عند عرض الملخص في الصفحة الأب */
  hideSummary?: boolean
  /** إخفاء رفع ملفات PDF (وضع الإدخال اليدوي فقط — View 2) */
  hidePdfUpload?: boolean
  /** إخفاء الأسعار والمجاميع للموظفين */
  hidePrices?: boolean
  /**
   * Reuse catalog and service groups from the parent to avoid duplicate API calls
   * (`productApi.getAll`, `serviceGroupsApi.getAll`). Machines are still loaded inside this form.
   */
  externalCatalog?: NewInvoicePrintFormExternalCatalog
}

function NewInvoicePrintFormInner({
  variant,
  clientId,
  orderItemsSummary,
  onDeleteOrderItem,
  onPreProductionChange,
  onInventoryDeduction,
  priceListOverrides,
  onPdfFilesChange,
  onPageCountChange,
  defaultPrinterGroupId = "",
  hideSummary = false,
  hidePdfUpload = false,
  hidePrices = false,
  externalCatalog,
}: NewInvoicePrintFormProps) {
  const {
    materials: materialOptions,
    sizes: sizeOptions,
    productSizesFull = [],
    coverSizes: coverSizeOptions,
    printers: printerOptions,
    slovanTypes: slovanOptions,
    rigTypes: rigOptions,
    bindingTypes: bindingOptions,
    coverMaterials: coverMaterialOptions,
    materialPricing,
    printPricing,
    productMaterialsFull,
    slovanPricing,
    rigPricing,
    bindingPricing,
    coverPricing,
    coverSizePricing,
    printerGroups,
    loading: optionsLoading,
    error: optionsError,
  } = useWorkOrderFormOptions(true, priceListOverrides ?? undefined)

  const [pageCount, setPageCount] = useState("1")
  const [pdfPageCountError, setPdfPageCountError] = useState<string | null>(null)
  const [pdfEntries, setPdfEntries] = useState<WorkOrderPdfEntry[]>([])
  const [pdfSizeError, setPdfSizeError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const setFolderInputNode = useCallback((node: HTMLInputElement | null) => {
    folderInputRef.current = node
    if (!node) return
    node.setAttribute("webkitdirectory", "")
    node.setAttribute("directory", "")
  }, [])
  const pdfPreviewUrlsRef = useRef<Map<string, string>>(new Map())
  const onPdfFilesChangeRef = useRef(onPdfFilesChange)
  onPdfFilesChangeRef.current = onPdfFilesChange
  const pdfNotifySkipRef = useRef(true)
  const [copyCount, setCopyCount] = useState("1")
  const pdfPageCountLoading = pdfEntries.some((entry) => entry.pages == null)
  const [material, setMaterial] = useState("")
  const [size, setSize] = useState("")
  const [printFaces, setPrintFaces] = useState("1")
  const [printer, setPrinter] = useState("")
  const [printColors, setPrintColors] = useState("5")

  const [printMaterialId, setPrintMaterialId] = useState("0")
  const [printSize, setPrintSize] = useState("")
  const [slovan, setSlovan] = useState("0")
  const [slovanFaces, setSlovanFaces] = useState("1")
  const [internalServiceGroups, setInternalServiceGroups] = useState<ServiceGroupItem[]>([])
  const [internalServiceGroupsLoading, setInternalServiceGroupsLoading] = useState(true)
  const [notes, setNotes] = useState("")
  const [deductFromClientInventory, setDeductFromClientInventory] = useState(false)
  const [inventoryWarning, setInventoryWarning] = useState<{ available: number; required: number } | null>(null)
  const [useCompanyForRemaining, setUseCompanyForRemaining] = useState(false)

  const [internalCatalogProducts, setInternalCatalogProducts] = useState<Product[]>([])
  const [internalCatalogLoading, setInternalCatalogLoading] = useState(false)
  const [machines, setMachines] = useState<Machine[]>([])
  const [machinesLoading, setMachinesLoading] = useState(true)

  useEffect(() => {
    return () => {
      pdfPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      pdfPreviewUrlsRef.current.clear()
    }
  }, [])

  useEffect(() => {
    if (pdfNotifySkipRef.current) {
      pdfNotifySkipRef.current = false
      return
    }
    onPdfFilesChangeRef.current?.(pdfEntries.map((entry) => entry.file))
    if (pdfEntries.length === 0) {
      setPageCount("1")
      setCopyCount("1")
      return
    }
    if (pdfEntries.some((entry) => entry.pages == null)) return
    const sharedQty = pdfEntries[0].quantity
    const sameQty = pdfEntries.every((entry) => entry.quantity === sharedQty)
    if (sameQty) {
      const pages = pdfEntries.reduce((sum, entry) => sum + (entry.pages ?? 0), 0)
      setPageCount(String(Math.max(pages, 1)))
      setCopyCount(String(Math.max(1, sharedQty)))
      return
    }
    const weighted = pdfEntries.reduce(
      (sum, entry) => sum + (entry.pages ?? 0) * Math.max(1, entry.quantity),
      0
    )
    setPageCount(String(Math.max(weighted, 1)))
    setCopyCount("1")
  }, [pdfEntries])

  const hasExternalCatalog = externalCatalog != null
  const catalogProducts = hasExternalCatalog ? externalCatalog!.products : internalCatalogProducts
  const catalogProductsLoading = hasExternalCatalog
    ? externalCatalog!.productsLoading
    : internalCatalogLoading
  const serviceGroups = hasExternalCatalog
    ? (externalCatalog!.serviceGroups ?? [])
    : internalServiceGroups
  const serviceGroupsLoading = hasExternalCatalog
    ? externalCatalog!.serviceGroups == null
    : internalServiceGroupsLoading
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [dynamicValues, setDynamicValues] = useState<DynamicGroupValues>({})
  const [dynamicProductQtyError, setDynamicProductQtyError] = useState<string | null>(null)
  const [dynMaterialDetail, setDynMaterialDetail] = useState<Record<string, PrintingMaterialFull | null>>({})
  /** عدد نسخ المنتج — يُطبَّق على جميع خطوات المنتج الديناميكي */
  const [productCopies, setProductCopies] = useState(1)

  const [materialDetail, setMaterialDetail] = useState<PrintingMaterialFull | null>(null)
  const [loadingMaterialDetail, setLoadingMaterialDetail] = useState(false)
  /** When الطباعة الخامة is chosen but not present in productMaterialsFull, load detail for faces/colors */
  const [printMaterialDetailExtra, setPrintMaterialDetailExtra] = useState<PrintingMaterialFull | null>(null)
  const [loadingPrintMaterialExtra, setLoadingPrintMaterialExtra] = useState(false)

  const pdfPaper = summarizePdfPaper(pdfEntries)

  const paperCount = (() => {
    const p = parseInt(pageCount, 10) || 0
    const c = parseInt(copyCount, 10) || 0
    return p * c > 0 ? String(p * c) : "1"
  })()

  /** With files attached, each file's وجه واحد / وجهين sets its own sheets. Otherwise وجهين halves the total. */
  const effectivePaperQty = paperQtyFromCounts(parseInt(paperCount, 10) || 0, printFaces, pdfPaper)
  const effectivePaperQtyDisplay = String(effectivePaperQty > 0 ? effectivePaperQty : paperCount)

  // Notify parent with total paper sheets from uploaded PDFs only (not manual entry).
  useEffect(() => {
    if (pdfEntries.length === 0) {
      onPageCountChange?.(null)
      return
    }
    if (pdfEntries.some((entry) => entry.pages == null)) {
      onPageCountChange?.(null)
      return
    }
    onPageCountChange?.(effectivePaperQty > 0 ? effectivePaperQty : null)
  }, [effectivePaperQty, pdfEntries, onPageCountChange])

  const isPrintingFilled = useMemo(
    () =>
      (Boolean(printMaterialId) && printMaterialId !== "0") ||
      Boolean(printSize && String(printSize).trim() !== "") ||
      Boolean(printer && String(printer).trim() !== ""),
    [printMaterialId, printSize, printer]
  )
  const isSlovanFilled = useMemo(
    () => slovan !== "0" && Boolean(slovan && String(slovan).trim() !== ""),
    [slovan]
  )
  const isSlovanTriggered = slovan !== "0" && Boolean(slovan && String(slovan).trim() !== "")

  // NOTE: The inventory deduction spec is NO LONGER pushed reactively.
  // It is captured once inside handleAddItem (before resetForm) so that
  // resetting the form cannot wipe the already-committed spec in the parent.

  // Check client inventory when "يخصم من مخازن العميل" is selected
  useEffect(() => {
    if (!deductFromClientInventory || !printMaterialId || printMaterialId === "0" || !printSize || effectivePaperQty <= 0) {
      setInventoryWarning(null)
      setUseCompanyForRemaining(false)
      return
    }
    let cancelled = false
    materialInventoryApi.catalog(Number(clientId) || 0).then((res) => {
      if (cancelled) return
      if (res.success && res.data && Array.isArray(res.data.rows)) {
        const item = res.data.rows.find(
          (row) =>
            row.product_size_id === parseInt(printSize, 10) &&
            row.product_material_id === parseInt(printMaterialId, 10)
        )
        const available = Number(clientId) > 0 ? (item?.quantity ?? 0) : 0
        if (available < effectivePaperQty) {
          setInventoryWarning({ available, required: effectivePaperQty })
        } else {
          setInventoryWarning(null)
          setUseCompanyForRemaining(false)
        }
      } else {
        setInventoryWarning(null)
      }
    }).catch(() => {
      if (!cancelled) setInventoryWarning(null)
    })
    return () => { cancelled = true }
  }, [deductFromClientInventory, printMaterialId, printSize, effectivePaperQty, clientId])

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

  useEffect(() => {
    if (!printMaterialId || printMaterialId === "0") {
      setPrintMaterialDetailExtra(null)
      return
    }
    if ((productMaterialsFull ?? []).some((m) => String(m.id) === printMaterialId)) {
      setPrintMaterialDetailExtra(null)
      return
    }
    let cancelled = false
    setLoadingPrintMaterialExtra(true)
    productMaterialApi.get(Number(printMaterialId)).then((res) => {
      if (cancelled) return
      setLoadingPrintMaterialExtra(false)
      if (res.success && res.data) setPrintMaterialDetailExtra(res.data as PrintingMaterialFull)
      else setPrintMaterialDetailExtra(null)
    }).catch(() => {
      if (!cancelled) {
        setLoadingPrintMaterialExtra(false)
        setPrintMaterialDetailExtra(null)
      }
    })
    return () => { cancelled = true }
  }, [printMaterialId, productMaterialsFull])

  // When materials catalog loads after PDF upload, bind koshi+weight → خامة from filename.
  useEffect(() => {
    const catalog = productMaterialsFull ?? []
    if (catalog.length === 0) return

    let suggestedMaterialId: string | null = null
    setPdfEntries((prev) => {
      let changed = false
      const next = prev.map((entry) => {
        if (!entry.fromFilename) return entry
        const hint = parseWorkOrderPdfFilename(entry.file.name, catalog)
        if (!suggestedMaterialId && hint.materialId) suggestedMaterialId = hint.materialId
        const nextHint = formatWorkOrderPdfFilenameHint(hint)
        if (nextHint && nextHint !== entry.filenameHint) {
          changed = true
          return { ...entry, filenameHint: nextHint }
        }
        return entry
      })
      return changed ? next : prev
    })

    if (suggestedMaterialId) {
      setPrintMaterialId((prev) => (prev && prev !== "0" ? prev : suggestedMaterialId!))
    }
  }, [productMaterialsFull])

  // Service groups (والد الصفحة يمرّر externalCatalog لتفادي طلب مكرر)
  useEffect(() => {
    if (hasExternalCatalog) return
    let cancelled = false
    setInternalServiceGroupsLoading(true)
    serviceGroupsApi
      .getAll()
      .then((res) => {
        if (!cancelled) {
          if (res.success && res.data) setInternalServiceGroups(res.data)
          setInternalServiceGroupsLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) setInternalServiceGroupsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [hasExternalCatalog])

  // كتالوج المنتجات (بدون تكرار عند تمرير externalCatalog)
  useEffect(() => {
    if (hasExternalCatalog) return
    let cancelled = false
    setInternalCatalogLoading(true)
    productApi
      .getAll()
      .then((pr) => {
        if (cancelled) return
        if (pr.success && Array.isArray(pr.data)) setInternalCatalogProducts(pr.data)
        else setInternalCatalogProducts([])
      })
      .catch(() => {
        if (!cancelled) setInternalCatalogProducts([])
      })
      .finally(() => {
        if (!cancelled) setInternalCatalogLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [hasExternalCatalog])

  // الماكينات — طلب منفصل دائماً (أخف من جلب كل المنتجات معاً)
  useEffect(() => {
    let cancelled = false
    setMachinesLoading(true)
    machineApi
      .getAll()
      .then((mr) => {
        if (cancelled) return
        if (mr.success && Array.isArray(mr.data)) {
          setMachines(mr.data.filter((m) => m.is_active !== false))
        } else {
          setMachines([])
        }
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

  const machineByStepType = useMemo(() => buildMachineByStepTypeMap(machines), [machines])

  useEffect(() => {
    if (!selectedProduct || optionsLoading) return
    const m = machineByStepType["طباعة"]
    if (!m) return
    const pg =
      m.printer_group_id != null && m.printer_group_id !== undefined ? String(m.printer_group_id) : String(m.id)
    const keys = collectDynamicGroupKeys(selectedProduct).filter((k) => k.endsWith("_tiba3a"))
    if (keys.length === 0) return
    setDynamicValues((prev) => {
      const next = { ...prev }
      for (const k of keys) {
        next[k] = { ...(next[k] ?? {}), printer_group_id: pg }
      }
      return next
    })
  }, [selectedProduct, optionsLoading, machineByStepType])

  useEffect(() => {
    if (optionsLoading || selectedProduct != null) return
    if (defaultPrinterGroupId && String(defaultPrinterGroupId).trim() !== "") {
      setPrinter(String(defaultPrinterGroupId))
      return
    }
    const m = machineByStepType["طباعة"]
    if (!m) {
      setPrinter("")
      return
    }
    setPrinter(m.printer_group_id != null ? String(m.printer_group_id) : String(m.id))
  }, [optionsLoading, selectedProduct, defaultPrinterGroupId, machineByStepType])

  const qassGroup = useMemo(() => findCutServiceGroupFromSettings(serviceGroups), [serviceGroups])
  const bashrServiceGroup = useMemo(() => findBashrServiceGroupFromSettings(serviceGroups), [serviceGroups])

  const productSelectOptions = useMemo(
    () => [
      { value: "", label: "اختر منتجاً أو اتركه فارغاً للإدخال اليدوي" },
      ...catalogProducts.map((p) => ({ value: String(p.id), label: p.name })),
    ],
    [catalogProducts]
  )

  /**
   * When printer_groups table is empty, use machines list for ماكينة الطباعة select
   * (same as all other machine selects). `printer` / `v.printer_group_id` will hold
   * the machine id in that case; pricing falls back to machine.price.
   */
  const printerIsFromMachines = printerOptions.length === 0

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

  // الطباعة (سجل التسعير) — detail from full list or extra fetch when list missing that row
  const printMaterialDetail = useMemo(() => {
    const fromFull = (productMaterialsFull ?? []).find((m) => String(m.id) === printMaterialId) ?? null
    return fromFull ?? printMaterialDetailExtra
  }, [productMaterialsFull, printMaterialId, printMaterialDetailExtra])
  const duplexAllowed = !printMaterialDetail || Boolean(printMaterialDetail.double_face)

  useEffect(() => {
    if (duplexAllowed) return
    setPdfEntries((prev) =>
      prev.some((entry) => entry.faces === "2")
        ? prev.map((entry) => (entry.faces === "2" ? { ...entry, faces: "1" } : entry))
        : prev
    )
  }, [duplexAllowed])

  // الطباعة — الخامة: prefer materials that appear in تسعير الخامات؛ إن لم يُحمّل التسعير أو لا يتقاطع مع الخامات، نعرض كل الخامات حتى يبقى النموذج قابلاً للاستخدام
  const printMaterialOptions = useMemo(() => {
    const none = { value: "0", label: "— اختر الخامة —" }
    const mapMat = (m: { id: number; name: string; weight_grams?: number | null }) => ({
      value: String(m.id),
      label: `${m.name} - ${m.weight_grams != null ? m.weight_grams + " جرام" : "—"}`,
    })
    const fromFull = (productMaterialsFull ?? []).map(mapMat)
    const fromHook =
      fromFull.length === 0 && materialOptions.length > 0
        ? materialOptions.map((o) => ({ value: o.value, label: o.label }))
        : []
    const all = fromFull.length > 0 ? fromFull : fromHook
    const pricedIds = new Set(
      (materialPricing ?? [])
        .map((p) => p.product_material_id)
        .filter((id): id is number => id != null && !Number.isNaN(Number(id)))
        .map((id) => String(id))
    )
    if (pricedIds.size === 0) {
      return [none, ...all]
    }
    const pricedOnly =
      fromFull.length > 0
        ? (productMaterialsFull ?? []).filter((m) => pricedIds.has(String(m.id))).map(mapMat)
        : fromHook.filter((o) => pricedIds.has(o.value))
    return [none, ...(pricedOnly.length > 0 ? pricedOnly : all)]
  }, [productMaterialsFull, materialPricing, materialOptions])

  // المقاسات: خامة الطباعة → selected_sizes ثم صفوف التسعير؛ بدون قيود نعرض كل المقاسات
  const printSizeOptions = useMemo(() => {
    const mapSz = (s: { id: number; name: string }) => ({
      value: String(s.id),
      label: s.name,
    })
    const fromFull = productSizesFull.map(mapSz)
    const fromHook =
      fromFull.length === 0 && sizeOptions.length > 0
        ? sizeOptions.map((o) => ({ value: o.value, label: o.label }))
        : []
    let base = fromFull.length > 0 ? fromFull : fromHook
    if (!base.length) return []

    const materialId = printMaterialId && printMaterialId !== "0" ? printMaterialId : ""
    if (materialId) {
      const mat = (productMaterialsFull ?? []).find((m) => String(m.id) === materialId)
      const selected = Array.isArray(mat?.selected_sizes)
        ? mat.selected_sizes.map((name) => String(name).trim()).filter(Boolean)
        : []
      if (selected.length > 0) {
        const allowed = new Set(selected)
        const byMaterial =
          fromFull.length > 0
            ? productSizesFull.filter((s) => allowed.has(s.name)).map(mapSz)
            : base.filter((o) => {
                const nameOnly = o.label.replace(/\s*\([^)]*\)\s*$/, "").trim()
                return allowed.has(nameOnly) || allowed.has(o.label.trim())
              })
        if (byMaterial.length > 0) base = byMaterial
      }
    }

    const pricedSizeNames = new Set((materialPricing ?? []).map((p) => (p.size ?? "").trim()).filter(Boolean))
    if (pricedSizeNames.size === 0) {
      return base
    }
    const filtered = base.filter((o) => {
      const nameOnly = o.label.replace(/\s*\([^)]*\)\s*$/, "").trim()
      return pricedSizeNames.has(nameOnly) || pricedSizeNames.has(o.label.trim()) || pricedSizeNames.has(o.value)
    })
    return filtered.length > 0 ? filtered : base
  }, [productSizesFull, productMaterialsFull, materialPricing, sizeOptions, printMaterialId])

  const sizeOptionsForMaterialId = (materialId: string) => {
    const mapSz = (s: { id: number; name: string }) => ({
      value: String(s.id),
      label: s.name,
    })
    let base = productSizesFull.map(mapSz)
    if (!base.length) {
      base = sizeOptions.map((o) => ({ value: o.value, label: o.label }))
    }
    if (!materialId || materialId === "0") return base
    const mat = (productMaterialsFull ?? []).find((m) => String(m.id) === materialId)
    const selected = Array.isArray(mat?.selected_sizes)
      ? mat.selected_sizes.map((name) => String(name).trim()).filter(Boolean)
      : []
    if (selected.length === 0) return base
    const allowed = new Set(selected)
    const filtered = productSizesFull.length > 0
      ? productSizesFull.filter((s) => allowed.has(s.name)).map(mapSz)
      : base.filter((o) => {
          const nameOnly = o.label.replace(/\s*\([^)]*\)\s*$/, "").trim()
          return allowed.has(nameOnly) || allowed.has(o.label.trim())
        })
    return filtered.length > 0 ? filtered : base
  }

  const selectedSizeFarkhType = useMemo(() => {
    if (!printSize) return ""
    const row = productSizesFull.find((s) => String(s.id) === printSize)
    if (row?.farkh_type?.trim()) return row.farkh_type.trim()
    const label = sizeOptions.find((o) => o.value === printSize)?.label ?? ""
    const m = label.match(/\(\s*([^)]+)\s*\)\s*$/)
    return m ? m[1].trim() : ""
  }, [printSize, productSizesFull, sizeOptions])

  const printFaceOptionsForPrintMaterial = useMemo(() => {
    if (!printMaterialId || printMaterialId === "0" || !printMaterialDetail) return []
    if (printMaterialDetail.double_face) return PRINT_FACES
    return PRINT_FACES.filter((p) => p.value === "1")
  }, [printMaterialId, printMaterialDetail])

  const printColorOptionsForPrintMaterial = useMemo(() => {
    if (!printMaterialId || printMaterialId === "0" || !printMaterialDetail) return []
    const colors = printMaterialDetail.colors
    if (!colors || typeof colors !== "object" || Object.keys(colors).length === 0)
      return PRINT_COLORS_BY_MATERIAL
    return PRINT_COLORS_BY_MATERIAL.filter((c) => (colors as Record<string, boolean>)[c.value])
  }, [printMaterialId, printMaterialDetail])

  // Format colors for display
  const formatMaterialColors = (colors: Record<string, boolean> | null | undefined) => {
    if (!colors || typeof colors !== "object") return "—"
    const labels = PRINT_COLORS.filter((c) => colors[c.value]).map((c) => c.label)
    return labels.length > 0 ? labels.join("، ") : "—"
  }
  const formatMaterialFaces = (doubleFace: boolean | null | undefined) =>
    doubleFace ? "وجهين" : "وجه واحد"

  // Slovan options: "نوع السلوفان - مقاس السلوفان" from pricing (each option = type+size for correct price)
  const SLOVAN_VALUE_SEP = "::"
  const slovanOptionsWithPrice = useMemo(() => {
    const none = { value: "0", label: "بدون سلوفان" }
    const seen = new Set<string>()
    const fromPricing = (slovanPricing ?? []).filter((row) => {
      const key = `${row.typeId}${SLOVAN_VALUE_SEP}${row.sizeId}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).map((row) => ({
      value: `${row.typeId}${SLOVAN_VALUE_SEP}${row.sizeId}`,
      label: `${row.typeLabel ?? row.typeId} - ${row.sizeLabel ?? row.sizeId}`,
    })).filter((o) => !o.label.includes("البشر") && !o.label.includes("القص"))
    return [none, ...fromPricing]
  }, [slovanPricing])

  // Rig options (الريجة): show only the option text (no size suffix) — e.g. "2 ريجة", "3 ريجة"
  const rigOptionsWithPrice = useMemo(() => {
    return rigOptions.filter((o) => !o.label.includes("البشر") && !o.label.includes("القص"))
  }, [rigOptions])

  // Binding options: نوع - مقاس (no price)
  const bindingOptionsFromPricing = useMemo(() => {
    const none = { value: "0", label: "بدون تجليد" }
    const fromRecord = bindingPricing.map((row) => {
      const typeLabel = row.typeLabel ?? bindingOptions.find((o) => o.value === row.typeId)?.label ?? row.typeId
      const sizeLabel = row.sizeLabel ?? row.sizeId ?? ""
      const label = `${typeLabel} - ${sizeLabel}`
      return { value: String(row.id), label }
    })
    return [none, ...fromRecord]
  }, [bindingOptions, bindingPricing])

  // Cover options: الغلاف - مقاس (no price)
  const coverOptionsFromPricing = useMemo(() => {
    const none = { value: "0", label: "— بدون غلاف —" }
    const rows = coverSizePricing ?? []
    const fromRecord = rows.map((row) => {
      const sz = row.sizeLabel ?? row.sizeId ?? "—"
      const label = `الغلاف - ${sz}`
      return { value: String(row.id), label }
    })
    return [none, ...fromRecord]
  }, [coverSizePricing])

  /**
   * Unique sizes from cover_size_pricing for التغليف dropdown.
   * value = raw sizeId string (e.g. "A5") — matches CoverSizePricing.sizeId directly.
   */
  const coverTaghlefSizeOptions = useMemo(() => {
    const none = { value: "", label: "— اختر المقاس —" }
    const seen = new Set<string>()
    const opts = (coverSizePricing ?? [])
      .filter((r) => {
        const key = String(r.sizeId ?? "")
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((r) => ({ value: String(r.sizeId), label: String(r.sizeLabel ?? r.sizeId) }))
    return [none, ...opts]
  }, [coverSizePricing])

  useEffect(() => {
    if (optionsLoading || materialOptions.length === 0) return
    if (!material) setMaterial(materialOptions[0]?.value ?? "")
  }, [optionsLoading, materialOptions, material])

  useEffect(() => {
    if (sizeOptionsForMaterial.length > 0 && !size) setSize(sizeOptionsForMaterial[0].value)
  }, [sizeOptionsForMaterial, size])

  useEffect(() => {
    if (sizeOptionsForMaterial.length === 0) return
    const valid = sizeOptionsForMaterial.some((o) => o.value === size)
    if (!valid) setSize(sizeOptionsForMaterial[0]?.value ?? "")
  }, [sizeOptionsForMaterial, size])

  useEffect(() => {
    if (!printMaterialId || printMaterialId === "0") {
      setPrintSize("")
      return
    }
    setPrintSize("")
  }, [printMaterialId])

  useEffect(() => {
    if (printSizeOptions.length > 0 && !printSize) setPrintSize(printSizeOptions[0].value)
  }, [printSizeOptions, printSize])

  useEffect(() => {
    if (printSizeOptions.length === 0) return
    const valid = printSizeOptions.some((o) => o.value === printSize)
    if (!valid) setPrintSize(printSizeOptions[0]?.value ?? "")
  }, [printSizeOptions, printSize])

  useEffect(() => {
    if (printFaceOptionsForPrintMaterial.length === 0) {
      setPrintFaces("")
    } else {
      const valid = printFaceOptionsForPrintMaterial.some((o) => o.value === printFaces)
      if (!valid) setPrintFaces(printFaceOptionsForPrintMaterial[0]?.value ?? "1")
    }
  }, [printFaceOptionsForPrintMaterial, printFaces])

  useEffect(() => {
    if (printColorOptionsForPrintMaterial.length === 0) {
      setPrintColors("")
    } else {
      const valid = printColorOptionsForPrintMaterial.some((o) => o.value === printColors)
      if (!valid) setPrintColors(printColorOptionsForPrintMaterial[0]?.value ?? "5")
    }
  }, [printColorOptionsForPrintMaterial, printColors])

  /** Helper: find price in range rows */
  const findPriceInRange = (rows: { from?: string; to?: string; price?: string }[], qty: number) => {
    const numQty = Number(qty)
    for (const row of rows) {
      const from = parseFloat(String(row.from ?? 0)) || 0
      const to = parseFloat(String(row.to ?? 999999)) || 999999
      if (numQty >= from && numQty <= to) return parseFloat(String(row.price ?? 0)) || 0
    }
    return 0
  }

  /** سعر «الكلكة» لكل ورقة/نسخة حسب `machines.price` (إن وُجد) */
  const machineClickForId = (machineId: number | null | undefined): number => {
    if (machineId == null) return 0
    const m = machines.find((x) => x.id === machineId)
    if (!m) return 0
    if (m.price == null || m.price === "") return 0
    return Number(m.price) || 0
  }

  /** Build current sections from form state — pure computation, no side effects */
  const buildCurrentSections = (): PreProductionSection[] => {
    const byStep: Partial<Record<ManualOrderStepKey, PreProductionSection>> = {}
    const pages = parseInt(pageCount, 10) || 0
    const copies = parseInt(copyCount, 10) || 0
    const rawPaper = pages * copies
    const paperQty = paperQtyFromCounts(rawPaper, printFaces, pdfPaper)
    const faceClicks = clickMultiplier(printFaces, pdfPaper)
    const sheetsPerCopy = copies > 0 ? paperQty / copies : 0
    const _sizeLabel = sizeOptionsForMaterial.find((o) => o.value === size)?.label ?? size
    const printPartLabel = TIBA3A_LABEL

    // 1. الطباعة: سعر النسخة = (ورق/نسخة × سعر الورق) + (ورق/نسخة × كلكة/ورقة) — إجمالي = سعر النسخة × عدد النسخ
    if (printMaterialId && printMaterialId !== "0" && printSize && printMaterialDetail && paperQty > 0) {
      const sizeLabelPrint = printSizeOptions.find((o) => o.value === printSize)?.label ?? printSize
      const sizeNameFromFull = productSizesFull?.find((s) => String(s.id) === printSize)?.name
      const sizeNamePrint =
        sizeNameFromFull ??
        (sizeLabelPrint.replace(/\s*\([^)]*\)\s*$/, "").trim() || printSize)
      const pricingRow = materialPricing.find(
        (p) =>
          String(p.product_material_id) === printMaterialId &&
          (p.size === printSize || p.sizeLabel === printSize || p.size === sizeNamePrint || p.sizeLabel === sizeNamePrint)
      )
      const matUnit = pricingRow ? parseFloat(String(pricingRow.price)) || 0 : 0
      const materialLabelPrint = printMaterialDetail.name
      const weightStr = printMaterialDetail.weight_grams != null ? `${printMaterialDetail.weight_grams} جرام` : "—"
      const materialWeightValue = `${materialLabelPrint} - ${weightStr}`
      const colorsPart =
        printColorOptionsForPrintMaterial.find((c) => c.value === printColors)?.label ??
        PRINT_COLORS_BY_MATERIAL.find((c) => c.value === printColors)?.label ??
        PRINT_COLORS.find((c) => c.value === printColors)?.label ??
        printColors ??
        "—"
      const facesPart = facesLabel(printFaces, pdfPaper)
      const routeLabel =
        printerOptions.find((o) => o.value === printer)?.label ??
        machines.find((m) => String(m.id) === printer)?.name ??
        printer
      const pm = machineByStepType["طباعة"] ?? null
      const printMachineDisplayName = pm?.name ?? routeLabel ?? "—"
      const printDescriptionLines: { label: string; value: string }[] = [
        { label: "عدد الصفحات", value: String(pages) },
        { label: "خامة - وزن", value: materialWeightValue },
        { label: "المقاس", value: sizeLabelPrint },
        { label: "سعر الورقة (الخامة)", value: `${matUnit.toFixed(2)} ج.م` },
        { label: "عدد ورق النسخة الواحدة", value: sheetsPerCopy.toFixed(2).replace(/\.?0+$/, "") },
        { label: "كمية الورق الفعلي", value: String(paperQty) },
        { label: "عدد النسخ", value: String(copies) },
        { label: "الألوان", value: colorsPart },
        { label: "أوجه الطباعة", value: pdfPaper ? (pdfPaper.allDuplex ? "2" : pdfPaper.anyDuplex ? "1+2" : "1") : printFaces },
        { label: "أوجه الطباعة (نص)", value: facesPart },
        { label: "ماكينة الطباعة", value: printMachineDisplayName },
      ]
      printDescriptionLines.push(
        { label: "stock_material_id", value: String(printMaterialId) },
        { label: "stock_size_id", value: String(printSize) },
        { label: "stock_quantity", value: String(paperQty) },
        { label: "stock_source", value: deductFromClientInventory ? "client" : "company" },
      )
      if (deductFromClientInventory) {
        printDescriptionLines.push({ label: "مصدر الخامة", value: "مخزون العميل" })
      }
      if (pm) {
        printDescriptionLines.push({ label: "machine_id", value: String(pm.id) })
        if (pm.printer_group_id != null && pm.printer_group_id !== undefined) {
          printDescriptionLines.push({ label: "printer_group_id", value: String(pm.printer_group_id) })
        }
      }
      let printClickPerSheet = 0
      if (printer && paperQty > 0) {
        const group = (printerGroups ?? []).find((g) => String(g.id) === printer)
        const machineFallback = printerIsFromMachines
          ? machines.find((m) => String(m.id) === printer)
          : null
        const pricingEntry = group ?? machineFallback
        if (pricingEntry && (pricingEntry as { price?: number | null }).price != null) {
          const baseClick = Number((pricingEntry as { price: number }).price)
          // وجهين → الماكينة تطبع مرتين لكل ورقة فعلية، فتُضاعَف الكلكة
          printClickPerSheet = baseClick * faceClicks
          const entryName = (pricingEntry as { name: string }).name
          printDescriptionLines.push(
            { label: "تسعير الماكينة", value: entryName },
            {
              label: "كلكة الماكينة لكل ورقة",
              value: formatClickPerSheet(printClickPerSheet, baseClick, faceClicks),
            }
          )
        }
      }
      const copyUnitPrice =
        sheetsPerCopy * matUnit + (printClickPerSheet > 0 ? sheetsPerCopy * printClickPerSheet : 0)
      const printTotal = deductFromClientInventory ? 0 : copyUnitPrice * copies
      printDescriptionLines.push({
        label: "سعر النسخة الواحدة (تقديري)",
        value: `${copyUnitPrice.toFixed(2)} ج.م`,
      })
      byStep.طباعة = {
        sectionTitle: MANUAL_STEP_SECTION_TITLES.طباعة,
        parts: [
          {
            label: printPartLabel,
            descriptionLines: printDescriptionLines,
            quantity: Math.max(1, copies),
            unitPrice: copyUnitPrice,
            total: printTotal,
          },
        ],
      }
    } else if (printer && paperQty > 0) {
      const group = (printerGroups ?? []).find((g) => String(g.id) === printer)
      const machineFallback = printerIsFromMachines
        ? machines.find((m) => String(m.id) === printer)
        : null
      const pricingEntry = group ?? machineFallback
      if (pricingEntry && (pricingEntry as { price?: number | null }).price != null) {
        const baseUnit = Number((pricingEntry as { price: number }).price)
        // وجهين → كلكة مضاعفة
        const pUnit = baseUnit * faceClicks
        const entryName = (pricingEntry as { name: string }).name
        const copyUnit = sheetsPerCopy * pUnit
        const total = copyUnit * copies
        const pmOnly = machineByStepType["طباعة"] ?? null
        const lines: { label: string; value: string }[] = [
          { label: "عدد الصفحات", value: String(pages) },
          { label: "الماكينة", value: entryName },
          {
            label: "كلكة لكل ورقة",
            value: formatClickPerSheet(pUnit, baseUnit, faceClicks),
          },
          { label: "عدد ورق النسخة الواحدة", value: sheetsPerCopy.toFixed(2).replace(/\.?0+$/, "") },
          { label: "عدد النسخ", value: String(copies) },
          { label: "سعر النسخة الواحدة", value: `${copyUnit.toFixed(2)} ج.م` },
          { label: "ماكينة الطباعة", value: pmOnly?.name ?? entryName },
        ]
        if (pmOnly) {
          lines.push({ label: "machine_id", value: String(pmOnly.id) })
          if (pmOnly.printer_group_id != null && pmOnly.printer_group_id !== undefined) {
            lines.push({ label: "printer_group_id", value: String(pmOnly.printer_group_id) })
          }
        }
        byStep.طباعة = {
          sectionTitle: MANUAL_STEP_SECTION_TITLES.طباعة,
          parts: [
            {
              label: printPartLabel,
              descriptionLines: lines,
              quantity: Math.max(1, copies),
              unitPrice: copyUnit,
              total,
            },
          ],
        }
      }
    }

    // 2. السلوفان: وجه واحد = (سعر السلوفان×نسخ) + (كلكة ماكينة×نسخ) | وجهين = وجه واحد × 2
    if (slovan !== "0" && slovan && paperQty > 0 && copies > 0) {
      const SLOVAN_SEP = "::"
      const idx = slovan.indexOf(SLOVAN_SEP)
      const slovanTypeId = idx >= 0 ? slovan.slice(0, idx) : slovan
      const slovanSizeId = idx >= 0 ? slovan.slice(idx + SLOVAN_SEP.length) : ""
      const slovanRows = slovanPricing.filter(
        (p) => p.typeId === slovanTypeId && (p.sizeId === slovanSizeId || p.sizeLabel === slovanSizeId)
      )
      const slovanRow = slovanRows[0]
      const slovanLabel = slovanRow
        ? `${slovanRow.typeLabel ?? slovanTypeId} - ${slovanRow.sizeLabel ?? slovanSizeId}`
        : slovan
      const basePerCopy = slovanRows.length ? findPriceInRange(slovanRows, copies) : 0
      const slovanMachine = machineByStepType["سلوفان"] ?? null
      const mClick = machineClickForId(slovanMachine?.id ?? null)
      const processTotal = basePerCopy * copies
      const clickTotal = mClick * copies
      const oneFace = processTotal + clickTotal
      const isTwoFace = slovanFaces === "2"
      const total = isTwoFace ? oneFace * 2 : oneFace
      const unitPrice = total / copies
      const facesLabel = isTwoFace ? "وجهين" : "وجه واحد"
      const slovanDesc: { label: string; value: string }[] = [
        { label: "النوع", value: slovanLabel },
        { label: "الأوجه", value: facesLabel },
        { label: "أوجه السلوفان", value: slovanFaces },
        { label: "عدد النسخ", value: String(copies) },
        { label: "سعر السلوفان (من جدول التسعير حسب النسخ)", value: `${basePerCopy.toFixed(2)} ج.م/نسخ` },
        { label: "إجمالي سعر السلوفان (× نسخ)", value: `${processTotal.toFixed(2)} ج.م` },
        { label: "سعر الكلكة (ماكينة السلوفان)", value: `${mClick.toFixed(2)} ج.م/نسخ` },
        { label: "إجمالي الكلكات (× نسخ)", value: `${clickTotal.toFixed(2)} ج.م` },
        { label: "إجمالي «وجه واحد» (عملية+كلكات)", value: `${oneFace.toFixed(2)} ج.م` },
        {
          label: isTwoFace ? "إجمالي السلوفان (وجهين = وجه واحد × 2)" : "إجمالي السلوفان (وجه واحد)",
          value: `${total.toFixed(2)} ج.م`,
        },
      ]
      appendOptionalMachineLines(slovanDesc, "ماكينة السلوفان", slovanMachine?.id ?? null, machines)
      byStep.سلوفان = {
        sectionTitle: MANUAL_STEP_SECTION_TITLES.سلوفان,
        parts: [
          {
            label: MANUAL_STEP_SECTION_TITLES.سلوفان,
            descriptionLines: slovanDesc,
            quantity: copies,
            unitPrice,
            total,
          },
        ],
      }
    }

    const ordered: PreProductionSection[] = []
    if (byStep.طباعة) ordered.push(byStep.طباعة)
    if (byStep.سلوفان) ordered.push(byStep.سلوفان)
    return ordered
  }

  /** Every selected priced step must have a non-zero price from material_* / تسعير tables (or services). */
  const validateManualPrintPricing = (): string | null => {
    const pages = parseInt(pageCount, 10) || 0
    const copies = parseInt(copyCount, 10) || 0
    const rawPaper = pages * copies
    const paperQty = paperQtyFromCounts(rawPaper, printFaces, pdfPaper)

    if (printMaterialId && printMaterialId !== "0" && printSize && printMaterialDetail && paperQty > 0) {
      const sizeLabelPrint = printSizeOptions.find((o) => o.value === printSize)?.label ?? printSize
      const sizeNameFromFull = productSizesFull?.find((s) => String(s.id) === printSize)?.name
      const sizeNamePrint =
        sizeNameFromFull ?? (sizeLabelPrint.replace(/\s*\([^)]*\)\s*$/, "").trim() || printSize)
      const pricingRow = materialPricing.find(
        (p) =>
          String(p.product_material_id) === printMaterialId &&
          (p.size === printSize || p.sizeLabel === printSize || p.size === sizeNamePrint || p.sizeLabel === sizeNamePrint)
      )
      if (!deductFromClientInventory) {
        if (!pricingRow || (parseFloat(String(pricingRow.price)) || 0) <= 0) {
          return "لا يوجد تسعير في قاعدة البيانات للخامة والمقاس المختارين. راجع تسعير الخامة حسب المقاس من إعدادات المصنع."
        }
      }
      if (printer && paperQty > 0) {
        const group = (printerGroups ?? []).find((g) => String(g.id) === printer)
        const machineFallback = printerIsFromMachines
          ? machines.find((m) => String(m.id) === printer)
          : null
        const pricingEntry = group ?? machineFallback
        if (pricingEntry && (pricingEntry as { price?: number | null }).price != null) {
          const pUnit = Number((pricingEntry as { price: number }).price)
          if (pUnit <= 0) {
            return "سعر ماكينة الطباعة المختارة يجب أن يكون أكبر من صفر في قاعدة البيانات."
          }
        }
      }
    } else if (printer && paperQty > 0) {
      const group = (printerGroups ?? []).find((g) => String(g.id) === printer)
      const machineFallback = printerIsFromMachines
        ? machines.find((m) => String(m.id) === printer)
        : null
      const pricingEntry = group ?? machineFallback
      if (!pricingEntry || (pricingEntry as { price?: number | null }).price == null) {
        return "اختر خامة ومقاساً لهما تسعير، أو ماكينة لها سعر في قاعدة البيانات."
      }
      if (Number((pricingEntry as { price: number }).price) <= 0) {
        return "سعر ماكينة الطباعة المختارة يجب أن يكون أكبر من صفر."
      }
    }

    if (slovan !== "0" && slovan && paperQty > 0 && copies > 0) {
      const SLOVAN_SEP = "::"
      const idx = slovan.indexOf(SLOVAN_SEP)
      const slovanTypeId = idx >= 0 ? slovan.slice(0, idx) : slovan
      const slovanSizeId = idx >= 0 ? slovan.slice(idx + SLOVAN_SEP.length) : ""
      const slovanRows = slovanPricing.filter(
        (p) => p.typeId === slovanTypeId && (p.sizeId === slovanSizeId || p.sizeLabel === slovanSizeId)
      )
      const basePerCopy = slovanRows.length ? findPriceInRange(slovanRows, copies) : 0
      const m = machineClickForId(machineByStepType["سلوفان"]?.id ?? null)
      const oneFace = basePerCopy * copies + m * copies
      const total = (slovanFaces === "2" ? 2 : 1) * oneFace
      if (total <= 0) {
        return "تسعير السلوفان المختار غير مكتمل في قاعدة البيانات (أو السعر لنطاق عدد النسخ صفر) أو تسعير الماكينة."
      }
    }

    return null
  }

  const validateDynamicPrintingQuantities = (): string | null => {
    if (!selectedProduct) return null
    const keys = collectDynamicGroupKeys(selectedProduct).filter((k) => k.endsWith("_tiba3a"))
    for (const k of keys) {
      const v = dynamicValues[k] ?? {}
      const n = readPrintingEffectiveQtyFromVals(v)
      if (n <= 0) {
        return "يرجى إدخال عدد صفحات ونسخ صحيحين لكل مجموعة طباعة (عدد الورق يجب أن يكون أكبر من صفر)"
      }
    }
    return null
  }

  const buildDynamicProductSections = (): PreProductionSection[] => {
    if (!selectedProduct) return []
    const sections: PreProductionSection[] = []
    /** تسعيرة القص/البشر المثبتة (pin_price) — مرة واحدة لكل «إضافة» حتى مع تعدد الأجزاء أو التجميع */
    let pinnedQasCharged = false
    let pinnedBashrCharged = false
    const pname = selectedProduct.name
    const productId = selectedProduct.id
    const mMap = machineByStepType
    const othAuto = mMap["اخرى"] ?? null

    const resolveMat = (id: unknown) =>
      printMaterialOptions.find((o) => o.value === String(id))?.label ?? (id ? String(id) : "—")
    const resolveSz = (id: unknown) =>
      printSizeOptions.find((o) => o.value === String(id))?.label ?? (id ? String(id) : "—")
    const resolvePrinter = (id: unknown) => {
      if (!id) return "—"
      const fromGroups = printerOptions.find((o) => o.value === String(id))?.label
      if (fromGroups) return fromGroups
      return machines.find((m) => String(m.id) === String(id))?.name ?? String(id)
    }
    const resolveMachine = (id: unknown) =>
      machines.find((m) => String(m.id) === String(id))?.name ?? (id ? String(id) : "—")
    const resolveCoverMat = (id: unknown) =>
      coverMaterialOptions.find((o) => o.value === String(id))?.label ?? (id ? String(id) : "—")

    const readQty = (gk: string) => {
      const v = dynamicValues[gk] ?? {}
      const pages = parseInt(String(v.print_pages ?? "0"), 10) || 0
      const faces = String(v.print_faces ?? "1")
      const gross = pages * productCopies
      return faces === "2" ? Math.ceil(gross / 2) : gross
    }

    /** Number of copies — always equals productCopies in product mode */
    const getCopies = (_gk: string): number => productCopies

    /**
     * Compute unitPrice + total for finish steps (slofan / rega / tajleed) in product mode.
     * Mirrors the manual-mode formulas in buildCurrentSections.
     */
    const resolveFinishPricing = (
      type: "slofan" | "rega" | "tajleed",
      v: Record<string, string | number | null>,
      copies: number
    ): { unitPrice: number; total: number } => {
      if (copies <= 0) return { unitPrice: 0, total: 0 }
      const sk: FinishStepKey = type
      const autoM = machineForFinishStepKey(mMap, sk)
      const mClick = machineClickForId(autoM?.id ?? null)
      if (type === "slofan") {
        const SLOVAN_SEP = "::"
        const sv = String(v.slovan_value ?? "")
        const si = sv.indexOf(SLOVAN_SEP)
        const typeId = si >= 0 ? sv.slice(0, si) : sv
        const sizeId = si >= 0 ? sv.slice(si + SLOVAN_SEP.length) : ""
        const rows = slovanPricing.filter(
          (p) => p.typeId === typeId && (p.sizeId === sizeId || p.sizeLabel === sizeId)
        )
        const base = rows.length ? findPriceInRange(rows, copies) : 0
        const oneFace = base * copies + mClick * copies
        const total = String(v.slovan_faces) === "2" ? oneFace * 2 : oneFace
        return { unitPrice: copies > 0 ? total / copies : 0, total }
      }
      if (type === "rega") {
        const rows = rigPricing.filter((p) => p.typeId === String(v.rig_type_id ?? ""))
        const base = findPriceInRange(rows, copies)
        const total = base * copies + mClick * copies
        return { unitPrice: copies > 0 ? total / copies : 0, total }
      }
      if (type === "tajleed") {
        const row = bindingPricing.find((p) => String(p.id) === String(v.binding_value ?? ""))
        const base = row ? findPriceInRange([row], copies) : 0
        const total = base * copies + mClick * copies
        return { unitPrice: copies > 0 ? total / copies : 0, total }
      }
      return { unitPrice: 0, total: 0 }
    }

    const printingPartRow = (gk: string, quantity: number): PreProductionPartRow | null => {
      if (quantity <= 0) return null
      const v = dynamicValues[gk] ?? {}
      const pagesStr =
        v.print_pages === null || v.print_pages === undefined || v.print_pages === ""
          ? "—"
          : String(v.print_pages)
      const colorsLabel =
        PRINT_COLORS_BY_MATERIAL.find((c) => c.value === String(v.print_colors))?.label ??
        String(v.print_colors ?? "—")
      const facesLabel =
        v.print_faces === "2" || v.print_faces === 2 ? "وجهين" : v.print_faces ? "وجه واحد" : "—"
      const lines: PreProductionDescriptionLine[] = [
        { label: "عدد الصفحات", value: pagesStr },
        { label: "عدد النسخ", value: String(productCopies) },
        { label: "عدد الورق", value: String(quantity) },
        { label: "خامة", value: resolveMat(v.material_id) },
        { label: "مقاس", value: resolveSz(v.size_id) },
        { label: "أوجه الطباعة", value: facesLabel },
        { label: "ألوان الطباعة", value: colorsLabel },
        { label: "ماكينة الطباعة", value: (mMap["طباعة"]?.name ?? resolvePrinter(v.printer_group_id)) || "—" },
        { label: "الكمية الفعلية", value: String(quantity) },
      ]
      if (Number(v.material_id) > 0) {
        lines.push(
          { label: "stock_material_id", value: String(v.material_id) },
          { label: "stock_size_id", value: String(Number(v.size_id) || 0) },
          { label: "stock_quantity", value: String(quantity) },
          { label: "stock_source", value: "company" },
        )
      }

      // ── Compute real pricing (mirrors manual mode buildCurrentSections §1) ──
      const copies = productCopies
      const sheetsPerCopy = copies > 0 ? quantity / copies : 0
      const sizeId = String(v.size_id ?? "")
      const matId = String(v.material_id ?? "")
      const sizeLbl = (printSizeOptions.find((o) => o.value === sizeId)?.label ?? sizeId)
        .replace(/\s*\([^)]*\)\s*$/, "").trim() || sizeId
      const pricingRow = materialPricing.find(
        (p) =>
          String(p.product_material_id) === matId &&
          (p.size === sizeId || p.sizeLabel === sizeId || p.size === sizeLbl || p.sizeLabel === sizeLbl)
      )
      const matUnit = pricingRow ? parseFloat(String(pricingRow.price)) || 0 : 0
      let printClickPerSheet = 0
      if (v.printer_group_id) {
        const pgId = String(v.printer_group_id)
        const group = (printerGroups ?? []).find((g) => String(g.id) === pgId)
        const machineFallback = machines.find((m) => String(m.id) === pgId)
        const entry = group ?? machineFallback
        if (entry && (entry as { price?: number | null }).price != null) {
          const baseClick = Number((entry as { price: number }).price)
          // وجهين → machine runs twice per physical sheet
          printClickPerSheet = (v.print_faces === "2" || v.print_faces === 2) ? baseClick * 2 : baseClick
        }
      }
      const copyUnitPrice =
        sheetsPerCopy * matUnit + (printClickPerSheet > 0 ? sheetsPerCopy * printClickPerSheet : 0)
      const printTotal = copyUnitPrice * copies

      const printAuto = mMap["طباعة"] ?? null
      const printerGroupMeta =
        printAuto?.printer_group_id != null && printAuto.printer_group_id !== undefined
          ? printAuto.printer_group_id
          : v.printer_group_id
      const metaV: Record<string, string | number | null> = {
        ...(v as Record<string, string | number | null>),
        machine_id: printAuto?.id ?? null,
        printer_group_id: printerGroupMeta as string | number | null,
      }

      return {
        label: TIBA3A_LABEL,
        descriptionLines: appendMetadataToDescriptionLines(lines, metaV, {
          includePrinterGroup:
            printerGroupMeta != null && String(printerGroupMeta).trim() !== "",
        }),
        quantity,
        unitPrice: copyUnitPrice,
        total: printTotal,
      }
    }

    const parts = selectedProduct.parts ?? []
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]
      const flags = readPartFlags(p)
      const rowParts: PreProductionPartRow[] = []
      let pipelineStage = 0
      if (flags.tiba3a) {
        const gk = `part_${i}_tiba3a`
        const po = printingPartRow(gk, readQty(gk))
        if (po) {
          po.descriptionLines = appendProductionPipelineMeta(po.descriptionLines ?? [], productId, i, pipelineStage++)
          rowParts.push(po)
        }
      }
      const order = p?.steps_order ?? []
      let taghlefBuiltInOrder = false

      /** Build and push the التغليف row at the current pipeline position */
      const pushTaghlefRow = () => {
        const gk = `part_${i}_taghlef`
        const v = dynamicValues[gk] ?? {}
        const tqty = Number(v.quantity ?? 0) || productCopies
        if (tqty > 0) {
          const tgAuto = machineForTaghlefPackaging(mMap)
          const mClick = machineClickForId(tgAuto?.id ?? null)
          const sizeId = String(v.size_id ?? "")
          const coverRows = (coverSizePricing ?? []).filter((r) => String(r.sizeId) === sizeId)
          const basePrice = coverRows.length ? findPriceInRange(coverRows, tqty) : 0
          const taghlefTotal = basePrice * tqty + mClick * tqty
          const taghlefUnit = tqty > 0 ? taghlefTotal / tqty : 0
          rowParts.push({
            label: TAGHLEF_LABEL,
            descriptionLines: appendProductionPipelineMeta(
              appendMetadataToDescriptionLines(
                [
                  { label: "نوع التغليف", value: resolveCoverMat(v.cover_type_id) },
                  { label: "مقاس التغليف", value: String(v.size_id ?? "—") },
                  { label: "ماكينة التغليف", value: resolveMachine(tgAuto?.id ?? null) },
                  { label: "الكمية", value: String(tqty) },
                ],
                { ...v, machine_id: tgAuto?.id ?? null }
              ),
              productId,
              i,
              pipelineStage++
            ),
            quantity: tqty,
            unitPrice: taghlefUnit,
            total: taghlefTotal,
          })
        }
      }

      for (const lb of order) {
        // التغليف is not a FinishStepKey — handle it separately to respect steps_order
        if (lb.trim() === "التغليف") {
          if (flags.taghlef) {
            taghlefBuiltInOrder = true
            pushTaghlefRow()
          }
          continue
        }
        const sk = finishLabelToStepKey(lb, "part")
        if (!sk || !partFinishFlagOn(flags, sk)) continue
        const gk = `part_${i}_${sk}`
        const v = dynamicValues[gk] ?? {}
        const qty = inheritQtyForPart(dynamicValues, i)
        const partCopies = getCopies(`part_${i}_tiba3a`)
        if (sk === "slofan") {
          const slovanLabel =
            slovanOptionsWithPrice.find((o) => o.value === String(v.slovan_value ?? ""))?.label ??
            String(v.slovan_value ?? "—")
          const facesL = v.slovan_faces === "2" ? "وجهين" : "وجه واحد"
          const slPricing = resolveFinishPricing("slofan", v, partCopies)
          const slAuto = machineForFinishStepKey(mMap, "slofan")
          rowParts.push({
            label: stepKeyToArabicLabel(sk),
            descriptionLines: appendProductionPipelineMeta(
              appendMetadataToDescriptionLines(
                [
                  { label: "نوع السلوفان", value: slovanLabel },
                  { label: "أوجه السلوفان", value: facesL },
                  { label: "عدد النسخ", value: String(productCopies) },
                  { label: "ماكينة السلوفان", value: resolveMachine(slAuto?.id ?? null) },
                ],
                { ...v, machine_id: slAuto?.id ?? null }
              ),
              productId,
              i,
              pipelineStage++
            ),
            quantity: partCopies > 0 ? partCopies : qty,
            unitPrice: slPricing.unitPrice,
            total: slPricing.total,
          })
        } else if (sk === "rega") {
          const rigLabel =
            rigOptions.find((o) => o.value === String(v.rig_type_id ?? ""))?.label ??
            String(v.rig_type_id ?? "—")
          const rgPricing = resolveFinishPricing("rega", v, partCopies)
          const rgAuto = machineForFinishStepKey(mMap, "rega")
          rowParts.push({
            label: stepKeyToArabicLabel(sk),
            descriptionLines: appendProductionPipelineMeta(
              appendMetadataToDescriptionLines(
                [
                  { label: "نوع الريجة", value: rigLabel },
                  { label: "عدد النسخ", value: String(productCopies) },
                  { label: "ماكينة الريجة", value: resolveMachine(rgAuto?.id ?? null) },
                ],
                { ...v, machine_id: rgAuto?.id ?? null }
              ),
              productId,
              i,
              pipelineStage++
            ),
            quantity: partCopies > 0 ? partCopies : qty,
            unitPrice: rgPricing.unitPrice,
            total: rgPricing.total,
          })
        } else if (sk === "tajleed") {
          const bindLabel =
            bindingOptionsFromPricing.find((o) => o.value === String(v.binding_value ?? ""))?.label ??
            String(v.binding_text ?? v.binding_value ?? "—")
          const tjAuto = machineForFinishStepKey(mMap, "tajleed")
          rowParts.push({
            label: stepKeyToArabicLabel(sk),
            descriptionLines: appendProductionPipelineMeta(
              appendMetadataToDescriptionLines(
                [
                  { label: "نوع التجليد", value: bindLabel },
                  { label: "عدد النسخ", value: String(productCopies) },
                  { label: "ماكينة التجليد", value: resolveMachine(tjAuto?.id ?? null) },
                ],
                { ...v, machine_id: tjAuto?.id ?? null }
              ),
              productId,
              i,
              pipelineStage++
            ),
            quantity: partCopies > 0 ? partCopies : qty,
            ...resolveFinishPricing("tajleed", v, partCopies),
          })
        } else if (sk === "qas_taarish") {
          const pinned = resolvePinnedAutoServiceCost(qassGroup)
          if (pinned) {
            // Price only on the first occurrence; subsequent parts get 0 (tracking only, no duplicate charge)
            const unit = pinnedQasCharged ? 0 : pinned.price
            const tot = unit * productCopies
            if (!pinnedQasCharged) pinnedQasCharged = true
            const metaQasPinned: Record<string, string | number | null> = {
              ...v,
              machine_id: othAuto?.id ?? null,
              printer_group_id: (othAuto?.printer_group_id ?? null) as number | string | null,
            }
            rowParts.push({
              label: stepKeyToArabicLabel(sk),
              descriptionLines: appendProductionPipelineMeta(
                appendMetadataToDescriptionLines(
                  [
                    { label: "النوع", value: pinned.name },
                    { label: "تكلفة تلقائية", value: "نعم" },
                    { label: "عدد النسخ", value: String(productCopies) },
                    ...(othAuto ? [{ label: "ماكينة", value: othAuto.name }] : []),
                  ],
                  metaQasPinned,
                  {
                    includePrinterGroup:
                      metaQasPinned.printer_group_id != null &&
                      String(metaQasPinned.printer_group_id).trim() !== "",
                  }
                ),
                productId,
                i,
                pipelineStage++
              ),
              quantity: productCopies,
              unitPrice: unit,
              total: tot,
            })
          }
        } else if (sk === "bashr") {
          const pinnedB = resolvePinnedAutoServiceCost(bashrServiceGroup)
          if (pinnedB) {
            // Price only on the first occurrence; subsequent parts get 0 (tracking only, no duplicate charge)
            const unitB = pinnedBashrCharged ? 0 : pinnedB.price
            const totB = unitB * productCopies
            if (!pinnedBashrCharged) pinnedBashrCharged = true
            const metaBashrPinned: Record<string, string | number | null> = {
              ...v,
              machine_id: othAuto?.id ?? null,
              printer_group_id: (othAuto?.printer_group_id ?? null) as number | string | null,
            }
            rowParts.push({
              label: stepKeyToArabicLabel(sk),
              descriptionLines: appendProductionPipelineMeta(
                appendMetadataToDescriptionLines(
                  [
                    { label: "النوع", value: pinnedB.name },
                    { label: "تكلفة تلقائية", value: "نعم" },
                    { label: "عدد النسخ", value: String(productCopies) },
                    ...(othAuto ? [{ label: "ماكينة", value: othAuto.name }] : []),
                  ],
                  metaBashrPinned,
                  {
                    includePrinterGroup:
                      metaBashrPinned.printer_group_id != null &&
                      String(metaBashrPinned.printer_group_id).trim() !== "",
                  }
                ),
                productId,
                i,
                pipelineStage++
              ),
              quantity: productCopies,
              unitPrice: unitB,
              total: totB,
            })
          }
        }
      }
      // Fallback: if التغليف is enabled but was not found in steps_order, append at end
      if (flags.taghlef && !taghlefBuiltInOrder) {
        pushTaghlefRow()
      }
      if (rowParts.length > 0) {
        sections.push({ sectionTitle: partTitle(pname, p, i), parts: rowParts })
      }
    }

    const af = readAssemblyFlags(selectedProduct)
    const aRows: PreProductionPartRow[] = []
    let assemblyPipelineStage = 0
    if (af.tiba3a) {
      const gk = "assembly_tiba3a"
      const po = printingPartRow(gk, readQty(gk))
      if (po) {
        po.descriptionLines = appendProductionPipelineMeta(
          po.descriptionLines ?? [],
          productId,
          0,
          assemblyPipelineStage++,
          { isAssembly: true }
        )
        aRows.push(po)
      }
    }
    const aOrder = selectedProduct.assembly?.steps_order ?? []
    let taghlefBuiltInAsmOrder = false

    /** Build and push the assembly التغليف row at the current pipeline position */
    const pushAsmTaghlefRow = () => {
      const gk = "assembly_taghlef"
      const v = dynamicValues[gk] ?? {}
      const tqty = Number(v.quantity ?? 0) || productCopies
      if (tqty > 0) {
        const tgAutoA = machineForTaghlefPackaging(mMap)
        const mClickA = machineClickForId(tgAutoA?.id ?? null)
        const sizeIdA = String(v.size_id ?? "")
        const coverRowsA = (coverSizePricing ?? []).filter((r) => String(r.sizeId) === sizeIdA)
        const basePriceA = coverRowsA.length ? findPriceInRange(coverRowsA, tqty) : 0
        const taghlefTotalA = basePriceA * tqty + mClickA * tqty
        const taghlefUnitA = tqty > 0 ? taghlefTotalA / tqty : 0
        aRows.push({
          label: TAGHLEF_LABEL,
          descriptionLines: appendProductionPipelineMeta(
            appendMetadataToDescriptionLines(
              [
                { label: "نوع التغليف", value: resolveCoverMat(v.cover_type_id) },
                { label: "مقاس التغليف", value: String(v.size_id ?? "—") },
                { label: "ماكينة التغليف", value: resolveMachine(tgAutoA?.id ?? null) },
                { label: "الكمية", value: String(tqty) },
              ],
              { ...v, machine_id: tgAutoA?.id ?? null }
            ),
            productId,
            0,
            assemblyPipelineStage++,
            { isAssembly: true }
          ),
          quantity: tqty,
          unitPrice: taghlefUnitA,
          total: taghlefTotalA,
        })
      }
    }

    for (const lb of aOrder) {
      // التغليف is not a FinishStepKey — handle it separately to respect steps_order
      if (lb.trim() === "التغليف") {
        if (af.taghlef) {
          taghlefBuiltInAsmOrder = true
          pushAsmTaghlefRow()
        }
        continue
      }
      const sk = finishLabelToStepKey(lb, "assembly")
      if (!sk || !assemblyFinishFlagOn(af, sk)) continue
      const gk = `assembly_${sk}`
      const v = dynamicValues[gk] ?? {}
      const qty = inheritQtyAssembly(dynamicValues, selectedProduct)
      const assemblyCopies = getCopies("assembly_tiba3a")
      if (sk === "slofan") {
        const slovanLabel =
          slovanOptionsWithPrice.find((o) => o.value === String(v.slovan_value ?? ""))?.label ??
          String(v.slovan_value ?? "—")
        const facesL = v.slovan_faces === "2" ? "وجهين" : "وجه واحد"
        const slPricingA = resolveFinishPricing("slofan", v, assemblyCopies)
        const slAutoA = machineForFinishStepKey(mMap, "slofan")
        aRows.push({
          label: stepKeyToArabicLabel(sk),
          descriptionLines: appendProductionPipelineMeta(
            appendMetadataToDescriptionLines(
              [
                { label: "نوع السلوفان", value: slovanLabel },
                { label: "أوجه السلوفان", value: facesL },
                { label: "عدد النسخ", value: String(productCopies) },
                { label: "ماكينة السلوفان", value: resolveMachine(slAutoA?.id ?? null) },
              ],
              { ...v, machine_id: slAutoA?.id ?? null }
            ),
            productId,
            0,
            assemblyPipelineStage++,
            { isAssembly: true }
          ),
          quantity: assemblyCopies > 0 ? assemblyCopies : qty,
          unitPrice: slPricingA.unitPrice,
          total: slPricingA.total,
        })
      } else if (sk === "rega") {
        const rigLabel =
          rigOptions.find((o) => o.value === String(v.rig_type_id ?? ""))?.label ??
          String(v.rig_type_id ?? "—")
        const rgPricingA = resolveFinishPricing("rega", v, assemblyCopies)
        const rgAutoA = machineForFinishStepKey(mMap, "rega")
        aRows.push({
          label: stepKeyToArabicLabel(sk),
          descriptionLines: appendProductionPipelineMeta(
            appendMetadataToDescriptionLines(
              [
                { label: "نوع الريجة", value: rigLabel },
                { label: "عدد النسخ", value: String(productCopies) },
                { label: "ماكينة الريجة", value: resolveMachine(rgAutoA?.id ?? null) },
              ],
              { ...v, machine_id: rgAutoA?.id ?? null }
            ),
            productId,
            0,
            assemblyPipelineStage++,
            { isAssembly: true }
          ),
          quantity: assemblyCopies > 0 ? assemblyCopies : qty,
          unitPrice: rgPricingA.unitPrice,
          total: rgPricingA.total,
        })
      } else if (sk === "tajleed") {
          const bindLabel =
            bindingOptionsFromPricing.find((o) => o.value === String(v.binding_value ?? ""))?.label ??
            String(v.binding_text ?? v.binding_value ?? "—")
        const tjPricingA = resolveFinishPricing("tajleed", v, assemblyCopies)
        const tjAutoA = machineForFinishStepKey(mMap, "tajleed")
        aRows.push({
          label: stepKeyToArabicLabel(sk),
          descriptionLines: appendProductionPipelineMeta(
            appendMetadataToDescriptionLines(
              [
                { label: "نوع التجليد", value: bindLabel },
                { label: "عدد النسخ", value: String(productCopies) },
                { label: "ماكينة التجليد", value: resolveMachine(tjAutoA?.id ?? null) },
              ],
              { ...v, machine_id: tjAutoA?.id ?? null }
            ),
            productId,
            0,
            assemblyPipelineStage++,
            { isAssembly: true }
          ),
          quantity: assemblyCopies > 0 ? assemblyCopies : qty,
          unitPrice: tjPricingA.unitPrice,
          total: tjPricingA.total,
        })
      } else if (sk === "qas_taarish") {
        const pinnedA = resolvePinnedAutoServiceCost(qassGroup)
        if (pinnedA) {
          // Price only on the first occurrence; subsequent entries are tracking-only (0 price)
          const unitA = pinnedQasCharged ? 0 : pinnedA.price
          const totA = unitA * productCopies
          if (!pinnedQasCharged) pinnedQasCharged = true
          const metaQasA: Record<string, string | number | null> = {
            ...v,
            machine_id: othAuto?.id ?? null,
            printer_group_id: (othAuto?.printer_group_id ?? null) as number | string | null,
          }
          aRows.push({
            label: stepKeyToArabicLabel(sk),
            descriptionLines: appendProductionPipelineMeta(
              appendMetadataToDescriptionLines(
                [
                  { label: "النوع", value: pinnedA.name },
                  { label: "تكلفة تلقائية", value: "نعم" },
                  { label: "عدد النسخ", value: String(productCopies) },
                  ...(othAuto ? [{ label: "ماكينة", value: othAuto.name }] : []),
                ],
                metaQasA,
                {
                  includePrinterGroup:
                    metaQasA.printer_group_id != null && String(metaQasA.printer_group_id).trim() !== "",
                }
              ),
              productId,
              0,
              assemblyPipelineStage++,
              { isAssembly: true }
            ),
            quantity: productCopies,
            unitPrice: unitA,
            total: totA,
          })
        }
      } else if (sk === "bashr") {
        const pinnedBA = resolvePinnedAutoServiceCost(bashrServiceGroup)
        if (pinnedBA) {
          // Price only on the first occurrence; subsequent entries are tracking-only (0 price)
          const unitBA = pinnedBashrCharged ? 0 : pinnedBA.price
          const totBA = unitBA * productCopies
          if (!pinnedBashrCharged) pinnedBashrCharged = true
          const metaBashrA: Record<string, string | number | null> = {
            ...v,
            machine_id: othAuto?.id ?? null,
            printer_group_id: (othAuto?.printer_group_id ?? null) as number | string | null,
          }
          aRows.push({
            label: stepKeyToArabicLabel(sk),
            descriptionLines: appendProductionPipelineMeta(
              appendMetadataToDescriptionLines(
                [
                  { label: "النوع", value: pinnedBA.name },
                  { label: "تكلفة تلقائية", value: "نعم" },
                  { label: "عدد النسخ", value: String(productCopies) },
                  ...(othAuto ? [{ label: "ماكينة", value: othAuto.name }] : []),
                ],
                metaBashrA,
                {
                  includePrinterGroup:
                    metaBashrA.printer_group_id != null && String(metaBashrA.printer_group_id).trim() !== "",
                }
              ),
              productId,
              0,
              assemblyPipelineStage++,
              { isAssembly: true }
            ),
            quantity: productCopies,
            unitPrice: unitBA,
            total: totBA,
          })
        }
      } else if (sk === "raqabet_jawda") {
        aRows.push({
          label: stepKeyToArabicLabel(sk),
          descriptionLines: appendProductionPipelineMeta(
            [{ label: "ملاحظات رقابة الجودة", value: String(v.notes ?? "—") }],
            productId,
            0,
            assemblyPipelineStage++,
            { isAssembly: true }
          ),
          quantity: qty,
          unitPrice: 0,
          total: 0,
        })
      }
    }
    // Fallback: if التغليف is enabled but not in assembly steps_order, append at end
    if (af.taghlef && !taghlefBuiltInAsmOrder) {
      pushAsmTaghlefRow()
    }
    if (aRows.length > 0) {
      sections.push({ sectionTitle: assemblyTitle(pname), parts: aRows })
    }

    return sections
  }

  const revokePdfPreview = (id: string) => {
    const url = pdfPreviewUrlsRef.current.get(id)
    if (!url) return
    URL.revokeObjectURL(url)
    pdfPreviewUrlsRef.current.delete(id)
  }

  const openPdfPreview = (entry: WorkOrderPdfEntry) => {
    let url = pdfPreviewUrlsRef.current.get(entry.id)
    if (!url) {
      url = URL.createObjectURL(entry.file)
      pdfPreviewUrlsRef.current.set(entry.id, url)
    }
    window.open(url, "_blank", "noopener,noreferrer")
  }

  const removePdfEntry = (id: string) => {
    revokePdfPreview(id)
    setPdfEntries((prev) => prev.filter((entry) => entry.id !== id))
  }

  const updatePdfFaces = (id: string, faces: PdfFaces) => {
    setPdfEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, faces } : entry)))
  }

  const updatePdfQuantity = (id: string, raw: string) => {
    if (raw.trim() === "") {
      setPdfEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, quantity: 0 } : entry)))
      return
    }
    const n = parseInt(raw, 10)
    if (!Number.isFinite(n) || n < 1) return
    setPdfEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, quantity: n } : entry)))
  }

  const addPdfFiles = async (list: FileList | File[]) => {
    const incoming = Array.from(list)
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (folderInputRef.current) folderInputRef.current.value = ""
    if (incoming.length === 0) return

    const rejected = incoming.filter((file) => !isPdfFile(file))
    const pdfs = incoming.filter(isPdfFile)
    if (pdfs.length === 0) {
      setPdfSizeError("يُقبل ملفات PDF فقط")
      setPdfPageCountError(null)
      return
    }

    const oversized = pdfs.filter((file) => file.size > MAX_PDF_FILE_BYTES)
    const sized = pdfs.filter((file) => file.size <= MAX_PDF_FILE_BYTES)
    if (sized.length === 0) {
      setPdfSizeError("كل الملفات أكبر من 2 جيجا. الحد الأقصى للملف الواحد 2 جيجا")
      return
    }

    const currentBytes = pdfEntries.reduce((sum, entry) => sum + entry.file.size, 0)
    const addedBytes = sized.reduce((sum, file) => sum + file.size, 0)
    if (currentBytes + addedBytes > MAX_PDF_TOTAL_BYTES) {
      setPdfSizeError(
        `حجم الملفات الإجمالي (${((currentBytes + addedBytes) / (1024 * 1024 * 1024)).toFixed(2)} جيجا) يتجاوز الحد الأقصى (2 جيجا)`
      )
      return
    }

    const notes: string[] = []
    if (rejected.length > 0) notes.push(`تم تجاهل ${rejected.length} ملف لأنها ليست PDF`)
    if (oversized.length > 0) notes.push(`تم تجاهل ${oversized.length} ملف أكبر من 2 جيجا`)
    setPdfSizeError(notes.length > 0 ? notes.join(" — ") : null)
    setPdfPageCountError(null)

    const defaultQty = Math.max(1, parseInt(copyCount, 10) || 1)
    const catalog = productMaterialsFull ?? []
    let suggestedMaterialId: string | null = null
    const pending: WorkOrderPdfEntry[] = sized.map((file) => {
      const hint = parseWorkOrderPdfFilename(file.name, catalog)
      // Size like 40.30 and trailing junk after koshi are skipped.
      if (!suggestedMaterialId && hint.materialId) suggestedMaterialId = hint.materialId
      return {
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
        file,
        pages: null,
        quantity: hint.quantity ?? defaultQty,
        faces: (hint.faces != null
          ? (hint.faces === "2"
              ? ((printMaterialId && printMaterialId !== "0"
                  ? duplexAllowed
                  : !hint.materialId || Boolean(catalog.find((m) => String(m.id) === hint.materialId)?.double_face))
                  ? "2"
                  : "1")
              : "1")
          : (printFaces === "2" && duplexAllowed ? "2" : "1")) as PdfFaces,
        fromFilename: hint.hasHints,
        filenameHint: formatWorkOrderPdfFilenameHint(hint),
      }
    })
    // Shared View 1 material: only auto-set when still empty so employee choices aren't overwritten.
    if (suggestedMaterialId && (!printMaterialId || printMaterialId === "0")) {
      setPrintMaterialId(suggestedMaterialId)
    }
    const firstQty = pending.find((e) => e.fromFilename && e.quantity > 0)?.quantity
    if (firstQty && (!copyCount || copyCount === "1")) {
      setCopyCount(String(firstQty))
    }
    const filenameColors = sized
      .map((file) => parseWorkOrderPdfFilename(file.name, catalog).colors)
      .find((colors) => colors != null)
    if (filenameColors) setPrintColors(filenameColors)
    const filenameFaces = sized
      .map((file) => parseWorkOrderPdfFilename(file.name, catalog).faces)
      .find((faces) => faces != null)
    if (filenameFaces) setPrintFaces(filenameFaces)

    setPdfEntries((prev) => [...prev, ...pending])

    const counted = await Promise.all(
      pending.map(async (entry) => {
        try {
          const pages = await countPdfPages(entry.file)
          return { id: entry.id, pages }
        } catch {
          return { id: entry.id, pages: -1 }
        }
      })
    )
    const failedIds = new Set(counted.filter((item) => item.pages < 0).map((item) => item.id))
    failedIds.forEach((id) => revokePdfPreview(id))
    const failedNames = pending.filter((entry) => failedIds.has(entry.id)).map((entry) => entry.file.name)
    const pagesById = new Map(counted.map((item) => [item.id, item.pages]))
    setPdfEntries((prev) =>
      prev.flatMap((entry) => {
        const pages = pagesById.get(entry.id)
        if (pages == null) return [entry]
        if (pages < 0) return []
        return [{ ...entry, pages }]
      })
    )
    if (failedNames.length > 0) {
      setPdfPageCountError(`تعذر قراءة ملف PDF: ${failedNames.join("، ")}`)
    }
  }

  /** Reset all form fields to defaults */
  const resetForm = () => {
    setPageCount("1")
    setCopyCount("1")
    setPrintMaterialId("0")
    setPrintSize("")
    setPrintFaces("1")
    setPrintColors("5")
    setSlovan("0")
    setSlovanFaces("1")
    setNotes("")
    setDeductFromClientInventory(false)
    setInventoryWarning(null)
    setUseCompanyForRemaining(false)
    pdfPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    pdfPreviewUrlsRef.current.clear()
    setPdfEntries([])
    setPdfSizeError(null)
    setPdfPageCountError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (folderInputRef.current) folderInputRef.current.value = ""
    setPrinter(defaultPrinterGroupId || "")
  }

  /** Handle "اضافة" button click — commit current item and reset form */
  const handleAddItem = () => {
    if (optionsLoading) return

    if (selectedProduct) {
      setDynamicProductQtyError(null)
      const qtyErr = validateDynamicPrintingQuantities()
      if (qtyErr) {
        setDynamicProductQtyError(qtyErr)
        const w = window as Window & { showToast?: (m: string, t: string) => void }
        w.showToast?.(qtyErr, "error")
        return
      }
      const dynSections = buildDynamicProductSections()
      if (dynSections.length === 0) {
        const msg = "لا توجد بيانات لإضافتها لهذا المنتج"
        const w = window as Window & { showToast?: (m: string, t: string) => void }
        w.showToast?.(msg, "error")
        return
      }
      if (variant === "print-paper" && onInventoryDeduction) {
        const printKeys = collectDynamicGroupKeys(selectedProduct).filter((k) => k.endsWith("_tiba3a"))
        const merged = new Map<string, InventoryDeductionSpec>()
        for (const gk of printKeys) {
          const v = dynamicValues[gk] ?? {}
          const sizeId = parseInt(String(v.size_id ?? ""), 10)
          const pages = parseInt(String(v.print_pages ?? "0"), 10) || 0
          const faces = String(v.print_faces ?? "1")
          const gross = pages * productCopies
          const sheets = faces === "2" ? Math.ceil(gross / 2) : gross
          if (!Number.isFinite(sizeId) || sizeId <= 0 || sheets <= 0) continue
          const sizeRow = productSizesFull.find((s) => s.id === sizeId)
          const farkh = String(sizeRow?.farkh_type ?? "").trim()
          if (!farkh) continue
          const key = `${farkh}::${sizeId}`
          const prev = merged.get(key)
          if (prev) {
            prev.sheet_quantity += sheets
          } else {
            merged.set(key, {
              farkh_type: farkh,
              product_size_id: sizeId,
              sheet_quantity: sheets,
              deduct_from_client: false,
            })
          }
        }
        for (const spec of merged.values()) onInventoryDeduction(spec)
      }
      onPreProductionChange?.(dynSections, { skipLinePricingValidation: true })
      setSelectedProductId(null)
      setSelectedProduct(null)
      setDynamicValues({})
      setDynMaterialDetail({})
      setProductCopies(1)
      resetForm()
      return
    }

    const sections = buildCurrentSections()
    if (sections.length === 0) return

    const priceErr = validateManualPrintPricing()
    if (priceErr) {
      const w = window as Window & { showToast?: (m: string, t: string) => void }
      w.showToast?.(priceErr, "error")
      return
    }

    // Capture the inventory deduction spec NOW, before resetForm() clears the fields.
    // This prevents the old reactive useEffect from wiping the spec in the parent.
    if (variant === "print-paper" && onInventoryDeduction &&
        printMaterialId && printMaterialId !== "0" &&
        printSize && selectedSizeFarkhType && effectivePaperQty > 0) {
      onInventoryDeduction({
        farkh_type: selectedSizeFarkhType,
        product_size_id: parseInt(printSize, 10),
        sheet_quantity: effectivePaperQty,
        deduct_from_client: deductFromClientInventory,
      })
    }

    onPreProductionChange?.(sections, { inventoryDeduct: Boolean(deductFromClientInventory) })
    resetForm()
  }

  if (optionsError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 text-sm">
        {optionsError}
      </div>
    )
  }

  // ── B3: Manual mode subtotals (derived inline — no useState) ──
  const isProductModeForSubtotals = selectedProduct != null
  const manualCopiesN = parseInt(copyCount, 10) || 0
  const manualPagesN = parseInt(pageCount, 10) || 0
  const manualRawPaper = manualPagesN * manualCopiesN
  const manualPaperQty = paperQtyFromCounts(manualRawPaper, printFaces, pdfPaper)
  const manualSheetPerCopy = manualCopiesN > 0 ? manualPaperQty / manualCopiesN : 0
  const manualFaceClicks = clickMultiplier(printFaces, pdfPaper)
  const manualActualSheets = pdfPaper
    ? pdfPaper.sheets
    : printFaces === "2"
      ? Math.ceil(manualPagesN * manualCopiesN * 0.5)
      : manualPagesN * manualCopiesN

  // الطباعة subtotal
  let manualPrintTotal = 0
  if (!isProductModeForSubtotals) {
    if (printMaterialId && printMaterialId !== "0" && printSize && printMaterialDetail && manualPaperQty > 0 && manualCopiesN > 0) {
      const sizeLblP = printSizeOptions.find((o) => o.value === printSize)?.label ?? printSize
      const sizeNameP = (productSizesFull?.find((s) => String(s.id) === printSize)?.name ?? sizeLblP.replace(/\s*\([^)]*\)\s*$/, "").trim()) || printSize
      const pRowP = materialPricing.find(
        (p) =>
          String(p.product_material_id) === printMaterialId &&
          (p.size === printSize || p.sizeLabel === printSize || p.size === sizeNameP || p.sizeLabel === sizeNameP)
      )
      const matUnitP = pRowP ? parseFloat(String(pRowP.price)) || 0 : 0
      let clickP = 0
      if (printer) {
        const grpP = (printerGroups ?? []).find((g) => String(g.id) === printer)
        const mFallP = printerIsFromMachines ? machines.find((m) => String(m.id) === printer) : null
        const pEntryP = grpP ?? mFallP
        if (pEntryP && (pEntryP as { price?: number | null }).price != null) {
          const bc = Number((pEntryP as { price: number }).price)
          clickP = bc * manualFaceClicks
        }
      }
      const copyUnitP = manualSheetPerCopy * matUnitP + (clickP > 0 ? manualSheetPerCopy * clickP : 0)
      manualPrintTotal = deductFromClientInventory ? 0 : copyUnitP * manualCopiesN
    } else if (printer && manualPaperQty > 0 && manualCopiesN > 0) {
      const grpP2 = (printerGroups ?? []).find((g) => String(g.id) === printer)
      const mFallP2 = printerIsFromMachines ? machines.find((m) => String(m.id) === printer) : null
      const pEntryP2 = grpP2 ?? mFallP2
      if (pEntryP2 && (pEntryP2 as { price?: number | null }).price != null) {
        const bc2 = Number((pEntryP2 as { price: number }).price)
        const pUnit2 = bc2 * manualFaceClicks
        const copyUnit2 = manualSheetPerCopy * pUnit2
        manualPrintTotal = copyUnit2 * manualCopiesN
      }
    }
  }

  // السلوفان subtotal
  let manualSlovanTotal = 0
  if (!isProductModeForSubtotals && slovan !== "0" && slovan && manualPaperQty > 0 && manualCopiesN > 0) {
    const SLOVAN_SEP2 = "::"
    const si2 = slovan.indexOf(SLOVAN_SEP2)
    const stId2 = si2 >= 0 ? slovan.slice(0, si2) : slovan
    const ssId2 = si2 >= 0 ? slovan.slice(si2 + SLOVAN_SEP2.length) : ""
    const sRows2 = slovanPricing.filter((p) => p.typeId === stId2 && (p.sizeId === ssId2 || p.sizeLabel === ssId2))
    const sBase2 = sRows2.length ? findPriceInRange(sRows2, manualCopiesN) : 0
    const sMClick2 = machineClickForId(machineByStepType["سلوفان"]?.id ?? null)
    const sOneFace2 = sBase2 * manualCopiesN + sMClick2 * manualCopiesN
    manualSlovanTotal = slovanFaces === "2" ? sOneFace2 * 2 : sOneFace2
  }

  const manualGrandTotal = manualPrintTotal + manualSlovanTotal

  const isProductMode = selectedProduct != null
  const dynColCount = isProductMode
    ? [
        hasDynamicPrintingColumn(selectedProduct),
        hasDynamicFinishColumn(selectedProduct),
        hasDynamicPackagingColumn(selectedProduct),
      ].filter(Boolean).length
    : 0

  const gridClassProduct = cn(
    "grid grid-cols-1 gap-4",
    hideSummary
      ? dynColCount <= 1
        ? "lg:grid-cols-1"
        : dynColCount === 2
          ? "lg:grid-cols-2"
          : "lg:grid-cols-3"
      : dynColCount <= 1
        ? "lg:grid-cols-2"
        : dynColCount === 2
          ? "lg:grid-cols-3"
          : "lg:grid-cols-4"
  )

  const patchDyn = (gk: string, patch: Record<string, string | number | null>) => {
    setDynamicValues((prev) => ({
      ...prev,
      [gk]: { ...(prev[gk] ?? {}), ...patch },
    }))
  }

  const loadDynMaterialForGroup = (groupKey: string, materialId: string) => {
    if (!materialId || materialId === "0") {
      setDynMaterialDetail((prev) => ({ ...prev, [groupKey]: null }))
      return
    }
    productMaterialApi
      .get(Number(materialId))
      .then((res) => {
        if (res.success && res.data) {
          setDynMaterialDetail((prev) => ({
            ...prev,
            [groupKey]: res.data as PrintingMaterialFull,
          }))
        }
      })
      .catch(() => {
        setDynMaterialDetail((prev) => ({ ...prev, [groupKey]: null }))
      })
  }

  const renderDynamicPrintingGroup = (groupKey: string, header: string) => {
    const d = dynMaterialDetail[groupKey]
    const v = dynamicValues[groupKey] ?? {}
    const facesTwo = String(v.print_faces ?? "") === "2"
    const grossPaper = (parseInt(String(v.print_pages ?? "0"), 10) || 0) * productCopies
    const effectivePaper = facesTwo ? Math.ceil(grossPaper / 2) : grossPaper
    const matIdForSizes = String(v.material_id ?? "")
    const dynSizeOptions = sizeOptionsForMaterialId(matIdForSizes)
    const faceOpts =
      !d || d.double_face ? PRINT_FACES : PRINT_FACES.filter((p) => p.value === "1")
    const colorOpts =
      !d || !d.colors || typeof d.colors !== "object" || Object.keys(d.colors).length === 0
        ? PRINT_COLORS_BY_MATERIAL
        : PRINT_COLORS_BY_MATERIAL.filter((c) => (d.colors as Record<string, boolean>)[c.value])
    // ── A4: subtotal for this printing group ──
    const printGroupSubtotal: number = (() => {
      if (effectivePaper <= 0 || productCopies <= 0) return 0
      const sheetsPerCopy = productCopies > 0 ? effectivePaper / productCopies : 0
      const matId = String(v.material_id ?? "")
      const sizeId = String(v.size_id ?? "")
      const sizeLbl = (dynSizeOptions.find((o) => o.value === sizeId)?.label ?? sizeId)
        .replace(/\s*\([^)]*\)\s*$/, "").trim() || sizeId
      const pricingRow = materialPricing.find(
        (p) =>
          String(p.product_material_id) === matId &&
          (p.size === sizeId || p.sizeLabel === sizeId || p.size === sizeLbl || p.sizeLabel === sizeLbl)
      )
      const matUnit = pricingRow ? parseFloat(String(pricingRow.price)) || 0 : 0
      let clickPerSheet = 0
      if (v.printer_group_id) {
        const pgId = String(v.printer_group_id)
        const group = (printerGroups ?? []).find((g) => String(g.id) === pgId)
        const mFallback = machines.find((m) => String(m.id) === pgId)
        const entry = group ?? mFallback
        if (entry && (entry as { price?: number | null }).price != null) {
          const baseClick = Number((entry as { price: number }).price)
          clickPerSheet = facesTwo ? baseClick * 2 : baseClick
        }
      }
      const copyUnit = sheetsPerCopy * matUnit + (clickPerSheet > 0 ? sheetsPerCopy * clickPerSheet : 0)
      return copyUnit * productCopies
    })()
    return (
      <div key={groupKey} className="space-y-3 pb-4 border-b border-border last:border-b-0 last:pb-0">
        <p className="text-sm font-bold text-foreground border-s-2 border-primary/40 pr-2 bg-muted/40 py-1.5 rounded-r-md">
          {header}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-foreground text-sm">عدد الصفحات</Label>
            <Input
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              pattern="[0-9]*"
              value={v.print_pages != null && v.print_pages !== "" ? String(v.print_pages) : ""}
              onChange={(e) =>
                patchDyn(groupKey, {
                  print_pages: e.target.value === "" ? null : e.target.value,
                })
              }
              onKeyDown={blockNonNumeric}
              className="bg-white border-border text-foreground"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-foreground text-sm">
              عدد الورق{facesTwo ? " (وجهين)" : ""}
            </Label>
            <Input
              type="number"
              value={String(effectivePaper > 0 ? effectivePaper : grossPaper)}
              readOnly
              className="bg-muted border-border text-foreground"
              title={
                facesTwo
                  ? "عدد الصفحات × عدد النسخ ÷ 2 (طباعة وجهين)"
                  : "عدد الصفحات × عدد النسخ"
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1.5">
            <Label className="text-muted-foreground text-xs">خامة</Label>
            <SearchableSelect
              options={printMaterialOptions}
              value={String(v.material_id ?? "")}
              onValueChange={(val) => {
                patchDyn(groupKey, { material_id: val || null, print_faces: null, print_colors: null })
                loadDynMaterialForGroup(groupKey, val)
              }}
              disabled={optionsLoading}
              placeholder="— اختر الخامة —"
              searchPlaceholder="بحث..."
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-muted-foreground text-xs">مقاس</Label>
              <SearchableSelect
                options={[{ value: "", label: "— اختر المقاس —" }, ...dynSizeOptions]}
                value={String(v.size_id ?? "")}
                onValueChange={(val) => patchDyn(groupKey, { size_id: val || null })}
                disabled={optionsLoading || !v.material_id}
                placeholder="— اختر المقاس —"
                searchPlaceholder="بحث..."
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-muted-foreground text-xs">أوجه الطباعة</Label>
              <SearchableSelect
                options={faceOpts}
                value={String(v.print_faces ?? "")}
                onValueChange={(val) => patchDyn(groupKey, { print_faces: val || null })}
                disabled={optionsLoading || !v.material_id || faceOpts.length === 0}
                placeholder="— —"
                searchPlaceholder="بحث..."
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-muted-foreground text-xs">ألوان الطباعة</Label>
            <SearchableSelect
              options={colorOpts}
              value={String(v.print_colors ?? "")}
              onValueChange={(val) => patchDyn(groupKey, { print_colors: val || null })}
              disabled={optionsLoading || !v.material_id || colorOpts.length === 0}
              placeholder="— —"
              searchPlaceholder="بحث..."
            />
          </div>
        </div>
        {/* A4: printing group subtotal */}
        {!hidePrices && printGroupSubtotal > 0 && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-sm">
            <span className="text-muted-foreground text-xs">إجمالي هذه الخطوة</span>
            <span className="font-semibold tabular-nums">
              {printGroupSubtotal.toFixed(2)} ج.م
              {productCopies > 1 && (
                <span className="text-xs text-muted-foreground mr-1">
                  × {productCopies} نسخة
                </span>
              )}
            </span>
          </div>
        )}
      </div>
    )
  }

  const renderDynamicFinishBlock = (
    groupKey: string,
    header: string,
    sk: FinishStepKey,
    partIndexForQty: number | null,
    product: Product
  ) => {
    if (sk === "qas_taarish" || sk === "bashr") {
      return null
    }
    const v = dynamicValues[groupKey] ?? {}
    const inherited =
      partIndexForQty != null
        ? inheritQtyForPart(dynamicValues, partIndexForQty)
        : inheritQtyAssembly(dynamicValues, product)
    // ── A4: finish step subtotal ──
    const stepSubtotal: number = (() => {
      const copies = productCopies
      if (copies <= 0) return 0
      const mAutoSub = machineForFinishStepKey(machineByStepType, sk)
      const mClick = machineClickForId(mAutoSub?.id ?? null)
      if (sk === "slofan") {
        const sv = String(v.slovan_value ?? "")
        if (!sv || sv === "0") return 0
        const si = sv.indexOf("::")
        const typeId = si >= 0 ? sv.slice(0, si) : sv
        const sizeId = si >= 0 ? sv.slice(si + 2) : ""
        const rows = slovanPricing.filter(
          (p) => p.typeId === typeId && (p.sizeId === sizeId || p.sizeLabel === sizeId)
        )
        const base = rows.length ? findPriceInRange(rows, copies) : 0
        const oneFace = base * copies + mClick * copies
        return String(v.slovan_faces) === "2" ? oneFace * 2 : oneFace
      }
      if (sk === "rega") {
        const rows = rigPricing.filter((p) => p.typeId === String(v.rig_type_id ?? ""))
        const base = findPriceInRange(rows, copies)
        return base * copies + mClick * copies
      }
      if (sk === "tajleed") {
        const row = bindingPricing.find((p) => String(p.id) === String(v.binding_value ?? ""))
        const base = row ? findPriceInRange([row], copies) : 0
        return base * copies + mClick * copies
      }
      return 0
    })()
    return (
      <div key={groupKey} className="space-y-3 pb-4 border-b border-border last:border-b-0 last:pb-0">
        <p className="text-sm font-bold text-foreground border-s-2 border-amber-500/50 pr-2 bg-amber-50/50 py-1.5 rounded-r-md">
          {header}
        </p>
        {sk === "slofan" && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-muted-foreground text-xs">نوع السلوفان</Label>
              <SearchableSelect
                options={slovanOptionsWithPrice}
                value={String(v.slovan_value ?? "0")}
                onValueChange={(val) => patchDyn(groupKey, { slovan_value: val })}
                disabled={optionsLoading}
                placeholder="بدون سلوفان"
                searchPlaceholder="بحث..."
              />
            </div>
            <div className="space-y-1.5 min-w-0">
              <Label className="text-muted-foreground text-xs">أوجه السلوفان</Label>
              <SearchableSelect
                options={PRINT_FACES}
                value={String(v.slovan_faces ?? "1")}
                onValueChange={(val) => patchDyn(groupKey, { slovan_faces: val })}
                placeholder="وجه واحد"
                searchPlaceholder="بحث..."
              />
            </div>
          </div>
        )}
        {sk === "rega" && (
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-muted-foreground text-xs">نوع الريجة</Label>
              <SearchableSelect
                options={rigOptionsWithPrice}
                value={String(v.rig_type_id ?? "0")}
                onValueChange={(val) => patchDyn(groupKey, { rig_type_id: val })}
                disabled={optionsLoading}
                placeholder="بدون ريجة"
                searchPlaceholder="بحث..."
              />
            </div>
          </div>
        )}
        {sk === "tajleed" && (
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-muted-foreground text-xs">نوع التجليد</Label>
              <SearchableSelect
                options={bindingOptionsFromPricing}
                value={String(v.binding_value ?? "0")}
                onValueChange={(val) => patchDyn(groupKey, { binding_value: val || null, binding_text: null })}
                disabled={optionsLoading}
                placeholder="— اختر النوع —"
                searchPlaceholder="بحث..."
              />
            </div>
          </div>
        )}
        {sk === "raqabet_jawda" && (
          <div className="space-y-1.5">
            <Label className="text-muted-foreground text-xs">ملاحظات رقابة الجودة (اختياري)</Label>
            <Input
              type="text"
              value={String(v.notes ?? "")}
              onChange={(e) => patchDyn(groupKey, { notes: e.target.value || null })}
              className="bg-white border-border"
              maxLength={500}
            />
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          الكمية الموروثة للفاتورة: {inherited > 0 ? inherited : "— (أدخل كمية الطباعة أولاً)"}
        </p>
        {/* A4: finish step subtotal */}
        {!hidePrices && stepSubtotal > 0 && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-sm">
            <span className="text-muted-foreground text-xs">إجمالي هذه الخطوة</span>
            <span className="font-semibold tabular-nums">
              {stepSubtotal.toFixed(2)} ج.م
              {productCopies > 1 && (
                <span className="text-xs text-muted-foreground mr-1">
                  × {productCopies} نسخة
                </span>
              )}
            </span>
          </div>
        )}
      </div>
    )
  }

  const renderDynamicPackagingGroup = (groupKey: string, header: string) => {
    const v = dynamicValues[groupKey] ?? {}
    const effectiveQty = Number(v.quantity ?? 0) || productCopies
    const tgAuto = machineForTaghlefPackaging(machineByStepType)
    const mClick = machineClickForId(tgAuto?.id ?? null)
    const sizeId = String(v.size_id ?? "")
    const coverRows = (coverSizePricing ?? []).filter((r) => String(r.sizeId) === sizeId)
    const basePrice = coverRows.length ? findPriceInRange(coverRows, effectiveQty) : 0
    const taghlefSubtotal = basePrice * effectiveQty + mClick * effectiveQty
    return (
      <div key={groupKey} className="space-y-3 pb-4 border-b border-border last:border-b-0 last:pb-0">
        <p className="text-sm font-bold text-foreground border-s-2 border-sky-500/50 pr-2 bg-sky-50/50 py-1.5 rounded-r-md">
          {header}
        </p>
        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1.5">
            <Label className="text-muted-foreground text-xs">نوع التغليف</Label>
            <SearchableSelect
              options={coverMaterialOptions}
              value={String(v.cover_type_id ?? "0")}
              onValueChange={(val) => patchDyn(groupKey, { cover_type_id: val || null })}
              disabled={optionsLoading}
              placeholder="حدد نوع التغليف"
              searchPlaceholder="بحث..."
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-muted-foreground text-xs">مقاس التغليف</Label>
            <SearchableSelect
              options={coverTaghlefSizeOptions}
              value={String(v.size_id ?? "")}
              onValueChange={(val) => patchDyn(groupKey, { size_id: val || null })}
              disabled={optionsLoading}
              placeholder="— اختر المقاس —"
              searchPlaceholder="بحث..."
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-muted-foreground text-xs">الكمية (اختياري)</Label>
            <Input
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              placeholder={String(productCopies)}
              value={
                v.quantity === null || v.quantity === undefined || v.quantity === ""
                  ? ""
                  : String(v.quantity)
              }
              onChange={(e) =>
                patchDyn(groupKey, {
                  quantity:
                    e.target.value === "" ? null : parseInt(e.target.value, 10) || 0,
                })
              }
              className="bg-white border-border"
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          الكمية الموروثة للفاتورة: {effectiveQty}
        </p>
        {!hidePrices && taghlefSubtotal > 0 && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-sm">
            <span className="text-muted-foreground text-xs">إجمالي هذه الخطوة</span>
            <span className="font-semibold tabular-nums">
              {taghlefSubtotal.toFixed(2)} ج.م
            </span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4" dir="rtl">
      {optionsLoading && (
        <div className="p-6 bg-white rounded-xl border border-border flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 text-muted-foreground animate-spin shrink-0" />
          <p className="text-muted-foreground font-medium">جاري تحميل الخيارات والأسعار...</p>
          <p className="text-xs text-muted-foreground">الخامات، المقاسات، الأسعار، التكعيب، القص</p>
        </div>
      )}

      <div className="rounded-xl border-2 border-dashed border-border bg-muted/30 p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px] space-y-1.5">
            <Label className="text-sm font-semibold text-foreground">المنتج</Label>
            <SearchableSelect
              options={productSelectOptions}
              value={selectedProductId != null ? String(selectedProductId) : ""}
              onValueChange={(v) => {
                if (!v) {
                  setSelectedProductId(null)
                  setSelectedProduct(null)
                  setDynamicValues({})
                  setDynMaterialDetail({})
                  setDynamicProductQtyError(null)
                  return
                }
                const id = Number(v)
                const p = catalogProducts.find((x) => x.id === id) ?? null
                setSelectedProductId(Number.isFinite(id) ? id : null)
                setSelectedProduct(p)
                if (p) {
                  setDynamicValues(emptyDynamicValuesForProduct(p))
                  setDynMaterialDetail({})
                }
                setDynamicProductQtyError(null)
              }}
              disabled={optionsLoading || catalogProductsLoading}
              placeholder="اختر منتجاً أو اتركه فارغاً للإدخال اليدوي"
              searchPlaceholder="بحث عن منتج..."
            />
          </div>
          {selectedProductId != null && (
            <Button
              type="button"
              variant="outline"
              className="gap-2 shrink-0 border-border"
              onClick={() => {
                setSelectedProductId(null)
                setSelectedProduct(null)
                setDynamicValues({})
                setDynMaterialDetail({})
                setDynamicProductQtyError(null)
              }}
            >
              <X className="h-4 w-4" />
              مسح الاختيار
            </Button>
          )}
        </div>
        {selectedProduct && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="text-xs font-medium">
              {selectedProduct.name} — {selectedProduct.parts?.length ?? 0} أجزاء
            </Badge>
          </div>
        )}
        {catalogProductsLoading && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin shrink-0" />
            جاري تحميل قائمة المنتجات...
          </p>
        )}
        {dynamicProductQtyError && <p className="text-xs text-red-600">{dynamicProductQtyError}</p>}
      </div>

      {!isProductMode && (
      <>
      {/* 3–4 column layout: مواصفات المنتج | الفنش | الغلاف | [optional] ملخص أمر الشغل */}
      <div className={`grid grid-cols-1 gap-4 ${hideSummary ? "lg:grid-cols-2" : "lg:grid-cols-3"}`}>

        {/* ── Column 1: مواصفات المنتج ── */}
        <div className="border-2 border-border rounded-xl bg-white overflow-hidden">
          <div className="px-5 py-3 border-b-2 border-border bg-muted">
            <h3 className="text-base font-bold text-foreground">مواصفات المنتج</h3>
          </div>
          <div className="p-5 space-y-5">

            {/* ملف PDF — several PDFs or a folder of PDFs */}
            {!hidePdfUpload && (
            <div className="space-y-3">
              <Label className="text-foreground text-sm font-semibold">ملف PDF (اختياري)</Label>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    disabled={pdfPageCountLoading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    رفع ملفات PDF
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    disabled={pdfPageCountLoading}
                    onClick={() => folderInputRef.current?.click()}
                  >
                    <FolderOpen className="h-4 w-4" />
                    رفع مجلد
                  </Button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void addPdfFiles(e.target.files ?? [])
                  }}
                />
                <input
                  ref={setFolderInputNode}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void addPdfFiles(e.target.files ?? [])
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  ملفات PDF فقط. يمكن اختيار أكثر من ملف أو مجلد كامل. أسماء مثل{" "}
                  <span className="font-mono text-[11px]" dir="ltr">
                    43c 40.30 130g 2s 3L koshi.pdf
                  </span>{" "}
                  تُعبّئ الكمية / الوزن / الخامة / عدد الأوجه / عدد الألوان تلقائياً.{" "}
                  <span className="font-mono" dir="ltr">2s</span> = وجهين،{" "}
                  <span className="font-mono" dir="ltr">1s</span> = وجه واحد،{" "}
                  <span className="font-mono" dir="ltr">3L</span> = 3 ألوان (المقاس يُتخطى — راجع الحقول).
                </p>
                {pdfSizeError && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    {pdfSizeError}
                  </p>
                )}
                {pdfPageCountLoading && (
                  <p className="text-xs text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    جاري قراءة الملفات...
                  </p>
                )}
                {pdfPageCountError && <p className="text-xs text-red-600">{pdfPageCountError}</p>}
                {pdfEntries.length > 0 && (
                  <ul className="rounded-lg border border-border divide-y divide-border overflow-hidden">
                    {pdfEntries.map((entry) => {
                      const grossPages =
                        entry.pages == null ? null : entry.pages * Math.max(0, entry.quantity)
                      // وجهين → نصف الأوراق (نفس منطق summarizePdfPaper / كمية الورق)
                      const pageTotal =
                        grossPages == null
                          ? null
                          : entry.faces === "2"
                            ? Math.round(grossPages / 2)
                            : grossPages
                      return (
                        <li key={entry.id} className="bg-white px-3 py-2 space-y-2">
                          <div className="flex items-center gap-1.5">
                            <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={entry.file.name}>
                              {entry.file.name}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              title="عرض"
                              aria-label={`عرض ${entry.file.name}`}
                              onClick={() => openPdfPreview(entry)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 shrink-0 text-red-600 hover:text-red-700"
                              title="حذف"
                              aria-label={`حذف ${entry.file.name}`}
                              onClick={() => removePdfEntry(entry.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          {entry.fromFilename && entry.filenameHint && (
                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-md px-2 py-1">
                              من اسم الملف: {entry.filenameHint} — راجع المقاس وباقي الحقول
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
                              <Checkbox
                                checked={entry.faces !== "2"}
                                onCheckedChange={(checked) => {
                                  if (checked) updatePdfFaces(entry.id, "1")
                                }}
                                aria-label={`وجه واحد ${entry.file.name}`}
                                className="border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                              />
                              وجه واحد
                            </label>
                            <label
                              className={cn(
                                "flex items-center gap-1.5 text-xs",
                                duplexAllowed ? "text-foreground cursor-pointer" : "text-muted-foreground"
                              )}
                            >
                              <Checkbox
                                checked={entry.faces === "2"}
                                disabled={!duplexAllowed}
                                onCheckedChange={(checked) => {
                                  if (checked) updatePdfFaces(entry.id, "2")
                                }}
                                aria-label={`وجهين ${entry.file.name}`}
                                className="border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                              />
                              وجهين
                            </label>
                          </div>
                          <div className="grid grid-cols-3 gap-2 items-end">
                            <div className="space-y-1 min-w-0">
                              <span className="block text-[11px] leading-tight text-muted-foreground">عدد الصفحات</span>
                              <span className="block text-sm tabular-nums text-foreground">
                                {entry.pages == null ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                                ) : (
                                  entry.pages
                                )}
                              </span>
                            </div>
                            <div className="space-y-1 min-w-0">
                              <span className="block text-[11px] leading-tight text-muted-foreground">الكمية</span>
                              <Input
                                type="number"
                                min={1}
                                step={1}
                                inputMode="numeric"
                                value={entry.quantity > 0 ? entry.quantity : ""}
                                disabled={entry.pages == null}
                                onChange={(e) => updatePdfQuantity(entry.id, e.target.value)}
                                onBlur={() => {
                                  if (entry.quantity < 1) updatePdfQuantity(entry.id, "1")
                                }}
                                onKeyDown={blockNonNumeric}
                                aria-label={`كمية ${entry.file.name}`}
                                className="h-8 bg-white border-border text-foreground"
                              />
                            </div>
                            <div className="space-y-1 min-w-0">
                              <span className="block text-[11px] leading-tight text-muted-foreground">
                                صفحات × كمية
                                {entry.faces === "2" ? " (وجهين)" : ""}
                              </span>
                              <span className="block text-sm tabular-nums text-foreground">
                                {pageTotal == null ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                                ) : (
                                  pageTotal
                                )}
                              </span>
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
            )}

            {/* عدد الصفحات + عدد النسخ + كمية الورق */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-foreground text-sm">عدد الصفحات </Label>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  data-testid="pdf-page-count"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={pageCount}
                  readOnly={pdfEntries.length > 0}
                  onChange={(e) => setPageCount(e.target.value)}
                  onKeyDown={blockNonNumeric}
                  className={pdfEntries.length > 0 ? "bg-muted border-border text-foreground" : "bg-white border-border text-foreground"}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-foreground text-sm">عدد النسخ</Label>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={copyCount}
                  readOnly={pdfEntries.length > 0}
                  onChange={(e) => setCopyCount(e.target.value)}
                  onKeyDown={blockNonNumeric}
                  className={pdfEntries.length > 0 ? "bg-muted border-border text-foreground" : "bg-white border-border text-foreground"}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-foreground text-sm">
                  كمية الورق
                  {pdfPaper
                    ? pdfPaper.allDuplex
                      ? " (وجهين)"
                      : pdfPaper.anyDuplex
                        ? " (حسب الملف)"
                        : ""
                    : printFaces === "2"
                      ? " (وجهين)"
                      : ""}
                </Label>
                <Input
                  type="number"
                  value={effectivePaperQtyDisplay}
                  readOnly
                  className="bg-muted border-border text-foreground"
                />
              </div>
            </div>
            {pdfEntries.length > 0 && (
              <p className="text-xs text-muted-foreground">
                عدد الصفحات وعدد النسخ يُحسبان من الملفات. إذا كانت الكمية واحدة لكل الملفات تُستخدم كعدد نسخ، وإذا اختلفت تُجمع الصفحات × الكمية في عدد الصفحات. وجهين يحسب ورق الملف بنصف صفحاته × الكمية.
              </p>
            )}

            {/* الطباعة (سجل التسعير) */}
            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex items-center gap-2">
                <Label className="text-foreground font-semibold text-sm">الطباعة (سجل التسعير)</Label>
                {(loadingMaterialDetail || loadingPrintMaterialExtra) && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                    جاري التحميل
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-muted-foreground text-xs">الخامة</Label>
                  <SearchableSelect
                    options={printMaterialOptions}
                    value={printMaterialId}
                    onValueChange={setPrintMaterialId}
                    disabled={optionsLoading}
                    placeholder={optionsLoading ? "جاري تحميل الخيارات..." : "— اختر الخامة —"}
                    searchPlaceholder="بحث عن خامة..."
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-baseline gap-2">
                      <Label className="text-muted-foreground text-xs">المقاس</Label>
                      <span className="text-xs text-muted-foreground">(المسعّرة)</span>
                    </div>
                    <SearchableSelect
                      options={[{ value: "", label: "— اختر المقاس —" }, ...printSizeOptions]}
                      value={printSize}
                      onValueChange={setPrintSize}
                      disabled={optionsLoading || !printMaterialId || printMaterialId === "0"}
                      placeholder={
                        (loadingMaterialDetail || loadingPrintMaterialExtra) && printMaterialId && printMaterialId !== "0"
                          ? "جاري التحميل..."
                          : "— اختر المقاس —"
                      }
                      searchPlaceholder="بحث عن مقاس..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-muted-foreground text-xs">اوجه الطباعه</Label>
                    <SearchableSelect
                      options={printFaceOptionsForPrintMaterial}
                      value={printFaces}
                      onValueChange={setPrintFaces}
                      disabled={optionsLoading || !printMaterialId || printMaterialId === "0"}
                      placeholder={
                        (loadingMaterialDetail || loadingPrintMaterialExtra) && printMaterialId && printMaterialId !== "0"
                          ? "جاري التحميل..."
                          : printMaterialId && printMaterialId !== "0" && printFaceOptionsForPrintMaterial.length === 0
                            ? "— لا أوجه —"
                            : "— اختر الخامة أولاً —"
                      }
                      searchPlaceholder="بحث..."
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-muted-foreground text-xs">الوان الطباعة</Label>
                    <SearchableSelect
                      options={printColorOptionsForPrintMaterial}
                      value={printColors}
                      onValueChange={setPrintColors}
                      disabled={optionsLoading || !printMaterialId || printMaterialId === "0"}
                      placeholder={
                        (loadingMaterialDetail || loadingPrintMaterialExtra) && printMaterialId && printMaterialId !== "0"
                          ? "جاري التحميل..."
                          : printMaterialId && printMaterialId !== "0" && printColorOptionsForPrintMaterial.length === 0
                            ? "— لا ألوان —"
                            : "— اختر الخامة أولاً —"
                      }
                      searchPlaceholder="بحث..."
                    />
                  </div>
                </div>
                {printMaterialId && printMaterialId !== "0" && printSize && effectivePaperQty > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="deduct-from-client-inventory"
                        checked={deductFromClientInventory}
                        onCheckedChange={(v) => setDeductFromClientInventory(!!v)}
                        className="border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <Label htmlFor="deduct-from-client-inventory" className="cursor-pointer text-foreground text-sm">
                        يخصم من مخازن العميل (لا يُضاف سعر الورق للمجموع)
                      </Label>
                    </div>
                    {inventoryWarning && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                          <div className="text-sm">
                            <p className="font-semibold text-amber-900">تنبيه: الكمية غير كافية في مخزون العميل</p>
                            <p className="text-amber-800 mt-1">
                              المتاح: <strong>{inventoryWarning.available}</strong> • المطلوب: <strong>{inventoryWarning.required}</strong>
                            </p>
                          </div>
                        </div>
                        <p className="text-sm text-amber-800">
                          يمكنك إتمام أمر الشغل بعد تأكيد تنبيه نقص المخزون، أو إلغاء تحديد هذا الخيار لاستخدام مخزون الشركة.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* ملاحظات إضافية */}
            <div className="space-y-1.5 pt-3 border-t border-border">
              <Label className="text-foreground text-sm">ملاحظات إضافية</Label>
              <Input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية"
                maxLength={250}
                className="bg-white border-border text-foreground"
              />
            </div>
            {/* B3: print subtotal */}
            {!hidePrices && !isProductMode && manualPrintTotal > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-sm border-t border-border mt-3 pt-3">
                <span className="text-muted-foreground text-xs">
                  إجمالي الطباعة
                  {(pdfPaper ? pdfPaper.anyDuplex : printFaces === "2") && (
                    <span className="mr-1 text-yellow-600 dark:text-yellow-400">
                      (ورق فعلي: {manualActualSheets})
                    </span>
                  )}
                </span>
                <span className="font-semibold tabular-nums">{manualPrintTotal.toFixed(2)} ج.م</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Column 2: الفنش ── */}
        <div className="border-2 border-amber-400 rounded-xl bg-white overflow-hidden">
          <div className="px-5 py-3 border-b-2 border-amber-400 bg-amber-50">
            <h3 className="text-base font-bold text-foreground">الفنش</h3>
          </div>
            <div className="p-5 space-y-3">
              {/* السلوفان: trigger = نوع السلوفان؛ يظهر لاحقاً: الأوجه + الماكينة */}
              <div className="space-y-1.5">
                <Label className="text-muted-foreground text-xs">نوع السلوفان</Label>
                <SearchableSelect
                  options={slovanOptionsWithPrice}
                  value={slovan}
                  onValueChange={(val) => {
                    setSlovan(val)
                    if (!val || val === "0") {
                      setSlovanFaces("1")
                    }
                  }}
                  disabled={optionsLoading}
                  placeholder="بدون سلوفان"
                  searchPlaceholder="بحث عن سلوفان..."
                />
              </div>
              {isSlovanTriggered && (
                <div className="animate-in fade-in slide-in-from-top-1 duration-200">
                  <div className="space-y-1.5">
                    <Label className="text-muted-foreground text-xs">اوجه السلوفان</Label>
                    <SearchableSelect
                      options={PRINT_FACES}
                      value={slovanFaces}
                      onValueChange={setSlovanFaces}
                      placeholder="وجه واحد"
                      searchPlaceholder="بحث..."
                    />
                  </div>
                </div>
              )}
              {/* B3: slovan subtotal */}
              {!hidePrices && isSlovanTriggered && manualSlovanTotal > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-sm">
                  <span className="text-muted-foreground text-xs">
                    إجمالي السلوفان
                    {slovanFaces === "2" && (
                      <span className="mr-1 text-yellow-600 dark:text-yellow-400">(وجهين × 2)</span>
                    )}
                  </span>
                  <span className="font-semibold tabular-nums">{manualSlovanTotal.toFixed(2)} ج.م</span>
                </div>
              )}
            </div>
        </div>

        {!hideSummary && (
          <>
            {/* ── Column 4: ملخص أمر الشغل (titles + types with prices; empty message when no items) ── */}
            <div className="border-2 border-emerald-500 rounded-xl bg-white overflow-hidden">
              <div className="px-5 py-3 border-b-2 border-emerald-500 bg-emerald-50">
                <h3 className="text-base font-bold text-foreground">ملخص أمر الشغل</h3>
              </div>
              <div className="p-5 space-y-3 min-h-[120px]">
                {!orderItemsSummary || orderItemsSummary.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">لا توجد بنود مضافة بعد. اضغط &quot;اضافة&quot; بعد إدخال المواصفات.</p>
                ) : (
                  <>
                    {orderItemsSummary.map((item, idx) => (
                      <div key={item.id} className="border border-border rounded-lg p-3 bg-muted/50">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="text-xs font-semibold text-muted-foreground">بند {idx + 1}</div>
                          {onDeleteOrderItem && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-600 hover:bg-red-100"
                              onClick={() => onDeleteOrderItem(item.id)}
                              title="حذف"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        {(() => {
                          // Collect اخرى-type steps (القص تعريش / البشر) once per label across all sections
                          const okharaMap = new Map<string, PreProductionPartRow>()
                          for (const sec of item.sections) {
                            for (const part of sec.parts) {
                              if (OKHARA_STEP_LABELS.has(part.label)) {
                                const ex = okharaMap.get(part.label)
                                if (!ex || (ex.total === 0 && part.total > 0)) {
                                  okharaMap.set(part.label, part)
                                }
                              }
                            }
                          }
                          const okharaRows = Array.from(okharaMap.values())
                          return (
                            <>
                              <ul className="text-sm text-foreground space-y-1 mb-2">
                                {item.sections.map((sec) => {
                                  const regularParts = sec.parts.filter((p) => !OKHARA_STEP_LABELS.has(p.label))
                                  if (regularParts.length === 0) return null
                                  return (
                                    <li key={sec.sectionTitle} className="space-y-0.5">
                                      <span className="font-medium text-foreground">{sec.sectionTitle}</span>
                                      {regularParts.map((part, pIdx) => {
                                        const sub = summarizePreProductionPartListLine(part, sec.sectionTitle)
                                        return (
                                          <div
                                            key={pIdx}
                                            className="mr-3 flex items-start justify-between gap-2 text-muted-foreground"
                                          >
                                            <span className="min-w-0 flex-1 truncate text-xs leading-snug" title={sub}>
                                              {sub}
                                            </span>
                                            <span className="shrink-0 text-sm font-medium text-foreground">
                                              {Number(part.total).toLocaleString()} ج.م
                                            </span>
                                          </div>
                                        )
                                      })}
                                    </li>
                                  )
                                })}
                              </ul>
                              {okharaRows.length > 0 && (
                                <div className="border-t border-dashed border-amber-300 mt-2 pt-2 space-y-1 mb-2">
                                  {okharaRows.map((part, pIdx) => {
                                    const sub = summarizePreProductionPartListLine(part, "")
                                    return (
                                      <div
                                        key={pIdx}
                                        className="flex items-start justify-between gap-2 text-muted-foreground"
                                      >
                                        <span className="min-w-0 flex-1 truncate text-xs leading-snug" title={sub}>
                                          {sub}
                                        </span>
                                        <span className="shrink-0 text-sm font-medium text-foreground">
                                          {Number(part.total).toLocaleString()} ج.م
                                        </span>
                                      </div>
                                    )
                                  })}
                                </div>
                              )}
                              <div className="text-sm font-bold text-foreground border-t border-border pt-2">
                                فرعي: {Number(item.itemTotal).toLocaleString()} ج.م
                              </div>
                            </>
                          )
                        })()}
                      </div>
                    ))}
                    <div className="border-t-2 border-emerald-300 pt-3 mt-3">
                      <div className="text-sm font-bold text-emerald-800">
                        المجموع: {orderItemsSummary.reduce((s, i) => s + i.itemTotal, 0).toLocaleString()} ج.م
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      </>
      )}

      {isProductMode && selectedProduct && (
        <div className={gridClassProduct}>
          {hasDynamicPrintingColumn(selectedProduct) && (
            <div className="border-2 border-border rounded-xl bg-white overflow-hidden">
              <div className="px-5 py-3 border-b-2 border-border bg-muted">
                <h3 className="text-base font-bold text-foreground">الطباعة</h3>
              </div>
              <div className="p-5 space-y-4">
                {(selectedProduct.parts ?? []).map((part, i) => {
                  if (!readPartFlags(part).tiba3a) return null
                  return renderDynamicPrintingGroup(
                    `part_${i}_tiba3a`,
                    partTitle(selectedProduct.name, part, i)
                  )
                })}
                {readAssemblyFlags(selectedProduct).tiba3a &&
                  renderDynamicPrintingGroup("assembly_tiba3a", assemblyTitle(selectedProduct.name))}
              </div>
            </div>
          )}

          {hasDynamicFinishColumn(selectedProduct) && (
            <div className="border-2 border-amber-400 rounded-xl bg-white overflow-hidden">
              <div className="px-5 py-3 border-b-2 border-amber-400 bg-amber-50">
                <h3 className="text-base font-bold text-foreground">الفنش</h3>
              </div>
              <div className="p-5 space-y-6">
                {(selectedProduct.parts ?? []).map((part, i) => {
                  const flags = readPartFlags(part)
                  const order = part?.steps_order ?? []
                  const nodes: ReactNode[] = []
                  for (const lb of order) {
                    const sk = finishLabelToStepKey(lb, "part")
                    if (!sk || !partFinishFlagOn(flags, sk)) continue
                    if (sk === "qas_taarish" || sk === "bashr") continue
                    const gk = `part_${i}_${sk}`
                    const hdr = `${partTitle(selectedProduct.name, part, i)} — تفاصيل ${stepKeyToArabicLabel(sk)}`
                    nodes.push(renderDynamicFinishBlock(gk, hdr, sk, i, selectedProduct))
                  }
                  if (nodes.length === 0) return null
                  return (
                    <div key={`dyn-fin-p-${i}`} className="space-y-4">
                      {nodes}
                    </div>
                  )
                })}
                {(() => {
                  const af = readAssemblyFlags(selectedProduct)
                  const order = selectedProduct.assembly?.steps_order ?? []
                  const nodes: ReactNode[] = []
                  for (const lb of order) {
                    const sk = finishLabelToStepKey(lb, "assembly")
                    if (!sk || !assemblyFinishFlagOn(af, sk)) continue
                    if (sk === "qas_taarish" || sk === "bashr") continue
                    const gk = `assembly_${sk}`
                    const hdr = `${assemblyTitle(selectedProduct.name)} — تفاصيل ${stepKeyToArabicLabel(sk)}`
                    nodes.push(renderDynamicFinishBlock(gk, hdr, sk, null, selectedProduct))
                  }
                  if (nodes.length === 0) return null
                  return <div className="space-y-4">{nodes}</div>
                })()}
              </div>
            </div>
          )}

          {hasDynamicPackagingColumn(selectedProduct) && (
            <div className="border-2 border-sky-400 rounded-xl bg-white overflow-hidden">
              <div className="px-5 py-3 border-b-2 border-sky-400 bg-sky-50">
                <h3 className="text-base font-bold text-foreground">التغليف</h3>
              </div>
              <div className="p-5 space-y-4">
                {(selectedProduct.parts ?? []).map((part, i) => {
                  if (!readPartFlags(part).taghlef) return null
                  return renderDynamicPackagingGroup(
                    `part_${i}_taghlef`,
                    partTitle(selectedProduct.name, part, i)
                  )
                })}
                {readAssemblyFlags(selectedProduct).taghlef &&
                  renderDynamicPackagingGroup("assembly_taghlef", assemblyTitle(selectedProduct.name))}
              </div>
            </div>
          )}

          {!hideSummary && (
            <>
              <div className="border-2 border-emerald-500 rounded-xl bg-white overflow-hidden">
                <div className="px-5 py-3 border-b-2 border-emerald-500 bg-emerald-50">
                  <h3 className="text-base font-bold text-foreground">ملخص أمر الشغل</h3>
                </div>
                <div className="p-5 space-y-3 min-h-[120px]">
                  {!orderItemsSummary || orderItemsSummary.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      لا توجد بنود مضافة بعد. اضغط &quot;اضافة&quot; بعد إدخال المواصفات.
                    </p>
                  ) : (
                    <>
                      {orderItemsSummary.map((item, idx) => (
                        <div key={item.id} className="border border-border rounded-lg p-3 bg-muted/50">
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="text-xs font-semibold text-muted-foreground">بند {idx + 1}</div>
                            {onDeleteOrderItem && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-600 hover:bg-red-100"
                                onClick={() => onDeleteOrderItem(item.id)}
                                title="حذف"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                          {(() => {
                            // Collect اخرى-type steps (القص تعريش / البشر) once per label across all sections
                            const okharaMap = new Map<string, PreProductionPartRow>()
                            for (const sec of item.sections) {
                              for (const part of sec.parts) {
                                if (OKHARA_STEP_LABELS.has(part.label)) {
                                  const ex = okharaMap.get(part.label)
                                  if (!ex || (ex.total === 0 && part.total > 0)) {
                                    okharaMap.set(part.label, part)
                                  }
                                }
                              }
                            }
                            const okharaRows = Array.from(okharaMap.values())
                            return (
                              <>
                                <ul className="text-sm text-foreground space-y-1 mb-2">
                                  {item.sections.map((sec) => {
                                    const regularParts = sec.parts.filter((p) => !OKHARA_STEP_LABELS.has(p.label))
                                    if (regularParts.length === 0) return null
                                    return (
                                      <li key={sec.sectionTitle} className="space-y-0.5">
                                        <span className="font-medium text-foreground">{sec.sectionTitle}</span>
                                        {regularParts.map((part, pIdx) => {
                                          const sub = summarizePreProductionPartListLine(part, sec.sectionTitle)
                                          const partCopies = Number(getDescriptionValue(part, "عدد النسخ") ?? "1") || 1
                                          const hasPrintFaces2 = getDescriptionValue(part, "أوجه الطباعة") === "2"
                                          const hasSlovanFaces2 = getDescriptionValue(part, "أوجه السلوفان") === "2"
                                          return (
                                            <div
                                              key={pIdx}
                                              className="mr-3 flex flex-col gap-0.5 text-muted-foreground"
                                            >
                                              <div className="flex items-start justify-between gap-2">
                                                <span
                                                  className="min-w-0 flex-1 truncate text-xs leading-snug"
                                                  title={sub}
                                                >
                                                  {sub}
                                                </span>
                                                <span className="shrink-0 text-sm font-medium text-foreground">
                                                  {Number(part.total).toLocaleString()} ج.م
                                                </span>
                                              </div>
                                              {!hidePrices && part.unitPrice != null && part.quantity != null && (
                                                <div className="flex items-center gap-1 text-xs text-muted-foreground mr-2">
                                                  <span className="font-mono tabular-nums">{part.quantity}</span>
                                                  <span className="opacity-50">×</span>
                                                  <span className="font-mono tabular-nums">{Number(part.unitPrice).toFixed(2)}</span>
                                                  {partCopies > 1 && (
                                                    <>
                                                      <span className="opacity-50">×</span>
                                                      <span className="font-mono tabular-nums">{partCopies}</span>
                                                      <span className="text-[10px]">نسخة</span>
                                                    </>
                                                  )}
                                                  <span className="opacity-50">=</span>
                                                  <span className="font-semibold text-foreground font-mono tabular-nums">
                                                    {Number(part.total).toFixed(2)} ج.م
                                                  </span>
                                                  {hasPrintFaces2 && (
                                                    <span className="text-[10px] text-yellow-600 dark:text-yellow-400 mr-1">(وجهين)</span>
                                                  )}
                                                  {hasSlovanFaces2 && (
                                                    <span className="text-[10px] text-yellow-600 dark:text-yellow-400 mr-1">(وجهين)</span>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          )
                                        })}
                                      </li>
                                    )
                                  })}
                                </ul>
                                {okharaRows.length > 0 && (
                                  <div className="border-t border-dashed border-amber-300 mt-2 pt-2 space-y-1 mb-2">
                                    {okharaRows.map((part, pIdx) => {
                                      const sub = summarizePreProductionPartListLine(part, "")
                                      return (
                                        <div
                                          key={pIdx}
                                          className="flex items-start justify-between gap-2 text-muted-foreground"
                                        >
                                          <span className="min-w-0 flex-1 truncate text-xs leading-snug" title={sub}>
                                            {sub}
                                          </span>
                                          <span className="shrink-0 text-sm font-medium text-foreground">
                                            {Number(part.total).toLocaleString()} ج.م
                                          </span>
                                        </div>
                                      )
                                    })}
                                  </div>
                                )}
                                <div className="text-sm font-bold text-foreground border-t border-border pt-2">
                                  فرعي: {Number(item.itemTotal).toLocaleString()} ج.م
                                </div>
                              </>
                            )
                          })()}
                        </div>
                      ))}
                      <div className="border-t-2 border-emerald-300 pt-3 mt-3">
                        <div className="text-sm font-bold text-emerald-800">
                          المجموع:{" "}
                          {orderItemsSummary.reduce((s, i) => s + i.itemTotal, 0).toLocaleString()} ج.م
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* A1: عدد نسخ المنتج — only in product mode */}
      {isProductMode && (
        <div className="border-t border-border/40 pt-4 mt-4">
          <div className="flex items-center gap-3">
            <label className="text-sm font-semibold text-foreground whitespace-nowrap">
              عدد نسخ المنتج
            </label>
            <Input
              type="number"
              min={1}
              value={productCopies}
              onChange={(e) => setProductCopies(Math.max(1, Number(e.target.value)))}
              className="w-28 text-center font-bold text-base"
              dir="ltr"
            />
            <span className="text-xs text-muted-foreground">× عدد النسخ يُطبّق على جميع الخطوات</span>
          </div>
        </div>
      )}

      {/* B3: manual mode grand total */}
      {!isProductMode && !hidePrices && manualGrandTotal > 0 && (
        <div className="border-t border-border/40 pt-3 mt-3 flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">إجمالي هذا البند</span>
          <span className="text-lg font-bold tabular-nums text-primary">
            {manualGrandTotal.toFixed(2)} ج.م
          </span>
        </div>
      )}

      {/* ── اضافة Button ── */}
      <div className="flex justify-start pt-2">
        <Button
          type="button"
          onClick={handleAddItem}
          disabled={optionsLoading}
          className="btn-primary-gradient font-bold px-8 py-3 rounded-xl shadow-[0_4px_20px_rgba(78,39,117,0.3)] gap-2 text-base transition-all duration-200 hover:shadow-[0_6px_24px_rgba(78,39,117,0.4)]"
        >
          <Plus className="h-5 w-5" />
          {selectedProduct ? `إضافة تفاصيل ${selectedProduct.name}` : "اضافة"}
        </Button>
        <p className="mr-4 self-center text-xs text-muted-foreground">
          اضغط &quot;اضافة&quot; لحفظ هذا البند وإضافته للفاتورة ثم يمكنك إدخال بند جديد
        </p>
      </div>
    </div>
  )
}

export const NewInvoicePrintForm = memo(NewInvoicePrintFormInner)
