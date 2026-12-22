import { renderCashierReceiptToPng } from "@/lib/print-html-raster"

const LOCAL_AGENT_URL = "http://127.0.0.1:17891"

export async function printCashierReceiptHtml(htmlDocument: string, printerId?: number): Promise<void> {
  const raster = await renderCashierReceiptToPng(htmlDocument)
  if (!raster) {
    throw new Error("تعذر تجهيز صورة إيصال الكاشير")
  }

  let response: Response
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 20000)
  try {
    response = await fetch(`${LOCAL_AGENT_URL}/print`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        png_base64: raster.base64,
        ...(printerId ? { printer_id: printerId } : {}),
      }),
      signal: controller.signal,
    })
  } catch {
    throw new Error("وكيل طباعة الكاشير غير متصل على هذا الجهاز")
  } finally {
    window.clearTimeout(timeout)
  }

  let payload: { success?: boolean; message?: string } = {}
  try {
    payload = (await response.json()) as { success?: boolean; message?: string }
  } catch {
    payload = {}
  }

  if (!response.ok || payload.success === false) {
    const detail = (payload.message || "").trim()
    throw new Error(detail && !/^HTTP\s*500/i.test(detail) && detail !== "Internal Server Error"
      ? detail
      : "تعذر إرسال الإيصال إلى طابعة الكاشير")
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

export function buildCashierTestPrintHtml(printer: {
  name: string
  ip: string
  port: number
}): string {
  const now = new Date()
  const stamp = `${now.toLocaleDateString("en-GB")} ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; padding: 16px 12px 24px; font-family: Tahoma, Arial, sans-serif; color: #111; background: #fff; }
    h1 { margin: 0 0 8px; font-size: 20px; text-align: center; }
    p { margin: 4px 0; font-size: 13px; text-align: center; }
    .line { margin-top: 10px; border-top: 1px dashed #222; padding-top: 8px; }
  </style>
</head>
<body>
  <h1>طباعة تجريبية</h1>
  <p>Dorra Cashier</p>
  <div class="line">
    <p>${escapeHtml(printer.name)}</p>
    <p dir="ltr">${escapeHtml(printer.ip)}:${printer.port}</p>
    <p dir="ltr">${escapeHtml(stamp)}</p>
  </div>
</body>
</html>`
}

export async function printCashierTestPage(printer: {
  id: number
  name: string
  ip: string
  port: number
}): Promise<void> {
  await printCashierReceiptHtml(buildCashierTestPrintHtml(printer), printer.id)
}
