import { API_BASE_URL } from '@/lib/api'

type PdfjsLib = {
  getDocument: (src: { data: ArrayBuffer }) => { promise: Promise<PdfDocument> }
  GlobalWorkerOptions: { workerSrc: string }
}

type PdfDocument = {
  getPage: (n: number) => Promise<PdfPage>
  destroy: () => Promise<void> | void
}

type PdfPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number }
  render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => {
    promise: Promise<void>
  }
}

const previewCache = new Map<number, string | null>()
const inflight = new Map<number, Promise<string | null>>()
let pdfjsPromise: Promise<PdfjsLib> | null = null
const MAX_PREVIEW_JOBS = 2
let activePreviewJobs = 0
const previewQueue: Array<() => void> = []

function enqueuePreview<T>(job: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      activePreviewJobs += 1
      job()
        .then(resolve, reject)
        .finally(() => {
          activePreviewJobs -= 1
          const next = previewQueue.shift()
          if (next) next()
        })
    }
    if (activePreviewJobs < MAX_PREVIEW_JOBS) run()
    else previewQueue.push(run)
  })
}

async function loadPdfjs(): Promise<PdfjsLib> {
  if (!pdfjsPromise) {
    // @ts-expect-error pdf.js public asset path
    pdfjsPromise = import(/* webpackIgnore: true */ '/pdfjs/pdf.mjs')
      .then((mod: { default?: PdfjsLib } & PdfjsLib) => {
        const lib = typeof mod.getDocument === 'function' ? mod : (mod.default as PdfjsLib)
        lib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs'
        return lib
      })
      .catch((err: unknown) => {
        pdfjsPromise = null
        throw err
      })
  }
  return pdfjsPromise
}

export async function loadWorkOrderPreview(orderId: number): Promise<string | null> {
  if (previewCache.has(orderId)) {
    return previewCache.get(orderId) ?? null
  }
  const pending = inflight.get(orderId)
  if (pending) return pending

  const job = enqueuePreview(() => renderWorkOrderPreview(orderId)).finally(() => {
    inflight.delete(orderId)
  })
  inflight.set(orderId, job)
  return job
}

async function renderWorkOrderPreview(orderId: number): Promise<string | null> {
  try {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null
    const response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/work-orders/${orderId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}`, Accept: 'application/pdf' } : { Accept: 'application/pdf' },
    })
    if (!response.ok) {
      previewCache.set(orderId, null)
      return null
    }

    const length = Number(response.headers.get('content-length') || 0)
    if (length > 8 * 1024 * 1024) {
      previewCache.set(orderId, null)
      try {
        await response.body?.cancel()
      } catch {
        // The icon stays in place when the file is too large for a thumbnail.
      }
      return null
    }

    const data = await response.arrayBuffer()
    const pdfjs = await loadPdfjs()
    const pdf = await pdfjs.getDocument({ data }).promise
    try {
      const page = await pdf.getPage(1)
      const base = page.getViewport({ scale: 1 })
      const scale = Math.min(160 / base.width, 220 / base.height)
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(viewport.width))
      canvas.height = Math.max(1, Math.round(viewport.height))
      const context = canvas.getContext('2d')
      if (!context) {
        previewCache.set(orderId, null)
        return null
      }
      await page.render({ canvasContext: context, viewport }).promise
      const url = canvas.toDataURL('image/jpeg', 0.72)
      previewCache.set(orderId, url)
      return url
    } finally {
      await pdf.destroy()
    }
  } catch {
    previewCache.set(orderId, null)
    return null
  }
}
