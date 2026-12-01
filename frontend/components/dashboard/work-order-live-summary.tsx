"use client"

import React, { Fragment } from "react"
import { cn } from "@/lib/utils"
import type { Product } from "@/lib/api"
import { normalizeProductionStepsOrder } from "@/lib/production-steps-order"
import type { PreProductionSection } from "@/components/dashboard/new-invoice-print-form-cards"

const STEP_LABELS: Record<string, string> = {
  طباعة: "الطباعة",
  تجليد: "التجليد",
  غلاف: "الغلاف",
  سلوفان: "السلوفان",
  ريجة: "الريجة",
}

export interface WorkOrderPrintItemSummary {
  id: number
  label: string
  sections: PreProductionSection[]
  total: number
}

export interface WorkOrderServiceLineInput {
  group: string
  service: string
  unitPrice: number
  quantity: number
}

export interface WorkOrderLiveSummaryProps {
  printItems: WorkOrderPrintItemSummary[]
  serviceItems: WorkOrderServiceLineInput[]
  selectedProducts: { productId: number; quantity: number; unitPrice: number }[]
  productsList: Product[]
  hidePrices: boolean
  clientName: string
  deliveryDate: string
  serviceLabelForRow: (row: WorkOrderServiceLineInput) => string
}

export function WorkOrderLiveSummary({
  printItems,
  serviceItems,
  selectedProducts,
  productsList,
  hidePrices,
  clientName,
  deliveryDate,
  serviceLabelForRow,
}: WorkOrderLiveSummaryProps) {
  const printLines = printItems.map((item) => ({
    label: item.label,
    quantity: 1,
    total: item.total,
    source: "print" as const,
  }))

  const serviceLines = serviceItems
    .filter((s) => s.service)
    .map((s) => ({
      label: serviceLabelForRow(s),
      quantity: s.quantity || 1,
      total: Math.round((s.unitPrice || 0) * (s.quantity || 1) * 100) / 100,
      source: "service" as const,
    }))

  const productLines = selectedProducts.map((sp) => {
    const product = productsList.find((p) => p.id === sp.productId)
    const unit = sp.unitPrice ?? product?.total_price ?? 0
    const qty = sp.quantity || 1
    return {
      label: product?.name ?? "منتج",
      quantity: qty,
      total: Math.round(unit * qty * 100) / 100,
      source: "product" as const,
      stepsOrder: normalizeProductionStepsOrder(product?.production_steps_order),
    }
  })

  const grandTotal = [...printLines, ...serviceLines, ...productLines].reduce((acc, l) => acc + (l.total || 0), 0)

  const totalCount = printLines.length + serviceLines.length + productLines.length

  if (totalCount === 0) {
    return (
      <div
        className="border border-dashed border-gray-200 dark:border-gray-700 rounded-2xl p-6 text-center text-sm text-gray-400 dark:text-gray-600"
        dir="rtl"
      >
        لا توجد عناصر بعد — أضف عناصر من تبويبات الطباعة أو الخدمات أو المنتجات الجاهزة
      </div>
    )
  }

  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden" dir="rtl">
      <div className="bg-gray-50 dark:bg-gray-900 px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-gray-800 dark:text-gray-200">ملخص أمر الشغل</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-medium">
            {totalCount} عنصر
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
          {clientName ? <span>العميل: {clientName}</span> : null}
          {deliveryDate ? <span>التسليم: {deliveryDate}</span> : null}
        </div>
      </div>

      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {printLines.length > 0 && (
          <div className="px-5 py-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400">الطباعة</span>
              <span className="text-xs text-gray-400">({printLines.length})</span>
            </div>
            <div className="space-y-1 pr-4">
              {printLines.map((line, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-gray-700 dark:text-gray-300 truncate flex-1 min-w-0">{line.label}</span>
                  <span className="text-gray-400 text-xs shrink-0">×{line.quantity}</span>
                  {!hidePrices && (
                    <span className="text-gray-800 dark:text-gray-200 font-mono text-xs shrink-0">
                      {line.total.toFixed(2)} ج.م
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {serviceLines.length > 0 && (
          <div className="px-5 py-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400">الخدمات</span>
              <span className="text-xs text-gray-400">({serviceLines.length})</span>
            </div>
            <div className="space-y-1 pr-4">
              {serviceLines.map((line, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-gray-700 dark:text-gray-300 truncate flex-1 min-w-0">{line.label}</span>
                  <span className="text-gray-400 text-xs shrink-0">×{line.quantity}</span>
                  {!hidePrices && (
                    <span className="text-gray-800 dark:text-gray-200 font-mono text-xs shrink-0">
                      {line.total.toFixed(2)} ج.م
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {productLines.length > 0 && (
          <div className="px-5 py-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400">منتجات جاهزة</span>
              <span className="text-xs text-gray-400">({productLines.length})</span>
            </div>
            <div className="space-y-2 pr-4">
              {productLines.map((line, idx) => (
                <div key={idx}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-gray-700 dark:text-gray-300 truncate flex-1 min-w-0">{line.label}</span>
                    <span className="text-gray-400 text-xs shrink-0">×{line.quantity}</span>
                    {!hidePrices && (
                      <span className="text-gray-800 dark:text-gray-200 font-mono text-xs shrink-0">
                        {line.total.toFixed(2)} ج.م
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    {normalizeProductionStepsOrder(line.stepsOrder).map((entry, ei) => (
                      <Fragment key={`${idx}-slot-${ei}`}>
                        {ei > 0 && (
                          <span className="text-gray-300 dark:text-gray-700 text-[10px] px-0.5">←</span>
                        )}
                        <span className="inline-flex items-center gap-0.5 flex-wrap">
                          {(typeof entry === "string" ? [entry] : entry).map((key, ki) => (
                            <Fragment key={`${idx}-${ei}-${key}-${ki}`}>
                              {ki > 0 && (
                                <span className="text-violet-500 dark:text-violet-400 text-[9px] font-bold px-0.5">
                                  +
                                </span>
                              )}
                              <span
                                className={cn(
                                  "text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950",
                                  "text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900"
                                )}
                              >
                                {STEP_LABELS[key] ?? key}
                              </span>
                            </Fragment>
                          ))}
                        </span>
                      </Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {!hidePrices && (
        <div className="bg-gray-50 dark:bg-gray-900 px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">الإجمالي</span>
          <span className="text-base font-semibold text-gray-900 dark:text-gray-100 font-mono">
            {grandTotal.toFixed(2)} ج.م
          </span>
        </div>
      )}
    </div>
  )
}
