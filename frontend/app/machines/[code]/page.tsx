'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useMachineBarcodeScan } from '@/hooks/use-machine-barcode-scan'
import { MachineScanResultBanner } from '@/components/dashboard/machine-screens/MachineScanResultBanner'
import { MachineDeliveryHandoffOverlay } from '@/components/dashboard/machine-screens/MachineDeliveryHandoffOverlay'
import { useParams } from 'next/navigation'
import { CheckCircle2, Clock, Lock, AlertCircle, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import {
  machineApi,
  workOrderItemApi,
  type MachineQueueData,
  type WorkOrderItem,
  isLegacyWorkOrderProcessStep,
  workOrderProcessStepLabel,
  workOrderProcessStepUiStatus,
} from '@/lib/api'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatTime(date: Date): string {
  return date.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function formatDate(isoString: string | null | undefined): string {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatCompletedAt(isoString: string | null | undefined): string {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
}

function deliveryLabel(deliveryDate: string | undefined | null): string {
  if (!deliveryDate) return '—'
  const d = new Date(deliveryDate)
  const now = new Date()
  const diffMs = d.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return `متأخر ${Math.abs(diffDays)} يوم`
  if (diffDays === 0) return 'اليوم'
  if (diffDays === 1) return 'غداً'
  return `بعد ${diffDays} يوم`
}

function statusBadgeClass(status: WorkOrderItem['item_status']): string {
  switch (status) {
    case 'completed':  return 'bg-green-100 text-green-700 border border-green-200'
    case 'in_progress': return 'bg-amber-100 text-amber-700 border border-amber-200'
    default:           return 'bg-gray-100 text-gray-600 border border-gray-200'
  }
}

function statusLabel(status: WorkOrderItem['item_status']): string {
  switch (status) {
    case 'completed':  return 'مكتمل'
    case 'in_progress': return 'قيد التنفيذ'
    default:           return 'منتظر'
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Process Step Stepper
// ─────────────────────────────────────────────────────────────────────────────

interface StepStepperProps {
  steps: WorkOrderItem['process_steps']
  onComplete: (stepId: string) => void
  completing: string | null
}

function ProcessStepper({ steps, onComplete, completing }: StepStepperProps) {
  return (
    <div className="flex flex-wrap items-start gap-2 mt-3">
      {steps.map((step, idx) => {
        const ui = workOrderProcessStepUiStatus(step)
        const isAvailable = ui === 'available'
        const isCompleted = ui === 'completed'
        const isPending   = ui === 'pending'
        const isLoading   = completing === step.id
        const completedAt =
          isCompleted && isLegacyWorkOrderProcessStep(step) ? step.completed_at : null

        return (
          <div key={step.id} className="flex items-center gap-1.5">
            {idx > 0 && <span className="text-muted-foreground text-xs">←</span>}
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                {/* Step icon */}
                {isCompleted && (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-500 text-white shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                )}
                {isAvailable && (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white shrink-0 animate-pulse">
                    <span className="w-2.5 h-2.5 rounded-full bg-white" />
                  </span>
                )}
                {isPending && (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 text-gray-400 shrink-0">
                    <Lock className="w-3 h-3" />
                  </span>
                )}
                <span
                  className={`text-xs font-medium ${
                    isCompleted ? 'text-green-700' : isAvailable ? 'text-amber-700' : 'text-gray-400'
                  }`}
                >
                  {workOrderProcessStepLabel(step)}
                </span>
              </div>

              {completedAt ? (
                <span className="text-[10px] text-green-600 leading-none">
                  ✓ {formatCompletedAt(completedAt)}
                </span>
              ) : null}

              {isAvailable && (
                <button
                  onClick={() => onComplete(step.id)}
                  disabled={isLoading}
                  className="mt-0.5 h-6 px-2.5 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition-colors disabled:opacity-60"
                >
                  {isLoading ? '...' : 'إكمال'}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Confirmation Dialog
// ─────────────────────────────────────────────────────────────────────────────

interface ConfirmDialogProps {
  stepName: string
  itemName: string
  onConfirm: () => void
  onCancel: () => void
  loading: boolean
}

function ConfirmDialog({ stepName, itemName, onConfirm, onCancel, loading }: ConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-full bg-amber-100">
            <AlertCircle className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h3 className="font-bold text-foreground text-base">تأكيد إتمام الخطوة</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{itemName}</p>
          </div>
        </div>
        <p className="text-sm text-foreground">
          هل تريد تأكيد إتمام خطوة{' '}
          <span className="font-bold text-amber-700">&ldquo;{stepName}&rdquo;</span>؟
        </p>
        <div className="flex gap-2 pt-1">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 h-9 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 h-9 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                تأكيد الإتمام
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Work Order Item Card
// ─────────────────────────────────────────────────────────────────────────────

interface ItemCardProps {
  item: WorkOrderItem
  machineColor: string
  onStepClick: (itemId: number, stepId: string, stepName: string, itemName: string) => void
  completingStep: string | null
}

function ItemCard({ item, machineColor, onStepClick, completingStep }: ItemCardProps) {
  const stepCompletingId = completingStep

  const handleComplete = (stepId: string) => {
    const step = item.process_steps.find((s) => s.id === stepId)
    if (step) onStepClick(item.id, stepId, workOrderProcessStepLabel(step), item.item_name)
  }

  return (
    <div
      className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden"
      style={{ borderRightColor: machineColor, borderRightWidth: 4 }}
    >
      {/* Header */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center px-3 py-1 rounded-full text-white text-sm font-bold"
            style={{ backgroundColor: machineColor }}
          >
            {item.work_order?.invoice_number ?? '—'}
          </span>
          {item.machine_slot_label && (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-xs font-mono font-bold border">
              {item.machine_slot_label}
            </span>
          )}
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusBadgeClass(item.item_status)}`}>
          {statusLabel(item.item_status)}
        </span>
      </div>

      {/* Body */}
      <div className="px-4 pb-4 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-bold text-foreground">{item.item_name}</p>
            <p className="text-xs text-muted-foreground">الكمية: {item.quantity}</p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="w-3.5 h-3.5" />
            <span>تسليم: {deliveryLabel(item.work_order?.delivery_date)}</span>
            <span className="text-muted-foreground/50">
              ({formatDate(item.work_order?.delivery_date)})
            </span>
          </div>
        </div>

        {/* Stepper */}
        {item.process_steps.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground font-medium mt-2 mb-0.5">خطوات التنفيذ:</p>
            <ProcessStepper
              steps={item.process_steps}
              onComplete={handleComplete}
              completing={stepCompletingId}
            />
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────────────────────

export default function MachineQueuePage() {
  const params = useParams()
  const code   = typeof params.code === 'string' ? params.code : Array.isArray(params.code) ? params.code[0] : ''

  const [queueData, setQueueData]   = useState<MachineQueueData | null>(null)
  const [loading, setLoading]       = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [showCompleted, setShowCompleted] = useState(false)

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState<{
    itemId: number
    stepId: string
    stepName: string
    itemName: string
  } | null>(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  // Per-step loading indicator (stepId being submitted)
  const [completingStep, setCompletingStep] = useState<string | null>(null)

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchQueue = useCallback(async () => {
    const res = await machineApi.getQueue(code)
    if (res.success && res.data) {
      setQueueData(res.data)
      setLastUpdated(new Date())
    }
    setLoading(false)
  }, [code])

  useEffect(() => {
    void fetchQueue()
    intervalRef.current = setInterval(() => void fetchQueue(), 30_000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [fetchQueue])

  const scanReady = Boolean(code && !loading && queueData)
  const {
    scanInputRef,
    scanBuffer,
    handleScanChange,
    handleScanKeyDown,
    scanning,
    scanResult,
    setScanResult,
    deliveryHandoffModal,
    setDeliveryHandoffModal,
    deliveryModalCountdown,
    deliveryModalAutoCloseRef,
  } = useMachineBarcodeScan({
    machineCode: code,
    enabled: scanReady,
    refreshData: fetchQueue,
  })

  const handleStepClick = (itemId: number, stepId: string, stepName: string, itemName: string) => {
    setCompletingStep(stepId)
    setConfirmState({ itemId, stepId, stepName, itemName })
  }

  const handleConfirm = async () => {
    if (!confirmState) return
    setConfirmLoading(true)
    const res = await workOrderItemApi.completeStep(confirmState.itemId, confirmState.stepId)
    setConfirmLoading(false)
    setCompletingStep(null)

    if (res.success && res.data) {
      ;(window as any).showToast?.('تم إكمال الخطوة بنجاح ✓', 'success')
      setConfirmState(null)
      // Update the item in local state optimistically
      setQueueData((prev) => {
        if (!prev) return prev
        const updatedItem = res.data!
        const newActive = prev.active_items
          .map((it) => (it.id === updatedItem.id ? updatedItem : it))
          .filter((it) => it.item_status !== 'completed')
        return { ...prev, active_items: newActive }
      })
      void fetchQueue()
    } else {
      ;(window as any).showToast?.(res.message ?? 'حدث خطأ. حاول مرة أخرى.', 'error')
      setConfirmState(null)
    }
  }

  const handleCancel = () => {
    setConfirmState(null)
    setCompletingStep(null)
  }

  // ─── Render ──────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" dir="rtl">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw className="w-8 h-8 animate-spin" />
          <p className="text-sm">جاري التحميل…</p>
        </div>
      </div>
    )
  }

  if (!queueData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6" dir="rtl">
        <div className="text-center space-y-2">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <p className="font-bold text-foreground">لم يتم العثور على الماكينة</p>
          <p className="text-sm text-muted-foreground">تأكد من رمز الماكينة: {code}</p>
        </div>
      </div>
    )
  }

  const { machine, active_items, completed_today } = queueData
  const machineColor = machine.color

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <input
        ref={scanInputRef}
        type="text"
        aria-label="مدخل الباركود (مخفي)"
        className="sr-only"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        value={scanBuffer}
        onChange={handleScanChange}
        onKeyDown={handleScanKeyDown}
        tabIndex={0}
      />
      {/* Confirm dialog */}
      {confirmState && (
        <ConfirmDialog
          stepName={confirmState.stepName}
          itemName={confirmState.itemName}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
          loading={confirmLoading}
        />
      )}

      {/* ── Header ── */}
      <div className="sticky top-0 z-10 border-b border-border bg-white shadow-sm">
        {(scanning || scanResult) && (
          <MachineScanResultBanner
            scanning={scanning}
            result={scanResult}
            onDismiss={() => setScanResult(null)}
          />
        )}
        {deliveryHandoffModal && (
          <MachineDeliveryHandoffOverlay
            payload={deliveryHandoffModal}
            countdown={deliveryModalCountdown}
            scanInputRef={scanInputRef}
            deliveryModalAutoCloseRef={deliveryModalAutoCloseRef}
            onClose={() => setDeliveryHandoffModal(null)}
          />
        )}
        <div className="flex items-center justify-between gap-3 px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <span
              className="inline-block w-4 h-4 rounded-full shrink-0"
              style={{ backgroundColor: machineColor }}
            />
            <div>
              <h1 className="font-bold text-foreground text-lg leading-tight">{machine.name}</h1>
              <p className="text-xs text-muted-foreground">
                {active_items.length} عنصر نشط
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
            <RefreshCw className="hidden w-3.5 h-3.5 sm:inline" />
            <span>
              {lastUpdated ? `آخر تحديث: ${formatTime(lastUpdated)}` : 'جاري التحديث…'}
            </span>
            <span className="text-muted-foreground/50">• تلقائي كل 30 ث</span>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <p className="text-center text-xs text-muted-foreground -mt-2 mb-2">
          مسح PR-/PD- (أو IS-/ID-) لتحديث الحالة — يعمل مع ماسح الباركود نحو الشاشة
        </p>
        {/* ── Active Queue ── */}
        {active_items.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border bg-white p-12 text-center space-y-3">
            <div
              className="mx-auto w-16 h-16 rounded-full flex items-center justify-center text-2xl"
              style={{ backgroundColor: machineColor + '22' }}
            >
              <span style={{ color: machineColor }}>✨</span>
            </div>
            <p className="font-bold text-foreground text-lg">
              لا توجد عناصر نشطة حالياً في {machine.name}
            </p>
            <p className="text-sm text-muted-foreground">
              جميع المهام مكتملة أو لم يتم تعيين أي عناصر بعد
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {active_items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                machineColor={machineColor}
                onStepClick={handleStepClick}
                completingStep={completingStep}
              />
            ))}
          </div>
        )}

        {/* ── Completed Today ── */}
        {completed_today.length > 0 && (
          <div className="rounded-2xl border border-border bg-white overflow-hidden">
            <button
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
              onClick={() => setShowCompleted((v) => !v)}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
                <span className="font-semibold text-foreground text-sm">
                  مكتملة اليوم ({completed_today.length})
                </span>
              </div>
              {showCompleted ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </button>
            {showCompleted && (
              <div className="divide-y divide-border px-4 pb-3">
                {completed_today.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.item_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.work_order?.invoice_number ?? '—'}
                        {item.machine_slot_label && ` • ${item.machine_slot_label}`}
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200 shrink-0">
                      مكتمل
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
