/**
 * Work order print and PDF export. Full invoice uses logo + watermark;
 * cashier receipt is a clean thermal-style layout (no watermark).
 */
import type { WorkOrder, WorkOrderSection } from "./api"
import { companySettingApi, serviceGroupsApi } from "./api"
import { hideWorkOrderDescriptionLine } from "./work-order-description-filters"
import { printHtmlAuto } from "@/lib/qz-tray-print"
import { printCashierReceiptHtml } from "@/lib/cashier-print-agent"
import { brandLogoAbsoluteUrl, BRAND_LOGO_PATH } from "@/lib/brand"
import JsBarcode from "jsbarcode"

/** Wider slip (screen + thermal raster); pair with NEXT_PUBLIC_QZ_PAPER_WIDTH_MM / NEXT_PUBLIC_QZ_RASTER_WIDTH_PX if edges clip on QZ. */
const RECEIPT_WIDTH_PX = 420

/** Fallback shop details when company settings API is unavailable (move to DB/settings only). */
export const COMPANY_INFO = {
  name: "dorra",
  phone: "+20123456789",
  email: "info@dorraprint.com",
  address: "76 Ahmed El-Zayat ST, Dokki, Cairo",
} as const

type ReceiptCompanyInfo = {
  name: string
  phone: string
  email: string
  address: string
}

/** Brand mark from `public/logo.png` — resolved to a data URL before print/PDF. */
const DEFAULT_LOGO_DATA_URL = BRAND_LOGO_PATH

let cachedLogoDataUrl: string | null = null
let cachedCompanyInfo: ReceiptCompanyInfo | null = null

export async function prefetchCashierReceiptAssets(): Promise<void> {
  await Promise.all([
    resolveLogoUrl(brandLogoAbsoluteUrl()).then((url) => {
      cachedLogoDataUrl = url
    }),
    companySettingApi.get().then((res) => {
      if (!res.success || !res.data) return
      const d = res.data
      cachedCompanyInfo = {
        name: d.name?.trim() || COMPANY_INFO.name,
        phone: d.phone?.trim() || COMPANY_INFO.phone,
        email: d.email?.trim() || COMPANY_INFO.email,
        address: d.address?.trim() || COMPANY_INFO.address,
      }
    }).catch(() => undefined),
  ])
}

/** If URL is external, fetch and return as data URL; otherwise return as-is */
async function resolveLogoUrl(url: string): Promise<string> {
  if (url.startsWith("data:")) return url
  if (cachedLogoDataUrl && (url === BRAND_LOGO_PATH || url === brandLogoAbsoluteUrl())) {
    return cachedLogoDataUrl
  }
  const fetchUrl =
    url.startsWith("/") && typeof window !== "undefined"
      ? `${window.location.origin}${url}`
      : url === BRAND_LOGO_PATH
        ? brandLogoAbsoluteUrl()
        : url
  try {
    const res = await fetch(fetchUrl, { cache: "force-cache" })
    if (!res.ok) return fetchUrl
    const blob = await res.blob()
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error("Logo read failed"))
      reader.readAsDataURL(blob)
    }).then((dataUrl) => {
      if (url === BRAND_LOGO_PATH || url === brandLogoAbsoluteUrl()) cachedLogoDataUrl = dataUrl
      return dataUrl
    })
  } catch {
    return fetchUrl
  }
}

const STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  confirmed: "مؤكدة",
  completed: "مكتملة",
  cancelled: "ملغاة",
}

function formatDate(s: string | undefined): string {
  if (!s) return "—"
  try {
    return new Date(s).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return s
  }
}

/** Watermark + inner markup for `.container` (shared by single-invoice print and receipt+cashier print). */
function buildWorkOrderInvoiceParts(
  order: WorkOrder,
  options: { companyName: string; logoUrl: string }
): { watermark: string; containerInner: string } {
  const { companyName, logoUrl } = options
  const total = Number(order.total)
  const status = STATUS_LABELS[order.status] ?? order.status

  const sectionsHtml = (order.sections || [])
    .map((section: WorkOrderSection) => {
      const sectionTotal =
        section.parts?.reduce((sum, p) => sum + Number(p.total || 0), 0) ?? 0
      const rows = (section.parts || [])
        .map(
          (p) => `
        <tr>
          <td class="cell-desc">${escapeHtml(p.label)}${(p.descriptionLines || []).filter((l) => !hideWorkOrderDescriptionLine(l.label)).map((l) => `<br><small class="text-muted">${escapeHtml(l.label)}: ${escapeHtml(l.value)}</small>`).join("")}</td>
          <td class="cell-num">${p.quantity}</td>
          <td class="cell-num">${Number(p.unitPrice).toLocaleString()} ج.م</td>
          <td class="cell-num cell-total">${Number(p.total).toLocaleString()} ج.م</td>
        </tr>`
        )
        .join("")
      
      let inventoryNote = ""
      if (section.sectionTitle === "الطباعة") {
        if (order.inventory_deduction != null) {
          const sourceText = order.inventory_deduction.deduct_from_client
            ? "تم استخدام الخامة من مخازن العميل"
            : "تم استخدام الخامة من مخازن الشركة"
          inventoryNote = `<div class="inventory-source">${escapeHtml(sourceText)}</div>`
        } else if (sectionTotal === 0) {
          inventoryNote = `<div class="inventory-source">تم استخدام الخامة (إجمالي القسم = 0 ج.م)</div>`
        }
      }
      return `
      <div class="section-block">
        <div class="section-header">${escapeHtml(section.sectionTitle)} — ${sectionTotal.toLocaleString()} ج.م</div>${inventoryNote}
        <table class="section-table">
          <thead><tr><th>البند / الوصف</th><th>الكمية</th><th>سعر الوحدة</th><th>المجموع</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`
    })
    .join("")

  const watermark = `<div class="watermark" aria-hidden="true"><img src="${escapeAttr(logoUrl)}" alt="" /></div>`
  const containerInner = `
    <div class="header">
      <div class="company-info">
        <div class="company-name">${escapeHtml(companyName)}</div>
        <div class="doc-title">أمر شغل — فاتورة ${escapeHtml(order.invoice_number)}</div>
      </div>
      <div class="logo-wrap"><img src="${escapeAttr(logoUrl)}" alt="Logo" /></div>
    </div>
    <div class="meta">
      <div class="meta-item"><span class="meta-label">العميل:</span><span class="meta-value">${escapeHtml(order.client?.name ?? "—")}</span></div>
      <div class="meta-item"><span class="meta-label">التاريخ:</span><span class="meta-value">${formatDate(order.created_at)}</span></div>
      <div class="meta-item"><span class="meta-label">الحالة:</span><span class="meta-value">${escapeHtml(status)}</span></div>
      <div class="meta-item"><span class="meta-label">المجموع:</span><span class="meta-value">${total.toLocaleString()} ج.م</span></div>
    </div>
    <div class="sections">${sectionsHtml}</div>
    ${order.notes ? `<div class="notes-block"><div class="notes-label">ملاحظات</div><div>${escapeHtml(order.notes)}</div></div>` : ""}
    <div class="grand-total">
      <div class="grand-total-label">الإجمالي</div>
      <div class="grand-total-value">${total.toLocaleString()} ج.م</div>
    </div>`

  return { watermark, containerInner }
}

/** Build full HTML for a single work order (print/PDF) with logo area and watermark */
export function buildWorkOrderPrintHtml(
  order: WorkOrder,
  options?: { companyName?: string; logoUrl?: string }
): string {
  const companyName = options?.companyName ?? "الشركة"
  const logoUrl = options?.logoUrl ?? DEFAULT_LOGO_DATA_URL

  const { watermark, containerInner } = buildWorkOrderInvoiceParts(order, { companyName, logoUrl })

  return `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <title>أمر شغل ${escapeHtml(order.invoice_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', 'Tahoma', Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; background: #fff; }
    .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-25deg); z-index: 0; user-select: none; pointer-events: none; }
    .watermark img { width: 90%; max-width: 900px; height: auto; opacity: 0.16; }
    .container { position: relative; z-index: 1; max-width: 800px; margin: 0 auto; }
    .header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; margin-bottom: 28px; padding-bottom: 20px; border-bottom: 3px solid #334155; }
    .logo-wrap { flex-shrink: 0; }
    .logo-wrap img { max-height: 72px; max-width: 180px; object-fit: contain; }
    .logo-placeholder { width: 160px; height: 64px; background: linear-gradient(135deg, #334155 0%, #475569 100%); border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; font-size: 18px; }
    .company-info { text-align: right; }
    .company-name { font-size: 22px; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
    .doc-title { font-size: 18px; color: #475569; font-weight: 600; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 32px; margin-bottom: 24px; padding: 16px; background: #f8fafc; border-radius: 12px; }
    .meta-item { display: flex; gap: 8px; }
    .meta-label { color: #64748b; font-weight: 500; }
    .meta-value { font-weight: 600; color: #1e293b; }
    .section-block { margin-bottom: 20px; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
    .section-header { padding: 12px 16px; background: linear-gradient(90deg, #334155, #475569); color: #fff; font-weight: 700; font-size: 15px; }
    .inventory-source { padding: 8px 16px; background: #f1f5f9; color: #475569; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e2e8f0; }
    .section-table { width: 100%; border-collapse: collapse; }
    .section-table th, .section-table td { padding: 10px 12px; text-align: right; border-bottom: 1px solid #e2e8f0; }
    .section-table th { background: #f1f5f9; color: #475569; font-size: 12px; font-weight: 700; }
    .section-table tbody tr:last-child td { border-bottom: none; }
    .cell-desc { font-weight: 500; color: #334155; }
    .cell-num { font-variant-numeric: tabular-nums; }
    .cell-total { font-weight: 700; color: #0f172a; }
    .text-muted { color: #64748b; font-size: 11px; }
    .notes-block { margin-top: 20px; padding: 12px; background: #f8fafc; border-radius: 8px; }
    .notes-label { font-size: 12px; color: #64748b; margin-bottom: 4px; }
    .grand-total { margin-top: 24px; padding: 16px 20px; background: linear-gradient(135deg, #0f172a 0%, #334155 100%); color: #fff; border-radius: 12px; text-align: left; }
    .grand-total-label { font-size: 14px; opacity: 0.9; }
    .grand-total-value { font-size: 24px; font-weight: 800; }
    @media print { body { padding: 16px; } .watermark img { opacity: 0.14; width: 85%; max-width: 800px; } }
  </style>
</head>
<body>
  ${watermark}
  <div class="container">${containerInner}</div>
</body>
</html>`
}

/** HTML-escape for receipt document strings (no DOM; safe in print popup). */
function escHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function receiptHiddenDetail(label: string | undefined): boolean {
  const base = String(label ?? "")
    .trim()
    .replace(/[:：]\s*$/, "")
  const ascii = base.toLowerCase()
  if (
    ascii === "machine_id" ||
    ascii === "printer_group_id" ||
    ascii === "product_id" ||
    ascii === "part_index" ||
    ascii === "pipeline_stage" ||
    base === "الملف" ||
    base === "تكلفة تلقائية"
  ) {
    return true
  }
  return /^is_[a-z0-9_]+$/.test(ascii) || ascii.startsWith("stock_")
}

function isOpaqueServiceLabel(label: string): boolean {
  return /^s-\d+$/i.test(label.trim())
}

/** Existing orders may store the service key instead of its customer-facing name. */
async function resolveReceiptServiceLabels(order: WorkOrder): Promise<WorkOrder> {
  const needsLookup = (order.sections ?? []).some((section) =>
    (section.parts ?? []).some((part) => isOpaqueServiceLabel(String(part.label ?? "")))
  )
  if (!needsLookup) return order
  try {
    const res = await serviceGroupsApi.getAll()
    if (!res.success || !Array.isArray(res.data)) return order
    const names = new Map<string, string>()
    for (const group of res.data) {
      for (const service of group.services ?? []) {
        const name = String(service.name ?? "").trim()
        if (!name) continue
        if (service.value) names.set(String(service.value), name)
        names.set(String(service.id), name)
      }
    }
    return {
      ...order,
      sections: (order.sections ?? []).map((section) => ({
        ...section,
        parts: (section.parts ?? []).map((part) => {
          const label = String(part.label ?? "").trim()
          const resolved = names.get(label)
          return resolved ? { ...part, label: resolved } : part
        }),
      })),
    }
  } catch {
    return order
  }
}

function formatReceiptAddressLines(address: string): { line1: string; line2: string } {
  const parts = address
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length <= 1) return { line1: address.trim() || address, line2: "" }
  return {
    line1: `${parts[0]!},`,
    line2: parts.slice(1).join(", "),
  }
}

/** CODE128 as inline SVG (no CDN script) so QZ html2canvas raster includes the barcode. */
function receiptBarcodeSvgFragment(value: string): string {
  const v = value.trim()
  if (!v || typeof document === "undefined") return ""
  try {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    JsBarcode(svg, v, {
      format: "CODE128",
      width: 1.8,
      height: 55,
      displayValue: false,
      margin: 4,
    })
    return svg.outerHTML
  } catch {
    return ""
  }
}

/** Full receipt HTML (no scripts). Printing: use printHtmlAuto → QZ sends silently when configured; browser iframe fallback still opens the OS print dialog. */
function buildCashierReceiptPrintHtml(order: WorkOrder, company: ReceiptCompanyInfo, logoSrc: string): string {
  const dateObj = new Date(order.created_at ?? Date.now())
  const dateStr = dateObj.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
  const timeStr = dateObj.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })

  const sections = order.sections ?? []
  const total =
    sections.length > 0
      ? sections.reduce(
          (sum, section) =>
            sum + (section.parts ?? []).reduce((partSum, part) => partSum + Number(part.total ?? 0), 0),
          0
        )
      : Number(order.total ?? 0)

  const barcodeValue = String(order.barcode_value ?? order.invoice_number ?? "")
  const barcodeSvg = receiptBarcodeSvgFragment(barcodeValue)

  const itemsHtml = sections
    .map((section) => {
      const sectionTotal = (section.parts ?? []).reduce((sum, part) => sum + Number(part.total ?? 0), 0)
      const parts = section.parts ?? []
      const partsHtml = parts
        .map((part) => {
          const label = String(part.label ?? "").trim()
          const showLabel =
            label !== "" &&
            label !== String(section.sectionTitle ?? "").trim() &&
            !isOpaqueServiceLabel(label)
          const detailLines = (part.descriptionLines ?? []).filter(
            (line) => !receiptHiddenDetail(line.label) && String(line.value ?? "").trim() !== ""
          )
          const details = detailLines
            .map(
              (line) =>
                `<div class="item-detail"><span>${escHtml(String(line.label ?? "").replace(/[:：]\s*$/, ""))}</span><span>${escHtml(String(line.value ?? ""))}</span></div>`
            )
            .join("")
          const qty = Number(part.quantity ?? 0)
          const unit = Number(part.unitPrice ?? 0)
          const hasQtyDetail = detailLines.some((line) => {
            const label = String(line.label ?? "").trim()
            return label === "الكمية" || label === "عدد النسخ"
          })
          const qtyLine =
            qty > 0 && !hasQtyDetail
              ? `<div class="item-detail"><span>الكمية</span><span>${escHtml(String(qty))}</span></div>`
              : ""
          const unitLine =
            unit > 0
              ? `<div class="item-detail"><span>سعر الوحدة</span><span>${unit.toFixed(2)} EGP</span></div>`
              : ""
          const notes = String(part.notes ?? "").trim()
          const notesLine =
            notes !== ""
              ? `<div class="item-detail"><span>ملاحظات</span><span>${escHtml(notes)}</span></div>`
              : ""
          return `
      <div class="item-part">
        ${showLabel ? `<div class="item-part-title">${escHtml(label)}</div>` : ""}
        ${details}
        ${qtyLine}
        ${unitLine}
        ${notesLine}
        ${parts.length > 1 ? `<div class="item-part-total">${Number(part.total ?? 0).toFixed(2)} EGP</div>` : ""}
      </div>`
        })
        .join("")
      return `
    <div class="item-block">
      <div class="item-row">
        <span class="item-name">${escHtml(section.sectionTitle || "—")}</span>
        <span class="item-price">${sectionTotal.toFixed(2)} EGP</span>
      </div>
      ${partsHtml}
    </div>`
    })
    .join("")

  const { line1, line2 } = formatReceiptAddressLines(company.address)
  const addrLinesHtml =
    line2 !== "" ? `<p>${escHtml(line1)}</p><p>${escHtml(line2)}</p>` : `<p>${escHtml(line1)}</p>`

  const barcodeBlock =
    barcodeValue.trim() !== ""
      ? `
    <div class="barcode-wrap">
      ${barcodeSvg}
      <p class="barcode-number">${escHtml(barcodeValue)}</p>
    </div>`
      : ""

  const w = RECEIPT_WIDTH_PX

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>إيصال — ${escHtml(order.invoice_number ?? "")}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }

    body {
      background: #ffffff;
      margin: 0;
      padding: 0;
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    }

    .receipt {
      background: #ffffff;
      width: ${w}px;
      max-width: 100%;
      padding: 10px 8px 16px;
      margin: 0 auto;
    }

    .logo-wrap {
      text-align: center;
      margin-bottom: 12px;
    }

    .logo-wrap img {
      max-width: 112px;
      max-height: 64px;
      width: auto;
      height: auto;
      display: block;
      margin: 0 auto 8px;
      object-fit: contain;
    }

    .logo-text {
      font-family: Arial, "Arial Black", sans-serif;
      font-size: 48px;
      font-weight: 900;
      letter-spacing: -1px;
      color: #6B21C8;
      line-height: 1;
    }

    .company-info {
      text-align: center;
      margin-bottom: 14px;
    }
    .company-info p {
      font-size: 11px;
      color: #444;
      line-height: 1.6;
      direction: ltr;
      font-family: 'Courier New', Courier, monospace;
    }

    .divider {
      border: none;
      border-top: 1px dashed #bbb;
      margin: 12px 0;
    }
    .divider-solid {
      border: none;
      border-top: 2px solid #222;
      margin: 12px 0;
    }

    .date-row {
      font-size: 11px;
      color: #333;
      direction: ltr;
      margin-bottom: 14px;
      font-family: 'Courier New', Courier, monospace;
    }

    .item-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 6px;
      gap: 10px;
    }
    .item-name {
      font-size: 12px;
      color: #111;
      font-weight: 600;
      text-align: right;
      flex: 1;
      direction: rtl;
      word-break: break-word;
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    }
    .item-price {
      font-size: 12px;
      color: #111;
      white-space: nowrap;
      direction: ltr;
      flex-shrink: 0;
      font-family: 'Courier New', Courier, monospace;
    }
    .item-block {
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px dotted #ddd;
    }
    .item-block:last-child {
      border-bottom: none;
      margin-bottom: 0;
      padding-bottom: 0;
    }
    .item-part {
      margin: 4px 0 0;
      padding: 6px 8px;
      background: #fafafa;
      border-radius: 4px;
    }
    .item-part-title {
      font-size: 12px;
      font-weight: 700;
      color: #111;
      margin-bottom: 4px;
      direction: rtl;
      word-break: break-word;
    }
    .item-detail {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      color: #333;
      line-height: 1.55;
      direction: rtl;
    }
    .item-detail span:last-child {
      text-align: left;
      direction: rtl;
      font-weight: 600;
      color: #111;
    }
    .item-part-total {
      margin-top: 4px;
      text-align: left;
      direction: ltr;
      font-size: 11px;
      font-weight: 700;
      font-family: 'Courier New', Courier, monospace;
    }

    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding: 4px 0;
    }
    .total-label {
      font-size: 15px;
      font-weight: 900;
      letter-spacing: 1px;
      color: #000;
      direction: ltr;
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    }
    .total-value {
      font-size: 15px;
      font-weight: 900;
      color: #000;
      direction: ltr;
      font-family: 'Courier New', Courier, monospace;
    }

    .thankyou {
      text-align: center;
      margin: 4px 0 6px;
    }
    .thankyou p {
      font-size: 11px;
      color: #333;
      line-height: 1.7;
      letter-spacing: 0.3px;
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    }
    .thankyou .arabic {
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
      font-size: 13px;
      font-weight: 600;
      color: #111;
      direction: rtl;
    }

    .barcode-wrap {
      text-align: center;
      margin-top: 8px;
    }
    .barcode-wrap svg {
      max-width: ${Math.min(w - 32, 380)}px;
      width: 100%;
    }
    .barcode-number {
      font-size: 12px;
      color: #333;
      margin-top: 4px;
      direction: ltr;
      letter-spacing: 2px;
      font-family: 'Courier New', Courier, monospace;
    }

    @media print {
      body {
        background: #fff;
        padding: 0;
      }
      .receipt {
        box-shadow: none;
        width: 100%;
        max-width: ${w}px;
        margin: 0 auto;
      }
    }
  </style>
</head>
<body>
  <div class="receipt">

    <div class="logo-wrap">
      <img src="${escapeAttr(logoSrc)}" alt="${escHtml(company.name)}" />
    </div>

    <div class="company-info">
      <p>${escHtml(company.phone)}</p>
      <p>${escHtml(company.email)}</p>
      ${addrLinesHtml}
    </div>

    <hr class="divider" />

    <div class="date-row">${escHtml(dateStr)}&nbsp;&nbsp;${escHtml(timeStr)}</div>

    <div class="items-list">
      ${itemsHtml}
    </div>

    <hr class="divider-solid" />

    <div class="total-row">
      <span class="total-label">TOTAL</span>
      <span class="total-value">${total.toFixed(2)} EGP</span>
    </div>

    <hr class="divider-solid" />

    <div class="thankyou">
      <p>THANK YOU FOR SHOPPING WITH US</p>
    </div>

    ${barcodeBlock}

  </div>
</body>
</html>`
}

async function printCashierReceiptInternal(order: WorkOrder, company: ReceiptCompanyInfo): Promise<void> {
  const resolved = await resolveReceiptServiceLabels(order)
  const logoSrc = await resolveLogoUrl(brandLogoAbsoluteUrl())
  const html = buildCashierReceiptPrintHtml(resolved, company, logoSrc)
  await printCashierReceiptHtml(html)
}

/** Same layout as print from history; prefers QZ Tray (no browser print dialog). Browser-only fallback still shows the OS print UI. */
export function printReceipt(order: WorkOrder): void {
  if (typeof window === "undefined") return
  void printCashierReceiptInternal(order, { ...COMPANY_INFO }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "تعذر طباعة إيصال الكاشير"
    const w = window as Window & { showToast?: (m: string, t?: string) => void }
    w.showToast?.(message, "error")
  })
}

/** طباعة إيصال الكاشير — إعدادات الشركة من الـ API عند الإمكان؛ QZ يطبع بصمت عند التفعيل. */
export async function printWorkOrderReceiptWithCashier(
  order: WorkOrder,
  options?: { companyName?: string; logoUrl?: string }
): Promise<void> {
  if (typeof window === "undefined") return
  void options
  let company: ReceiptCompanyInfo = cachedCompanyInfo ?? { ...COMPANY_INFO }
  if (!cachedCompanyInfo) {
    try {
      const res = await companySettingApi.get()
      if (res.success && res.data) {
        const d = res.data
        company = {
          name: d.name?.trim() || COMPANY_INFO.name,
          phone: d.phone?.trim() || COMPANY_INFO.phone,
          email: d.email?.trim() || COMPANY_INFO.email,
          address: d.address?.trim() || COMPANY_INFO.address,
        }
        cachedCompanyInfo = company
      }
    } catch {
      /* use COMPANY_INFO */
    }
  }
  await printCashierReceiptInternal(order, company)
}

function escapeHtml(s: string): string {
  const div = typeof document !== "undefined" ? document.createElement("div") : null
  if (div) {
    div.textContent = s
    return div.innerHTML
  }
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Print a single work order (QZ Tray when configured; else browser print fallback). */
export async function printWorkOrder(
  order: WorkOrder,
  options?: { companyName?: string; logoUrl?: string }
): Promise<void> {
  if (typeof window === "undefined") return
  const logoUrl = options?.logoUrl ?? DEFAULT_LOGO_DATA_URL
  const dataUrl = await resolveLogoUrl(logoUrl)
  const html = buildWorkOrderPrintHtml(order, { ...options, logoUrl: dataUrl })
  await printHtmlAuto(html, { jobName: `Dorra — أمر شغل ${order.invoice_number ?? order.id}` })
}

/** Export single work order to PDF (logo/watermark embedded so they always render) */
export async function exportWorkOrderToPdf(
  order: WorkOrder,
  options?: { companyName?: string; logoUrl?: string }
): Promise<void> {
  if (typeof window === "undefined") return
  const logoUrl = options?.logoUrl ?? DEFAULT_LOGO_DATA_URL
  const dataUrl = await resolveLogoUrl(logoUrl)
  const html = buildWorkOrderPrintHtml(order, { ...options, logoUrl: dataUrl })
  const iframe = document.createElement("iframe")
  iframe.style.position = "fixed"
  iframe.style.left = "-9999px"
  iframe.style.top = "0"
  iframe.style.width = "800px"
  iframe.style.height = "1200px"
  iframe.style.border = "none"
  document.body.appendChild(iframe)
  const doc = iframe.contentDocument
  if (!doc) {
    document.body.removeChild(iframe)
    return
  }
  doc.open()
  doc.write(html)
  doc.close()

  const el = iframe.contentDocument?.body
  if (!el) {
    document.body.removeChild(iframe)
    return
  }

  try {
    const html2canvas = (await import("html2canvas")).default
    const { jsPDF } = await import("jspdf")
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
    })
    document.body.removeChild(iframe)
    const imgData = canvas.toDataURL("image/jpeg", 0.92)
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    const pageW = pdf.internal.pageSize.getWidth()
    const pageH = pdf.internal.pageSize.getHeight()
    const ratio = pageW / canvas.width
    const imgH = canvas.height * ratio
    let heightLeft = imgH
    let position = 0
    pdf.addImage(imgData, "JPEG", 0, position, pageW, imgH)
    heightLeft -= pageH
    while (heightLeft > 0) {
      position = heightLeft - imgH
      pdf.addPage()
      pdf.addImage(imgData, "JPEG", 0, position, pageW, imgH)
      heightLeft -= pageH
    }
    pdf.save(`work-order-${order.invoice_number}.pdf`)
  } catch (e) {
    document.body.removeChild(iframe)
    console.error(e)
  }
}

// --- Table export (list of work orders) ---

export interface WorkOrderTableRow {
  id: number
  invoice_number: string
  client_name: string
  created_at: string
  total: number
  status: string
}

const STATUS_LABELS_TABLE = STATUS_LABELS

/** Build HTML for work orders table (for table PDF export) */
function buildWorkOrderTablePrintHtml(
  rows: WorkOrderTableRow[],
  options?: { companyName?: string; logoUrl?: string }
): string {
  const companyName = options?.companyName ?? "الشركة"
  const logoUrl = options?.logoUrl ?? DEFAULT_LOGO_DATA_URL
  const rowsHtml = rows
    .map(
      (r) => `
    <tr>
      <td class="tc">${escapeHtml(r.invoice_number)}</td>
      <td class="tc">${escapeHtml(r.client_name)}</td>
      <td class="tc">${r.created_at}</td>
      <td class="tc">${Number(r.total).toLocaleString()} ج.م</td>
      <td class="tc">${escapeHtml(STATUS_LABELS_TABLE[r.status] ?? r.status)}</td>
    </tr>`
    )
    .join("")

  return `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <title>سجل أوامر الشغل</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; background: #fff; }
    .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-22deg); z-index: 0; user-select: none; }
    .watermark img { width: 90%; max-width: 900px; height: auto; opacity: 0.16; }
    .container { position: relative; z-index: 1; }
    .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 3px solid #334155; }
    .company-name { font-size: 20px; font-weight: 800; color: #0f172a; }
    .report-title { font-size: 16px; color: #475569; }
    .logo-placeholder { width: 140px; height: 56px; background: linear-gradient(135deg, #334155, #475569); border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; }
    table.export-table { width: 100%; border-collapse: collapse; }
    table.export-table th, table.export-table td { padding: 10px 12px; text-align: right; border: 1px solid #e2e8f0; }
    table.export-table th { background: linear-gradient(180deg, #334155, #475569); color: #fff; font-weight: 700; }
    table.export-table tr:nth-child(even) { background: #f8fafc; }
    .tc { font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <div class="watermark" aria-hidden="true"><img src="${escapeAttr(logoUrl)}" alt="" /></div>
  <div class="container">
    <div class="header">
      <div><div class="company-name">${escapeHtml(companyName)}</div><div class="report-title">سجل أوامر الشغل</div></div>
      <img src="${escapeAttr(logoUrl)}" alt="Logo" style="max-height:56px" />
    </div>
    <table class="export-table">
      <thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>التاريخ</th><th>المجموع</th><th>الحالة</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`
}

/** Export work orders table to PDF (logo/watermark embedded so they always render) */
export async function exportWorkOrderTableToPdf(
  rows: WorkOrderTableRow[],
  options?: { companyName?: string; logoUrl?: string }
): Promise<void> {
  if (typeof window === "undefined" || rows.length === 0) return
  const logoUrl = options?.logoUrl ?? DEFAULT_LOGO_DATA_URL
  const dataUrl = await resolveLogoUrl(logoUrl)
  const html = buildWorkOrderTablePrintHtml(rows, { ...options, logoUrl: dataUrl })
  const iframe = document.createElement("iframe")
  iframe.setAttribute("style", "position:fixed;left:-9999px;width:800px;height:1200px;border:none")
  document.body.appendChild(iframe)
  const doc = iframe.contentDocument
  if (!doc) {
    document.body.removeChild(iframe)
    return
  }
  doc.open()
  doc.write(html)
  doc.close()
  const el = iframe.contentDocument?.body
  if (!el) {
    document.body.removeChild(iframe)
    return
  }
  try {
    const html2canvas = (await import("html2canvas")).default
    const { jsPDF } = await import("jspdf")
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff", logging: false })
    document.body.removeChild(iframe)
    const imgData = canvas.toDataURL("image/jpeg", 0.92)
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })
    const pageW = pdf.internal.pageSize.getWidth()
    const pageH = pdf.internal.pageSize.getHeight()
    const ratio = Math.min(pageW / canvas.width, pageH / canvas.height)
    const imgW = canvas.width * ratio
    const imgH = canvas.height * ratio
    pdf.addImage(imgData, "JPEG", 0, 0, imgW, imgH)
    pdf.save("work-orders-list.pdf")
  } catch (e) {
    document.body.removeChild(iframe)
    console.error(e)
  }
}

/** Export work orders table to Excel */
export async function exportWorkOrderTableToExcel(rows: WorkOrderTableRow[]): Promise<void> {
  if (typeof window === "undefined" || rows.length === 0) return
  try {
    const mod = await import("xlsx")
    const XLSX = ((mod as { default?: unknown }).default ?? mod) as {
      utils: { aoa_to_sheet: (data: unknown[]) => unknown; book_new: () => unknown; book_append_sheet: (wb: unknown, ws: unknown, name: string) => void }
      writeFile: (wb: unknown, name: string) => void
    }
    const wsData = [
      ["رقم الفاتورة", "العميل", "التاريخ", "المجموع (ج.م)", "الحالة"],
      ...rows.map((r) => [
        r.invoice_number,
        r.client_name,
        r.created_at,
        Number(r.total),
        STATUS_LABELS_TABLE[r.status] ?? r.status,
      ]),
    ]
    const ws = XLSX.utils.aoa_to_sheet(wsData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "أوامر الشغل")
    XLSX.writeFile(wb, "work-orders.xlsx")
  } catch (e) {
    console.error(e)
  }
}
