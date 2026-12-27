import {
  machineApi,
  workOrderApi,
  type CreateWorkOrderData,
  type MachinePrintJobResult,
  type WorkOrder,
} from "@/lib/api"
import { printExecutionBarcodes, printItemBarcodes, type ItemBarcodePrintData } from "@/lib/work-order-item-barcodes"
import { printWorkOrderReceiptWithCashier } from "@/lib/work-order-print"
import { updateWorkOrderSaveJob } from "@/lib/work-order-save-queue"
import type { PendingDfePrintJob } from "@/components/dashboard/work-order-view2"

export const WORK_ORDER_HISTORY_PATH = "/operations/work-orders/invoice-history"

export type WorkOrderSaveSnapshot = {
  payload: CreateWorkOrderData
  pdfFile: File | null
  localPdfToken: string
  jobs: PendingDfePrintJob[]
  asDraft: boolean
  pendingReview?: boolean
  onCreated?: () => void
}

function successMessage(snapshot: WorkOrderSaveSnapshot, invoiceNumber?: string, createdStatus?: string): string {
  if (snapshot.pendingReview || createdStatus === "pending") {
    return invoiceNumber
      ? `تم حفظ الفاتورة ${invoiceNumber} — في انتظار اعتماد المحاسب`
      : "تم حفظ الفاتورة — في انتظار اعتماد المحاسب"
  }
  if (snapshot.asDraft || createdStatus === "draft") {
    return invoiceNumber ? `تم حفظ مسودة أمر الشغل ${invoiceNumber}` : "تم حفظ مسودة أمر الشغل"
  }
  return invoiceNumber ? `تم حفظ الفاتورة ${invoiceNumber} بنجاح` : "تم حفظ الفاتورة بنجاح"
}

function toast(message: string, type: string) {
  if (typeof window === "undefined") return
  const w = window as Window & { showToast?: (m: string, t: string) => void }
  w.showToast?.(message, type)
}

function colorFactor(colors: string | undefined): number {
  const c = String(colors || "1").toLowerCase()
  if (c === "black" || c === "inkjet" || c === "اسود" || c === "أسود") return 1
  const n = Number(c)
  return Number.isFinite(n) && n > 0 ? Math.min(7, Math.floor(n)) : 1
}

async function waitForPrintCopy(
  printRes: { success: boolean; message?: string; data?: MachinePrintJobResult },
  onTick: (label: string) => void
): Promise<{ success: boolean; message?: string }> {
  const printJobId = printRes.data?.print_job_id
  const status = printRes.data?.status
  if (!printRes.success || !printJobId || (status && status !== "queued")) {
    return printRes
  }

  const deadline = Date.now() + 15 * 60 * 1000
  while (Date.now() < deadline) {
    onTick("جاري نسخ الملف إلى الماكينة")
    await new Promise((resolve) => window.setTimeout(resolve, 700))
    const row = await machineApi.getPrintJob(printJobId)
    const next = row.data?.status
    if (!next || next === "queued") continue
    if (next === "failed") {
      return { success: false, message: row.data?.failure_message || "فشل نسخ الملف إلى الماكينة" }
    }
    return { success: true, message: "تم إرسال الملف إلى الماكينة" }
  }

  return { success: false, message: "انتهت مهلة نسخ الملف إلى الماكينة" }
}

async function submitJobs(
  jobs: PendingDfePrintJob[],
  workOrderId: number,
  onProgress: (percent: number, label: string) => void
): Promise<string[]> {
  const failures: string[] = []
  for (let index = 0; index < jobs.length; index++) {
    const job = jobs[index]!
    const jobName = job.file.name.replace(/\.pdf$/i, "")
    const pages = job.pages != null && job.pages > 0 ? job.pages : undefined
    const factor = colorFactor(job.colors)
    const printPayload = {
      job_name: jobName,
      copies: Math.max(1, job.copies),
      faces: job.faces,
      colors: job.colors || "1",
      submit_mode: job.submitMode || "queue",
      pages,
      estimated_impressions: pages ? factor * pages * Math.max(1, job.copies) : undefined,
    }
    onProgress(Math.round((index / jobs.length) * 100), `جاري تجهيز ${job.file.name} للماكينة`)
    try {
      let printRes =
        index === 0
          ? await machineApi.submitStoredPrintJob(job.machineId, {
              work_order_id: workOrderId,
              ...printPayload,
            })
          : null
      const storedMissing = (printRes?.message || "").includes("غير محفوظ")
      if ((!printRes || storedMissing) && job.stagingToken) {
        printRes = await machineApi.submitStagedPrintJob(job.machineId, {
          staging_token: job.stagingToken,
          work_order_id: workOrderId,
          ...printPayload,
        })
      } else if (!printRes || storedMissing) {
        const formData = new FormData()
        formData.append("pdf", job.file, job.file.name)
        formData.append("job_name", jobName)
        formData.append("copies", String(Math.max(1, job.copies)))
        formData.append("faces", job.faces)
        formData.append("colors", job.colors || "1")
        formData.append("submit_mode", job.submitMode || "queue")
        formData.append("work_order_id", String(workOrderId))
        if (pages) {
          formData.append("pages", String(pages))
          formData.append("estimated_impressions", String(factor * pages * Math.max(1, job.copies)))
        }
        printRes = await machineApi.submitPrintJob(job.machineId, formData, (uploadPct) => {
          onProgress(
            Math.round(((index + uploadPct / 100) / jobs.length) * 100),
            `جاري رفع ${job.file.name} (${uploadPct}%)`
          )
        })
      }
      const settled = printRes ? await waitForPrintCopy(printRes, (label) => onProgress(Math.round(((index + 0.7) / jobs.length) * 100), label)) : null
      if (!settled?.success) {
        failures.push(`${job.file.name}: ${settled?.message || printRes?.message || "فشل الإرسال"}`)
      }
    } catch {
      failures.push(`${job.file.name}: تعذر الاتصال بخادم الطباعة`)
    }
  }
  return failures
}

export async function runWorkOrderSave(jobId: string, snapshot: WorkOrderSaveSnapshot): Promise<void> {
  const update = (label: string, percent: number, extra?: { invoiceNumber?: string; status?: "running" | "done" | "fail" }) => {
    updateWorkOrderSaveJob(jobId, { label, percent, ...extra })
  }

  update(snapshot.localPdfToken ? "جاري حفظ أمر الشغل ونقل الملف" : snapshot.pdfFile ? "جاري رفع الملف" : "جاري حفظ أمر الشغل", 12)

  let res: Awaited<ReturnType<typeof workOrderApi.create>>
  try {
    res = snapshot.localPdfToken
      ? await workOrderApi.create({ ...snapshot.payload, local_pdf_token: snapshot.localPdfToken })
      : snapshot.pdfFile
        ? await workOrderApi.createWithPdf(
            (() => {
              const formData = new FormData()
              formData.append("data", JSON.stringify(snapshot.payload))
              formData.append("pdf_file", snapshot.pdfFile, snapshot.pdfFile.name)
              return formData
            })(),
            (uploadPct) => {
              update(uploadPct >= 100 ? "جاري معالجة الحفظ على السيرفر" : `جاري رفع الملف (${uploadPct}%)`, 12 + Math.round(uploadPct * 0.28))
            }
          )
        : await workOrderApi.create(snapshot.payload)
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل حفظ الفاتورة"
    update(message, 100, { status: "fail" })
    toast(message, "error")
    return
  }

  if (!res.success || !res.data) {
    const message = res.message || "فشل حفظ الفاتورة"
    if (res.error_code === "insufficient_stock") {
      updateWorkOrderSaveJob(jobId, {
        label: message,
        percent: 100,
        status: "fail",
        retry: () => {
          updateWorkOrderSaveJob(jobId, { status: "running", retry: undefined })
          void runWorkOrderSave(jobId, snapshot)
        },
      })
      toast(message, "warning")
      return
    }
    update(message, 100, { status: "fail" })
    toast(message, "error")
    return
  }

  const created = res.data
  const createdId = created.id
  const invoiceNumber = created.invoice_number
  const createdStatus = created.status
  update("تم حفظ أمر الشغل", 40, { invoiceNumber })
  toast(successMessage(snapshot, invoiceNumber, createdStatus), "success")
  snapshot.onCreated?.()

  const completedSave = !snapshot.asDraft && !snapshot.pendingReview && createdStatus !== "draft" && createdStatus !== "pending"

  if (completedSave) {
    let execData: WorkOrder = created
    const alreadyStarted =
      (execData.execution_status ?? "not_started") !== "not_started" || Boolean(execData.execution_barcode_start)
    if (!alreadyStarted) {
      update("جاري بدء التنفيذ", 48, { invoiceNumber })
      try {
        const execRes = await workOrderApi.startExecution(createdId)
        if (execRes.success && execRes.data) execData = execRes.data
        else if ((execRes.message || "").includes("تم بدء التنفيذ بالفعل")) {
          const refreshed = await workOrderApi.get(createdId)
          if (refreshed.data) execData = refreshed.data
        }
      } catch {
        // Execution can be started later from the work-order screen.
      }
    }

    update("جاري طباعة إيصال العميل", 58, { invoiceNumber })
    const receiptPromise = (async () => {
      try {
        const fetched =
          Array.isArray(created.sections) && created.sections.length > 0
            ? created
            : ((await workOrderApi.get(createdId)).data ?? created)
        await Promise.race([
          printWorkOrderReceiptWithCashier(fetched),
          new Promise<never>((_, reject) => {
            window.setTimeout(() => reject(new Error("receipt-print-timeout")), 15000)
          }),
        ])
      } catch {
        toast("تم الحفظ — تعذر طباعة إيصال العميل", "warning")
      }
    })()

    const printPromise = (async () => {
      if (snapshot.jobs.length === 0) return
      update("جاري نسخ الملف للماكينة", 62, { invoiceNumber })
      const failures = await submitJobs(snapshot.jobs, createdId, (pct, label) => {
        update(label, 62 + Math.round(pct * 0.28), { invoiceNumber })
      })
      if (failures.length === 0) {
        toast(`تم إرسال ${snapshot.jobs.length} ملف تلقائياً إلى طابور الطابعة`, "success")
      } else {
        toast(`حفظ أمر الشغل تم — إرسال الطابعة: ${failures.join(" | ")}`, "warning")
      }
    })()

    await Promise.all([receiptPromise, printPromise])

    update("جاري طباعة باركود التنفيذ", 92, { invoiceNumber })
    try {
      if (execData.execution_barcode_start && execData.execution_barcode_done) {
        await printExecutionBarcodes(
          {
            invoice_number: execData.invoice_number,
            barcode_start: execData.execution_barcode_start,
            barcode_done: execData.execution_barcode_done,
          },
          { allowBrowserFallback: false }
        )
      } else if (execData.item_barcodes && execData.item_barcodes.length > 0) {
        const firstStepBars = execData.item_barcodes.filter((b) => !b.item_status || b.item_status === "pending")
        if (firstStepBars.length > 0) {
          await printItemBarcodes(firstStepBars, { allowBrowserFallback: false })
        }
      }
    } catch {
      toast("تم حفظ الفاتورة — تعذر طباعة باركود التنفيذ", "warning")
    }

    update("اكتمل الحفظ", 100, { invoiceNumber, status: "done" })
    return
  }

  if (snapshot.jobs.length > 0 && createdId) {
    update("جاري نسخ الملف للماكينة", 70, { invoiceNumber })
    const failures = await submitJobs(snapshot.jobs, createdId, (pct, label) => {
      update(label, 70 + Math.round(pct * 0.25), { invoiceNumber })
    })
    if (failures.length > 0) {
      toast(`حفظ أمر الشغل تم — إرسال الطابعة: ${failures.join(" | ")}`, "warning")
    }
  }

  update(snapshot.pendingReview || createdStatus === "pending" ? "تم الحفظ — في انتظار اعتماد المحاسب" : "اكتمل الحفظ", 100, {
    invoiceNumber,
    status: "done",
  })
}
