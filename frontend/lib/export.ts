import { printHtmlAuto } from "@/lib/qz-tray-print"
import { brandLogoAbsoluteUrl } from "@/lib/brand"

export function exportToExcel(tableId: string, title: string) {
  const table = document.getElementById(tableId)
  if (!table) {
    if ((window as any).showToast) {
      ;(window as any).showToast("لم يتم العثور على الجدول", "warning")
    }
    return
  }

  const clonedTable = table.cloneNode(true) as HTMLTableElement
  clonedTable.style.width = "100%"
  clonedTable.style.borderCollapse = "collapse"

  clonedTable.querySelectorAll("th, td").forEach((cell) => {
    ;(cell as HTMLElement).style.border = "1px solid #e2e8f0"
    ;(cell as HTMLElement).style.padding = "8px"
    ;(cell as HTMLElement).style.textAlign = "right"
  })

  clonedTable.querySelectorAll("thead").forEach((th) => {
    ;(th as HTMLElement).style.background = "#f1f5f9"
  })

  const logoDataUrl = brandLogoAbsoluteUrl()

  const headerHtml = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
      <img src="${logoDataUrl}" alt="Logo" style="height:48px;">
      <div>
        <div style="font-size:1.1em;font-weight:700;">${title}</div>
        <div style="color:#0f172a;font-size:0.9em;opacity:0.8;">منصة الضرائب - Dorra</div>
      </div>
    </div>
  `

  const html = `
    <!doctype html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>تصدير Excel</title>
    </head>
    <body style="font-family:'Segoe UI',Arial,sans-serif;direction:rtl;padding:16px;">
      ${headerHtml}
      ${clonedTable.outerHTML}
    </body>
    </html>
  `

  const blob = new Blob([html], { type: "application/vnd.ms-excel" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${tableId}.xls`
  link.click()
  URL.revokeObjectURL(url)

  if ((window as any).showToast) {
    ;(window as any).showToast("تم تصدير Excel بنجاح", "success")
  }
}

export async function printTable(tableId: string, title: string) {
  const table = document.getElementById(tableId)
  if (!table) {
    if ((window as any).showToast) {
      ;(window as any).showToast("لم يتم العثور على الجدول", "warning")
    }
    return
  }

  const logoDataUrl = brandLogoAbsoluteUrl()

  const html = `
    <!doctype html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <title>طباعة جدول</title>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 24px; position: relative; }
        body::after {
          content: '';
          position: fixed;
          inset: 0;
          background: url(${logoDataUrl}) center center no-repeat;
          background-size: 320px;
          opacity: 0.08;
          pointer-events: none;
          z-index: 0;
        }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: right; }
        thead { background: #f1f5f9; }
        .print-header { display:flex; align-items:center; gap:12px; margin-bottom: 8px; }
        .print-header img { height: 48px; }
        .print-title { font-size: 1.1em; font-weight: 700; }
        .print-brand { color:#0f172a; font-size:0.9em; opacity:0.8; }
        .print-content { position: relative; z-index: 1; }
      </style>
    </head>
    <body>
      <div class="print-content">
        <div class="print-header">
          <img src="${logoDataUrl}" alt="Logo">
          <div>
            <div class="print-title">${title}</div>
            <div class="print-brand">منصة الضرائب - Dorra</div>
          </div>
        </div>
        ${table.outerHTML}
      </div>
    </body>
    </html>
  `

  await printHtmlAuto(html, { jobName: title })

  if ((window as any).showToast) {
    ;(window as any).showToast("تم تجهيز الطباعة", "success")
  }
}

export async function exportToPDF(tableId: string, title: string) {
  const table = document.getElementById(tableId)
  if (!table) {
    if ((window as any).showToast) {
      ;(window as any).showToast("لم يتم العثور على الجدول", "warning")
    }
    return
  }

  try {
    if ((window as any).showToast) {
      ;(window as any).showToast("جاري تحضير ملف PDF...", "info")
    }

    // Load libraries
    const [jspdfModule, html2canvasModule] = await Promise.all([
      import("jspdf").catch(() => null),
      import("html2canvas").catch(() => null),
    ])

    if (!jspdfModule || !html2canvasModule) {
      throw new Error("فشل تحميل المكتبات المطلوبة")
    }

    const jsPDF = (jspdfModule as any).jsPDF || (jspdfModule as any).default?.jsPDF || jspdfModule
    const html2canvas = html2canvasModule.default || html2canvasModule

    // Create a temporary container with compatible colors
    const container = document.createElement("div")
    container.style.position = "fixed"
    container.style.left = "-9999px"
    container.style.top = "0"
    container.style.width = "210mm" // A4 width
    container.style.padding = "20mm"
    container.style.backgroundColor = "#ffffff"
    container.style.color = "#0f172a"
    container.style.fontFamily = "'Segoe UI', Arial, sans-serif"
    container.style.direction = "rtl"
    container.style.fontSize = "14px"
    container.style.lineHeight = "1.5"

    // Create header with compatible inline styles
    const header = document.createElement("div")
    header.style.marginBottom = "20px"
    header.style.display = "flex"
    header.style.alignItems = "center"
    header.style.gap = "12px"
    
    const logoDataUrl = brandLogoAbsoluteUrl()
    
    const logoImg = document.createElement("img")
    logoImg.src = logoDataUrl
    logoImg.alt = "Logo"
    logoImg.style.height = "48px"
    logoImg.style.width = "auto"
    header.appendChild(logoImg)
    
    const headerText = document.createElement("div")
    const titleDiv = document.createElement("div")
    titleDiv.textContent = title
    titleDiv.style.fontSize = "1.1em"
    titleDiv.style.fontWeight = "700"
    titleDiv.style.color = "#0f172a"
    
    const subtitleDiv = document.createElement("div")
    subtitleDiv.textContent = "منصة الضرائب - Dorra"
    subtitleDiv.style.color = "#0f172a"
    subtitleDiv.style.fontSize = "0.9em"
    subtitleDiv.style.opacity = "0.8"
    
    headerText.appendChild(titleDiv)
    headerText.appendChild(subtitleDiv)
    header.appendChild(headerText)
    
    container.appendChild(header)

    // Clone table and remove action column
    const clonedTable = table.cloneNode(true) as HTMLTableElement
    clonedTable.style.width = "100%"
    clonedTable.style.borderCollapse = "collapse"
    
    // Remove action column
    const headerRow = clonedTable.querySelector("thead tr")
    if (headerRow) {
      const lastHeader = headerRow.querySelector("th:last-child")
      if (lastHeader) lastHeader.remove()
    }
    
    clonedTable.querySelectorAll("tbody tr").forEach((row) => {
      const lastCell = row.querySelector("td:last-child")
      if (lastCell) lastCell.remove()
    })

    // Style table cells with compatible colors (no CSS functions)
    clonedTable.querySelectorAll("th, td").forEach((cell) => {
      const el = cell as HTMLElement
      el.style.border = "1px solid #e2e8f0"
      el.style.padding = "8px"
      el.style.textAlign = "right"
      el.style.fontSize = "12px"
      el.style.color = "#0f172a"
      el.style.backgroundColor = "#ffffff"
    })

    clonedTable.querySelectorAll("thead tr").forEach((th) => {
      const el = th as HTMLElement
      el.style.background = "#f1f5f9"
      el.style.backgroundColor = "#f1f5f9"
      el.style.color = "#0f172a"
    })

    clonedTable.querySelectorAll("thead th").forEach((th) => {
      const el = th as HTMLElement
      el.style.color = "#0f172a"
      el.style.fontWeight = "600"
    })

    clonedTable.querySelectorAll("tbody tr").forEach((row) => {
      const el = row as HTMLElement
      el.style.borderBottom = "1px solid #e2e8f0"
      el.style.backgroundColor = "#ffffff"
    })

    clonedTable.querySelectorAll("tbody td").forEach((td) => {
      const el = td as HTMLElement
      el.style.color = "#0f172a"
    })

    // Remove any badges and convert to plain text
    clonedTable.querySelectorAll("[class*='badge']").forEach((badge) => {
      const el = badge as HTMLElement
      el.style.display = "inline-block"
      el.style.padding = "4px 8px"
      el.style.borderRadius = "4px"
      el.style.fontSize = "11px"
      el.style.fontWeight = "600"
      // Remove any gradient or complex colors
      if (el.textContent?.includes("نشط") || el.textContent?.includes("مكتمل")) {
        el.style.backgroundColor = "#d1fae5"
        el.style.color = "#065f46"
      } else if (el.textContent?.includes("قيد") || el.textContent?.includes("مراجعة")) {
        el.style.backgroundColor = "#fef3c7"
        el.style.color = "#92400e"
      } else if (el.textContent?.includes("عالية") || el.textContent?.includes("خطر")) {
        el.style.backgroundColor = "#fee2e2"
        el.style.color = "#991b1b"
      } else {
        el.style.backgroundColor = "#f1f5f9"
        el.style.color = "#0f172a"
      }
    })

    container.appendChild(clonedTable)
    document.body.appendChild(container)

    // Wait for rendering
    await new Promise((resolve) => setTimeout(resolve, 200))

    // Generate canvas with options to avoid color parsing issues
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      allowTaint: true,
      ignoreElements: (element) => {
        // Ignore elements with problematic styles
        const style = window.getComputedStyle(element)
        const bgColor = style.backgroundColor
        // Skip if color contains lab() or other unsupported functions
        if (bgColor && (bgColor.includes("lab(") || bgColor.includes("oklab("))) {
          return true
        }
        return false
      },
    })

    // Create PDF
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    })

    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = pdf.internal.pageSize.getHeight()
    const imgWidth = canvas.width
    const imgHeight = canvas.height
    const ratio = imgWidth / imgHeight
    
    let finalWidth = pdfWidth - 40 // margins
    let finalHeight = finalWidth / ratio

    // If too tall, fit to height
    if (finalHeight > pdfHeight - 40) {
      finalHeight = pdfHeight - 40
      finalWidth = finalHeight * ratio
    }

    const xOffset = (pdfWidth - finalWidth) / 2
    const yOffset = 20

    pdf.addImage(canvas.toDataURL("image/png", 1.0), "PNG", xOffset, yOffset, finalWidth, finalHeight)
    pdf.save(`${tableId}.pdf`)

    // Cleanup
    container.remove()

    if ((window as any).showToast) {
      ;(window as any).showToast("تم تنزيل ملف PDF بنجاح", "success")
    }
  } catch (error: any) {
    console.error("PDF export error:", error)
    const errorMessage = error?.message || "حدث خطأ غير متوقع"
    if ((window as any).showToast) {
      ;(window as any).showToast(`خطأ في التصدير: ${errorMessage}`, "error")
    }
  }
}
