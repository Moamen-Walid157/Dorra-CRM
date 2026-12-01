'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { mainInventoryApi, type MainInventoryData, type MainInventorySlot } from '@/lib/api'
import { Loader2, RefreshCw, Package, CheckCircle2, Clock } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function deliveryCountdown(deliveryDate: string | null | undefined): { label: string; isLate: boolean } {
  if (!deliveryDate) return { label: '—', isLate: false }
  const d = new Date(deliveryDate)
  if (Number.isNaN(d.getTime())) return { label: deliveryDate, isLate: false }
  const now = new Date()
  const days = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (days < 0) return { label: `متأخر ${Math.abs(days)} يوم`, isLate: true }
  if (days === 0) return { label: 'التسليم اليوم', isLate: false }
  return { label: `${days} يوم حتى التسليم`, isLate: false }
}

export default function MainInventoryPage() {
  const [data, setData] = useState<MainInventoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)

    const res = await mainInventoryApi.get()
    if (res.success && res.data) {
      setData(res.data)
    } else if (!silent) {
      ;(window as any).showToast?.(res.message || 'فشل تحميل بيانات المخزن الرئيسي', 'error')
    }

    if (!silent) setLoading(false)
    else setRefreshing(false)
  }, [])

  useEffect(() => {
    fetchData()
    intervalRef.current = setInterval(() => fetchData(true), 30_000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [fetchData])

  if (loading) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="h-10 w-10 animate-spin" />
          <p className="text-lg font-medium">جارٍ تحميل المخزن الرئيسي…</p>
        </div>
      </div>
    )
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 pb-12">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">المخزن الرئيسي — شاشة التجميع</h1>
              {data && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {data.available_count} خانة متاحة من أصل {data.total_count}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {data && (
              <>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-center">
                  <p className="text-lg font-bold text-emerald-700">{data.available_count}</p>
                  <p className="text-[10px] text-emerald-600">متاحة</p>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-center">
                  <p className="text-lg font-bold text-indigo-700">{(data.reserved_slots ?? []).length}</p>
                  <p className="text-[10px] text-indigo-600">محجوزة</p>
                </div>
              </>
            )}
            <button
              onClick={() => fetchData(true)}
              disabled={refreshing}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              تحديث
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-6">
        {!data || (data.reserved_slots ?? []).length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white py-20 text-center">
            <div className="text-5xl mb-4">📦</div>
            <h2 className="text-xl font-bold text-slate-700">لا توجد خانات محجوزة</h2>
            <p className="mt-2 text-slate-500">المخزن الرئيسي فارغ حالياً — لا توجد أوامر شغل في الانتظار</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(data.reserved_slots ?? []).map((slot) => (
              <SlotCard key={slot.id} slot={slot} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function SlotCard({ slot }: { slot: MainInventorySlot }) {
  const wo = slot.work_order
  const { label: countdownLabel, isLate } = deliveryCountdown(wo?.delivery_date)

  const breakdown = slot.machine_breakdown ?? []
  const totalItems = slot.total_items ?? breakdown.reduce((s, b) => s + b.total, 0)
  const totalDone = slot.completed_items ?? breakdown.reduce((s, b) => s + b.completed, 0)
  const allReady = totalItems > 0 && totalDone === totalItems
  const progress = totalItems > 0 ? Math.round((totalDone / totalItems) * 100) : 0

  return (
    <Card className="overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <CardHeader className="pb-2 pt-4 px-4 bg-gradient-to-l from-indigo-50 to-white">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-2xl font-bold font-mono text-indigo-700">{slot.slot_label}</p>
            {wo?.invoice_number && (
              <span className="mt-1 inline-block rounded-md bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-white">
                {wo.invoice_number}
              </span>
            )}
          </div>
          {allReady ? (
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              جاهز للتسليم
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              قيد التنفيذ
            </div>
          )}
        </div>
        {wo?.delivery_date && (
          <p className={`text-xs mt-1.5 font-medium ${isLate ? 'text-red-600' : 'text-slate-500'}`}>
            📅 {countdownLabel}
          </p>
        )}
      </CardHeader>

      <CardContent className="px-4 pb-4 pt-3 space-y-3">
        {/* Progress bar */}
        {totalItems > 0 && (
          <div>
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>{totalDone} / {totalItems} عنصر مكتمل</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${allReady ? 'bg-emerald-500' : 'bg-amber-400'}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Machine breakdown chips */}
        {breakdown.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {breakdown.map((b, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs"
                style={{
                  borderColor: b.machine_color + '60',
                  backgroundColor: b.machine_color + '12',
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: b.machine_color }}
                />
                <span className="font-bold" style={{ color: b.machine_color }}>{b.machine_name}</span>
                <span className="text-slate-600">
                  {b.completed}/{b.total} عنصر
                </span>
              </div>
            ))}
          </div>
        )}

        {breakdown.length === 0 && (
          <p className="text-xs text-slate-400 text-center py-2">لا توجد عناصر مرتبطة</p>
        )}
      </CardContent>
    </Card>
  )
}
