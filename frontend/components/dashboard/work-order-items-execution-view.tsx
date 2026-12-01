'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Check, Lock, Play, AlertCircle, RefreshCw } from 'lucide-react'
import { workOrderItemApi, type WorkOrderItem, type ProcessStep } from '@/lib/api'
import { normalizeWorkOrderItemProcessSteps } from '@/lib/work-order-item-process-steps'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatTime(isoString: string | null | undefined): string {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
}

function ItemStatusBadge({ status }: { status: WorkOrderItem['item_status'] }) {
  const map: Record<WorkOrderItem['item_status'], { label: string; cls: string }> = {
    completed:   { label: 'مكتمل',      cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    in_progress: { label: 'قيد التنفيذ', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
    pending:     { label: 'في الانتظار', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
    waiting:     { label: 'مؤجّل',      cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  }
  const { label, cls } = map[status] ?? map.pending
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Step square
// ─────────────────────────────────────────────────────────────────────────────

interface StepSquareProps {
  step: ProcessStep
  itemId: number
  itemName: string
  interactive: boolean
  completing: boolean
  onConfirm: (itemId: number, stepId: string, stepName: string, itemName: string) => void
}

function StepSquare({ step, itemId, itemName, interactive, completing, onConfirm }: StepSquareProps) {
  const isCompleted  = step.status === 'completed'
  const isAvailable  = step.status === 'available'
  const isPending    = step.status === 'pending'

  return (
    <div className="flex flex-col items-center flex-shrink-0 min-w-[90px]">
      <button
        type="button"
        disabled={!isAvailable || !interactive || completing}
        onClick={() => isAvailable && interactive && onConfirm(itemId, step.id, step.name, itemName)}
        className={[
          'w-14 h-14 rounded-xl border-2 flex items-center justify-center transition-all duration-200',
          isCompleted
            ? 'bg-emerald-500 border-emerald-500 text-white'
            : isAvailable
              ? 'border-amber-400 bg-amber-50 text-amber-700 cursor-pointer hover:bg-amber-100 animate-pulse'
              : 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed',
        ].join(' ')}
      >
        {isCompleted  && <Check size={22} />}
        {isAvailable  && <Play  size={18} />}
        {isPending    && <Lock  size={16} />}
      </button>

      <span
        className={[
          'text-xs font-medium mt-1.5 text-center max-w-[86px]',
          isCompleted ? 'text-emerald-600' : isAvailable ? 'text-amber-700' : 'text-gray-400',
        ].join(' ')}
      >
        {step.name}
      </span>

      {isCompleted && step.completed_at && (
        <span className="text-[10px] text-gray-400 mt-0.5">{formatTime(step.completed_at)}</span>
      )}

      {isAvailable && interactive && (
        <button
          type="button"
          disabled={completing}
          onClick={() => onConfirm(itemId, step.id, step.name, itemName)}
          className="mt-1 text-xs bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded-lg font-medium transition-colors disabled:opacity-60"
        >
          إكمال ✓
        </button>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Item row
// ─────────────────────────────────────────────────────────────────────────────

interface ItemRowProps {
  item: WorkOrderItem
  workOrderNumber?: string
  interactive: boolean
  completing: boolean
  onConfirm: (itemId: number, stepId: string, stepName: string, itemName: string) => void
}

function ItemRow({ item, workOrderNumber, interactive, completing, onConfirm }: ItemRowProps) {
  const machineColor = item.machine?.color ?? '#6366f1'
  const processSteps = normalizeWorkOrderItemProcessSteps(item.process_steps)

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <span
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{ backgroundColor: machineColor }}
          />
          {workOrderNumber && (
            <span className="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
              {workOrderNumber}
            </span>
          )}
          <span className="font-semibold text-gray-800">{item.item_name}</span>
          <span className="text-gray-400 text-sm">الكمية: {item.quantity}</span>
          {item.machine && (
            <span
              className="text-xs px-2 py-0.5 rounded-full text-white font-semibold"
              style={{ backgroundColor: machineColor }}
            >
              {item.machine.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {item.machine_slot_label && (
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-lg font-mono">
              📦 {item.machine_slot_label}
            </span>
          )}
          <ItemStatusBadge status={item.item_status} />
        </div>
      </div>

      {/* Steps */}
      {processSteps.length > 0 ? (
        <div className="flex items-start gap-0 overflow-x-auto pb-1" dir="ltr">
          {processSteps.map((step, idx) => (
            <React.Fragment key={step.id}>
              <StepSquare
                step={step}
                itemId={item.id}
                itemName={item.item_name}
                interactive={interactive}
                completing={completing}
                onConfirm={onConfirm}
              />
              {idx < processSteps.length - 1 && (
                <div
                  className={[
                    'h-0.5 w-6 flex-shrink-0 self-center mx-1 rounded',
                    step.status === 'completed' ? 'bg-emerald-400' : 'bg-gray-200',
                  ].join(' ')}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-400">لا توجد مراحل تنفيذ لهذا العنصر</p>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

interface WorkOrderItemsExecutionViewProps {
  workOrderId: number
  workOrderNumber: string
  /** تصفية عناصر ماكينة واحدة */
  filterMachineId?: number
  /** تصفية عدة ماكينات (مثلاً كل الماكينات المرتبطة بمجموعة طابعات) */
  filterMachineIds?: number[]
  /** إظهار العناصر المرتبطة بهذه المجموعة فقط (ماكينة الطباعة في مراحل الإنتاج) */
  filterPrinterGroupId?: number
  interactive?: boolean
  onStepCompleted?: (updatedItem: WorkOrderItem) => void
}

export function WorkOrderItemsExecutionView({
  workOrderId,
  workOrderNumber,
  filterMachineId,
  filterMachineIds,
  filterPrinterGroupId,
  interactive = true,
  onStepCompleted,
}: WorkOrderItemsExecutionViewProps) {
  const [items, setItems]       = useState<WorkOrderItem[]>([])
  const [loading, setLoading]   = useState(true)
  const [completing, setCompleting] = useState(false)

  const [confirmDialog, setConfirmDialog] = useState<{
    itemId: number
    stepId: string
    stepName: string
    itemName: string
  } | null>(null)

  const fetchItems = useCallback(async () => {
    setLoading(true)
    if (filterMachineId) {
      const res = await workOrderItemApi.getByMachine(workOrderId, filterMachineId)
      if (res.success && res.data) {
        setItems([...res.data].sort((a, b) => a.sort_order - b.sort_order))
      }
      setLoading(false)
      return
    }
    const res = await workOrderItemApi.getByWorkOrder(workOrderId)
    if (res.success && res.data) {
      let filtered = res.data
      if (
        (filterMachineIds != null && filterMachineIds.length > 0) ||
        filterPrinterGroupId != null
      ) {
        filtered = filtered.filter((item) => {
          const byMachine =
            filterMachineIds != null && filterMachineIds.length > 0
              ? filterMachineIds.includes(item.machine_id ?? 0)
              : false
          const byGroup =
            filterPrinterGroupId != null && item.printer_group_id === filterPrinterGroupId
          return byMachine || byGroup
        })
      }
      setItems([...filtered].sort((a, b) => a.sort_order - b.sort_order))
    }
    setLoading(false)
  }, [workOrderId, filterMachineId, filterMachineIds, filterPrinterGroupId])

  useEffect(() => { void fetchItems() }, [fetchItems])

  const handleConfirmStep = async () => {
    if (!confirmDialog) return
    setCompleting(true)
    const { itemId, stepId } = confirmDialog
    const res = await workOrderItemApi.completeStep(itemId, stepId)
    setCompleting(false)

    if (res.success && res.data) {
      const updated = res.data
      ;(window as any).showToast?.(`تم إكمال "${confirmDialog.stepName}" بنجاح ✓`, 'success')
      setConfirmDialog(null)
      // Update item in local state
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)))
      onStepCompleted?.(updated)
    } else {
      ;(window as any).showToast?.(res.message ?? 'حدث خطأ. حاول مرة أخرى.', 'error')
      setConfirmDialog(null)
    }
  }

  const openConfirm = (itemId: number, stepId: string, stepName: string, itemName: string) => {
    setConfirmDialog({ itemId, stepId, stepName, itemName })
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
        <span className="mr-2 text-sm text-gray-500">جاري التحميل…</span>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded-xl" dir="rtl">
        <AlertCircle className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-500">
          لا توجد عناصر مسجلة لهذا أمر الشغل
          {filterMachineIds?.length || filterMachineId ? ' على الماكينة/المجموعة المحددة' : ''}
        </p>
      </div>
    )
  }

  return (
    <div dir="rtl" className="space-y-4">
      {/* Confirmation Dialog */}
      <Dialog open={!!confirmDialog} onOpenChange={(open) => !open && setConfirmDialog(null)}>
        <DialogContent dir="rtl" className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-500" />
              تأكيد إكمال المرحلة
            </DialogTitle>
          </DialogHeader>
          {confirmDialog && (
            <div className="py-2 space-y-2 text-sm text-right">
              <p>
                هل تريد تأكيد إكمال مرحلة{' '}
                <span className="font-bold text-amber-700">&ldquo;{confirmDialog.stepName}&rdquo;</span>؟
              </p>
              <p className="text-gray-500">العنصر: {confirmDialog.itemName}</p>
            </div>
          )}
          <DialogFooter className="flex-row-reverse gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirmDialog(null)}
              disabled={completing}
            >
              إلغاء
            </Button>
            <Button
              onClick={handleConfirmStep}
              disabled={completing}
              className="bg-amber-500 hover:bg-amber-600 text-white gap-1.5"
            >
              {completing ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              تأكيد الإتمام
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Items */}
      {items.map((item) => (
        <ItemRow
          key={item.id}
          item={item}
          workOrderNumber={workOrderNumber}
          interactive={interactive}
          completing={completing}
          onConfirm={openConfirm}
        />
      ))}
    </div>
  )
}
