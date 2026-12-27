"use client"

import { useEffect, useState } from "react"
import {
  dismissWorkOrderSaveJob,
  getWorkOrderSaveJobs,
  subscribeWorkOrderSaveJobs,
  type WorkOrderSaveJob,
} from "@/lib/work-order-save-queue"

export function WorkOrderSaveDock() {
  const [jobs, setJobs] = useState<WorkOrderSaveJob[]>([])

  useEffect(() => {
    setJobs(getWorkOrderSaveJobs())
    return subscribeWorkOrderSaveJobs(() => setJobs(getWorkOrderSaveJobs()))
  }, [])

  useEffect(() => {
    const done = jobs.filter((job) => job.status !== "running" && !job.retry)
    if (done.length === 0) return
    const timers = done.map((job) =>
      window.setTimeout(() => dismissWorkOrderSaveJob(job.id), job.status === "fail" ? 12000 : 7000)
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [jobs])

  if (jobs.length === 0) return null

  return (
    <div className="fixed bottom-24 left-4 z-[80] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2" dir="rtl">
      {jobs.map((job) => (
        <div
          key={job.id}
          data-testid="work-order-save-dock"
          className="rounded-2xl border border-emerald-100 bg-white/95 p-3 shadow-[0_12px_30px_rgba(15,23,42,0.14)] backdrop-blur"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">{job.title}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                {job.invoiceNumber ? `فاتورة ${job.invoiceNumber} — ` : ""}
                {job.label}
              </p>
            </div>
            <button
              type="button"
              className="text-xs text-slate-400 hover:text-slate-700"
              onClick={() => dismissWorkOrderSaveJob(job.id)}
            >
              إخفاء
            </button>
          </div>
          {job.retry && (
            <button
              type="button"
              className="mt-2 rounded-md bg-[#4e2775] px-3 py-1.5 text-xs font-semibold text-white"
              onClick={job.retry}
            >
              إعادة محاولة حفظ أمر الشغل
            </button>
          )}
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-50">
            <div
              className={`h-full rounded-full ${job.status === "fail" ? "bg-amber-500" : "bg-emerald-600"}`}
              style={{ width: `${Math.max(4, Math.min(100, job.percent))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
