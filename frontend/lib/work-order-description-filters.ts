/**
 * Labels on work order part `descriptionLines` that must not appear in client / receipt UIs.
 * Matching ignores trailing ":" or "：" (common in exports or copy-paste).
 */
export function hideWorkOrderDescriptionLine(label: string | undefined): boolean {
  const raw = String(label ?? '').trim()
  const base = raw.replace(/[:：]\s*$/, '').trim()
  const ascii = base.toLowerCase()

  if (
    ascii === 'machine_id' ||
    ascii === 'printer_group_id' ||
    ascii === 'product_id' ||
    ascii === 'part_index' ||
    ascii === 'pipeline_stage'
  ) {
    return true
  }

  if (ascii.startsWith('stock_')) return true

  /* Backend boolean / metadata: is_assembly, is_collector, … */
  if (/^is_[a-z0-9_]+$/.test(ascii)) return true

  if (base === 'تكلفة تلقائية' || base === 'عدد النسخ') return true

  return false
}
