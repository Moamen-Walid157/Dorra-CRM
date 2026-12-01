"use client"

import { useCallback, useEffect, useState } from "react"
import {
  machineApi,
  workOrderItemApi,
  type MachineQueueData,
  type ProcessStep,
  type WorkOrderItem,
  type WorkOrderItemProcessStep,
  isLegacyWorkOrderProcessStep,
  workOrderProcessStepLabel,
  workOrderProcessStepUiStatus,
} from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CheckCircle2, CircleDot, Lock, Loader2 } from "lucide-react"
import { format, parseISO, isValid } from "date-fns"
import { arEG } from "date-fns/locale"

function formatArDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  try {
    const d = parseISO(iso)
    if (!isValid(d)) return iso
    return format(d, "d MMM yyyy — HH:mm", { locale: arEG })
  } catch {
    return iso
  }
}

function deliveryCountdown(deliveryDate: string | null | undefined): string {
  if (!deliveryDate) return "—"
  const d = new Date(deliveryDate)
  if (Number.isNaN(d.getTime())) return deliveryDate
  const now = new Date()
  const days = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (days < 0) return `متأخر ${Math.abs(days)} يوم`
  if (days === 0) return "التسليم اليوم"
  return `${days} يوم حتى التسليم`
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-slate-200 text-slate-800",
  in_progress: "bg-amber-100 text-amber-900 border border-amber-300",
  completed: "bg-emerald-100 text-emerald-900 border border-emerald-300",
}

const STATUS_LABEL: Record<string, string> = {
  pending: "في الانتظار",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
}

export function MachineOperatorScreen({ code }: { code: string }) {
  const [data, setData] = useState<MachineQueueData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmStep, setConfirmStep] = useState<{
    item: WorkOrderItem
    step: WorkOrderItemProcessStep | ProcessStep
  } | null>(null)
  const [completing, setCompleting] = useState(false)
  const [completedOpen, setCompletedOpen] = useState(false)

  const load = useCallback(async () => {
    const res = await machineApi.getQueue(code)
    if (!res.success || !res.data) {
      setError(res.message || "فشل التحميل")
      setData(null)
      setLoading(false)
      return
    }
    setError(null)
    setData(res.data as MachineQueueData)
    setLoading(false)
  }, [code])

  useEffect(() => {
    setLoading(true)
    void load()
    const t = setInterval(() => void load(), 30_000)
    return () => clearInterval(t)
  }, [load])

  const onConfirmComplete = async () => {
    if (!confirmStep) return
    setCompleting(true)
    const res = await workOrderItemApi.completeStep(confirmStep.item.id, confirmStep.step.id)
    setCompleting(false)
    setConfirmStep(null)
    if (res.success) {
      ;(window as unknown as { showToast?: (m: string, t: string) => void }).showToast?.("تم إكمال الخطوة", "success")
      void load()
    } else {
      ;(window as unknown as { showToast?: (m: string, t: string) => void }).showToast?.(
        res.message || "فشل إكمال الخطوة",
        "error"
      )
    }
  }

  if (loading && !data) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center" dir="rtl">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6 text-center text-red-600" dir="rtl">
        {error}
      </div>
    )
  }

  const machine = data?.machine
  const queue = data?.active_items ?? []
  const completedToday = data?.completed_today ?? []

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-4 md:p-8" dir="rtl">
      <div className="max-w-5xl mx-auto space-y-6">
        {machine && (
          <div className="flex flex-wrap items-center gap-4">
            <span
              className="inline-flex h-14 min-w-[3.5rem] items-center justify-center rounded-2xl text-lg font-black text-white shadow-lg px-4"
              style={{ backgroundColor: machine.color || "#6366f1" }}
            >
              {machine.code.toUpperCase()}
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{machine.name}</h1>
              <p className="text-sm text-slate-600">
                {machine.description?.trim() || "—"} · تحديث تلقائي كل 30 ثانية
              </p>
            </div>
          </div>
        )}

        {queue.length === 0 ? (
          <Card className="border-dashed border-2 bg-white/80">
            <CardContent className="py-16 text-center space-y-2">
              <p className="text-lg font-semibold text-slate-700">لا توجد أوامر في قائمة الانتظار</p>
              <p className="text-sm text-slate-500">عند حجز عناصر جديدة لأوامر الشغل ستظهر هنا تلقائياً.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {queue.map((item) => (
              <Card key={item.id} className="overflow-hidden border-slate-200 shadow-md bg-white">
                <CardHeader className="pb-2 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="text-lg font-black px-4 py-2 rounded-xl text-white"
                      style={{ backgroundColor: machine?.color || "#6366f1" }}
                    >
                      {item.work_order?.invoice_number ?? "—"}
                    </span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full ${STATUS_BADGE[item.item_status] ?? ""}`}
                    >
                      {STATUS_LABEL[item.item_status] ?? item.item_status}
                    </span>
                  </div>
                  <CardTitle className="text-right text-base font-bold text-slate-800">
                    {item.item_name}{" "}
                    <span className="text-slate-500 font-normal">× {item.quantity}</span>
                  </CardTitle>
                  <div className="flex flex-wrap gap-3 text-sm text-slate-600">
                    <span>
                      الخانة:{" "}
                      <strong className="text-slate-900">{item.machine_slot_label ?? "—"}</strong>
                    </span>
                    <span>{deliveryCountdown(item.work_order?.delivery_date)}</span>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-xs text-slate-500 mb-2 font-medium">خطوات المعالجة</p>
                  <div className="flex flex-row-reverse flex-wrap items-stretch gap-2">
                    {(item.process_steps || []).map((step, idx, arr) => {
                      const ui = workOrderProcessStepUiStatus(step)
                      const completedAt =
                        ui === "completed" && isLegacyWorkOrderProcessStep(step)
                          ? step.completed_at
                          : null
                      return (
                      <div key={step.id} className="flex items-center gap-1">
                        <div className="flex flex-col items-center gap-1 min-w-[4.5rem]">
                          {ui === "completed" && (
                            <div className="flex flex-col items-center text-emerald-600">
                              <CheckCircle2 className="h-8 w-8" />
                              <span className="text-[10px] text-center text-slate-500 max-w-[5rem] leading-tight">
                                {formatArDate(completedAt)}
                              </span>
                            </div>
                          )}
                          {ui === "pending" && (
                            <div className="flex flex-col items-center text-slate-400">
                              <Lock className="h-7 w-7" />
                            </div>
                          )}
                          {ui === "available" && (
                            <button
                              type="button"
                              onClick={() => setConfirmStep({ item, step })}
                              className="relative flex flex-col items-center gap-1 rounded-xl border-2 border-amber-400 bg-amber-50 px-2 py-2 text-amber-900 shadow-sm ring-2 ring-amber-300/60 animate-pulse hover:bg-amber-100 transition-colors"
                            >
                              <CircleDot className="h-7 w-7 text-amber-600" />
                              <span className="text-[11px] font-bold">إكمال</span>
                            </button>
                          )}
                          <span className="text-[11px] text-center text-slate-700 font-medium max-w-[5.5rem] leading-snug">
                            {workOrderProcessStepLabel(step)}
                          </span>
                        </div>
                        {idx < arr.length - 1 && (
                          <div className="hidden sm:block w-6 h-0.5 bg-slate-200 self-center mb-8" />
                        )}
                      </div>
                    )})}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Card className="bg-white border-slate-200">
          <button
            type="button"
            onClick={() => setCompletedOpen((o) => !o)}
            className="w-full text-right px-4 py-3 font-semibold text-slate-800 flex justify-between items-center"
          >
            مكتمل اليوم ({completedToday.length})
            <span className="text-slate-400 text-sm">{completedOpen ? "▼" : "◀"}</span>
          </button>
          {completedOpen && completedToday.length > 0 && (
            <CardContent className="pt-0 space-y-2 border-t border-slate-100">
              {completedToday.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap justify-between gap-2 text-sm py-2 border-b border-slate-50 last:border-0"
                >
                  <span className="font-medium">{item.work_order?.invoice_number} — {item.item_name}</span>
                  <span className="text-slate-500">{formatArDate(item.updated_at)}</span>
                </div>
              ))}
            </CardContent>
          )}
          {completedOpen && completedToday.length === 0 && (
            <CardContent className="text-sm text-slate-500 pb-4">لا توجد عناصر مكتملة اليوم.</CardContent>
          )}
        </Card>
      </div>

      <Dialog open={!!confirmStep} onOpenChange={(o) => !o && !completing && setConfirmStep(null)}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تأكيد إكمال الخطوة</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 text-right">
            هل أكملت خطوة «
            {confirmStep ? workOrderProcessStepLabel(confirmStep.step) : ''}» لعنصر «
            {confirmStep?.item.item_name}»؟
          </p>
          <DialogFooter className="gap-2 sm:justify-start flex-row-reverse">
            <Button type="button" variant="outline" onClick={() => setConfirmStep(null)} disabled={completing}>
              إلغاء
            </Button>
            <Button type="button" onClick={() => void onConfirmComplete()} disabled={completing}>
              {completing ? <Loader2 className="h-4 w-4 animate-spin" /> : "تأكيد الإكمال"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
