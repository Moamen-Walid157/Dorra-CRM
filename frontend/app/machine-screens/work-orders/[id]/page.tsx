'use client'

import { useParams } from 'next/navigation'
import { Loader2, Radio } from 'lucide-react'
import WorkOrderLiveProcessMap from '@/components/dashboard/machine-screens/WorkOrderLiveProcessMap'
import { useWorkOrderLive } from '@/hooks/use-work-order-live'
import { usePageAuth } from '@/hooks/use-page-auth'
import { AccessDenied } from '@/components/ui/access-denied'

function formatTime(d: Date | null): string {
  if (!d) return ''
  try {
    return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return d.toLocaleTimeString()
  }
}

export default function WorkOrderLiveProcessFullPage() {
  const { isAdmin, hasPermission, ready } = usePageAuth()
  const params = useParams()
  const idParam = params?.id
  const id = typeof idParam === 'string' ? parseInt(idParam, 10) : NaN

  const { workOrder, loading, error, lastUpdatedAt } = useWorkOrderLive(
    Number.isFinite(id) && id >= 1 ? id : null,
    { pollIntervalMs: 1200, pollIntervalHiddenMs: 15000 }
  )

  if (ready && !isAdmin && !hasPermission('screens.work_orders_tracking')) {
    return <AccessDenied message="ليس لديك صلاحية لعرض هذه الشاشة" />
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full overflow-x-hidden bg-gradient-to-b from-slate-50 via-stone-50/90 to-slate-100 text-slate-800"
    >
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_100%_70%_at_50%_-10%,rgba(199,210,254,0.45),transparent_55%),radial-gradient(ellipse_70%_50%_at_100%_30%,rgba(167,243,208,0.2),transparent_50%),radial-gradient(ellipse_60%_45%_at_0%_70%,rgba(254,215,170,0.18),transparent_48%)]" />

      <header className="relative z-10 border-b border-slate-200/80 bg-white/75 px-4 py-3 shadow-sm shadow-slate-200/40 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-[100vw] flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-500/90">
              مسار الإنتاج المباشر
            </p>
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
              {workOrder ? `أمر شغل ${workOrder.invoice_number}` : '—'}
            </h1>
          </div>
          <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
            {workOrder?.client?.name ? (
              <p className="text-sm text-slate-500">{workOrder.client.name}</p>
            ) : null}
            {!loading && workOrder && lastUpdatedAt ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
                title="يتم تحديث حالات المراحل تلقائياً كل بضع ثوانٍ"
              >
                <Radio className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
                <span className="tabular-nums">محدّث {formatTime(lastUpdatedAt)}</span>
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="relative z-10 w-full max-w-[100vw] px-3 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-slate-500">
            <Loader2 className="h-12 w-12 animate-spin text-indigo-400" aria-hidden />
            <p className="text-sm font-medium">جاري تحميل مسار الإنتاج…</p>
          </div>
        ) : error || !workOrder ? (
          <p className="py-24 text-center text-sm text-rose-600">{error ?? 'لا توجد بيانات'}</p>
        ) : (
          <>
            <div className="w-full max-w-[100vw] overflow-x-hidden rounded-2xl border border-slate-200/90 bg-white/90 p-3 shadow-lg shadow-slate-200/80 ring-1 ring-slate-100 sm:p-5">
              <WorkOrderLiveProcessMap
                workOrder={workOrder}
                layout="horizontal"
                variant="premium"
                responsive
              />
            </div>
            <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-gradient-to-br from-emerald-300 to-emerald-500 shadow-sm ring-2 ring-emerald-100" />
                مكتمل
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-gradient-to-br from-amber-200 to-amber-400 shadow-sm ring-2 ring-amber-100" />
                جاري (مع الماكينة)
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-gradient-to-br from-rose-300 to-rose-500 shadow-sm ring-2 ring-rose-100" />
                جاهز للبدء
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-gradient-to-br from-gray-200 to-gray-400 shadow-sm ring-2 ring-gray-100" />
                في الانتظار (مؤمَّن)
              </span>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
