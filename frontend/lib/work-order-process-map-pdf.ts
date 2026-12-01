import type { WorkOrder } from '@/lib/api'
import { normalizeWorkOrderItemProcessSteps } from '@/lib/work-order-item-process-steps'

// ─────────────────────────────────────────────────────────────────────────────
// Public types (unchanged — callers import these)
// ─────────────────────────────────────────────────────────────────────────────
export type ProcessMapWorkOrderItem = {
  item_name: string
  quantity: number
  sort_order?: number
  process_steps?: unknown
  machine?: { name?: string } | null
  printer_group?: { name?: string } | null
}

export type WorkOrderProcessMapSource = {
  invoice_number: string
  sections?: WorkOrder['sections']
  work_order_items?: ProcessMapWorkOrderItem[] | null
  product_slot_reservations?: WorkOrder['product_slot_reservations']
}

// ─────────────────────────────────────────────────────────────────────────────
// Tiny SVG / text helpers
// ─────────────────────────────────────────────────────────────────────────────
function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Split Arabic text into lines of ≤ maxChars characters */
function wrapAr(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text]
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w
    if (trial.length <= maxChars) { cur = trial } else { if (cur) lines.push(cur); cur = w }
  }
  if (cur) lines.push(cur)
  return lines.length ? lines : [text.slice(0, maxChars) + '…']
}

/** Centered multi-line SVG text */
function svgTxt(cx: number, cy: number, text: string, size: number, fill: string, bold: boolean, wrap: number): string {
  const lines = wrapAr(text, wrap)
  const lh = size + 5
  const totalH = lines.length * lh
  const y0 = cy - totalH / 2 + lh * 0.55
  const fw = bold ? '700' : '500'
  return lines.map((l, i) =>
    `<text x="${cx}" y="${+(y0 + i * lh).toFixed(1)}" ` +
    `text-anchor="middle" dominant-baseline="central" ` +
    `font-size="${size}" font-weight="${fw}" fill="${esc(fill)}" ` +
    `font-family="Tahoma,'Segoe UI',Arial,sans-serif" direction="rtl">${esc(l)}</text>`
  ).join('')
}

// SVG primitives
function sRect(x: number, y: number, w: number, h: number, r: number, fill: string, stroke: string, sw = 1.5): string {
  return `<rect x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
}

function sEllipse(cx: number, cy: number, rx: number, ry: number, fill: string, stroke: string, sw = 1.5): string {
  return `<ellipse cx="${+cx.toFixed(1)}" cy="${+cy.toFixed(1)}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
}

/** Straight line, optional arrowhead */
function sLine(x1: number, y1: number, x2: number, y2: number, arrow = true, clr = '#94a3b8'): string {
  const m = arrow ? ' marker-end="url(#arh)"' : ''
  return `<line x1="${+x1.toFixed(1)}" y1="${+y1.toFixed(1)}" x2="${+x2.toFixed(1)}" y2="${+y2.toFixed(1)}" stroke="${clr}" stroke-width="1.8"${m}/>`
}

/** Cubic bezier — vertical S-curve converging x1→x2, y1→y2 */
function sCurve(x1: number, y1: number, x2: number, y2: number, clr = '#94a3b8'): string {
  const cy = +(y1 + (y2 - y1) * 0.6).toFixed(1)
  return `<path d="M ${+x1.toFixed(1)} ${+y1.toFixed(1)} C ${+x1.toFixed(1)} ${cy}, ${+x2.toFixed(1)} ${cy}, ${+x2.toFixed(1)} ${+y2.toFixed(1)}" stroke="${clr}" stroke-width="1.8" fill="none" marker-end="url(#arh)"/>`
}

/**
 * Draw a "tree branch" fan-out from one point (fromX, fromY) to multiple
 * (toXs[], toY). Uses a horizontal bar + vertical drops — no arrows on the bar.
 */
function sFork(fromX: number, fromY: number, toXs: number[], toY: number): string {
  if (toXs.length === 0) return ''
  if (toXs.length === 1) return sLine(fromX, fromY, toXs[0], toY)
  const midY = fromY + (toY - fromY) * 0.5
  const minX = Math.min(...toXs)
  const maxX = Math.max(...toXs)
  const parts: string[] = [
    sLine(fromX, fromY, fromX, midY, false),
    `<line x1="${+minX.toFixed(1)}" y1="${+midY.toFixed(1)}" x2="${+maxX.toFixed(1)}" y2="${+midY.toFixed(1)}" stroke="#94a3b8" stroke-width="1.8"/>`,
    ...toXs.map(tx => sLine(tx, midY, tx, toY)),
  ]
  return parts.join('\n')
}

// ─────────────────────────────────────────────────────────────────────────────
// Color palettes
// ─────────────────────────────────────────────────────────────────────────────
const PALS = [
  { bg: '#dbeafe', bdr: '#3b82f6', txt: '#1e3a8a', hdr: '#2563eb' },
  { bg: '#d1fae5', bdr: '#059669', txt: '#064e3b', hdr: '#047857' },
  { bg: '#fef3c7', bdr: '#d97706', txt: '#78350f', hdr: '#b45309' },
  { bg: '#fce7f3', bdr: '#db2777', txt: '#831843', hdr: '#be185d' },
  { bg: '#cffafe', bdr: '#0891b2', txt: '#164e63', hdr: '#0e7490' },
  { bg: '#fee2e2', bdr: '#ef4444', txt: '#7f1d1d', hdr: '#dc2626' },
]
const APAL = { bg: '#f3e8ff', bdr: '#7c3aed', txt: '#4c1d95', hdr: '#6d28d9' }

// ─────────────────────────────────────────────────────────────────────────────
// Layout constants
// ─────────────────────────────────────────────────────────────────────────────
const COL_W     = 164   // column width
const COL_GAP   = 38    // gap between columns
const PART_H    = 48    // part header rect height
const STEP_RX   = 72    // step ellipse half-width
const STEP_RY   = 25    // step ellipse half-height
const STEP_VGAP = 62    // center-to-center Y between consecutive steps
const ASSY_W    = 256   // assembly node width
const ASSY_H    = 48    // assembly node height
const ASSY_VGAP = 14    // gap between assembly blocks

// ─────────────────────────────────────────────────────────────────────────────
// Item grouping
// ─────────────────────────────────────────────────────────────────────────────
export interface ProcessMapItemGroup {
  name: string
  parts: ProcessMapWorkOrderItem[]
  assembly: ProcessMapWorkOrderItem[]
}

/** Split "ProductName — PartName" at any dash variant → [product, part] */
export function splitDash(name: string): [string, string] {
  // try em-dash, en-dash, regular hyphen (all with surrounding spaces)
  for (const sep of [' — ', ' – ', ' - ']) {
    const i = name.indexOf(sep)
    if (i >= 0) return [name.slice(0, i).trim(), name.slice(i + sep.length).trim()]
  }
  return ['', name.trim()]
}

export function groupItems(items: ProcessMapWorkOrderItem[]): ProcessMapItemGroup[] {
  type G = ProcessMapItemGroup & { seenSubs: Set<string> }
  const groups: G[] = []

  for (const it of items) {
    const [prod, sub] = splitDash(it.item_name)
    const isAssy = /تجميع/.test(sub)

    // Find the most-recent group for this product where `sub` hasn't appeared yet.
    // If all existing groups already have `sub`, start a fresh group (new cycle = new item).
    let target: G | undefined
    for (let gi = groups.length - 1; gi >= 0; gi--) {
      if (groups[gi].name === prod && !groups[gi].seenSubs.has(sub)) {
        target = groups[gi]
        break
      }
    }
    if (!target) {
      target = { name: prod, parts: [], assembly: [], seenSubs: new Set() }
      groups.push(target)
    }
    target.seenSubs.add(sub)
    ;(isAssy ? target.assembly : target.parts).push(it)
  }

  // When the same product name appears >1 time, add ordinal suffix so each pill
  // is labelled uniquely  e.g. "كتاب (١)"  "كتاب (٢)"
  const ARABIC_NUMS = ['١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠']
  const prodCount = new Map<string, number>()
  for (const g of groups) prodCount.set(g.name, (prodCount.get(g.name) ?? 0) + 1)
  const prodIdx = new Map<string, number>()

  return groups.map(g => {
    const total = prodCount.get(g.name) ?? 1
    let displayName = g.name
    if (total > 1) {
      const n = (prodIdx.get(g.name) ?? 0) + 1
      prodIdx.set(g.name, n)
      displayName = g.name
        ? `${g.name} (${ARABIC_NUMS[n - 1] ?? n})`
        : `عنصر ${ARABIC_NUMS[n - 1] ?? n}`
    }
    return { name: displayName, parts: g.parts, assembly: g.assembly }
  })
}

/** Strip "ProductName — " prefix to get the short display label */
export function shortLabel(fullName: string): string {
  const [, sub] = splitDash(fullName)
  return sub || fullName
}

/**
 * اسم الفئة الرئيسية للجزء — أول مقطع بعد اسم المنتج.
 * «ملزمة — خارجي — الطباعة» → «خارجي»
 * «كتاب — طباعة غلاف داخل» → «طباعة غلاف داخل»
 */
export function partCategoryHead(itemName: string): string {
  const sub = shortLabel(itemName).trim()
  const [before, after] = splitDash(sub)
  return (before || after).trim()
}

/**
 * تجميع بنود مراحل الإنتاج حسب رأس الفئة ليصبح لكل جزء مسار تسلسلي واحد.
 * يمنع ظهور خطوات نفس الجزء (مثل «خارجي — الطباعة» و«خارجي — السلوفان») كفروع منفصلة.
 */
export function groupItemsByHead<T extends { item_name: string }>(
  items: T[]
): Array<{ header: string; items: T[] }> {
  const byHead = new Map<string, T[]>()
  const headOrder: string[] = []
  for (const p of items) {
    const head = partCategoryHead(p.item_name)
    if (!byHead.has(head)) {
      byHead.set(head, [])
      headOrder.push(head)
    }
    byHead.get(head)!.push(p)
  }
  return headOrder.map((head) => ({ header: head, items: byHead.get(head)! }))
}

// ─────────────────────────────────────────────────────────────────────────────
// SVG defs block
// ─────────────────────────────────────────────────────────────────────────────
function svgDefs(): string {
  return `<defs>
  <marker id="arh" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="9" refX="9" refY="4.5" orient="auto">
    <path d="M0,0 L11,4.5 L0,9 Z" fill="#94a3b8"/>
  </marker>
  <filter id="ds" x="-10%" y="-10%" width="120%" height="130%">
    <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0000001a"/>
  </filter>
</defs>`
}

// ─────────────────────────────────────────────────────────────────────────────
function buildEmptyProcessMapSvg(order: WorkOrderProcessMapSource): string {
  const canvasW = 700
  const svgH = 200
  const defs = svgDefs()
  return `<div style="margin:0;padding:0;background:#f1f5f9;display:inline-block;min-width:${canvasW}px;">
<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}" height="${svgH}" viewBox="0 0 ${canvasW} ${svgH}">
${sRect(0, 0, canvasW, 90, 0, '#0f172a', '#0f172a', 0)}
${svgTxt(canvasW / 2, 30, 'خارطة مسار التنفيذ', 18, '#f1f5f9', true, 50)}
${svgTxt(canvasW / 2, 62, order.invoice_number, 13, '#94a3b8', false, 50)}
${defs}
${sRect(0, 90, canvasW, svgH - 90, 0, '#ffffff', '#ffffff', 0)}
${svgTxt(canvasW / 2, 145, 'لا توجد بيانات لعرضها في هذا الأمر', 13, '#64748b', false, 50)}
</svg>
</div>`
}

/**
 * Items used for the process map: persisted `work_order_items`, or synthetic lines from `sections`
 * when no items exist (same rules as PDF export).
 */
export function getProcessMapWorkOrderItems(order: WorkOrderProcessMapSource): ProcessMapWorkOrderItem[] {
  const sorted = [...(order.work_order_items ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  )
  if (sorted.length > 0) return sorted
  const sections = order.sections ?? []
  return sections.map((sec, si) => {
    const title = sec.sectionTitle?.trim() || `قسم ${si + 1}`
    return {
      item_name: title,
      quantity: 1,
      sort_order: si,
      // One process node per work-order line item: specs live in parts/descriptionLines, not as sub-nodes
      process_steps: [
        {
          id: `ss-${si}-0`,
          name: title,
          order: 0,
          status: 'pending' as const,
          completed_at: null,
          completed_by: null,
        },
      ],
    }
  })
}

// Main diagram builder
// ─────────────────────────────────────────────────────────────────────────────
export function buildWorkOrderProcessMapHtml(order: WorkOrderProcessMapSource): string {
  const items = getProcessMapWorkOrderItems(order)

  if (items.length === 0) return buildEmptyProcessMapSvg(order)

  const groups = groupItems(items)

  // Group each product's parts by category head so steps of the same part
  // share one column (e.g. all «خارجي» steps form one column, not separate columns).
  const groupedParts = groups.map(g => groupItemsByHead(g.parts))

  // Canvas width: enough for the widest group
  const maxCols = Math.max(...groupedParts.map(lanes => Math.max(lanes.length, 1)))
  const colsW   = maxCols * COL_W + (maxCols - 1) * COL_GAP
  const canvasW  = Math.max(860, colsW + 120)

  const els: string[] = [svgDefs()]
  let y = 0

  // ── Page header ────────────────────────────────────────────────────────────
  const HDR_H = 90
  els.push(
    sRect(0, 0, canvasW, HDR_H, 0, '#0f172a', '#0f172a', 0),
    // coloured accent dots
    `<circle cx="32" cy="${HDR_H / 2}" r="6" fill="#3b82f6" opacity="0.9"/>`,
    `<circle cx="50" cy="${HDR_H / 2}" r="6" fill="#10b981" opacity="0.9"/>`,
    `<circle cx="68" cy="${HDR_H / 2}" r="6" fill="#f59e0b" opacity="0.9"/>`,
    // same mirror on right side
    `<circle cx="${canvasW - 32}" cy="${HDR_H / 2}" r="6" fill="#f59e0b" opacity="0.9"/>`,
    `<circle cx="${canvasW - 50}" cy="${HDR_H / 2}" r="6" fill="#10b981" opacity="0.9"/>`,
    `<circle cx="${canvasW - 68}" cy="${HDR_H / 2}" r="6" fill="#3b82f6" opacity="0.9"/>`,
    svgTxt(canvasW / 2, 30, 'خارطة مسار التنفيذ', 18, '#f1f5f9', true, 50),
    svgTxt(canvasW / 2, 62, order.invoice_number, 13, '#94a3b8', false, 50),
  )
  y = HDR_H

  // white content background
  // (will be sized after we know total height — add as first background rect later)

  // ── Per-group diagram ──────────────────────────────────────────────────────
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]
    y += 28

    const lanes  = groupedParts[gi] ?? []
    const nc     = Math.max(lanes.length, 1)
    const gColsW = nc * COL_W + (nc - 1) * COL_GAP
    const gLeft  = (canvasW - gColsW) / 2
    const CX     = Array.from({ length: nc }, (_, i) => gLeft + i * (COL_W + COL_GAP) + COL_W / 2)
    const ax     = canvasW / 2

    // ── Divider between groups (if > 1 group) ────────────────────────────────
    if (gi > 0) {
      els.push(`<line x1="60" y1="${y - 14}" x2="${canvasW - 60}" y2="${y - 14}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="6,4"/>`)
    }

    // ── Product name pill ─────────────────────────────────────────────────────
    if (g.name) {
      const pw = Math.min(gColsW + 60, 400)
      const ph = 46
      els.push(
        sRect(ax - pw / 2, y, pw, ph, 12, '#1e293b', '#1e293b', 0),
        svgTxt(ax, y + ph / 2, g.name, 14, '#f8fafc', true, 34),
      )
      // Fan-out from product pill bottom to each column header top
      els.push(sFork(ax, y + ph, CX, y + ph + 28))
      y += ph + 28
    }

    // ── Part column headers ────────────────────────────────────────────────────
    const partHdrTopY = y
    for (let ci = 0; ci < nc; ci++) {
      const p   = PALS[ci % PALS.length]
      const lane = lanes[ci]
      const lbl = lane ? lane.header : `الجزء ${ci + 1}`
      els.push(
        sRect(CX[ci] - COL_W / 2, y, COL_W, PART_H, 8, p.hdr, p.hdr, 0),
        svgTxt(CX[ci], y + PART_H / 2, lbl, 12, '#ffffff', true, 19),
      )
    }
    y += PART_H

    // ── Step ellipses: merge all items in the lane into sequential steps ───────
    const stepsPerCol = lanes.map(lane =>
      lane.items.flatMap(it =>
        normalizeWorkOrderItemProcessSteps(it.process_steps).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      )
    )
    const maxSteps = Math.max(...stepsPerCol.map(s => s.length), 0)

    // lastStepBottom[ci] = bottom Y of the last step in column ci (or header bottom)
    const lastStepBottom: number[] = new Array(nc).fill(0)

    for (let ci = 0; ci < nc; ci++) {
      const p     = PALS[ci % PALS.length]
      const steps = stepsPerCol[ci] ?? []

      if (steps.length === 0) {
        lastStepBottom[ci] = partHdrTopY + PART_H
        continue
      }

      for (let si = 0; si < steps.length; si++) {
        const ey = y + 14 + si * STEP_VGAP + STEP_RY
        // arrow from prev node
        const prevBottom = si === 0 ? (partHdrTopY + PART_H) : (y + 14 + (si - 1) * STEP_VGAP + STEP_RY + STEP_RY)
        els.push(sLine(CX[ci], prevBottom, CX[ci], ey - STEP_RY - 2))
        // step oval with drop shadow
        els.push(
          `<ellipse cx="${+CX[ci].toFixed(1)}" cy="${+ey.toFixed(1)}" rx="${STEP_RX}" ry="${STEP_RY}" fill="${p.bg}" stroke="${p.bdr}" stroke-width="1.8" filter="url(#ds)"/>`,
          svgTxt(CX[ci], ey, steps[si].name, 11, p.txt, true, 19),
        )
        lastStepBottom[ci] = ey + STEP_RY
      }
    }

    // advance y past all steps
    const stepsEndY = maxSteps > 0
      ? y + 14 + (maxSteps - 1) * STEP_VGAP + STEP_RY * 2
      : partHdrTopY + PART_H
    y = stepsEndY

    // ── Assembly / convergence ─────────────────────────────────────────────────
    // Convergence arrows from each part's LAST STEP point directly to the
    // FIRST ASSEMBLY STEP node — no intermediate header node in between.
    if (g.assembly.length > 0) {
      // Reserve space for the floating assembly group label (drawn below)
      const LABEL_H  = 20
      const CONV_GAP = 50   // gap between parts area and first assembly step

      // fromPoints: bottom-center of each column's last step (or header if no steps)
      const fromPoints: [number, number][] = CX.map((cx, ci) => [
        cx,
        lastStepBottom[ci] > 0 ? lastStepBottom[ci] : partHdrTopY + PART_H,
      ] as [number, number])

      // Assembly label positioned just above first step
      const labelY   = y + CONV_GAP - LABEL_H - 4
      const assTopY  = y + CONV_GAP   // top edge of the first assembly step rectangle
      y = assTopY

      // Bezier convergence curves: last step of each part → top of first step
      for (const [fx, fy] of fromPoints) {
        if (nc === 1 && Math.abs(fx - ax) < 2) {
          els.push(sLine(fx, fy, ax, assTopY - 2))
        } else {
          els.push(sCurve(fx, fy, ax, assTopY - 2))
        }
      }

      // prevBottom starts just above the first assembly node (convergence end-point)
      let prevBottom = assTopY - 2
      let firstNode  = true   // track the very first node to skip the duplicate arrow

      for (let ai = 0; ai < g.assembly.length; ai++) {
        const aIt    = g.assembly[ai]
        const asteps = normalizeWorkOrderItemProcessSteps(aIt.process_steps).slice()
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        const lbl    = shortLabel(aIt.item_name)

        if (asteps.length === 0) {
          // ── No process_steps: assembly item itself is a single node ──────────
          // Floating label above this node
          els.push(
            svgTxt(ax, (firstNode ? labelY : y - 14), lbl, 10, '#7c3aed', false, 34),
          )
          if (!firstNode) els.push(sLine(ax, prevBottom, ax, y - 2))
          els.push(
            sRect(ax - ASSY_W / 2, y, ASSY_W, ASSY_H, 8, APAL.bg, APAL.bdr, 2),
            svgTxt(ax, y + ASSY_H / 2, lbl, 12, APAL.txt, true, 28),
          )
          prevBottom = y + ASSY_H
          y = prevBottom + ASSY_VGAP
          firstNode = false
        } else {
          // ── Has process_steps: each step is its own rectangle node ───────────
          // Floating group label above the FIRST step of this assembly item
          for (let si = 0; si < asteps.length; si++) {
            const isFirstOfGroup = si === 0
            if (isFirstOfGroup) {
              // Draw floating label for this assembly item's group
              els.push(
                svgTxt(ax, (firstNode ? labelY : y - 14), lbl, 10, '#7c3aed', false, 34),
              )
            }
            // Arrow (skipped for the very first node — convergence curves handle that)
            if (!firstNode || si > 0) {
              els.push(sLine(ax, prevBottom, ax, y - 2))
            }
            const stepLbl = asteps[si].name?.trim() || `${lbl} - ${si + 1}`
            els.push(
              sRect(ax - ASSY_W / 2, y, ASSY_W, ASSY_H, 8, APAL.bg, APAL.bdr, 2),
              svgTxt(ax, y + ASSY_H / 2, stepLbl, 12, APAL.txt, true, 28),
            )
            prevBottom = y + ASSY_H
            y = prevBottom + ASSY_VGAP
            firstNode = false
          }
        }
      }

      y = prevBottom + 24
    } else {
      y += 20
    }
  }

  const svgH = y + 48

  // Build final SVG (insert white content background before everything)
  const contentBg = sRect(0, HDR_H, canvasW, svgH - HDR_H, 0, '#ffffff', '#ffffff', 0)
  const svgBody   = els.join('\n')

  return `<div style="margin:0;padding:0;background:#f1f5f9;display:inline-block;min-width:${canvasW}px;">
<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}" height="${svgH}" viewBox="0 0 ${canvasW} ${svgH}">
${contentBg}
${svgBody}
</svg>
</div>`
}

// ─────────────────────────────────────────────────────────────────────────────
// Iframe + html2canvas → PDF export
// ─────────────────────────────────────────────────────────────────────────────
function buildFullDocument(order: WorkOrderProcessMapSource): string {
  const body = buildWorkOrderProcessMapHtml(order)
  return `<!DOCTYPE html>
<html dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>خارطة مسار ${esc(order.invoice_number)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #f1f5f9; display: inline-block; }
</style>
</head>
<body>${body}</body>
</html>`
}

export async function exportWorkOrderProcessMapPdf(
  order: WorkOrderProcessMapSource,
  itemsOverride?: ProcessMapWorkOrderItem[]
): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])

  const merged: WorkOrderProcessMapSource = {
    ...order,
    work_order_items: itemsOverride?.length ? itemsOverride : order.work_order_items,
  }

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  Object.assign(iframe.style, {
    position: 'fixed',
    left: '-9999px',
    top: '0',
    width: '1200px',
    height: '6000px',
    border: 'none',
    visibility: 'visible',
    opacity: '1',
  })
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  if (!doc) { document.body.removeChild(iframe); throw new Error('process map: no iframe document') }

  doc.open()
  doc.write(buildFullDocument(merged))
  doc.close()

  const body = doc.body
  if (!body) { document.body.removeChild(iframe); throw new Error('process map: empty body') }

  try {
    await new Promise<void>(r => setTimeout(r, 160))
    void body.offsetHeight

    const canvas = await html2canvas(body, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#f1f5f9',
    })
    if (canvas.width < 2 || canvas.height < 2) throw new Error(`process map: blank canvas (${canvas.width}×${canvas.height})`)

    const w = canvas.width
    const h = canvas.height
    const pdf = new jsPDF({ unit: 'px', format: [w, h], orientation: h >= w ? 'portrait' : 'landscape', compress: true })
    pdf.addImage(canvas.toDataURL('image/png', 1.0), 'PNG', 0, 0, w, h, undefined, 'FAST')
    const safe = String(merged.invoice_number).replace(/[^\w\u0600-\u06FF-]+/g, '_')
    pdf.save(`work-order-process-map-${safe}.pdf`)
  } finally {
    document.body.removeChild(iframe)
  }
}
