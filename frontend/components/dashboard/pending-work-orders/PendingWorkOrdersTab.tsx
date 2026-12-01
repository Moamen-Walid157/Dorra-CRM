'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { workOrderApi, formatPriceProfileLabel } from '@/lib/api'
import type { PendingWorkOrderRow } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  RefreshCw,
  XCircle,
  AlertCircle,
  CheckCircle2,
  Clock,
  User,
  Hash,
  CreditCard,
  Loader2,
  AlertTriangle,
  ExternalLink,
  UserPlus,
  ShieldCheck,
} from 'lucide-react'

type ActionState = 'idle' | 'assigning' | 'approving' | 'cancelling' | 'done' | 'cancelled' | 'error'

function formatCurrency(n: number | null | undefined): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

function pendingReasonLabel(reason: string | null | undefined): string {
  switch (reason) {
    case 'school_approval':
      return 'موافقة مدارس'
    case 'needs_review':
      return 'يحتاج مراجعة'
    case 'insufficient_balance':
      return 'رصيد غير كافٍ'
    default:
      return reason?.trim() ? reason : 'معلق'
  }
}

interface CardProps {
  row: PendingWorkOrderRow
  onRemoved: (id: number) => void
  onUpdated: (row: PendingWorkOrderRow) => void
}

function PendingCard({ row, onRemoved, onUpdated }: CardProps) {
  const [actionState, setActionState] = useState<ActionState>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [showCancel, setShowCancel] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  const isActing =
    actionState === 'assigning' || actionState === 'approving' || actionState === 'cancelling'
  const isDone = actionState === 'done'
  const isCancelled = actionState === 'cancelled'

  const handleAssign = useCallback(async () => {
    if (isActing) return
    setActionState('assigning')
    setErrorMsg(null)
    try {
      const res = await workOrderApi.pendingAssign(row.id)
      if (!res.success) {
        setActionState('error')
        setErrorMsg(res.message || 'فشل التعيين')
        return
      }
      const name =
        res.data?.assignee?.name ||
        (() => {
          try {
            return JSON.parse(localStorage.getItem('user') || '{}')?.name || 'أنا'
          } catch {
            return 'أنا'
          }
        })()
      onUpdated({
        ...row,
        assigned_to: res.data?.assigned_to ?? row.assigned_to,
        assignee_name: name,
      })
      setActionState('idle')
      ;(window as any).showToast?.('تم تعيين الأمر لك', 'success')
    } catch {
      setActionState('error')
      setErrorMsg('حدث خطأ أثناء التعيين')
    }
  }, [row, isActing, onUpdated])

  const handleApprove = useCallback(async () => {
    if (isActing) return
    const needsOverrideConfirm = row.pending_reason === 'insufficient_balance'
    if (needsOverrideConfirm) {
      const ok = window.confirm(
        'رصيد العميل غير كافٍ.\n\nسيتم اعتماد الأمر مع تجاوز الرصيد، وتسجيل المبلغ المتجاوز كمستحق تحصيل عاجل.\n\nهل تريد المتابعة؟'
      )
      if (!ok) return
    }

    setActionState('approving')
    setErrorMsg(null)
    try {
      let res = await workOrderApi.pendingApprove(
        row.id,
        needsOverrideConfirm
          ? {
              allow_balance_override: true,
              override_note: 'تجاوز رصيد بواسطة المحاسب — مطلوب التحصيل في أسرع وقت',
            }
          : undefined
      )

      if (
        !res.success &&
        (res.can_override_balance ||
          res.error_code === 'insufficient_balance' ||
          /الرصيد غير كاف|تجاوز حد الائتمان/i.test(res.message || ''))
      ) {
        const ok = window.confirm(
          `${res.message || 'رصيد العميل غير كافٍ.'}\n\nتجاوز الاعتماد؟ سيتم تسجيل مستحق تحصيل عاجل.`
        )
        if (!ok) {
          setActionState('error')
          setErrorMsg(res.message || 'فشل الاعتماد')
          return
        }
        res = await workOrderApi.pendingApprove(row.id, {
          allow_balance_override: true,
          override_note: 'تجاوز رصيد بواسطة المحاسب — مطلوب التحصيل في أسرع وقت',
        })
      }

      if (!res.success) {
        setActionState('error')
        setErrorMsg(res.message || 'فشل الاعتماد')
        return
      }
      setActionState('done')
      ;(window as any).showToast?.(res.message || 'تم اعتماد أمر الشغل', 'success')
      onRemoved(row.id)
    } catch {
      setActionState('error')
      setErrorMsg('حدث خطأ أثناء الاعتماد')
    }
  }, [row.id, row.pending_reason, isActing, onRemoved])

  const handleCancel = useCallback(async () => {
    if (isActing) return
    const reason = cancelReason.trim()
    if (!reason) {
      setErrorMsg('يرجى إدخال سبب الإلغاء')
      return
    }
    setActionState('cancelling')
    setErrorMsg(null)
    setShowCancel(false)
    try {
      const res = await workOrderApi.update(row.id, { status: 'cancelled', reason })
      if (!res.success) {
        setActionState('error')
        setErrorMsg(res.message || 'فشل إلغاء أمر الشغل')
        return
      }
      setActionState('cancelled')
      ;(window as any).showToast?.('تم إلغاء أمر الشغل', 'success')
      onRemoved(row.id)
    } catch {
      setActionState('error')
      setErrorMsg('حدث خطأ أثناء الإلغاء')
    }
  }, [row.id, cancelReason, isActing, onRemoved])

  const priceLabel = formatPriceProfileLabel(row.price_profile)

  return (
    <div
      dir="rtl"
      className={cn(
        'rounded-2xl border bg-white shadow-sm transition-shadow',
        row.stale && !isDone && !isCancelled
          ? 'border-orange-300 bg-orange-50/40 ring-1 ring-orange-200'
          : isDone
            ? 'border-green-300 shadow-green-100'
            : isCancelled
              ? 'border-red-200 bg-red-50/30'
              : actionState === 'error'
                ? 'border-red-200'
                : 'border-slate-200 hover:shadow-md'
      )}
    >
      <div className="flex flex-wrap items-start gap-3 p-5">
        <div className="flex flex-1 flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/work-order/${encodeURIComponent(row.invoice_number)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-base font-bold text-slate-900 hover:text-violet-700 transition-colors group"
            >
              <Hash className="h-4 w-4 text-slate-400 shrink-0 group-hover:text-violet-500" />
              {row.invoice_number}
              <ExternalLink className="h-3.5 w-3.5 text-slate-300 group-hover:text-violet-400 shrink-0" />
            </Link>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              {pendingReasonLabel(row.pending_reason)}
            </span>
            {row.stale && (
              <span className="flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                متأخر ({row.age_days} يوم)
              </span>
            )}
            {isDone && (
              <span className="flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                تم الاعتماد
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700">
            <span className="flex items-center gap-1.5 font-medium truncate">
              <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              {row.client_name ?? '—'}
            </span>
            {row.client_code && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-700">
                كود: {row.client_code}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              العمر: {row.age_days} يوم
              {row.pending_since
                ? ` — منذ ${new Date(row.pending_since).toLocaleDateString('ar-EG')}`
                : ''}
            </span>
            <span>
              المسؤول: {row.assignee_name?.trim() ? row.assignee_name : 'غير معيّن'}
            </span>
          </div>

          {row.pending_note && (
            <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 mt-1">
              {row.pending_note}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-xs text-slate-500">الإجمالي:</span>
            <span className="text-sm font-bold text-slate-900">{formatCurrency(row.total)} ج.م</span>
          </div>
          {priceLabel && (
            <span className="text-xs font-medium text-violet-700 bg-violet-50 rounded-full px-2 py-0.5">
              {priceLabel}
            </span>
          )}
        </div>
      </div>

      {actionState === 'error' && errorMsg && (
        <div className="mx-5 mb-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          {errorMsg}
        </div>
      )}

      {showCancel && (
        <div className="mx-5 mb-3 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            إلغاء أمر الشغل
          </div>
          <textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="سبب الإلغاء (مطلوب)"
            rows={2}
            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-300"
            dir="rtl"
          />
          <div className="flex gap-2 mt-1">
            <button
              type="button"
              onClick={() => void handleCancel()}
              className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors"
            >
              تأكيد الإلغاء
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCancel(false)
                setCancelReason('')
                setErrorMsg(null)
              }}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              تراجع
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
        <Link
          href={`/work-order/${encodeURIComponent(row.invoice_number)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          فتح الأمر
        </Link>

        {isCancelled ? (
          <span className="flex items-center gap-1.5 rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-600">
            <XCircle className="h-4 w-4" />
            ملغي
          </span>
        ) : isDone ? (
          <span className="flex items-center gap-1.5 rounded-xl bg-green-50 px-4 py-2 text-sm font-semibold text-green-700">
            <CheckCircle2 className="h-4 w-4" />
            تم الاعتماد
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {!showCancel && (
              <button
                type="button"
                disabled={isActing}
                onClick={() => {
                  setShowCancel(true)
                  setErrorMsg(null)
                }}
                className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                إلغاء
              </button>
            )}
            <button
              type="button"
              disabled={isActing}
              onClick={() => void handleAssign()}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              {actionState === 'assigning' ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> جاري التعيين...</>
              ) : (
                <><UserPlus className="h-4 w-4" /> تعيين لي</>
              )}
            </button>
            <button
              type="button"
              disabled={isActing}
              onClick={() => void handleApprove()}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white shadow-sm transition-all',
                row.pending_reason === 'insufficient_balance'
                  ? 'bg-gradient-to-l from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500'
                  : 'bg-gradient-to-l from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500',
                isActing && 'opacity-70 cursor-not-allowed'
              )}
            >
              {actionState === 'approving' ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> جاري الاعتماد...</>
              ) : row.pending_reason === 'insufficient_balance' ? (
                <><ShieldCheck className="h-4 w-4" /> اعتماد مع تجاوز</>
              ) : (
                <><ShieldCheck className="h-4 w-4" /> اعتماد</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export interface PendingWorkOrdersTabProps {
  /** Optional callback when pending count changes (for tab badge). */
  onCountChange?: (count: number) => void
}

export default function PendingWorkOrdersTab({ onCountChange }: PendingWorkOrdersTabProps = {}) {
  const [rows, setRows] = useState<PendingWorkOrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await workOrderApi.getPending({ stale_days: 2 })
      if (res.success && Array.isArray(res.data)) {
        setRows(res.data)
        onCountChange?.(res.data.length)
      } else {
        setError(res.message || 'فشل تحميل الأوامر المعلقة')
        setRows([])
        onCountChange?.(0)
      }
    } catch {
      setError('حدث خطأ أثناء تحميل البيانات')
      setRows([])
      onCountChange?.(0)
    } finally {
      setLoading(false)
      setLastRefreshed(new Date())
    }
  }, [onCountChange])

  useEffect(() => {
    void load()
  }, [load])

  const handleRemoved = useCallback(
    (id: number) => {
      setRows((prev) => {
        const next = prev.filter((r) => r.id !== id)
        onCountChange?.(next.length)
        return next
      })
    },
    [onCountChange]
  )

  const handleUpdated = useCallback((updated: PendingWorkOrderRow) => {
    setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
  }, [])

  const staleCount = rows.filter((r) => r.stale).length

  return (
    <div dir="rtl" className="flex flex-col gap-6 p-1">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">أوامر الشغل المعلقة</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            قائمة الأوامر بانتظار التعيين أو الاعتماد — مع إبراز المتأخرة
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {lastRefreshed && (
            <span className="text-xs text-slate-400">
              آخر تحديث:{' '}
              {lastRefreshed.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            تحديث
          </button>
        </div>
      </div>

      {!loading && !error && rows.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5">
            <Clock className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-800">{rows.length} أمر معلق</span>
          </div>
          {staleCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5">
              <AlertTriangle className="h-4 w-4 text-orange-600" />
              <span className="text-sm font-semibold text-orange-800">{staleCount} متأخر</span>
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 h-5 w-2/3 rounded-lg bg-slate-200" />
              <div className="mb-2 h-4 w-1/2 rounded-lg bg-slate-100" />
              <div className="h-4 w-1/3 rounded-lg bg-slate-100" />
              <div className="mt-5 flex justify-end">
                <div className="h-9 w-32 rounded-xl bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 py-12 text-center">
          <AlertCircle className="h-8 w-8 text-red-400" />
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-1 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition-colors"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-16 text-center">
          <CheckCircle2 className="h-10 w-10 text-slate-300" />
          <p className="text-base font-semibold text-slate-500">لا توجد أوامر شغل معلقة</p>
          <p className="text-sm text-slate-400">جميع الأوامر المعلقة تمت معالجتها</p>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <PendingCard
              key={row.id}
              row={row}
              onRemoved={handleRemoved}
              onUpdated={handleUpdated}
            />
          ))}
        </div>
      )}
    </div>
  )
}
