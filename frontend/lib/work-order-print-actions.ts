import { workOrderApi, type WorkOrder, type WorkOrderSection } from '@/lib/api'
import { printExecutionBarcodes, printItemBarcodes, type ItemBarcodePrintData } from '@/lib/work-order-item-barcodes'
import { printWorkOrderReceiptWithCashier } from '@/lib/work-order-print'
export { hideWorkOrderDescriptionLine } from '@/lib/work-order-description-filters'

export function sectionTotal(section: WorkOrderSection): number {
  return (section.parts ?? []).reduce((sum, p) => sum + (Number(p.total) || 0), 0)
}

export function collectSectionCopiesHint(section: WorkOrderSection): string | null {
  const vals = new Set<string>()
  for (const part of section.parts ?? []) {
    for (const line of part.descriptionLines ?? []) {
      const lab = String(line.label ?? '')
        .trim()
        .replace(/[:：]\s*$/, '')
      if (lab === 'عدد النسخ' && String(line.value ?? '').trim() !== '') {
        vals.add(String(line.value).trim())
      }
    }
  }
  if (vals.size === 0) return null
  return [...vals].join('، ')
}

export async function reprintOperationBarcodes(workOrderId: number): Promise<boolean> {
  const res = await workOrderApi.get(workOrderId)
  if (!res.success || !res.data) {
    if (typeof window !== 'undefined') {
      const w = window as unknown as { showToast?: (m: string, t?: string) => void }
      w.showToast?.('تعذر تحميل أمر الشغل', 'error')
    }
    return false
  }
  const o = res.data
  if (o.execution_barcode_done) {
    await printExecutionBarcodes({
      invoice_number: o.invoice_number,
      barcode_done: o.execution_barcode_done,
    })
    return true
  }
  const bars = o.item_barcodes as ItemBarcodePrintData[] | null | undefined
  if (bars && bars.length > 0) {
    await printItemBarcodes(bars)
    return true
  }
  if (typeof window !== 'undefined') {
    const w = window as unknown as { showToast?: (m: string, t?: string) => void }
    w.showToast?.('لا توجد باركودات عمليات محفوظة لهذا الأمر.', 'warning')
  }
  return false
}

/** طباعة إيصال الكاشير عبر وكيل الطباعة المحلي وطابعة الكاشير. */
export async function openWorkOrderPdfAuthenticatedTab(workOrderId: number): Promise<void> {
  if (typeof window === 'undefined') return
  const w = window as unknown as { showToast?: (m: string, t?: string) => void }
  const detail = await workOrderApi.get(workOrderId)
  if (!detail.success || !detail.data) {
    w.showToast?.('تعذر تحميل أمر الشغل', 'error')
    return
  }
  try {
    await printWorkOrderReceiptWithCashier(detail.data, { companyName: 'دراء للطباعة' })
  } catch (error) {
    const message = error instanceof Error && error.message
      ? error.message
      : 'تعذر طباعة الإيصال — تحقق من وكيل طباعة الكاشير والطابعة'
    w.showToast?.(message, 'error')
  }
}

function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function openWorkOrderLinearBarcodePrintWindow(order: Pick<WorkOrder, 'invoice_number' | 'barcode_value'>): void {
  if (!order.barcode_value || typeof window === 'undefined') return
  const win = window.open('', '_blank', 'width=440,height=360')
  if (!win) {
    ;(window as { showToast?: (m: string, t?: string) => void }).showToast?.('اسمح بالنوافذ المنبثقة لطباعة الباركود', 'error')
    return
  }
  const codeJs = JSON.stringify(order.barcode_value)
  win.document.open()
  win.document.write(`<!DOCTYPE html>
<html dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>باركود أمر الشغل</title>
  <style>
    body { display: flex; flex-direction: column; align-items: center; justify-content: center;
           min-height: 100vh; margin: 0; font-family: sans-serif; }
    svg { max-width: 300px; }
    p { font-size: 14px; margin-top: 8px; font-weight: bold; text-align: center; }
  </style>
</head>
<body>
  <svg id="bc"></svg>
  <p>${escHtml(order.invoice_number)} — ${escHtml(order.barcode_value ?? '')}</p>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js"><\/script>
  <script>
    JsBarcode("#bc", ${codeJs},
      { format: "CODE128", width: 2, height: 60,
        displayValue: true, fontSize: 16 });
    window.onload = function() { window.print(); };
  <\/script>
</body>
</html>`)
  win.document.close()
}
