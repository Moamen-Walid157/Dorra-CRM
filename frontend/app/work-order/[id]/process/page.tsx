"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { workOrderApi, type WorkOrderProductionStep } from "@/lib/api"
import { ArrowRight, Check, Loader2, FileText, Sparkles, Lock, ChevronLeft } from "lucide-react"
import Link from "next/link"

export default function WorkOrderProcessPage() {
  const params = useParams()
  const id = typeof params.id === "string" ? parseInt(params.id, 10) : Number(params.id)
  const [steps, setSteps] = useState<WorkOrderProductionStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [completingId, setCompletingId] = useState<number | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const fetchSteps = useCallback(async () => {
    if (!id || Number.isNaN(id)) {
      setError("معرف أمر الشغل غير صالح")
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const res = await workOrderApi.getSteps(id)
    setLoading(false)
    if (res.success && res.data) {
      setSteps(res.data)
      const idx = res.data.findIndex((s) => s.status === "active")
      setActiveIndex(idx >= 0 ? idx : Math.max(0, res.data.length - 1))
    } else {
      setError(res.message || "فشل تحميل الخطوات")
    }
  }, [id])

  useEffect(() => {
    void fetchSteps()
  }, [fetchSteps])

  const handleCompleteStep = async (step: WorkOrderProductionStep) => {
    if (step.status !== "active") return
    setCompletingId(step.id)
    setError(null)
    const res = await workOrderApi.completeStep(id, step.id)
    setCompletingId(null)
    if (res.success && res.data) {
      setSteps(res.data)
      const nextIdx = res.data.findIndex((s) => s.status === "active")
      setActiveIndex(nextIdx >= 0 ? nextIdx : res.data.length - 1)
    } else {
      setError(res.message || "فشل إتمام الخطوة")
    }
  }

  const completedCount = steps.filter((s) => s.status === "completed").length
  const totalSteps = steps.length
  const allDone = totalSteps > 0 && completedCount === totalSteps
  const progressPercent = totalSteps > 0 ? (completedCount / totalSteps) * 100 : 0

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-white/80 border border-slate-200/80 shadow-lg flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
            <div className="absolute -inset-1 rounded-2xl bg-blue-400/20 blur-xl -z-10" />
          </div>
          <p className="text-slate-600 font-medium">جاري تحميل خطوات الإنتاج...</p>
          <div className="h-1 w-32 rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full w-1/3 rounded-full bg-blue-500 animate-pulse" style={{ animationDuration: "1.5s" }} />
          </div>
        </div>
      </div>
    )
  }

  if (error && steps.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-red-50/20 to-slate-100 flex items-center justify-center p-4">
        <Card className="max-w-md w-full shadow-xl border-red-200/60">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <Lock className="h-5 w-5" />
              </div>
              <p className="font-medium">{error}</p>
            </div>
            <Button variant="outline" className="w-full gap-2" asChild>
              <Link href="/work-order">
                <ArrowRight className="h-4 w-4" />
                العودة لقائمة أوامر الشغل
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/20 to-slate-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/work-order">
              <Button variant="outline" size="sm" className="gap-2 rounded-xl border-slate-200 bg-white/80 shadow-sm hover:bg-white">
                <ChevronLeft className="h-4 w-4" />
                العودة
              </Button>
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-center">
                <FileText className="h-6 w-6 text-slate-600" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-slate-900">تشغيل عملية أمر الشغل</h1>
                <p className="text-slate-500 text-sm">رقم #{id}</p>
              </div>
            </div>
          </div>
          {totalSteps > 0 && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/80 border border-slate-200/80 shadow-sm">
              <span className="text-sm font-medium text-slate-600">التقدم</span>
              <span className="text-lg font-bold text-blue-600">
                {completedCount}/{totalSteps}
              </span>
              <div className="w-24 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-blue-500 to-blue-400 transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 flex items-center gap-3 text-red-700 text-sm animate-fade-in">
            <Lock className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Step pipeline */}
        <Card className="overflow-hidden border-slate-200/80 shadow-lg bg-white/90 backdrop-blur-sm">
          <CardHeader className="border-b border-slate-100 bg-slate-50/50 pb-4">
            <h2 className="text-base font-semibold text-slate-800">خطوات الإنتاج</h2>
            <p className="text-sm text-slate-500 mt-0.5">بالترتيب — لا يمكن تخطي أو الرجوع لتعديل خطوة مكتملة</p>
          </CardHeader>
          <CardContent className="pt-6 pb-8">
            <div className="flex flex-wrap items-stretch justify-center gap-0 md:gap-2">
              {steps.map((step, index) => {
                const isCompleted = step.status === "completed"
                const isActive = step.status === "active"
                const isPending = step.status === "pending"
                const isCompleting = completingId === step.id

                return (
                  <React.Fragment key={step.id}>
                    {/* Connector line (between steps) */}
                    {index > 0 && (
                      <div className="hidden md:flex flex-1 min-w-[20px] max-w-[40px] h-32 md:h-36 flex-shrink-0 items-center justify-center">
                        <span
                          className={`w-full h-1 rounded-full transition-colors duration-300 ${
                            steps[index - 1]?.status === "completed" ? "bg-emerald-400" : "bg-slate-200"
                          }`}
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => isActive && !isCompleting && handleCompleteStep(step)}
                      className={`
                        group relative w-32 h-32 md:w-36 md:h-36 rounded-2xl border-2 flex flex-col items-center justify-center gap-2
                        transition-all duration-300 shrink-0
                        ${isPending ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed shadow" : ""}
                        ${isActive ? "bg-gradient-to-br from-blue-50 to-blue-100/80 border-blue-400 text-blue-900 shadow-lg shadow-blue-200/40 hover:shadow-xl hover:shadow-blue-200/50 hover:scale-[1.02] cursor-pointer ring-2 ring-blue-200/50 ring-offset-2" : ""}
                        ${isCompleted ? "bg-gradient-to-br from-emerald-50 to-emerald-100/80 border-emerald-400 text-emerald-800 cursor-default shadow-md" : ""}
                      `}
                    >
                      {/* Step number badge */}
                      <span
                        className={`
                          absolute top-2 left-2 w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold
                          ${isPending ? "bg-slate-200 text-slate-500" : ""}
                          ${isActive ? "bg-blue-500 text-white" : ""}
                          ${isCompleted ? "bg-emerald-500 text-white" : ""}
                        `}
                      >
                        {index + 1}
                      </span>

                      <span className="text-sm font-semibold text-center px-2 leading-tight mt-2">
                        {step.step_name}
                      </span>

                      {isCompleted && (
                        <span className="rounded-full bg-emerald-500 text-white p-1.5 shadow-md animate-fade-in">
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </span>
                      )}
                      {isActive && isCompleting && (
                        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                      )}
                      {isActive && !isCompleting && (
                        <span className="text-[10px] font-medium text-blue-600 bg-blue-100/80 px-2 py-0.5 rounded-full">
                          اضغط للإتمام
                        </span>
                      )}
                    </button>
                  </React.Fragment>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Current step / completion state */}
        {steps.length > 0 && (
          <Card
            className={`overflow-hidden border shadow-lg transition-all duration-300 ${
              allDone
                ? "border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-white"
                : "border-blue-200/60 bg-white/95 backdrop-blur-sm"
            }`}
          >
            <CardContent className="pt-6 pb-6">
              {allDone ? (
                <div className="flex flex-col md:flex-row items-center gap-4 text-center md:text-right">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center shrink-0">
                    <Sparkles className="h-8 w-8 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-emerald-900">تم إكمال جميع خطوات الإنتاج</h2>
                    <p className="text-emerald-700/90 text-sm mt-0.5">
                      أمر الشغل #{id} جاهز — تم تنفيذ {totalSteps} خطوة بنجاح.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                    <FileText className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium text-slate-500">الخطوة الحالية</h2>
                    <p className="text-lg font-semibold text-slate-800">
                      {steps[activeIndex]?.step_name ?? "—"}
                    </p>
                    {steps[activeIndex]?.status === "active" && (
                      <Button
                        size="sm"
                        className="mt-3 gap-2 rounded-lg bg-blue-600 hover:bg-blue-700"
                        onClick={() => steps[activeIndex] && handleCompleteStep(steps[activeIndex])}
                        disabled={!!completingId}
                      >
                        {completingId === steps[activeIndex]?.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        إتمام هذه الخطوة
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
