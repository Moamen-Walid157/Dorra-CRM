/**
 * Work order item execution barcodes:
 * - New: PR-12345 (بدء), PD-12345 (إتمام) — short prefix + digits only
 * - Legacy: IS-xxxxxxxx, ID-xxxxxxxx (still accepted by the API)
 */
export function isWorkOrderItemBarcodeToken(raw: string): boolean {
  const t = raw.trim().toUpperCase()
  if (/^(IS|ID)-[A-Z0-9]{8}$/.test(t)) return true
  if (/^PR-\d+$/.test(t) || /^PD-\d+$/.test(t)) return true
  return false
}

/** True → POST scan-start; false → POST scan-done */
export function workOrderItemBarcodeIsStart(raw: string): boolean {
  const t = raw.trim().toUpperCase()
  return t.startsWith('IS-') || t.startsWith('PR-')
}

/**
 * Delivery handoff (مخزن التسليم): DH- + digits (pads 1–99 → DH-01, matches backend).
 * Longer legacy tokens (old random suffix) still match if length > 6.
 */
export function parseDeliveryHandoffToken(raw: string): string | null {
  const t = raw.trim().toUpperCase()
  if (!t.startsWith('DH-')) return null
  if (/^DH-[A-Z0-9]+$/.test(t) && t.length > 6) return t
  const m = /^DH-(\d{1,3})$/.exec(t)
  if (!m) return null
  const n = parseInt(m[1], 10)
  if (n < 1 || n > 999) return null
  return n < 100 ? `DH-${String(n).padStart(2, '0')}` : `DH-${n}`
}

export function isDeliveryHandoffToken(raw: string): boolean {
  return parseDeliveryHandoffToken(raw) !== null
}
