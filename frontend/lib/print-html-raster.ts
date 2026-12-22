/**
 * Rasterize print HTML in the real browser (correct Arabic shaping), then send PNG to QZ Tray.
 * QZ’s built-in HTML renderer uses a JVM stack that breaks Arabic ligatures; this path avoids it.
 */

import { injectArabicPrintSupport } from "@/lib/print-arabic-html"

/**
 * Bottom of painted content (avoids body.scrollHeight inflation from iframes / default min-height).
 */
function measureTightVisualHeightPx(body: HTMLElement): number {
  const view = body.ownerDocument.defaultView
  if (!view) return 0
  const bodyTop = body.getBoundingClientRect().top
  let maxBottom = 0
  const stack: Element[] = [...body.children]
  while (stack.length) {
    const el = stack.pop()!
    const tag = el.tagName
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "LINK" || tag === "NOSCRIPT") continue
    const r = el.getBoundingClientRect()
    if (r.width > 0 || r.height > 0) {
      maxBottom = Math.max(maxBottom, r.bottom - bodyTop)
    }
    for (let i = 0; i < el.children.length; i++) {
      stack.push(el.children[i]!)
    }
  }
  const cs = view.getComputedStyle(body)
  const padBottom = parseFloat(cs.paddingBottom) || 0
  const marginBottom = parseFloat(cs.marginBottom) || 0
  return Math.ceil(maxBottom + padBottom + marginBottom)
}

/** Max layout width (px). Default ~80 mm @ 96 dpi so thermal slips match legacy QZ HTML size (not a wide 800px canvas that shrinks content). */
function resolveRasterMaxWidthPx(): number {
  const raw = process.env.NEXT_PUBLIC_QZ_RASTER_WIDTH_PX
  const n = raw != null && raw !== "" ? Number(raw) : NaN
  if (Number.isFinite(n) && n >= 200 && n <= 1600) return Math.floor(n)
  return Math.round((80 * 96) / 25.4)
}

export interface RasterizedPrintPng {
  /** Raw base64 (no data: prefix) */
  base64: string
  canvasWidthPx: number
  /** html2canvas output height in px */
  canvasHeightPx: number
  /** html2canvas scale (e.g. 2) */
  scale: number
}

/**
 * @returns null if rasterization fails.
 */
export async function renderPrintHtmlToPng(htmlDocument: string): Promise<RasterizedPrintPng | null> {
  if (typeof document === "undefined") return null

  const prepared = injectArabicPrintSupport(htmlDocument)
  const maxW = resolveRasterMaxWidthPx()

  const iframe = document.createElement("iframe")
  iframe.setAttribute("title", "dorra-print-raster")
  iframe.style.cssText = `position:fixed;left:-12000px;top:0;width:${maxW}px;border:0;visibility:hidden;pointer-events:none`
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  if (!doc) {
    iframe.remove()
    return null
  }

  doc.open()
  doc.write(prepared)
  doc.close()

  const body = doc.body
  const scale = 2

  try {
    if (doc.fonts && doc.fonts.ready) {
      await doc.fonts.ready.catch(() => {})
    }
    await new Promise<void>((r) => setTimeout(() => r(), 280))

    const measureW = () =>
      Math.ceil(
        Math.max(body.scrollWidth, body.offsetWidth, body.getBoundingClientRect().width, 200)
      )

    let layoutW = Math.min(Math.max(measureW(), 200), maxW)

    if (layoutW >= maxW - 1 && maxW < 600) {
      iframe.style.width = "800px"
      await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(() => r(), 80)))
      const wideW = measureW()
      if (wideW > layoutW) {
        layoutW = Math.min(1600, wideW)
      } else {
        layoutW = Math.min(Math.max(measureW(), 200), maxW)
      }
    }

    iframe.style.width = `${layoutW}px`

    await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(() => r(), 50)))

    const scrollH = Math.ceil(
      Math.min(
        Math.max(body.scrollHeight, body.offsetHeight, body.getBoundingClientRect().height, 1),
        12000
      )
    )
    const tightH = measureTightVisualHeightPx(body)
    // Extra px avoids cutting descenders / last flex lines; min(scroll,tight) was too aggressive.
    const safetyPx = Math.min(96, Math.max(48, Math.ceil(layoutW * 0.06)))
    const mergedH = Math.max(scrollH, tightH > 12 ? tightH : 0)
    const contentH = Math.min(12000, mergedH + safetyPx)
    iframe.style.height = `${contentH}px`

    await new Promise<void>((r) =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => r(), 60)))
    )

    const html2canvas = (await import("html2canvas")).default
    const canvas = await html2canvas(body, {
      scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: layoutW,
      height: contentH,
      windowWidth: layoutW,
      windowHeight: contentH,
      foreignObjectRendering: false,
      imageTimeout: 15000,
      onclone: (clonedDoc) => {
        const b = clonedDoc.body
        const h = clonedDoc.documentElement
        if (b) {
          b.style.minHeight = "0"
          b.style.height = "auto"
          b.style.overflow = "visible"
        }
        if (h) {
          h.style.minHeight = "0"
          h.style.height = "auto"
          h.style.overflow = "visible"
        }
      },
    })

    const dataUrl = canvas.toDataURL("image/png")
    const parts = dataUrl.split(",")
    const b64 = parts.length >= 2 ? parts[1]! : null
    if (!b64) return null
    return {
      base64: b64,
      canvasWidthPx: canvas.width,
      canvasHeightPx: canvas.height,
      scale,
    }
  } catch (e) {
    console.warn("[Dorra] renderPrintHtmlToPng failed:", e)
    return null
  } finally {
    iframe.remove()
  }
}

/**
 * Rasterize a cashier receipt only. Fixed thermal width, white page, and the
 * `.receipt` slip — no QZ wide-canvas pass and no browser print dialog.
 */
export async function renderCashierReceiptToPng(htmlDocument: string): Promise<RasterizedPrintPng | null> {
  if (typeof document === "undefined") return null

  const prepared = injectArabicPrintSupport(htmlDocument)
  const layoutW = resolveRasterMaxWidthPx()
  const iframe = document.createElement("iframe")
  iframe.setAttribute("title", "dorra-cashier-receipt-raster")
  iframe.style.cssText = `position:fixed;left:-12000px;top:0;width:${layoutW}px;border:0;opacity:0;pointer-events:none`
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  if (!doc) {
    iframe.remove()
    return null
  }

  doc.open()
  doc.write(prepared)
  doc.close()

  try {
    if (doc.fonts && doc.fonts.ready) {
      await doc.fonts.ready.catch(() => {})
    }
    const images = [...doc.images]
    await Promise.all(
      images.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve()
                img.onerror = () => resolve()
              })
      )
    )
    await new Promise<void>((r) => setTimeout(() => r(), 180))

    const receipt = (doc.querySelector(".receipt") as HTMLElement | null) ?? doc.body
    const contentH = Math.min(
      12000,
      Math.max(receipt.scrollHeight, receipt.offsetHeight, receipt.getBoundingClientRect().height, 1) + 8
    )
    iframe.style.height = `${contentH}px`

    const html2canvas = (await import("html2canvas")).default
    const canvas = await html2canvas(receipt, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: layoutW,
      height: contentH,
      windowWidth: layoutW,
      windowHeight: contentH,
      foreignObjectRendering: false,
      imageTimeout: 15000,
    })

    const dataUrl = canvas.toDataURL("image/png")
    const parts = dataUrl.split(",")
    const b64 = parts.length >= 2 ? parts[1]! : null
    if (!b64) return null
    return {
      base64: b64,
      canvasWidthPx: canvas.width,
      canvasHeightPx: canvas.height,
      scale: 2,
    }
  } catch (e) {
    console.warn("[Dorra] renderCashierReceiptToPng failed:", e)
    return null
  } finally {
    iframe.remove()
  }
}

/** Page height in mm for QZ `size.height` — maps raster width to paper width. */
export function rasterHeightMm(r: RasterizedPrintPng, paperWidthMm: number): number {
  const cssW = r.canvasWidthPx / r.scale
  const cssH = r.canvasHeightPx / r.scale
  if (cssW <= 0) return 200
  const hMm = paperWidthMm * (cssH / cssW)
  return Math.min(1400, Math.max(5, Math.ceil(hMm)))
}
