/**
 * QZ Tray: sends print jobs without the browser print dialog.
 * HTML is rasterized in Chromium (html2canvas) so Arabic shapes correctly, then PNG is sent to QZ.
 * Set NEXT_PUBLIC_QZ_LEGACY_HTML=1 to fall back to QZ’s HTML engine (often breaks Arabic).
 */

import { injectArabicPrintSupport } from "@/lib/print-arabic-html"

export { injectArabicPrintSupport } from "@/lib/print-arabic-html"

let securityConfigured = false
/** true = QZ cert endpoint succeeded; false = not configured (503); null = unknown */
let qzAvailableCache: boolean | null = null

export type QzPrintOutcome =
  | { kind: "printed" }
  | {
      kind: "skipped"
      reason: "disabled" | "no_server_signing" | "unauthorized" | "raster_unavailable"
    }
  | { kind: "failed"; error: unknown }

function authHeaders(): HeadersInit {
  const headers: Record<string, string> = {}
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

/** Call after login/register so a newly configured server cert is detected without full reload. */
export function invalidateQzSigningCache(): void {
  qzAvailableCache = null
  securityConfigured = false
}

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function probeQzSigningOnce(): Promise<
  "ok" | "unauthorized" | "no_signing" | "error"
> {
  if (qzAvailableCache === true) return "ok"

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null
  const abortTimer = controller ? setTimeout(() => controller.abort(), 2500) : null
  let r: Response
  try {
    r = await fetch("/api/qz/certificate", {
      method: "GET",
      headers: authHeaders(),
      cache: "no-store",
      signal: controller?.signal,
    })
  } catch {
    return "error"
  } finally {
    if (abortTimer) clearTimeout(abortTimer)
  }

  if (r.status === 401) return "unauthorized"
  if (r.status === 503) {
    qzAvailableCache = false
    return "no_signing"
  }
  if (!r.ok) return "error"

  qzAvailableCache = true
  return "ok"
}

function shouldAttemptQz(): boolean {
  const v = process.env.NEXT_PUBLIC_QZ_PRINT
  if (v === "0" || v === "false") return false
  return true
}

function resolvePrinterName(): string | undefined {
  if (typeof window === "undefined") return undefined
  const fromStorage = localStorage.getItem("qz_printer_name")?.trim()
  if (fromStorage) return fromStorage
  const fromEnv = process.env.NEXT_PUBLIC_QZ_PRINTER_NAME?.trim()
  return fromEnv || undefined
}

function configureQzSecurity(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  qz: any
): void {
  if (securityConfigured) return
  securityConfigured = true

  qz.security.setCertificatePromise((resolve: (v: string) => void, reject: (e: unknown) => void) => {
    fetch("/api/qz/certificate", { headers: authHeaders(), cache: "no-store" })
      .then((data) => (data.ok ? data.text() : Promise.reject(new Error(String(data.status)))))
      .then(resolve, reject)
  })

  qz.security.setSignatureAlgorithm("SHA512")
  qz.security.setSignaturePromise((toSign: string) => {
    return (resolve: (v: string) => void, reject: (e: unknown) => void) => {
      fetch("/api/qz/sign", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ request: toSign }),
        cache: "no-store",
      })
        .then((data) => (data.ok ? data.text() : Promise.reject(new Error(String(data.status)))))
        .then(resolve, reject)
    }
  })
}

export interface PrintHtmlWithQzOptions {
  /** Shown in the OS print queue / QZ job list */
  jobName?: string
  /** When false, a QZ miss does not open the browser print dialog. Default true. */
  allowBrowserFallback?: boolean
}

function useLegacyQzHtml(): boolean {
  return process.env.NEXT_PUBLIC_QZ_LEGACY_HTML === "1"
}

function useBrowserRaster(): boolean {
  return process.env.NEXT_PUBLIC_QZ_DISABLE_BROWSER_RASTER !== "1"
}

/** Many thermal drivers ignore PNG page bounds and pad to a default length; single-page PDF + pageWidth/pageHeight matches QZ’s reliable path. */
function usePdfRasterPayload(): boolean {
  return process.env.NEXT_PUBLIC_QZ_RASTER_AS_IMAGE !== "1"
}

/**
 * Xprinter (and many other thermal drivers) report 0 DPI. QZ then finishes an empty job.
 * Config units are millimeters, so density is dots per mm. 203 DPI ≈ 8 dots/mm.
 */
function thermalDensityPerMm(): number {
  const raw = Number(process.env.NEXT_PUBLIC_QZ_DENSITY_DPI)
  const dpi = Number.isFinite(raw) && raw >= 100 && raw <= 600 ? raw : 203
  return Math.round((dpi / 25.4) * 1000) / 1000
}

/**
 * Wrap raster PNG as a one-page PDF (mm) so QZ applies exact media size (see qzind/tray#1413).
 */
async function rasterPngToSinglePagePdfBase64(
  pngBase64: string,
  widthMm: number,
  heightMm: number
): Promise<string | null> {
  try {
    const { jsPDF } = await import("jspdf")
    const pdf = new jsPDF({
      unit: "mm",
      format: [widthMm, heightMm],
      orientation: heightMm >= widthMm ? "portrait" : "landscape",
      compress: true,
    })
    const dataUrl = `data:image/png;base64,${pngBase64}`
    pdf.addImage(dataUrl, "PNG", 0, 0, widthMm, heightMm, undefined, "FAST")
    const uri = pdf.output("datauristring")
    const parts = uri.split(",")
    return parts.length >= 2 ? parts[1]! : null
  } catch (e) {
    console.warn("[QZ Tray] rasterPngToSinglePagePdfBase64 failed:", e)
    return null
  }
}

/**
 * Sends HTML to QZ: prefers browser raster (correct Arabic), optional legacy HTML engine.
 */
export async function printHtmlWithQzTray(
  htmlDocument: string,
  options?: PrintHtmlWithQzOptions
): Promise<QzPrintOutcome> {
  if (typeof window === "undefined") return { kind: "skipped", reason: "disabled" }
  if (!shouldAttemptQz()) return { kind: "skipped", reason: "disabled" }

  const probe = await probeQzSigningOnce()
  if (probe === "unauthorized") return { kind: "skipped", reason: "unauthorized" }
  if (probe === "no_signing" || probe === "error") {
    return { kind: "skipped", reason: "no_server_signing" }
  }

  const jobName = (options?.jobName ?? "Dorra — print").trim() || "Dorra — print"

  try {
    const qz = (await import("qz-tray")).default
    configureQzSecurity(qz)

    if (!qz.websocket.isActive()) {
      await withTimeout(
        qz.websocket.connect({ retries: 0, delay: 0 }),
        1800,
        "QZ Tray connection timed out"
      )
    }

    const explicitPrinter = resolvePrinterName()
    const printerName: string = explicitPrinter
      ? explicitPrinter
      : await qz.printers.getDefault()

    const paperWidthMm = Number(process.env.NEXT_PUBLIC_QZ_PAPER_WIDTH_MM)
    const widthMm =
      Number.isFinite(paperWidthMm) && paperWidthMm > 40 && paperWidthMm <= 220 ? paperWidthMm : 80

    if (useBrowserRaster()) {
      const { renderPrintHtmlToPng, rasterHeightMm } = await import("@/lib/print-html-raster")
      const raster = await renderPrintHtmlToPng(htmlDocument)
      if (raster) {
        const contentHeightMm = rasterHeightMm(raster, widthMm)
        // Match roll length to raster (no A4/297mm floor — that caused huge blank feed / extra “pages”).
        const pageHeightMm = Math.min(1400, Math.max(8, Math.ceil(contentHeightMm + 1)))
        const density = thermalDensityPerMm()
        const config = qz.configs.create(printerName, {
          jobName,
          copies: 1,
          colorType: "blackwhite",
          interpolation: "nearest-neighbor",
          units: "mm",
          density,
          fallbackDensity: density,
          rasterize: true,
          size: { width: widthMm, height: pageHeightMm },
          margins: 0,
          scaleContent: true,
        })

        let data: Array<{
          type: string
          format: string
          flavor: string
          data: string
          options?: Record<string, unknown>
        }>

        if (usePdfRasterPayload()) {
          const pdfB64 = await rasterPngToSinglePagePdfBase64(
            raster.base64,
            widthMm,
            pageHeightMm
          )
          if (pdfB64) {
            data = [
              {
                type: "pixel",
                format: "pdf",
                flavor: "base64",
                data: pdfB64,
                options: {
                  pageWidth: widthMm,
                  pageHeight: pageHeightMm,
                  ignoreTransparency: true,
                },
              },
            ]
          } else {
            data = [
              {
                type: "pixel",
                format: "image",
                flavor: "base64",
                data: raster.base64,
              },
            ]
          }
        } else {
          data = [
            {
              type: "pixel",
              format: "image",
              flavor: "base64",
              data: raster.base64,
            },
          ]
        }

        await qz.print(config, data)
        return { kind: "printed" }
      }
      if (!useLegacyQzHtml()) {
        return { kind: "skipped", reason: "raster_unavailable" }
      }
    }

    if (useLegacyQzHtml()) {
      const legacyH = Number(process.env.NEXT_PUBLIC_QZ_LEGACY_PAGE_HEIGHT_MM)
      const heightMm =
        Number.isFinite(legacyH) && legacyH >= 80 && legacyH <= 1400 ? legacyH : 400
      const density = thermalDensityPerMm()
      const config = qz.configs.create(printerName, {
        jobName,
        colorType: "blackwhite",
        interpolation: "nearest-neighbor",
        units: "mm",
        density,
        fallbackDensity: density,
        rasterize: true,
        size: { width: widthMm, height: heightMm },
        margins: 0,
        scaleContent: true,
      })

      const data = [
        {
          type: "pixel",
          format: "html",
          flavor: "plain",
          data: injectArabicPrintSupport(htmlDocument),
        },
      ]

      await qz.print(config, data)
      return { kind: "printed" }
    }

    return { kind: "skipped", reason: "raster_unavailable" }
  } catch (e) {
    console.warn("[QZ Tray] print failed:", e)
    return { kind: "failed", error: e }
  }
}

function browserFallbackAfterQzFailure(): boolean {
  return process.env.NEXT_PUBLIC_QZ_BROWSER_FALLBACK === "1"
}

export function notifyQzPrintFailed(err: unknown): void {
  const msg =
    typeof err === "object" && err !== null && "message" in err
      ? String((err as { message: unknown }).message)
      : String(err)
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("dorra:qz-print-failed", {
        detail: {
          message: msg,
          hint:
            "تأكد من تشغيل QZ Tray واختيار الطابعة الصحيحة (NEXT_PUBLIC_QZ_PRINTER_NAME أو localStorage qz_printer_name).",
        },
      })
    )
  }
  console.error("[Dorra] فشل الطباعة عبر QZ Tray:", err)
}

/** Hidden iframe + browser print dialog (fallback when QZ is unavailable or fails). */
export function printHtmlViaBrowserIframe(html: string): void {
  if (typeof document === "undefined") return

  const iframe = document.createElement("iframe")
  iframe.setAttribute("aria-hidden", "true")
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;pointer-events:none"
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  const iw = iframe.contentWindow
  if (!doc || !iw) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(injectArabicPrintSupport(html))
  doc.close()

  const cleanup = () => {
    try {
      iw.removeEventListener("afterprint", onAfterPrint)
    } catch {
      /* ignore */
    }
    clearTimeout(fallbackTimer)
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
  }

  function onAfterPrint() {
    cleanup()
  }

  iw.addEventListener("afterprint", onAfterPrint)
  const fallbackTimer = setTimeout(cleanup, 120000)

  const runPrint = () => {
    try {
      iw.focus()
      iw.print()
    } catch {
      cleanup()
    }
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setTimeout(runPrint, 80)
    })
  })
}

/**
 * Try QZ Tray (silent / no browser print UI); if not available or not configured, optionally fall back to the browser print dialog.
 */
export async function printHtmlAuto(
  htmlDocument: string,
  options?: PrintHtmlWithQzOptions
): Promise<void> {
  if (typeof document === "undefined") return

  const outcome = await printHtmlWithQzTray(htmlDocument, options)
  if (outcome.kind === "printed") return
  const allowBrowserFallback = options?.allowBrowserFallback !== false
  if (outcome.kind === "failed") {
    notifyQzPrintFailed(outcome.error)
    if (!allowBrowserFallback || !browserFallbackAfterQzFailure()) return
  }
  if (!allowBrowserFallback) return
  // QZ skipped or failed with fallback: browser prints with correct Arabic shaping
  printHtmlViaBrowserIframe(htmlDocument)
}