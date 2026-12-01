"use client"

import { Fragment, useLayoutEffect, useRef, useCallback, type ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import JsBarcode from "jsbarcode"
import QRCode from "qrcode"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { Product, ProductAssembly, ProductPartSerialized } from "@/lib/api"
import { normalizeProductionStepsOrder } from "@/lib/production-steps-order"
import { printHtmlAuto } from "@/lib/qz-tray-print"
import { Package, Layers, ScanBarcode, QrCode, FileText, Printer, Pencil, Trash2 } from "lucide-react"

const STEP_LABELS: Record<string, string> = {
  طباعة: "الطباعة",
  تجليد: "التجليد",
  غلاف: "الغلاف",
  سلوفان: "السلوفان",
  ريجة: "الريجة",
}

function statusBadgeClass(status: string | undefined): string {
  const s = (status || "").toLowerCase()
  if (s === "active") {
    return "bg-muted text-foreground border-border"
  }
  if (s === "inactive") {
    return "bg-muted/60 text-muted-foreground border-border"
  }
  return "bg-muted text-foreground border-border"
}

function statusLabel(status: string | undefined): string {
  const s = (status || "").toLowerCase()
  if (s === "active") return "نشط"
  if (s === "inactive") return "غير نشط"
  return status || "—"
}

function displayDetail(v: string | null | undefined): string {
  const t = (v ?? "").trim()
  return t !== "" ? t : "—"
}

function partStepBadges(part: ProductPartSerialized): string[] {
  const order = part.steps_order
  if (Array.isArray(order) && order.length > 0) {
    return order.filter((x) => typeof x === "string" && x.trim() !== "")
  }
  return []
}

function assemblyHasContent(a: ProductAssembly | null | undefined): boolean {
  if (!a || typeof a !== "object") return false
  const flags = a.steps_flags
  if (flags && typeof flags === "object" && Object.values(flags).some((v) => v === true)) {
    return true
  }
  return Array.isArray(a.steps_order) && a.steps_order.length > 0
}

const ASSEMBLY_FLAG_LABELS: { key: string; label: string }[] = [
  { key: "bashr", label: "البشر" },
  { key: "tiba3a", label: "الطباعة" },
  { key: "slofan", label: "السلوفان" },
  { key: "rega", label: "الريجة" },
  { key: "tajleed", label: "التجليد" },
  { key: "taghlef", label: "التغليف" },
  { key: "qas_taarish", label: "القص تعريش" },
  { key: "raqabet_jawda", label: "رقابة الجودة" },
]

function assemblyBadgeLabels(a: ProductAssembly): string[] {
  const raw = a.steps_order?.filter((x) => typeof x === "string" && x.trim() !== "") ?? []
  if (raw.length > 0) return raw
  const flags = a.steps_flags
  if (!flags || typeof flags !== "object") return []
  const out: string[] = []
  for (const { key, label } of ASSEMBLY_FLAG_LABELS) {
    const fk = key as keyof typeof flags
    if (flags[fk] === true) out.push(label)
  }
  return out
}

/** Resolve barcode string — backend may omit on stale cache */
function getBarcodeValue(product: Product): string {
  if (product.barcode_value?.trim()) return product.barcode_value.trim()
  return `DORRA-PROD-${product.id}`
}

function escapeHtmlText(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

const BARCODE_RENDER_OPTIONS = {
  format: "CODE128" as const,
  width: 2,
  height: 70,
  displayValue: true,
  fontSize: 12,
  margin: 10,
  background: "#ffffff",
  lineColor: "#0f172a",
}

/** Offscreen barcode PNG (modal canvas uses async QR; print must not rely on that timing). */
function barcodeValueToDataUrl(barcodeVal: string): string {
  const canvas = document.createElement("canvas")
  JsBarcode(canvas, barcodeVal, BARCODE_RENDER_OPTIONS)
  return canvas.toDataURL("image/png")
}

export interface ProductDetailModalProps {
  product: Product
  open: boolean
  onClose: () => void
  onEdit?: () => void
  onDelete?: () => void
}

function SectionTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-foreground">
      <Icon className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.75} />
      <h3 className="text-sm font-semibold">{children}</h3>
    </div>
  )
}

export function ProductDetailModal({ product, open, onClose, onEdit, onDelete }: ProductDetailModalProps) {
  const barcodeCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const drawCodes = useCallback(() => {
    const barcodeVal = getBarcodeValue(product)
    const bc = barcodeCanvasRef.current
    const qc = qrCanvasRef.current
    if (!bc || !qc) return

    try {
      JsBarcode(bc, barcodeVal, BARCODE_RENDER_OPTIONS)
    } catch (e) {
      console.error(e)
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
    const productUrl = `${appUrl.replace(/\/$/, "")}/products/${product.id}`

    QRCode.toCanvas(
      qc,
      productUrl,
      {
        width: 140,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffffff" },
      },
      (err) => {
        if (err) console.error(err)
      }
    )
  }, [product.id, product.barcode_value])

  useLayoutEffect(() => {
    if (!open) return
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => drawCodes())
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [open, drawCodes])

  const stepEntries = normalizeProductionStepsOrder(product.production_steps_order)
  const parts = (product.parts ?? []) as ProductPartSerialized[]
  const barcodeDisplay = getBarcodeValue(product)

  const printBarcodeQrOnly = useCallback(() => {
    void (async () => {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
      const productUrl = `${appUrl.replace(/\/$/, "")}/products/${product.id}`
      const barcodeVal = getBarcodeValue(product)
      const title = escapeHtmlText(product.name || "منتج")
      const codeLine = escapeHtmlText(barcodeVal)
      const urlLine = escapeHtmlText(productUrl)
      let barcodeImg: string
      let qrImg: string
      try {
        barcodeImg = barcodeValueToDataUrl(barcodeVal)
        qrImg = await QRCode.toDataURL(productUrl, {
          width: 200,
          margin: 2,
          color: { dark: "#0f172a", light: "#ffffffff" },
        })
      } catch {
        window.alert("تعذر تجهيز الباركود أو QR للطباعة.")
        return
      }

      const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"/>
<title>طباعة الباركود و QR</title>
<style>
  @page { margin: 14mm; size: auto; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, "Segoe UI", Tahoma, sans-serif; background: #fff; color: #111; padding: 20px; text-align: center; }
  h1 { font-size: 13px; font-weight: 700; margin: 0 0 10px; color: #374151; }
  .product { font-size: 12px; color: #6b7280; margin-bottom: 20px; }
  .row { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 40px 56px; }
  .box { text-align: center; max-width: 320px; }
  .box img { display: block; margin: 0 auto; max-width: 100%; height: auto; }
  .caption { margin-top: 8px; font-size: 11px; color: #4b5563; word-break: break-all; direction: ltr; font-family: ui-monospace, monospace; }
  @media print { body { padding: 0; } }
</style></head><body>
  <p class="product">${title}</p>
  <div class="row">
    <div class="box">
      <h1>باركود (Code128)</h1>
      <img src="${barcodeImg}" alt="Barcode" />
      <p class="caption">${codeLine}</p>
    </div>
    <div class="box">
      <h1>رمز الاستجابة السريعة (QR)</h1>
      <img src="${qrImg}" alt="QR" />
      <p class="caption">${urlLine}</p>
    </div>
  </div>
</body></html>`

      await printHtmlAuto(html, { jobName: "Dorra — product barcode" })
    })()
  }, [product])

  const printFullProductSheet = useCallback(() => {
    void (async () => {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
      const productUrl = `${appUrl.replace(/\/$/, "")}/products/${product.id}`
      const barcodeVal = getBarcodeValue(product)
      const title = escapeHtmlText(product.name || "منتج")
      const status = escapeHtmlText(statusLabel(product.status))
      let barcodeImg: string
      let qrImg: string
      try {
        barcodeImg = barcodeValueToDataUrl(barcodeVal)
        qrImg = await QRCode.toDataURL(productUrl, {
          width: 200,
          margin: 2,
          color: { dark: "#0f172a", light: "#ffffffff" },
        })
      } catch {
        window.alert("تعذر تجهيز الطباعة.")
        return
      }

      const stepsLines =
        stepEntries.length === 0
          ? "<p>—</p>"
          : `<ul style="margin:0;padding-right:18px;text-align:right;">${stepEntries
              .map((entry) => {
                const keys = typeof entry === "string" ? [entry] : entry
                const labels = keys.map((k) => STEP_LABELS[k] ?? k).join(" + ")
                return `<li>${escapeHtmlText(labels)}</li>`
              })
              .join("")}</ul>`

      const partsBlock =
        parts.length === 0
          ? "<p>—</p>"
          : parts
              .map((part, idx) => {
                const desc =
                  displayDetail(part.description) === "—"
                    ? `جزء ${idx + 1}`
                    : escapeHtmlText(part.description.trim())
                const badges = partStepBadges(part)
                const badgesStr =
                  badges.length > 0 ? escapeHtmlText(badges.join("، ")) : "—"
                return `<div style="margin-bottom:10px;border:1px solid #e2e8f0;padding:8px;border-radius:6px;text-align:right;"><strong>${idx + 1}.</strong> ${desc}<br/><span style="font-size:12px;color:#64748b;">المراحل: ${badgesStr}</span></div>`
              })
              .join("")

      const assemblyBlock = assemblyHasContent(product.assembly)
        ? `<div style="margin-top:12px;text-align:right;"><strong>التجميع:</strong> ${escapeHtmlText(
            assemblyBadgeLabels(product.assembly as ProductAssembly).join("، ")
          )}</div>`
        : ""

      const notesText =
        product.notes != null && String(product.notes).trim() !== ""
          ? escapeHtmlText(String(product.notes))
          : "—"

      const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"/>
<title>${title}</title>
<style>
  body { font-family: system-ui, Tahoma, sans-serif; padding: 16px; color: #111; max-width: 720px; margin: 0 auto; }
  h1 { font-size: 18px; margin: 0 0 8px; text-align: right; }
  .meta { font-size: 12px; color: #64748b; margin-bottom: 16px; text-align: right; }
  h2 { font-size: 14px; margin: 16px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; text-align: right; }
  .row { display: flex; flex-wrap: wrap; justify-content: center; gap: 24px; margin-top: 12px; }
  .box { text-align: center; }
  .box img { max-width: 100%; height: auto; }
  .cap { font-size: 10px; word-break: break-all; direction: ltr; margin-top: 6px; }
</style></head><body>
  <h1>${title}</h1>
  <p class="meta">الحالة: ${status} · الباركود: ${escapeHtmlText(barcodeVal)}</p>
  <h2>ترتيب الإنتاج</h2>
  ${stepsLines}
  <h2>الأجزاء</h2>
  ${partsBlock}
  ${assemblyBlock}
  <h2>الباركود و QR</h2>
  <div class="row">
    <div class="box"><img src="${barcodeImg}" alt="" /><p class="cap">${escapeHtmlText(barcodeVal)}</p></div>
    <div class="box"><img src="${qrImg}" alt="" /><p class="cap">${escapeHtmlText(productUrl)}</p></div>
  </div>
  <h2>ملاحظات</h2>
  <p style="text-align:right;white-space:pre-wrap;">${notesText}</p>
</body></html>`

      await printHtmlAuto(html, { jobName: `Dorra — ${product.name || "product"}` })
    })()
  }, [product, stepEntries, parts])

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className={cn(
          "w-full max-w-4xl max-h-[95vh] overflow-y-auto gap-0 p-0 overflow-x-hidden",
          "border border-border bg-background shadow-lg"
        )}
        dir="rtl"
      >
        <div className="border-b border-border bg-muted/20">
          <DialogHeader className="space-y-3 p-5 sm:p-6 text-right">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex gap-3 items-start min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
                  <Package className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-muted-foreground">تفاصيل المنتج</p>
                  <DialogTitle className="text-xl sm:text-2xl font-semibold text-right leading-snug text-foreground pr-0.5">
                    {product.name}
                  </DialogTitle>
                  <p className="text-xs font-mono text-muted-foreground tracking-wide dir-ltr text-right">
                    {barcodeDisplay}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 justify-end sm:flex-col sm:items-end">
                <Badge variant="outline" className={cn("font-medium px-2.5 py-0.5", statusBadgeClass(product.status))}>
                  {statusLabel(product.status)}
                </Badge>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          <section className="space-y-3">
            <SectionTitle icon={Layers}>ترتيب مراحل الإنتاج</SectionTitle>
            {stepEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground rounded-lg border border-dashed border-border bg-muted/20 px-4 py-5 text-center">
                لم تُحدد مراحل
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/20 p-3" dir="ltr">
                {stepEntries.map((entry, slotIdx) => {
                  const keys = typeof entry === "string" ? [entry] : entry
                  return (
                    <span key={`slot-${slotIdx}`} className="inline-flex items-center gap-2 flex-wrap">
                      {slotIdx > 0 && (
                        <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden className="shrink-0 text-muted-foreground/50">
                          <path
                            d="M2 6h12M12 2l4 4-4 4"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            fill="none"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                      {keys.map((key, ki) => {
                        const label = STEP_LABELS[key] ?? key
                        return (
                          <Fragment key={`${key}-${slotIdx}-${ki}`}>
                            {ki > 0 && <span className="text-xs font-medium text-muted-foreground px-0.5">+</span>}
                            <span className="inline-flex items-center rounded-md border border-border bg-background px-2.5 py-1 text-sm font-medium text-foreground">
                              {label}
                            </span>
                          </Fragment>
                        )
                      })}
                    </span>
                  )
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <SectionTitle icon={Package}>أجزاء المنتج</SectionTitle>
            {parts.length === 0 ? (
              <p className="text-sm text-muted-foreground rounded-lg border border-dashed border-border bg-muted/20 px-4 py-5 text-center">
                لا توجد أجزاء مسجّلة لهذا المنتج
              </p>
            ) : (
              <div className="space-y-3">
                {parts.map((part, idx) => {
                  const material = part.material ?? part.material_name
                  const size = part.size ?? part.size_name
                  const printer = part.printer_group ?? part.printer_group_name
                  const detailRows: { label: string; value: string }[] = [
                    { label: "الخامة", value: displayDetail(material) },
                    { label: "المقاس", value: displayDetail(size) },
                    { label: "مجموعة الطابعة / ماكينة الطباعة", value: displayDetail(printer) },
                    { label: "أوجه الطباعة", value: displayDetail(part.print_faces) },
                    { label: "ألوان الطباعة", value: displayDetail(part.print_colors) },
                  ]
                  const printSpecsAllEmpty = detailRows.every((r) => r.value === "—")
                  const stepLabels = partStepBadges(part)

                  return (
                    <div key={idx} className="rounded-lg border border-border bg-muted/15 p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-sm font-medium text-muted-foreground">
                          {idx + 1}
                        </span>
                        <p className="font-medium text-foreground text-sm sm:text-base pt-0.5 break-words">
                          {displayDetail(part.description) === "—" ? `جزء ${idx + 1}` : part.description.trim()}
                        </p>
                      </div>

                      {!printSpecsAllEmpty ? (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-2">مواصفات الطباعة (تفصيلية)</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {detailRows.map((row) => (
                              <div key={row.label} className="rounded-md border border-border bg-background px-3 py-2">
                                <p className="text-[10px] text-muted-foreground mb-0.5">{row.label}</p>
                                <p className="text-sm font-medium text-foreground break-words leading-snug">{row.value}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-2">مراحل هذا الجزء</p>
                        {stepLabels.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {stepLabels.map((pt, si) => (
                              <span
                                key={`${si}-${pt}`}
                                className="text-xs px-2 py-1 rounded-md border border-border bg-muted/40 text-foreground font-medium"
                              >
                                {pt}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground rounded-md border border-dashed border-border bg-background px-3 py-2">
                            —
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {assemblyHasContent(product.assembly) ? (
            <section className="space-y-3">
              <SectionTitle icon={Layers}>التجميع</SectionTitle>
              <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-muted/20 p-3">
                {assemblyBadgeLabels(product.assembly as ProductAssembly).map((label, ai) => (
                  <span
                    key={`${ai}-${label}`}
                    className="text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground font-medium"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle icon={ScanBarcode}>الباركود و QR</SectionTitle>
              <Button type="button" variant="outline" size="sm" className="gap-2 shrink-0" onClick={printBarcodeQrOnly}>
                <Printer className="h-4 w-4" />
                طباعة الباركود و QR فقط
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                  <ScanBarcode className="h-3.5 w-3.5" />
                  باركود (Code128)
                </p>
                <div className="flex justify-center min-h-[120px] items-center">
                  <canvas ref={barcodeCanvasRef} className="max-w-full rounded-md bg-white" />
                </div>
                <p className="mt-3 text-center text-xs font-mono text-muted-foreground dir-ltr">{barcodeDisplay}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5" />
                  رمز الاستجابة السريعة
                </p>
                <div className="flex justify-center min-h-[120px] items-center">
                  <canvas ref={qrCanvasRef} className="rounded-md bg-white ring-1 ring-border" />
                </div>
                <p className="mt-3 text-center text-xs text-muted-foreground leading-relaxed">
                  امسح لعرض تفاصيل المنتج على الهاتف
                </p>
              </div>
            </div>
          </section>

          <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm text-foreground leading-relaxed">
            <div className="flex items-center gap-2 mb-2 text-xs font-medium text-muted-foreground">
              <FileText className="h-3.5 w-3.5" />
              ملاحظات
            </div>
            <div className="whitespace-pre-wrap break-words text-foreground min-h-[1.25rem]">
              {product.notes != null && String(product.notes).length > 0 ? String(product.notes) : "—"}
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-wrap gap-2 justify-end border-t border-border bg-muted/10 px-5 py-3 sm:px-6 print:hidden">
          <Button type="button" variant="outline" onClick={onClose}>
            إغلاق
          </Button>
          <Button type="button" variant="outline" className="gap-2" onClick={() => printFullProductSheet()}>
            طباعة / تصدير PDF
          </Button>
          {onEdit && (
            <Button type="button" variant="default" className="gap-2" onClick={() => onEdit()}>
              <Pencil className="h-4 w-4" />
              تعديل المنتج
            </Button>
          )}
          {onDelete && (
            <Button
              type="button"
              variant="outline"
              className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/5"
              onClick={() => onDelete()}
            >
              <Trash2 className="h-4 w-4" />
              حذف المنتج
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
