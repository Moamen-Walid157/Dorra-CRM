import JsBarcode from "jsbarcode"
import { printHtmlAuto } from "@/lib/qz-tray-print"

export interface ItemBarcodePrintData {
  id: number
  item_name: string
  invoice_number: string
  machine_slot_label: string | null
  barcode_start: string
  barcode_done: string
  machine_name?: string
  step_label?: string
  item_status?: string
}

const BC_OPTS = {
  format: "CODE128" as const,
  width: 2,
  height: 100,
  displayValue: false,
  margin: 12,
  lineColor: "#000000",
  background: "#ffffff",
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function val(s: string | null | undefined): string {
  const t = (s ?? "").trim()
  return t !== "" ? t : "—"
}

/** Inline SVG barcode for QZ HTML (no external scripts). */
function code128SvgOuterHtml(value: string): string {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg")
  JsBarcode(svg, value, BC_OPTS)
  const w = parseFloat(svg.getAttribute("width") || "")
  const h = parseFloat(svg.getAttribute("height") || "")
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`)
  }
  return svg.outerHTML
}

const LABEL_STYLES = `*{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:"Cairo","Segoe UI",Tahoma,"Arabic Typesetting","Traditional Arabic",Arial,sans-serif;direction:rtl;background:#fff;color:#000}
body{width:76mm;max-width:100%;margin:0 auto;padding:2mm 3mm 4mm}
.sheet{margin-bottom:5mm;page-break-inside:avoid;break-inside:avoid}
.meta{margin-bottom:3mm}
.meta .line{font-size:10px;line-height:1.45;text-align:right;margin:0 0 1mm}
.meta .lbl{font-weight:700}
.bc{margin-bottom:3mm;text-align:center}
.bc .step{font-size:9px;margin:0 0 1.5mm;font-weight:700}
.svgbox{display:block;width:100%;max-width:68mm;margin:0 auto;overflow:visible}
.svgbox svg{display:block;width:100%;height:auto;max-width:68mm;margin:0 auto;shape-rendering:geometricPrecision}
.hri{font-family:ui-monospace,monospace;font-size:10px;margin:1.5mm 0 0;text-align:center;letter-spacing:0.02em}`

function buildItemBarcodesDocumentHtml(items: ItemBarcodePrintData[]): string {
  const itemsHtml = items
    .map(
      (item) => `
    <div class="sheet">
      <div class="meta">
        <p class="line"><span class="lbl">اسم المنتج</span> ${esc(val(item.item_name))}</p>
        <p class="line"><span class="lbl">رقم أمر الشغل</span> ${esc(val(item.invoice_number))}</p>
        <p class="line"><span class="lbl">الماكينة</span> ${esc(val(item.machine_name))}</p>
        <p class="line"><span class="lbl">مكان المخزن</span> ${esc(val(item.machine_slot_label))}</p>
      </div>
      <div class="bc">
        <p class="step">يُلصق على المنتج — يُمسح بعد انتهاء كل مرحلة</p>
        <div class="svgbox">${code128SvgOuterHtml(item.barcode_done)}</div>
        <p class="hri">${esc(item.barcode_done)}</p>
      </div>
    </div>`
    )
    .join("")

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="UTF-8">
<title>باركودات</title>
<style>${LABEL_STYLES}
@media print{
  @page{size:80mm auto;margin:2mm 3mm}
  body{padding:0 1mm 2mm;width:74mm}
  .svgbox svg{shape-rendering:geometricPrecision}
}
</style>
</head>
<body>
${itemsHtml}
</body>
</html>`
}

/**
 * Prints item barcodes. When the server exposes QZ signing, jobs go through QZ Tray (no browser print dialog).
 * If QZ is not configured on the server, falls back to the system print dialog via a hidden iframe.
 * If QZ is configured but printing fails, the browser dialog is skipped unless NEXT_PUBLIC_QZ_BROWSER_FALLBACK=1.
 */
export async function printItemBarcodes(
  items: ItemBarcodePrintData[],
  options?: { allowBrowserFallback?: boolean }
): Promise<void> {
  const printable = items.filter((item) => item.barcode_done)
  if (!printable.length || typeof document === "undefined") return

  const html = buildItemBarcodesDocumentHtml(printable)
  await printHtmlAuto(html, {
    jobName: "Dorra — barcodes",
    allowBrowserFallback: options?.allowBrowserFallback,
  })
}

/** One sticker for the whole work order. Scanned after each stage is finished. */
export interface ExecutionBarcodePrintData {
  invoice_number: string
  barcode_done: string
  barcode_start?: string
}

function buildExecutionBarcodesDocumentHtml(data: ExecutionBarcodePrintData): string {
  const sheet = `
 <div class="sheet">
      <div class="meta">
        <p class="line"><span class="lbl">باركود المنتج</span> — يُلصق مرة واحدة ويمر على كل المراحل</p>
        <p class="line"><span class="lbl">رقم أمر الشغل</span> ${esc(val(data.invoice_number))}</p>
      </div>
      <div class="bc">
        <p class="step">يُمسح بعد انتهاء المرحلة فقط</p>
        <div class="svgbox">${code128SvgOuterHtml(data.barcode_done)}</div>
        <p class="hri">${esc(data.barcode_done)}</p>
      </div>
    </div>`

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="UTF-8">
<title>باركودات التنفيذ</title>
<style>${LABEL_STYLES}
@media print{
  @page{size:80mm auto;margin:2mm 3mm}
  body{padding:0 1mm 2mm;width:74mm}
  .svgbox svg{shape-rendering:geometricPrecision}
}
</style>
</head>
<body>
${sheet}
</body>
</html>`
}

export async function printExecutionBarcodes(
  data: ExecutionBarcodePrintData,
  options?: { allowBrowserFallback?: boolean }
): Promise<void> {
  if (!data.barcode_done || typeof document === "undefined") return

  const html = buildExecutionBarcodesDocumentHtml(data)
  await printHtmlAuto(html, {
    jobName: "Dorra — execution barcodes",
    allowBrowserFallback: options?.allowBrowserFallback,
  })
}

function buildDeliveryHandoffDocumentHtml(data: {
  token: string
  message?: string
  invoice_number?: string | null
}): string {
  const bodyInner = `
<div class="sheet">
  <div class="meta">
    <p class="line"><span class="lbl">تسليم الطلبية</span></p>
    ${data.invoice_number ? `<p class="line"><span class="lbl">رقم أمر الشغل</span> ${esc(String(data.invoice_number))}</p>` : ""}
    ${data.message ? `<p class="line">${esc(data.message)}</p>` : ""}
  </div>
  <div class="bc">
    <p class="step">امسح عند مخزن التسليم</p>
    <div class="svgbox">${code128SvgOuterHtml(data.token)}</div>
    <p class="hri">${esc(data.token)}</p>
  </div>
</div>`

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="UTF-8">
<title>باركود التسليم</title>
<style>${LABEL_STYLES}
.bc .step{font-size:10px;margin:0 0 1.5mm;font-weight:700}
@media print{
  @page{size:80mm auto;margin:2mm 3mm}
  body{padding:0 1mm 2mm;width:74mm}
}
</style>
</head>
<body>
${bodyInner}
</body>
</html>`
}

export async function printDeliveryHandoffBarcode(data: {
  token: string
  message?: string
  invoice_number?: string | null
}): Promise<void> {
  if (!data.token || typeof document === "undefined") return

  const html = buildDeliveryHandoffDocumentHtml(data)
  await printHtmlAuto(html, { jobName: "Dorra — delivery handoff" })
}

// ─── Step-details slip ────────────────────────────────────────────────────────

export interface StepDetailSlipField {
  label: string
  value: string
}

export interface StepDetailSlipBlock {
  section_title: string
  parts: Array<{
    label: string
    quantity: number | null
    lines: StepDetailSlipField[]
  }>
}

export interface StepDetailSlipData {
  step_title: string
  item_name: string
  invoice_number: string | null
  machine_slot_label: string | null
  /** Embedded production detail fields from process_steps (material, size, etc.) */
  step_fields: StepDetailSlipField[]
  /** Invoice spec blocks from work_orders.sections (may be empty) */
  spec_blocks: StepDetailSlipBlock[]
}

function buildStepDetailDocumentHtml(data: StepDetailSlipData): string {
  const SLIP_STYLES = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;direction:rtl;background:#fff;color:#000;
     padding:8mm;font-size:11pt;line-height:1.5}
h1{font-size:13pt;font-weight:700;margin-bottom:3mm}
.meta{font-size:9.5pt;color:#333;margin-bottom:5mm}
.meta span{font-weight:700}
hr{border:none;border-top:1px solid #000;margin:4mm 0}
table{width:100%;border-collapse:collapse;margin-bottom:5mm}
th,td{border:1px solid #000;padding:2.5mm 3mm;text-align:right;font-size:10.5pt}
th{font-weight:700;background:#eee;width:45%}
.section-title{font-size:11pt;font-weight:700;margin:5mm 0 2mm;border-bottom:1px solid #ccc;padding-bottom:1mm}
.part-label{font-size:10.5pt;font-weight:700;margin:3mm 0 1.5mm}
@media print{@page{size:A4;margin:10mm}body{padding:0}}
`

  const headerHtml = `
<h1>تفاصيل مرحلة: ${esc(data.step_title)}</h1>
<div class="meta">
  <span>المنتج:</span> ${esc(data.item_name)}
  ${data.invoice_number ? `&nbsp;&nbsp;<span>أمر الشغل:</span> ${esc(data.invoice_number)}` : ""}
  ${data.machine_slot_label ? `&nbsp;&nbsp;<span>الخانة:</span> ${esc(data.machine_slot_label)}` : ""}
</div>
`

  const stepFieldsHtml =
    data.step_fields.length > 0
      ? `
<hr>
<table>
  <thead><tr><th colspan="2">تفاصيل الإنتاج</th></tr></thead>
  <tbody>
    ${data.step_fields.map((f) => `<tr><th>${esc(f.label)}</th><td>${esc(f.value)}</td></tr>`).join("")}
  </tbody>
</table>
`
      : ""

  const specHtml = data.spec_blocks
    .map((block) => {
      if (block.parts.length === 0) return ""
      const partsHtml = block.parts
        .map((part) => {
          const linesHtml =
            part.lines.length > 0
              ? `<table><tbody>${part.lines
                  .map((l) => `<tr><th>${esc(l.label)}</th><td>${esc(l.value)}</td></tr>`)
                  .join("")}</tbody></table>`
              : ""
          const qtyNote =
            part.quantity != null
              ? ` &nbsp;<small>(كمية البند: ${part.quantity})</small>`
              : ""
          return `<div class="part-label">${esc(part.label)}${qtyNote}</div>${linesHtml}`
        })
        .join("")
      return `
<div class="section-title">${esc(block.section_title)}</div>
${partsHtml}
`
    })
    .join("")

  const hasSpec = data.spec_blocks.length > 0 && specHtml.trim() !== ""

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="UTF-8">
<title>تفاصيل المرحلة</title>
<style>${SLIP_STYLES}</style>
</head>
<body>
${headerHtml}
${stepFieldsHtml}
${hasSpec ? `<hr>${specHtml}` : ""}
</body>
</html>`
}

export async function printStepDetails(data: StepDetailSlipData): Promise<void> {
  if (typeof document === "undefined") return
  const html = buildStepDetailDocumentHtml(data)
  await printHtmlAuto(html, { jobName: "Dorra — step details" })
}
