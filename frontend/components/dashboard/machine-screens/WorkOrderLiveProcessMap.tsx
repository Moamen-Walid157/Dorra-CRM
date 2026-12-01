'use client'

import React, { useId, useMemo } from 'react'
import type { ProcessStep, WorkOrder, WorkOrderItem } from '@/lib/api'
import { normalizeWorkOrderItemProcessSteps } from '@/lib/work-order-item-process-steps'
import {
  getProcessMapWorkOrderItems,
  groupItems,
  groupItemsByHead,
  partCategoryHead,
  shortLabel,
  splitDash,
  type ProcessMapItemGroup,
  type ProcessMapWorkOrderItem,
} from '@/lib/work-order-process-map-pdf'
import { cn } from '@/lib/utils'

/** Groups طباعه الداخلي vs طباعه غلاف into two linear lanes for the live map */
interface CoverPartLane {
  header: string
  items: ProcessMapWorkOrderItem[]
}

// ─── Layout (aligned with work-order-process-map-pdf) ─────────────────────────

const COL_W = 164
const COL_GAP = 38
const PART_H = 48
const STEP_RX = 72
const STEP_RY = 25
const STEP_VGAP = 62
const ASSY_W = 256
const ASSY_H = 48
const ASSY_VGAP = 14
const HDR_H = 72

const C_DONE   = { fill: '#22c55e', stroke: '#15803d', txt: '#ffffff', sub: '#ecfccb' }
const C_RUN    = { fill: '#eab308', stroke: '#ca8a04', txt: '#1c1917', sub: '#422006' }
const C_WAIT   = { fill: '#ef4444', stroke: '#b91c1c', txt: '#ffffff', sub: '#fecaca' }
/** Grey — بند في الانتظار (مؤمَّن) */
const C_LOCKED = { fill: '#d1d5db', stroke: '#9ca3af', txt: '#6b7280', sub: '#e5e7eb' }

type LiveKind = 'done' | 'running' | 'not_started' | 'waiting'

interface LiveStep {
  id: string
  label: string
  order: number
  live: LiveKind
  machineHint?: string
}

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function wrapAr(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text]
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w
    if (trial.length <= maxChars) {
      cur = trial
    } else {
      if (cur) lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines.length ? lines : [text.slice(0, maxChars) + '…']
}

function svgTxt(
  cx: number,
  cy: number,
  text: string,
  size: number,
  fill: string,
  bold: boolean,
  wrap: number
): string {
  const lines = wrapAr(text, wrap)
  const lh = size + 5
  const totalH = lines.length * lh
  const y0 = cy - totalH / 2 + lh * 0.55
  const fw = bold ? '700' : '500'
  return lines
    .map(
      (l, i) =>
        `<text x="${cx}" y="${+(y0 + i * lh).toFixed(1)}" text-anchor="middle" dominant-baseline="central" ` +
        `font-size="${size}" font-weight="${fw}" fill="${esc(fill)}" ` +
        `font-family="Tahoma,'Segoe UI',Arial,sans-serif" direction="rtl">${esc(l)}</text>`
    )
    .join('')
}

function svgTxtSmall(cx: number, yBase: number, text: string, size: number, fill: string): string {
  return (
    `<text x="${cx}" y="${yBase.toFixed(1)}" text-anchor="middle" dominant-baseline="central" ` +
    `font-size="${size}" font-weight="600" fill="${esc(fill)}" ` +
    `font-family="Tahoma,'Segoe UI',Arial,sans-serif" direction="rtl">${esc(text)}</text>`
  )
}

function sRect(x: number, y: number, w: number, h: number, r: number, fill: string, stroke: string, sw = 1.5): string {
  return `<rect x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
}

function sLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  arrow: boolean,
  clr: string,
  markerId: string
): string {
  const m = arrow ? ` marker-end="url(#${markerId})"` : ''
  return `<line x1="${+x1.toFixed(1)}" y1="${+y1.toFixed(1)}" x2="${+x2.toFixed(1)}" y2="${+y2.toFixed(1)}" stroke="${clr}" stroke-width="1.8"${m}/>`
}

function sCurve(x1: number, y1: number, x2: number, y2: number, clr: string, markerId: string): string {
  const cy = +(y1 + (y2 - y1) * 0.6).toFixed(1)
  return `<path d="M ${+x1.toFixed(1)} ${+y1.toFixed(1)} C ${+x1.toFixed(1)} ${cy}, ${+x2.toFixed(1)} ${cy}, ${+x2.toFixed(1)} ${+y2.toFixed(1)}" stroke="${clr}" stroke-width="1.8" fill="none" marker-end="url(#${markerId})"/>`
}

/** Bezier from (x1,y1) to (x2,y2) with main flow along +X (merge into assembly column). */
function sCurveH(x1: number, y1: number, x2: number, y2: number, clr: string, markerId: string): string {
  const cx = +(x1 + (x2 - x1) * 0.55).toFixed(1)
  return `<path d="M ${+x1.toFixed(1)} ${+y1.toFixed(1)} C ${cx} ${+y1.toFixed(1)}, ${cx} ${+y2.toFixed(1)}, ${+x2.toFixed(1)} ${+y2.toFixed(1)}" stroke="${clr}" stroke-width="1.8" fill="none" marker-end="url(#${markerId})"/>`
}

function sFork(fromX: number, fromY: number, toXs: number[], toY: number, markerId: string): string {
  if (toXs.length === 0) return ''
  if (toXs.length === 1) return sLine(fromX, fromY, toXs[0], toY, true, '#94a3b8', markerId)
  const midY = fromY + (toY - fromY) * 0.5
  const minX = Math.min(...toXs)
  const maxX = Math.max(...toXs)
  const parts: string[] = [
    sLine(fromX, fromY, fromX, midY, false, '#94a3b8', markerId),
    `<line x1="${+minX.toFixed(1)}" y1="${+midY.toFixed(1)}" x2="${+maxX.toFixed(1)}" y2="${+midY.toFixed(1)}" stroke="#94a3b8" stroke-width="1.8"/>`,
    ...toXs.map((tx) => sLine(tx, midY, tx, toY, true, '#94a3b8', markerId)),
  ]
  return parts.join('\n')
}

function svgDefs(
  markerId: string,
  filterId: string,
  themeUid?: string | null,
  premium?: boolean
): string {
  const theme =
    premium && themeUid
      ? `
  <linearGradient id="grad-hdr-${themeUid}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#e8eefe"/>
  </linearGradient>
  <linearGradient id="grad-bg-${themeUid}" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#fafbfc"/><stop offset="100%" stop-color="#f4f6f8"/>
  </linearGradient>
  <linearGradient id="grad-prod-${themeUid}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#e0e7ff"/><stop offset="100%" stop-color="#c7d2fe"/>
  </linearGradient>
  <linearGradient id="grad-lane-${themeUid}" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#cbd5e1"/>
  </linearGradient>
  <linearGradient id="node-done-${themeUid}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#d1fae5"/><stop offset="100%" stop-color="#a7f3d0"/>
  </linearGradient>
  <linearGradient id="node-run-${themeUid}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#fde68a"/>
  </linearGradient>
  <linearGradient id="node-wait-${themeUid}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#ffe4e6"/><stop offset="100%" stop-color="#fecdd3"/>
  </linearGradient>
  <linearGradient id="node-locked-${themeUid}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#e2e8f0"/>
  </linearGradient>
  <filter id="node-premium-${themeUid}" x="-35%" y="-35%" width="170%" height="170%">
    <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#64748b" flood-opacity="0.12"/>
    <feDropShadow dx="0" dy="1" stdDeviation="0.5" flood-color="#ffffff" flood-opacity="0.9"/>
  </filter>
  <filter id="hdr-shine-${themeUid}" x="-15%" y="-15%" width="130%" height="130%">
    <feDropShadow dx="0" dy="2" stdDeviation="8" flood-color="#a5b4fc" flood-opacity="0.2"/>
  </filter>`
      : ''
  return `<defs>
  <marker id="${markerId}" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="9" refX="10" refY="4.5" orient="auto">
    <path d="M0,0 L12,4.5 L0,9 Z" fill="${premium ? '#94a3b8' : '#64748b'}"/>
  </marker>
  <filter id="${filterId}" x="-10%" y="-10%" width="120%" height="130%">
    <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000000" flood-opacity="0.12"/>
  </filter>${theme}
</defs>`
}

function nodeFillPremium(live: LiveKind, uid: string): { fill: string; stroke: string; filt: string } {
  const f =
    live === 'done'
      ? `url(#node-done-${uid})`
      : live === 'running'
        ? `url(#node-run-${uid})`
        : live === 'waiting'
          ? `url(#node-locked-${uid})`
          : `url(#node-wait-${uid})`
  const stroke =
    live === 'done'
      ? '#6ee7b7'
      : live === 'running'
        ? '#fcd34d'
        : live === 'waiting'
          ? '#cbd5e1'
          : '#fda4af'
  return { fill: f, stroke, filt: `url(#node-premium-${uid})` }
}

/** Text on pastel premium nodes */
function nodeLabelPremium(live: LiveKind): string {
  if (live === 'done') return '#14532d'
  if (live === 'running') return '#713f12'
  if (live === 'waiting') return '#9ca3af'
  return '#9f1239'
}

function matchWorkOrderItem(
  items: WorkOrderItem[] | undefined,
  pm: ProcessMapWorkOrderItem
): WorkOrderItem | undefined {
  if (!items?.length) return undefined
  return items.find(
    (w) => w.item_name === pm.item_name && (w.sort_order ?? 0) === (pm.sort_order ?? 0)
  )
}

function machineNameForItem(full?: WorkOrderItem): string | undefined {
  const n = full?.machine?.name?.trim()
  if (n) return n
  const slot = full?.machine_slot_label?.trim()
  if (slot) return slot
  const pg = full?.printer_group?.name?.trim()
  return pg || undefined
}

// partCategoryHead is imported from work-order-process-map-pdf

/** Return only the last dash-separated segment: "كتاب — جزء الغلاف — الطباعة" → "الطباعة" */
function stepOnlyLabel(fullItemName: string): string {
  const s = fullItemName.trim()
  for (const sep of [' \u2014 ', ' \u2013 ', ' - ']) {
    const idx = s.lastIndexOf(sep)
    if (idx >= 0) return s.slice(idx + sep.length).trim()
  }
  return s
}

/** طباعة الداخلي — … → inner؛ المجموعة الأولى «طباعة غلاف» فقط → outer */
function coverStreamKey(itemName: string): 'inner' | 'outer' | null {
  const head = partCategoryHead(itemName)
  if (!head) return null
  if (/\bالداخلي\b|داخلي\s*$/i.test(head)) return 'inner'
  const norm = head.replace(/\s+/g, ' ').trim()
  if (/^طباع[ةه]\s*غلاف$/i.test(norm)) return 'outer'
  return null
}

function prepareCoverLanes(parts: ProcessMapWorkOrderItem[]): CoverPartLane[] {
  if (parts.length === 0) return []
  const sorted = [...parts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const inner: ProcessMapWorkOrderItem[] = []
  const outer: ProcessMapWorkOrderItem[] = []
  const rest: ProcessMapWorkOrderItem[] = []
  for (const p of sorted) {
    const k = coverStreamKey(p.item_name)
    if (k === 'inner') inner.push(p)
    else if (k === 'outer') outer.push(p)
    else rest.push(p)
  }
  // No known cover-stream items → check whether all are "simple" (no dash separator).
  if (inner.length === 0 && outer.length === 0) {
    // Simple sequential items — each name has no «—» separator (e.g. «الطباعة», «السلوفان»).
    // Merge them into ONE linear lane so they render as a sequential chain, not parallel branches.
    const allSimple =
      sorted.length > 1 &&
      sorted.every((p) => {
        for (const sep of [' \u2014 ', ' \u2013 ', ' - ']) {
          if (p.item_name.includes(sep)) return false
        }
        return true
      })
    if (allSimple) {
      return [{ header: 'مراحل الإنتاج', items: sorted }]
    }
    return groupItemsByHead(sorted)
  }
  const lanes: CoverPartLane[] = []
  if (inner.length) lanes.push({ header: 'طباعة غلاف داخل', items: inner })
  if (outer.length) lanes.push({ header: 'طباعة غلاف خارجي', items: outer })
  // Rest items: group by category head so same-part steps share one lane.
  for (const lane of groupItemsByHead(rest)) lanes.push(lane)
  return lanes
}

function buildMergedLiveSteps(
  items: ProcessMapWorkOrderItem[],
  fullItems: WorkOrderItem[] | undefined
): LiveStep[] {
  const out: LiveStep[] = []
  items.forEach((it, ii) => {
    const full = matchWorkOrderItem(fullItems, it)
    const steps = buildLiveSteps(it, full)
    for (const st of steps) {
      out.push({ ...st, id: `m${ii}-${st.id}` })
    }
  })
  // لا نُحوِّل 'not_started' (أحمر) إلى 'running' (أصفر) تلقائياً.
  // اللون يعكس حالة الخادم فعلياً: أحمر = لم يُبدأ، أصفر = قيد التنفيذ (بعد مسح PR).
  return out
}

/**
 * في مسار خطي واحد (نفس الجسر مثل «طباعة غلاف خارجي»): أول عقدة بعد آخر مكتملة
 * تُعرَض كـ «جاري» (عنبر) مباشرة — حتى لو حالة الخادم ما زالت pending، فيبان دور الخطوة التالية فوراً.
 */
function applySequentialHeadHighlight(steps: LiveStep[]): LiveStep[] {
  if (steps.length === 0) return steps
  const idx = steps.findIndex((s) => s.live !== 'done')
  if (idx === -1) return steps
  if (steps[idx]!.live !== 'not_started') return steps
  return steps.map((s, i) =>
    i === idx ? { ...s, live: 'running' as LiveKind } : s
  )
}

function liveFromLegacy(s: ProcessStep, full?: WorkOrderItem): Omit<LiveStep, 'id' | 'label' | 'order'> {
  const machineHint = machineNameForItem(full)
  if (full?.item_status === 'completed') return { live: 'done', machineHint }
  if (full?.item_status === 'waiting')   return { live: 'waiting', machineHint }
  if (s.status === 'completed') return { live: 'done', machineHint }
  if (s.status === 'available') return { live: 'running', machineHint }
  return { live: 'not_started', machineHint }
}

function liveFromRaw(o: Record<string, unknown>, full?: WorkOrderItem): Omit<LiveStep, 'id' | 'label' | 'order'> {
  const fromStep =
    typeof o.machine_name === 'string' && o.machine_name.trim() ? o.machine_name.trim() : undefined
  const machineHint = fromStep ?? machineNameForItem(full)
  if (full?.item_status === 'completed') return { live: 'done', machineHint }
  if (full?.item_status === 'waiting')   return { live: 'waiting', machineHint }
  const st = o.status
  if (st === 'completed') return { live: 'done', machineHint }
  if (st === 'in_progress' || st === 'available') return { live: 'running', machineHint }
  return { live: 'not_started', machineHint }
}

function buildLiveSteps(pm: ProcessMapWorkOrderItem, full?: WorkOrderItem): LiveStep[] {
  const canonicalName = (full?.item_name ?? pm.item_name ?? '').trim()
  const raw = full?.process_steps
  if (Array.isArray(raw) && raw.length > 0) {
    const out: LiveStep[] = []
    for (let idx = 0; idx < raw.length; idx++) {
      const entry = raw[idx]
      if (typeof entry === 'string') {
        out.push({
          id: `r-${idx}`,
          label: entry,
          order: idx,
          live:
            full?.item_status === 'completed'
              ? 'done'
              : full?.item_status === 'waiting'
                ? 'waiting'
                : 'not_started',
          machineHint: machineNameForItem(full),
        })
        continue
      }
      if (entry === null || typeof entry !== 'object') continue
      const o = entry as unknown as Record<string, unknown>
      const id = String(o.id ?? `r-${idx}`)
      const label = String(o.title ?? o.name ?? id)
      const order = typeof o.order === 'number' && Number.isFinite(o.order) ? o.order : idx
      const base = liveFromRaw(o, full)
      out.push({ id, label, order, ...base })
    }
    const sorted = out.sort((a, b) => a.order - b.order)
    if (canonicalName && sorted.length === 1) {
      sorted[0] = { ...sorted[0]!, label: stepOnlyLabel(canonicalName) }
    }
    return sorted
  }

  const norm = normalizeWorkOrderItemProcessSteps(pm.process_steps)
  const legacy = norm.map((s) => ({
    id: s.id,
    label: s.name,
    order: s.order,
    ...liveFromLegacy(s, full),
  }))
  if (canonicalName && legacy.length === 1) {
    legacy[0] = { ...legacy[0]!, label: stepOnlyLabel(canonicalName) }
  }
  return legacy
}

function colorsFor(live: LiveKind) {
  if (live === 'done')    return C_DONE
  if (live === 'running') return C_RUN
  if (live === 'waiting') return C_LOCKED
  return C_WAIT
}

// ─── Horizontal layout (main flow along +X) ────────────────────────────────────

const H_M = 24
const H_PROD_W = 172
const H_PROD_H = 48
const H_HDR_W = 130
const H_HDR_H = 42
const H_RX = 56
const H_RY = 22
const H_STEP_GAP = 90
const H_LANE_GAP = 126
const H_BRANCH_GAP = 48
const H_ASSY_W = 192
const H_ASSY_H = 46
const H_ASSY_GAP = 14
const H_GRP_PAD = 40

function buildHorizontalLayout(
  workOrder: WorkOrder,
  groups: ProcessMapItemGroup[],
  fullItems: WorkOrderItem[] | undefined,
  markerId: string,
  filterId: string,
  hdrH: number,
  options: { premium?: boolean; themeUid?: string } | undefined
): { svgInner: string; w: number; h: number } {
  const pm = Boolean(options?.premium && options?.themeUid)
  const u = options?.themeUid ?? ''
  const lineStroke = pm ? '#cbd5e1' : '#94a3b8'

  const bodyEls: string[] = []
  let yCursor = hdrH + 20
  let trackMaxX = H_M + H_PROD_W + H_BRANCH_GAP + H_HDR_W + 400

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]
    if (gi > 0) {
      bodyEls.push(
        `<line x1="${H_M}" y1="${yCursor - 12}" x2="${trackMaxX - H_M}" y2="${yCursor - 12}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="6,4"/>`
      )
      yCursor += 20
    }

    const partLanes = prepareCoverLanes(g.parts)
    const nc = Math.max(partLanes.length, 1)
    const stepsPerCol = partLanes.map((lane) => buildMergedLiveSteps(lane.items, fullItems))

    const laneY: number[] = Array.from({ length: nc }, (_, i) => yCursor + H_LANE_GAP / 2 + i * H_LANE_GAP)
    const midY = (laneY[0]! + laneY[nc - 1]!) / 2

    const prodLabel = g.name?.trim() || 'المنتج'
    const prodX = H_M
    const prodY = midY - H_PROD_H / 2
    if (pm) {
      bodyEls.push(
        `<rect x="${prodX}" y="${prodY}" width="${H_PROD_W}" height="${H_PROD_H}" rx="12" fill="url(#grad-prod-${u})" stroke="#a5b4fc" stroke-width="1.2" filter="url(#node-premium-${u})"/>`,
        svgTxt(prodX + H_PROD_W / 2, midY, prodLabel, 13, '#1e3a8a', true, 22)
      )
    } else {
      bodyEls.push(
        sRect(prodX, prodY, H_PROD_W, H_PROD_H, 10, '#1e293b', '#1e293b', 0),
        svgTxt(prodX + H_PROD_W / 2, midY, prodLabel, 13, '#f8fafc', true, 22)
      )
    }

    const branchStartX = prodX + H_PROD_W + H_BRANCH_GAP
    const hubX = prodX + H_PROD_W + 14
    const hubInX = branchStartX - 10

    bodyEls.push(sLine(prodX + H_PROD_W, midY, hubX, midY, false, lineStroke, markerId))
    if (nc === 1) {
      bodyEls.push(sLine(hubX, midY, branchStartX, laneY[0]!, true, lineStroke, markerId))
    } else {
      bodyEls.push(sLine(hubX, midY, hubInX, midY, false, lineStroke, markerId))
      for (let ci = 0; ci < nc; ci++) {
        bodyEls.push(sLine(hubInX, midY, hubInX, laneY[ci]!, false, lineStroke, markerId))
        bodyEls.push(sLine(hubInX, laneY[ci]!, branchStartX, laneY[ci]!, true, lineStroke, markerId))
      }
    }

    const laneEndX: number[] = new Array(nc).fill(branchStartX + H_HDR_W)

    for (let ci = 0; ci < nc; ci++) {
      const steps = stepsPerCol[ci] ?? []
      const ly = laneY[ci]!
      const hx = branchStartX
      const hy = ly - H_HDR_H / 2
      if (pm) {
        bodyEls.push(
          `<rect x="${hx}" y="${hy}" width="${H_HDR_W}" height="${H_HDR_H}" rx="10" fill="url(#grad-lane-${u})" stroke="#94a3b8" stroke-width="1" filter="url(#node-premium-${u})"/>`,
          svgTxt(
            branchStartX + H_HDR_W / 2,
            ly,
            partLanes[ci] ? partLanes[ci]!.header : `الجزء ${ci + 1}`,
            11,
            '#475569',
            true,
            16
          )
        )
      } else {
        bodyEls.push(
          sRect(branchStartX, hy, H_HDR_W, H_HDR_H, 8, '#334155', '#334155', 0),
          svgTxt(
            branchStartX + H_HDR_W / 2,
            ly,
            partLanes[ci] ? partLanes[ci]!.header : `الجزء ${ci + 1}`,
            11,
            '#ffffff',
            true,
            16
          )
        )
      }

      if (steps.length === 0) continue

      let cx = branchStartX + H_HDR_W + 16 + H_RX
      for (let si = 0; si < steps.length; si++) {
        const st = steps[si]!
        if (si === 0) {
          bodyEls.push(sLine(branchStartX + H_HDR_W, ly, cx - H_RX, ly, true, lineStroke, markerId))
        } else {
          const prevCx = cx - H_STEP_GAP
          bodyEls.push(sLine(prevCx + H_RX, ly, cx - H_RX, ly, true, lineStroke, markerId))
        }
        const pal = pm ? nodeFillPremium(st.live, u) : null
        const base = colorsFor(st.live)
        const fill = pal ? pal.fill : base.fill
        const stroke = pal ? pal.stroke : base.stroke
        const filt = pal ? pal.filt : `url(#${filterId})`
        const txt = pm ? nodeLabelPremium(st.live) : base.txt
        const sub = pm ? '#64748b' : base.sub
        bodyEls.push(
          `<ellipse cx="${+cx.toFixed(1)}" cy="${+ly.toFixed(1)}" rx="${H_RX}" ry="${H_RY}" fill="${fill}" stroke="${stroke}" stroke-width="${pm ? 2.2 : 2}" filter="${filt}"/>`,
          svgTxt(cx, ly - (st.machineHint ? 6 : 0), st.label, 10, txt, true, 17)
        )
        if (st.machineHint) {
          bodyEls.push(svgTxtSmall(cx, ly + 13, st.machineHint, 8, sub))
        }
        laneEndX[ci] = cx + H_RX
        cx += H_STEP_GAP
      }
    }

    const maxLaneX = Math.max(...laneEndX, branchStartX + H_HDR_W)
    const mergeX = maxLaneX + 44
    const mergeY = midY

    if (g.assembly.length > 0) {
      for (let ci = 0; ci < nc; ci++) {
        const lx = laneEndX[ci] ?? branchStartX + H_HDR_W
        const ly = laneY[ci]!
        if (nc === 1 && Math.abs(lx - mergeX) < 12) {
          bodyEls.push(sLine(lx, ly, mergeX, mergeY, true, lineStroke, markerId))
        } else {
          bodyEls.push(sCurveH(lx, ly, mergeX, mergeY, lineStroke, markerId))
        }
      }

      let ax = mergeX + 28
      let prevEdgeX = mergeX

      for (let ai = 0; ai < g.assembly.length; ai++) {
        const aIt = g.assembly[ai]!
        const full = matchWorkOrderItem(fullItems, aIt)
        const asteps = buildLiveSteps(aIt, full)
        const lbl = shortLabel(aIt.item_name)

        if (asteps.length === 0) {
          bodyEls.push(sLine(prevEdgeX, mergeY, ax, mergeY, true, lineStroke, markerId))
          const palFlat = colorsFor('not_started')
          const ap = pm ? nodeFillPremium('not_started', u) : null
          const fill = ap ? ap.fill : palFlat.fill
          const stroke = ap ? ap.stroke : palFlat.stroke
          const filt = ap ? ap.filt : `url(#${filterId})`
          if (pm) {
            bodyEls.push(
              `<rect x="${ax}" y="${mergeY - H_ASSY_H / 2}" width="${H_ASSY_W}" height="${H_ASSY_H}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2" filter="${filt}"/>`,
              svgTxt(ax + H_ASSY_W / 2, mergeY, lbl, 11, nodeLabelPremium('not_started'), true, 24)
            )
          } else {
            bodyEls.push(
              sRect(ax, mergeY - H_ASSY_H / 2, H_ASSY_W, H_ASSY_H, 8, fill, stroke, 2),
              svgTxt(ax + H_ASSY_W / 2, mergeY, lbl, 11, palFlat.txt, true, 24)
            )
          }
          prevEdgeX = ax + H_ASSY_W
          ax += H_ASSY_W + H_ASSY_GAP
        } else {
          for (let si = 0; si < asteps.length; si++) {
            const st = asteps[si]!
            const stepLbl = st.label.trim() || `${lbl} - ${si + 1}`
            if (si === 0) {
              bodyEls.push(svgTxt(ax + H_ASSY_W / 2, mergeY - H_ASSY_H / 2 - 14, lbl, 9, pm ? '#7c3acd' : '#7c3aed', false, 26))
            }
            bodyEls.push(sLine(prevEdgeX, mergeY, ax, mergeY, true, lineStroke, markerId))
            const palFlat = colorsFor(st.live)
            const ap = pm ? nodeFillPremium(st.live, u) : null
            const fill = ap ? ap.fill : palFlat.fill
            const stroke = ap ? ap.stroke : palFlat.stroke
            const filt = ap ? ap.filt : `url(#${filterId})`
            if (pm) {
              bodyEls.push(
                `<rect x="${ax}" y="${mergeY - H_ASSY_H / 2}" width="${H_ASSY_W}" height="${H_ASSY_H}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2.2" filter="${filt}"/>`,
                svgTxt(
                  ax + H_ASSY_W / 2,
                  mergeY - (st.machineHint ? 7 : 0),
                  stepLbl,
                  11,
                  nodeLabelPremium(st.live),
                  true,
                  24
                )
              )
            } else {
              bodyEls.push(
                sRect(ax, mergeY - H_ASSY_H / 2, H_ASSY_W, H_ASSY_H, 8, fill, stroke, 2),
                svgTxt(
                  ax + H_ASSY_W / 2,
                  mergeY - (st.machineHint ? 7 : 0),
                  stepLbl,
                  11,
                  palFlat.txt,
                  true,
                  24
                )
              )
            }
            if (st.machineHint) {
              bodyEls.push(
                svgTxtSmall(ax + H_ASSY_W / 2, mergeY + 14, st.machineHint, 8, pm ? '#64748b' : palFlat.sub)
              )
            }
            prevEdgeX = ax + H_ASSY_W
            ax += H_ASSY_W + H_ASSY_GAP
          }
        }
      }
      trackMaxX = Math.max(trackMaxX, prevEdgeX + H_M + 48)
    } else {
      trackMaxX = Math.max(trackMaxX, mergeX + H_M + 80)
    }

    const laneBlockBottom = Math.max(...laneY.map((ly) => ly + H_RY + 16))
    const blockBottom =
      g.assembly.length > 0
        ? Math.max(laneBlockBottom, mergeY + H_ASSY_H + 28)
        : laneBlockBottom + 24
    yCursor = blockBottom + H_GRP_PAD
  }

  const canvasW = Math.min(Math.max(trackMaxX, 720), 5200)
  const totalH = yCursor + 36

  const headerBg = pm
    ? `<rect x="0" y="0" width="${canvasW}" height="${hdrH}" fill="url(#grad-hdr-${u})" filter="url(#hdr-shine-${u})"/>`
    : sRect(0, 0, canvasW, hdrH, 0, '#0f172a', '#0f172a', 0)
  const contentBg = pm
    ? `<rect x="0" y="${hdrH}" width="${canvasW}" height="${totalH - hdrH}" fill="url(#grad-bg-${u})"/>`
    : sRect(0, hdrH, canvasW, totalH - hdrH, 0, '#ffffff', '#ffffff', 0)

  const els: string[] = [
    svgDefs(markerId, filterId, pm ? u : null, pm),
    headerBg,
    svgTxt(canvasW / 2, hdrH / 2 - 8, 'مسار الإنتاج المباشر', 16, pm ? '#1e293b' : '#f8fafc', true, 44),
    svgTxt(canvasW / 2, hdrH / 2 + 18, workOrder.invoice_number, 12, pm ? '#64748b' : '#94a3b8', false, 44),
    ...bodyEls,
  ]
  const svgBody = els.join('\n')
  return {
    svgInner: `${contentBg}\n${svgBody}`,
    w: canvasW,
    h: totalH,
  }
}

export interface WorkOrderLiveProcessMapProps {
  workOrder: WorkOrder
  className?: string
  /** `horizontal` = main flow left→right (lanes stacked vertically). Default `vertical` for legacy. */
  layout?: 'vertical' | 'horizontal'
  /** Rich gradients, shadows, and polished nodes (horizontal layout). */
  variant?: 'standard' | 'premium'
  /** Scale SVG to container width (no horizontal scrollbar); uses viewBox. */
  responsive?: boolean
}

export default function WorkOrderLiveProcessMap({
  workOrder,
  className,
  layout = 'vertical',
  variant = 'standard',
  responsive = false,
}: WorkOrderLiveProcessMapProps) {
  const uid = useId().replace(/:/g, '')
  const markerId = `arh-${uid}`
  const filterId = `ds-${uid}`

  const { svgInner, w, h } = useMemo(() => {
    const list = workOrder.work_order_items ?? []
    const productionList = list.filter((i) => !i.is_collector)
    const orderForMap: WorkOrder = { ...workOrder, work_order_items: productionList }
    const items = getProcessMapWorkOrderItems(orderForMap)
    const fullItems = workOrder.work_order_items

    if (items.length === 0) {
      const canvasW = 560
      const svgH = 180
      const body = [
        svgDefs(markerId, filterId, null, false),
        sRect(0, 0, canvasW, HDR_H, 0, '#0f172a', '#0f172a', 0),
        svgTxt(canvasW / 2, HDR_H / 2 - 8, 'مسار الإنتاج المباشر', 16, '#f1f5f9', true, 40),
        svgTxt(canvasW / 2, HDR_H / 2 + 18, workOrder.invoice_number, 12, '#94a3b8', false, 40),
        sRect(0, HDR_H, canvasW, svgH - HDR_H, 0, '#ffffff', '#ffffff', 0),
        svgTxt(canvasW / 2, HDR_H + 56, 'لا توجد بيانات مسار لهذا الأمر', 13, '#64748b', false, 44),
      ].join('\n')
      return { svgInner: body, w: canvasW, h: svgH }
    }

    const groups = groupItems(items)

    if (layout === 'horizontal') {
      return buildHorizontalLayout(
        workOrder,
        groups,
        fullItems,
        markerId,
        filterId,
        HDR_H,
        {
          premium: variant === 'premium',
          themeUid: variant === 'premium' ? uid : undefined,
        }
      )
    }

    const maxCols = Math.max(
      ...groups.map((g) => Math.max(prepareCoverLanes(g.parts).length, 1))
    )
    const colsW = maxCols * COL_W + (maxCols - 1) * COL_GAP
    const canvasW = Math.max(860, colsW + 120)

    const els: string[] = [svgDefs(markerId, filterId, null, false)]
    let y = 0

    els.push(
      sRect(0, 0, canvasW, HDR_H, 0, '#0f172a', '#0f172a', 0),
      svgTxt(canvasW / 2, HDR_H / 2 - 8, 'مسار الإنتاج المباشر', 16, '#f1f5f9', true, 44),
      svgTxt(canvasW / 2, HDR_H / 2 + 18, workOrder.invoice_number, 12, '#94a3b8', false, 44)
    )
    y = HDR_H

    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi]
      y += 28

      const partLanes = prepareCoverLanes(g.parts)
      const nc = Math.max(partLanes.length, 1)
      const gColsW = nc * COL_W + (nc - 1) * COL_GAP
      const gLeft = (canvasW - gColsW) / 2
      const CX = Array.from({ length: nc }, (_, i) => gLeft + i * (COL_W + COL_GAP) + COL_W / 2)
      const ax = canvasW / 2

      if (gi > 0) {
        els.push(
          `<line x1="60" y1="${y - 14}" x2="${canvasW - 60}" y2="${y - 14}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="6,4"/>`
        )
      }

      if (g.name) {
        const pw = Math.min(gColsW + 60, 400)
        const ph = 46
        els.push(
          sRect(ax - pw / 2, y, pw, ph, 12, '#1e293b', '#1e293b', 0),
          svgTxt(ax, y + ph / 2, g.name, 14, '#f8fafc', true, 34)
        )
        els.push(sFork(ax, y + ph, CX, y + ph + 28, markerId))
        y += ph + 28
      }

      const partHdrTopY = y
      for (let ci = 0; ci < nc; ci++) {
        const lbl = partLanes[ci] ? partLanes[ci]!.header : `الجزء ${ci + 1}`
        els.push(
          sRect(CX[ci] - COL_W / 2, y, COL_W, PART_H, 8, '#334155', '#334155', 0),
          svgTxt(CX[ci], y + PART_H / 2, lbl, 12, '#ffffff', true, 19)
        )
      }
      y += PART_H

      const stepsPerCol = partLanes.map((lane) => buildMergedLiveSteps(lane.items, fullItems))
      const maxSteps = Math.max(...stepsPerCol.map((s) => s.length), 0)
      const lastStepBottom: number[] = new Array(nc).fill(0)

      for (let ci = 0; ci < nc; ci++) {
        const steps = stepsPerCol[ci] ?? []
        if (steps.length === 0) {
          lastStepBottom[ci] = partHdrTopY + PART_H
          continue
        }
        for (let si = 0; si < steps.length; si++) {
          const st = steps[si]
          const ey = y + 14 + si * STEP_VGAP + STEP_RY
          const prevBottom =
            si === 0 ? partHdrTopY + PART_H : y + 14 + (si - 1) * STEP_VGAP + STEP_RY + STEP_RY
          els.push(sLine(CX[ci], prevBottom, CX[ci], ey - STEP_RY - 2, true, '#94a3b8', markerId))
          const pal = colorsFor(st.live)
          els.push(
            `<ellipse cx="${+CX[ci].toFixed(1)}" cy="${+ey.toFixed(1)}" rx="${STEP_RX}" ry="${STEP_RY}" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="2" filter="url(#${filterId})"/>`,
            svgTxt(CX[ci], ey - (st.machineHint ? 7 : 0), st.label, 11, pal.txt, true, 19)
          )
          if (st.machineHint) {
            els.push(svgTxtSmall(CX[ci], ey + 14, st.machineHint, 9, pal.sub))
          }
          lastStepBottom[ci] = ey + STEP_RY
        }
      }

      const stepsEndY =
        maxSteps > 0 ? y + 14 + (maxSteps - 1) * STEP_VGAP + STEP_RY * 2 : partHdrTopY + PART_H
      y = stepsEndY

      if (g.assembly.length > 0) {
        const LABEL_H = 20
        const CONV_GAP = 50
        const fromPoints: [number, number][] = CX.map((cx, ci) => [
          cx,
          lastStepBottom[ci] > 0 ? lastStepBottom[ci] : partHdrTopY + PART_H,
        ])
        const labelY = y + CONV_GAP - LABEL_H - 4
        const assTopY = y + CONV_GAP
        y = assTopY

        for (const [fx, fy] of fromPoints) {
          if (nc === 1 && Math.abs(fx - ax) < 2) {
            els.push(sLine(fx, fy, ax, assTopY - 2, true, '#94a3b8', markerId))
          } else {
            els.push(sCurve(fx, fy, ax, assTopY - 2, '#94a3b8', markerId))
          }
        }

        let prevBottom = assTopY - 2
        let firstNode = true

        for (let ai = 0; ai < g.assembly.length; ai++) {
          const aIt = g.assembly[ai]
          const full = matchWorkOrderItem(fullItems, aIt)
          const asteps = buildLiveSteps(aIt, full)
          const lbl = shortLabel(aIt.item_name)

          if (asteps.length === 0) {
            els.push(svgTxt(ax, firstNode ? labelY : y - 14, lbl, 10, '#7c3aed', false, 34))
            if (!firstNode) els.push(sLine(ax, prevBottom, ax, y - 2, true, '#94a3b8', markerId))
            const pal = colorsFor('not_started')
            els.push(
              sRect(ax - ASSY_W / 2, y, ASSY_W, ASSY_H, 8, pal.fill, pal.stroke, 2),
              svgTxt(ax, y + ASSY_H / 2, lbl, 12, pal.txt, true, 28)
            )
            prevBottom = y + ASSY_H
            y = prevBottom + ASSY_VGAP
            firstNode = false
          } else {
            for (let si = 0; si < asteps.length; si++) {
              const st = asteps[si]
              const isFirstOfGroup = si === 0
              if (isFirstOfGroup) {
                els.push(svgTxt(ax, firstNode ? labelY : y - 14, lbl, 10, '#7c3aed', false, 34))
              }
              if (!firstNode || si > 0) {
                els.push(sLine(ax, prevBottom, ax, y - 2, true, '#94a3b8', markerId))
              }
              const stepLbl = st.label.trim() || `${lbl} - ${si + 1}`
              const pal = colorsFor(st.live)
              const ty = y + ASSY_H / 2
              els.push(
                sRect(ax - ASSY_W / 2, y, ASSY_W, ASSY_H, 8, pal.fill, pal.stroke, 2),
                svgTxt(ax, ty - (st.machineHint ? 8 : 0), stepLbl, 12, pal.txt, true, 28)
              )
              if (st.machineHint) {
                els.push(svgTxtSmall(ax, ty + 14, st.machineHint, 9, pal.sub))
              }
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
    const contentBg = sRect(0, HDR_H, canvasW, svgH - HDR_H, 0, '#ffffff', '#ffffff', 0)
    const svgBody = els.join('\n')
    return {
      svgInner: `${contentBg}\n${svgBody}`,
      w: canvasW,
      h: svgH,
    }
  }, [workOrder, markerId, filterId, layout, variant, uid])

  return (
    <div
      dir="rtl"
      className={cn(
        'w-full max-w-[100vw] overflow-x-hidden',
        responsive ? 'block' : 'inline-block',
        !responsive && 'min-w-0',
        className
      )}
      style={
        responsive
          ? { margin: 0, padding: 0, background: 'transparent' }
          : { margin: 0, padding: 0, background: '#f1f5f9', display: 'inline-block', minWidth: w }
      }
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="xMidYMin meet"
        className={cn('max-w-full', responsive ? 'block h-auto w-full' : '')}
        width={responsive ? '100%' : w}
        height={responsive ? 'auto' : h}
        role="img"
        aria-label="مسار الإنتاج"
        style={responsive ? { width: '100%', height: 'auto', maxWidth: '100%' } : undefined}
      >
        <g dangerouslySetInnerHTML={{ __html: svgInner }} />
      </svg>
    </div>
  )
}

/** Progress 0–100 from all mapped steps (best-effort). */
export function computeWorkOrderStepsProgress(wo: WorkOrder): { pct: number; total: number; done: number } {
  const forMap: WorkOrder = {
    ...wo,
    work_order_items: (wo.work_order_items ?? []).filter((i) => !i.is_collector),
  }
  const items = getProcessMapWorkOrderItems(forMap)
  let total = 0
  let done = 0
  for (const pm of items) {
    const full = matchWorkOrderItem(wo.work_order_items, pm)
    const steps = buildLiveSteps(pm, full)
    total += steps.length
    done += steps.filter((s) => s.live === 'done').length
  }
  if (total === 0) return { pct: 0, total: 0, done: 0 }
  return { pct: Math.round((done / total) * 100), total, done }
}
