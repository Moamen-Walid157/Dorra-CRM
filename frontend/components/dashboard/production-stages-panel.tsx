'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { RefreshCw, User, Calendar, AlertCircle, ExternalLink } from 'lucide-react'
import {
  printerGroupApi,
  type PrinterGroup,
  type PrinterGroupProductionData,
  type ProductionQueueRow,
  type WorkOrderItem,
  type WorkOrder,
} from '@/lib/api'
import { ProductionItemDetailPanel } from '@/components/dashboard/production-stages/ProductionItemDetailPanel'
import type { InventoryStandCell } from '@/lib/types/inventory-stands'

/** ألوان ثابتة للتبويبات قبل تحميل بيانات الماكينات المرتبطة */
const GROUP_TAB_COLORS = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#6366f1']

function tabAccentForGroup(groupId: number): string {
  return GROUP_TAB_COLORS[Math.abs(groupId) % GROUP_TAB_COLORS.length]
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function ExecutionStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    completed:   { label: 'مكتمل',      cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    in_progress: { label: 'قيد التنفيذ', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
    not_started: { label: 'لم يبدأ',    cls: 'bg-gray-100 text-gray-600 border-gray-200' },
  }
  const { label, cls } = map[status] ?? map.not_started
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  )
}

function formatDeliveryDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'بدون تاريخ'
  return new Date(dateStr).toLocaleDateString('ar-EG', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

function ItemQueueStatusBadge({ status }: { status: ProductionQueueRow['item_status'] }) {
  const map: Record<ProductionQueueRow['item_status'], { label: string; cls: string }> = {
    completed: { label: 'مكتمل', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    in_progress: { label: 'قيد التنفيذ', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
    pending: { label: 'في الانتظار', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
    waiting: { label: 'مؤجّل', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  }
  const { label, cls } = map[status] ?? map.pending
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Panel — مصدر التبويبات: مجموعات الطابعات (إعدادات ما قبل الانتاج)
// ─────────────────────────────────────────────────────────────────────────────

export function ProductionStagesPanel() {
  const [printerGroups, setPrinterGroups]       = useState<PrinterGroup[]>([])
  const [activePrinterGroupId, setActivePrinterGroupId] = useState<number | null>(null)
  const [panelData, setPanelData]               = useState<PrinterGroupProductionData | null>(null)
  const [selectedItem, setSelectedItem] = useState<
    (WorkOrderItem & {
      work_order: WorkOrder & { main_stand_cell: InventoryStandCell | null }
      stand_cell: InventoryStandCell | null
    }) | null
  >(null)
  const [loading, setLoading]                   = useState(true)
  const [detailLoading, setDetailLoading]       = useState(false)
  const detailRef = useRef<HTMLDivElement>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    printerGroupApi
      .getAll()
      .then((res) => {
        if (res.success && res.data) {
          setPrinterGroups(res.data)
          if (res.data.length > 0) setActivePrinterGroupId(res.data[0].id)
        }
      })
      .catch(() => {
        ;(window as any).showToast?.('فشل تحميل مجموعات الطابعات', 'error')
      })
      .finally(() => setLoading(false))
  }, [])

  const fetchPanelData = useCallback(async (groupId: number, silent = false) => {
    if (!silent) setDetailLoading(true)
    try {
      const res = await printerGroupApi.getProductionWorkOrders(groupId)
      if (res.success && res.data) {
        setPanelData(res.data)
      }
    } catch {
      if (!silent) (window as any).showToast?.('فشل تحميل أوامر الشغل', 'error')
    } finally {
      if (!silent) setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activePrinterGroupId == null) return
    setSelectedItem(null)
    void fetchPanelData(activePrinterGroupId)

    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => void fetchPanelData(activePrinterGroupId, true), 30_000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [activePrinterGroupId, fetchPanelData])

  const activeGroup = printerGroups.find((g) => g.id === activePrinterGroupId)
  const accentColor =
    panelData?.accent_color ??
    (activePrinterGroupId != null ? tabAccentForGroup(activePrinterGroupId) : '#6366f1')

  const machineIdsForFilter = panelData?.machines.map((m) => m.id) ?? []

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20" dir="rtl">
        <RefreshCw className="w-8 h-8 animate-spin text-gray-400" />
        <span className="mr-3 text-gray-500">جاري تحميل مجموعات الطابعات…</span>
      </div>
    )
  }

  if (printerGroups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center" dir="rtl">
        <AlertCircle className="w-12 h-12 text-gray-300 mb-3" />
        <p className="font-semibold text-gray-600">لا توجد مجموعات طابعات</p>
        <p className="text-sm text-gray-400 mt-1">
          أضف مجموعات من: التشغيل ← إعدادات ما قبل الانتاج ← إدارة مجموعات الطابعات
        </p>
      </div>
    )
  }

  return (
    <div dir="rtl" className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">مراحل الانتاج</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          تتبع التنفيذ حسب مجموعات الطابعات (إعدادات ما قبل الانتاج — إدارة مجموعات الطابعات)
        </p>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2">
        {printerGroups.map((group) => {
          const isActive = activePrinterGroupId === group.id
          const tabColor = isActive ? accentColor : tabAccentForGroup(group.id)
          const badgeCount =
            isActive && panelData?.active_items_count != null ? panelData.active_items_count : null

          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setActivePrinterGroupId(group.id)}
              className={[
                'flex-shrink-0 flex items-center gap-2 px-4 py-3 rounded-xl border-2',
                'font-semibold text-sm transition-all duration-200 whitespace-nowrap',
                isActive
                  ? 'border-current shadow-md'
                  : 'border-gray-200 bg-white hover:border-gray-300 text-gray-700',
              ].join(' ')}
              style={
                isActive
                  ? {
                      borderColor: tabColor,
                      backgroundColor: tabColor + '18',
                      color: tabColor,
                    }
                  : {}
              }
            >
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: tabColor }}
              />
              {group.name}
              {badgeCount != null && badgeCount > 0 && (
                <span
                  className="text-xs px-2 py-0.5 rounded-full text-white font-bold"
                  style={{ backgroundColor: tabColor }}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {activeGroup && (
        <div>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h3 className="font-semibold text-gray-800">
              أوامر الشغل النشطة لمجموعة:{' '}
              <span style={{ color: accentColor }}>{activeGroup.name}</span>
            </h3>
            {detailLoading && <RefreshCw className="w-4 h-4 animate-spin text-gray-400" />}
          </div>

          {!detailLoading && (!panelData || (panelData.production_queue ?? []).length === 0) ? (
            <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl bg-white">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl"
                style={{ backgroundColor: accentColor + '20' }}
              >
                <span style={{ color: accentColor }}>✨</span>
              </div>
              <p className="font-semibold text-gray-700">لا توجد أوامر شغل مرتبطة</p>
              <p className="text-sm text-gray-400 mt-1">لا توجد عناصر تتبع لهذه المجموعة حالياً.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(panelData?.production_queue ?? []).map((row) => {
                const wo = row.work_order
                const clientName = wo?.client?.name ?? row.client_name ?? "—"
                const itemCell = row.stand_cell ? `${row.stand_cell.row_label}${row.stand_cell.col_label}` : "—"
                const mainCell = wo?.main_stand_cell ? `${wo.main_stand_cell.row_label}${wo.main_stand_cell.col_label}` : "—"

                return (
                  <button
                    key={row.id}
                    type="button"
                    className="w-full text-right rounded-xl border bg-white p-4 hover:shadow-sm hover:border-primary/30 transition-all duration-150"
                    onClick={() => {
                      if (!wo) return
                      const mapped: WorkOrderItem & {
                        work_order: WorkOrder & { main_stand_cell: InventoryStandCell | null }
                        stand_cell: InventoryStandCell | null
                      } = {
                        id: row.id,
                        work_order_id: row.work_order_id,
                        machine_id: row.machine_id,
                        item_name: row.item_name,
                        quantity: row.quantity,
                        process_steps: row.process_steps ?? [],
                        item_status: row.item_status,
                        machine_slot_id: row.machine_slot_id ?? null,
                        machine_slot_label: row.machine_slot_label ?? null,
                        sort_order: row.sort_order,
                        printer_group_id: row.printer_group_id ?? null,
                        stand_id: row.stand_id ?? null,
                        cell_id: row.cell_id ?? null,
                        stand_cell: (row.stand_cell ?? null) as InventoryStandCell | null,
                        work_order: wo as WorkOrder & { main_stand_cell: InventoryStandCell | null },
                      }
                      setSelectedItem(mapped)
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-gray-900 font-mono">
                          {wo?.invoice_number ?? '—'}
                        </div>
                        <div className="text-sm text-gray-600 mt-0.5 truncate">
                          {row.item_name} · {clientName}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          التسليم: {formatDeliveryDate(wo?.delivery_date)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <ItemQueueStatusBadge status={row.item_status} />
                        <span className="text-gray-400">←</span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2 py-1 rounded-full border bg-[#185FA5] text-[#E6F1FB]">
                        رف الماكينة: {itemCell}
                      </span>
                      <span className="px-2 py-1 rounded-full border bg-[#1D9E75] text-[#E1F5EE]">
                        الرف الرئيسي: {mainCell}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Per-item detail panel (fix: show only clicked item) */}
      {selectedItem && activeGroup && (
        <ProductionItemDetailPanel
          item={selectedItem}
          printerGroupName={activeGroup.name}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  )
}
