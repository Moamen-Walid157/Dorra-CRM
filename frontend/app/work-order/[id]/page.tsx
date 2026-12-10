'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  apiClient,
  formatPriceProfileLabel,
  workOrderApi,
  type WorkOrder,
  type WorkOrderListResponse,
} from '@/lib/api'
import {
  ArrowRight,
  User,
  Calendar,
  Clock,
  FileText,
  Printer,
  ChevronDown,
  ScanBarcode,
  Receipt,
  QrCode,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  collectSectionCopiesHint,
  hideWorkOrderDescriptionLine,
  openWorkOrderLinearBarcodePrintWindow,
  openWorkOrderPdfAuthenticatedTab,
  reprintOperationBarcodes,
  sectionTotal,
} from '@/lib/work-order-print-actions'
import { usePermissions } from '@/hooks/use-permissions'
import { Skeleton } from '@/components/ui/skeleton'
import { WorkOrderFlowBar } from '@/components/dashboard/work-order-flow-bar'

type OrderStatus = 'draft' | 'confirmed' | 'completed' | 'cancelled' | 'pending' | string

export default function WorkOrderDetailsPage() {
  const router = useRouter()
  const params = useParams()
  const { isAdmin, hasPermission } = usePermissions()

  const invoiceNumber = (params.id as string) || ''
  const hidePrices = !isAdmin && !hasPermission('work_orders.pending')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [order, setOrder] = useState<WorkOrder | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const token = localStorage.getItem('auth_token')
    if (!token) {
      router.push('/')
      return
    }

    const searchParams = new URLSearchParams(window.location.search)
    const widRaw = searchParams.get('wid')
    const isFresh = searchParams.get('fresh') === '1'
    const delay = isFresh ? 300 : 0

    let cancelled = false
    const timer = window.setTimeout(() => {
      void (async () => {
        setLoading(true)
        setError(null)
        try {
          let detailRes: { success: boolean; data?: WorkOrder; message?: string }

          if (widRaw && /^\d+$/.test(widRaw.trim())) {
            detailRes = await workOrderApi.get(Number(widRaw.trim()))
          } else {
            const typedSearchRes = (await (workOrderApi as unknown as { getAll: (p: Record<string, unknown>) => Promise<unknown> }).getAll({
              search: invoiceNumber,
              per_page: 50,
            })) as { success: boolean; data?: WorkOrderListResponse; message?: string }

            let list: WorkOrderListResponse | undefined = typedSearchRes.success ? typedSearchRes.data : undefined

            if (!list) {
              const searchRes = await apiClient.get<WorkOrderListResponse>(
                `/work-orders?search=${encodeURIComponent(invoiceNumber)}&per_page=50`
              )
              if (!searchRes.success || !searchRes.data) {
                throw new Error(searchRes.message || 'فشل تحميل قائمة أوامر الشغل')
              }
              list = searchRes.data
            }

            const match = (list.items || []).find((o) => o.invoice_number === invoiceNumber)
            const id = match?.id
            if (!id) {
              throw new Error('لم يتم العثور على أمر الشغل')
            }

            detailRes = await workOrderApi.get(id)
          }

          if (!detailRes.success || !detailRes.data) {
            throw new Error(detailRes.message || 'فشل تحميل تفاصيل أمر الشغل')
          }

          if (cancelled) return
          setOrder(detailRes.data)
          document.title = `أمر شغل ${detailRes.data.invoice_number} — دراء للطباعة`

          if (isFresh && typeof window !== 'undefined') {
            router.replace(window.location.pathname, { scroll: false })
          }
        } catch (e) {
          if (cancelled) return
          setError(e instanceof Error ? e.message : 'حدث خطأ في تحميل البيانات')
        } finally {
          if (cancelled) return
          setLoading(false)
        }
      })()
    }, delay)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [router, invoiceNumber, retryKey])

  if (loading) {
    return (
      <div dir="rtl" className="min-h-screen bg-background text-foreground p-6">
        <div className="mx-auto max-w-4xl space-y-4">
          <Skeleton className="h-12 w-64" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div dir="rtl" className="min-h-screen flex items-center justify-center bg-background text-foreground px-4">
        <div className="w-full max-w-md rounded-xl border border-destructive/50 bg-destructive/5 p-5 shadow-sm">
          <div className="font-bold mb-2">حدث خطأ في تحميل البيانات</div>
          <div className="text-sm text-muted-foreground mb-4">{error || 'تعذر تحميل أمر الشغل'}</div>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted/30 transition-colors"
            onClick={() => setRetryKey((k) => k + 1)}
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    )
  }

  const formattedDate = order.created_at
    ? new Date(order.created_at).toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—'

  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground pb-28 print:pb-0">
      <div
        className="sticky top-0 z-10 flex min-h-[80px] items-center justify-between gap-4
                   bg-background/95 backdrop-blur-sm border-b border-border/50 px-4 py-3 sm:px-6 print:static print:bg-white"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 shrink-0 border-border/70"
            onClick={() => router.back()}
            aria-label="عودة"
          >
            <ArrowRight className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground truncate">{order.invoice_number}</h1>
              <StatusBadge status={order.status as OrderStatus} />
            </div>
            <p className="text-xs text-muted-foreground">{formattedDate}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 print:hidden">
          <PrintMenu order={order} />
        </div>
      </div>

      <main className="mx-auto max-w-4xl pb-10">
        <div className="grid grid-cols-2 gap-3 px-4 py-4 md:grid-cols-4 md:gap-3 md:px-6">
          <InfoCard
            icon={<User className="h-3.5 w-3.5" />}
            label="العميل"
            value={order.client?.name ?? '—'}
          />
          <InfoCard
            icon={<Calendar className="h-3.5 w-3.5" />}
            label="تاريخ الإنشاء"
            value={
              order.created_at
                ? new Date(order.created_at).toLocaleDateString('ar-EG', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                : '—'
            }
          />
          <InfoCard
            icon={<Clock className="h-3.5 w-3.5" />}
            label="موعد التسليم"
            value={
              order.delivery_date
                ? new Date(order.delivery_date).toLocaleDateString('ar-EG', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                : 'غير محدد'
            }
          />
          <InfoCard
            icon={<FileText className="h-3.5 w-3.5" />}
            label="ملاحظات"
            value={order.notes?.trim() ? order.notes : 'لا توجد ملاحظات'}
            truncate
          />
        </div>

        {(order.print_jobs?.length ?? 0) > 0 && (
          <div className="mx-4 mb-3 rounded-xl border border-border/50 bg-card p-4 md:mx-6 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">كلكات الطابعة وعداد الماكينة</h3>
              <span className="text-xs text-muted-foreground tabular-nums">
                المستهلك:{' '}
                {order.printer_impressions != null
                  ? order.printer_impressions
                  : (order.print_jobs ?? []).reduce((s, j) => s + (j.impressions ?? 0), 0) || '—'}
                {(order.print_jobs ?? []).some((j) => j.impressions == null) ? ' (قيد التحديث)' : ''}
              </span>
            </div>
            {(order.printer_counter_before != null || order.printer_counter_after != null) && (
              <div className="mb-3 flex flex-wrap gap-4 text-xs tabular-nums text-muted-foreground">
                <span>
                  عداد قبل:{' '}
                  <span className="font-semibold text-foreground">
                    {order.printer_counter_before != null
                      ? order.printer_counter_before.toLocaleString('en-US')
                      : '—'}
                  </span>
                </span>
                <span>
                  عداد بعد:{' '}
                  <span className="font-semibold text-foreground">
                    {order.printer_counter_after != null
                      ? order.printer_counter_after.toLocaleString('en-US')
                      : '—'}
                  </span>
                </span>
                {order.printer_counter_before != null &&
                  order.printer_counter_after != null && (
                    <span>
                      الفرق:{' '}
                      <span className="font-semibold text-foreground">
                        {(
                          order.printer_counter_after - order.printer_counter_before
                        ).toLocaleString('en-US')}
                      </span>
                    </span>
                  )}
              </div>
            )}
            <ul className="space-y-2">
              {(order.print_jobs ?? []).map((job) => (
                <li
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-border/30 pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-foreground truncate">
                      {job.original_filename || job.job_name || job.dfe_job_id}
                    </div>
                    <div className="text-muted-foreground">
                      {job.machine?.name ?? `ماكينة #${job.machine_id}`} · {job.status}
                      {job.estimated_impressions != null
                        ? ` · تقديري ${job.estimated_impressions}`
                        : ''}
                    </div>
                    {(job.machine_counter_before != null || job.machine_counter_after != null) && (
                      <div className="mt-0.5 text-muted-foreground tabular-nums">
                        عداد: {job.machine_counter_before?.toLocaleString('en-US') ?? '—'}
                        {' → '}
                        {job.machine_counter_after?.toLocaleString('en-US') ?? '—'}
                        {job.machine_counter_delta != null
                          ? ` (Δ ${job.machine_counter_delta.toLocaleString('en-US')})`
                          : ''}
                      </div>
                    )}
                  </div>
                  <div className="tabular-nums font-semibold text-foreground shrink-0">
                    {job.impressions != null ? `${job.impressions} كلك` : '—'}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-0 px-4 md:px-6">
          {(order.sections ?? []).map((section, si) => {
            const copiesHint = collectSectionCopiesHint(section)
            return (
              <div
                key={si}
                className="rounded-xl border border-border/50 bg-card overflow-hidden mx-0 mb-3 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-muted/40 border-b border-border/40">
                  <h3 className="text-sm font-bold text-foreground">{section.sectionTitle}</h3>
                  <div className="flex flex-wrap items-center gap-2 justify-end">
                    {copiesHint ? (
                      <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                        عدد النسخ: {copiesHint}
                      </span>
                    ) : null}
                    {!hidePrices && (
                      <span className="text-xs font-semibold text-primary tabular-nums">{sectionTotal(section).toFixed(2)} ج.م</span>
                    )}
                  </div>
                </div>

                {(section.parts ?? []).map((part, pi) => (
                  <div
                    key={pi}
                    className={`px-4 py-3 ${pi < (section.parts?.length ?? 0) - 1 ? 'border-b border-border/30' : ''}`}
                  >
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-4">
                      <span className="text-sm font-semibold text-foreground">{part.label}</span>
                      {!hidePrices && (
                        <div className="flex-shrink-0 text-left tabular-nums">
                          <div className="text-xs text-muted-foreground">
                            {part.quantity} × {Number(part.unitPrice).toFixed(2)}
                          </div>
                          <div className="text-sm font-bold text-foreground">{Number(part.total).toFixed(2)} ج.م</div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(part.descriptionLines ?? []).filter((line) => !hideWorkOrderDescriptionLine(line.label)).map((line, li) => (
                        <span
                          key={li}
                          className="inline-flex items-center gap-1 text-xs rounded-full px-2.5 py-1
                                     bg-muted/60 border border-border/30 text-foreground/80"
                        >
                          <span className="text-muted-foreground">{line.label}:</span>
                          <span className="font-medium">{line.value}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
          <WorkOrderFlowBar order={order} onChanged={setOrder} />
        </div>

        {!hidePrices && (
          <div
            className="mx-4 md:mx-6 mt-4 mb-6 rounded-xl border border-primary/20 bg-primary/5 px-5 py-4
                       flex flex-wrap items-center justify-between gap-3 print:mx-0"
          >
            <div className="flex flex-wrap items-center gap-3">
              <Receipt className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              <span className="text-base font-semibold text-foreground">الإجمالي الكلي</span>
              {order.price_profile && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-200">
                  ملف السعر: {formatPriceProfileLabel(order.price_profile) ?? order.price_profile}
                </span>
              )}
              {order.payment_type && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    order.payment_type === 'from_balance'
                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                      : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                  }`}
                >
                  {order.payment_type === 'from_balance' ? 'من الرصيد' : 'دفع فوري'}
                </span>
              )}
            </div>
            <span className="text-2xl font-bold tabular-nums text-primary">
              {(order.total != null ? Number(order.total) : 0).toFixed(2)} ج.م
            </span>
          </div>
        )}
      </main>
    </div>
  )
}

function InfoCard({
  icon,
  label,
  value,
  truncate = false,
}: {
  icon: React.ReactNode
  label: string
  value: string
  truncate?: boolean
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-3 flex flex-col gap-1.5 shadow-sm">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>
        <span className="text-[11px] font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p
        className={`text-sm font-semibold text-foreground leading-snug ${
          truncate ? 'line-clamp-2' : ''
        }`}
      >
        {value}
      </p>
    </div>
  )
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: 'مسودة', cls: 'bg-muted text-muted-foreground' },
    confirmed: { label: 'مؤكد', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/35 dark:text-blue-300' },
    completed: { label: 'مكتمل', cls: 'bg-green-100 text-green-700 dark:bg-green-900/35 dark:text-green-300' },
    cancelled: { label: 'ملغى', cls: 'bg-red-100 text-red-700 dark:bg-red-900/35 dark:text-red-300' },
    pending: { label: 'في الانتظار', cls: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-900/30 dark:text-yellow-200' },
  }
  const v =
    map[String(status)] ??
    ({
      label: String(status || '—'),
      cls: 'bg-muted text-muted-foreground',
    } as { label: string; cls: string })
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.cls}`}>{v.label}</span>
}

function PrintMenu({ order }: { order: WorkOrder }) {
  const [open, setOpen] = useState(false)
  const [printing, setPrinting] = useState<string | null>(null)

  async function handlePrint(type: 'barcodes' | 'receipt') {
    setPrinting(type)
    try {
      if (type === 'barcodes') {
        await reprintOperationBarcodes(order.id)
      } else if (type === 'receipt') {
        await openWorkOrderPdfAuthenticatedTab(order.id)
      }
    } finally {
      setPrinting(null)
      setOpen(false)
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} dir="rtl">
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 border-border/70">
          <Printer className="h-3.5 w-3.5" />
          طباعة
          <ChevronDown className="h-3 w-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem disabled={printing === 'barcodes'} onClick={() => void handlePrint('barcodes')} className="gap-2">
          <ScanBarcode className="h-3.5 w-3.5 shrink-0" />
          {printing === 'barcodes' ? 'جارٍ الطباعة...' : 'طباعة بارکودات العمليات'}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={printing === 'receipt'} onClick={() => void handlePrint('receipt')} className="gap-2">
          <Receipt className="h-3.5 w-3.5 shrink-0" />
          {printing === 'receipt' ? 'جارٍ الفتح...' : 'طباعة الإيصال / الفاتورة'}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!order.barcode_value}
          onClick={() => {
            openWorkOrderLinearBarcodePrintWindow(order)
            setOpen(false)
          }}
          className="gap-2"
        >
          <QrCode className="h-3.5 w-3.5 shrink-0" />
          طباعة باركود أمر الشغل
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
