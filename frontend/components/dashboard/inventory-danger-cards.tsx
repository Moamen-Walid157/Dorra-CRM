"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Package } from "lucide-react"
import { materialInventoryApi, materialStockName } from "@/lib/material-inventory"
import { playLowStockAlarm } from "@/lib/low-stock-alarm"

interface LowStockItem {
  sizeName: string
  farkhTypeLabel: string
  quantity: number
  productSizeId: number
  farkhType: string
  minimum: number
  unit: string
}

interface InventoryDangerCardsProps {
  /** Called when user clicks "فتح محتويات المخازن" to navigate */
  onGoToInventory?: () => void
}

export function InventoryDangerCards({ onGoToInventory }: InventoryDangerCardsProps) {
  const [items, setItems] = useState<LowStockItem[]>([])
  const [loading, setLoading] = useState(true)
  const hasPlayedAlarmRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    materialInventoryApi.catalog(0).then((res) => {
      if (cancelled) return
      if (!res.success || !res.data || !Array.isArray(res.data.rows)) return
      // Alert only for materials whose stock has been recorded at least once.
      const low: LowStockItem[] = res.data.rows
        .filter((r) => r.id != null && r.quantity <= r.min_alert_quantity)
        .map((r) => ({
          sizeName: materialStockName(r),
          farkhTypeLabel: `المقاس: ${r.size_name}`,
          quantity: r.quantity,
          productSizeId: r.product_size_id,
          farkhType: String(r.product_material_id),
          minimum: r.min_alert_quantity,
          unit: r.unit,
        }))
      setItems(low)
      if (low.length > 0 && !hasPlayedAlarmRef.current) {
        hasPlayedAlarmRef.current = true
        playLowStockAlarm()
      }
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  if (loading) return null
  if (items.length === 0) return null

  return (
    <Card className="border-2 border-red-400 bg-red-50/50 shadow-md">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-6 w-6 text-red-600" />
          <CardTitle className="text-lg font-semibold text-red-800">تنبيه: مخزون منخفض</CardTitle>
        </div>
        <p className="text-sm text-red-700 mt-1">
          الخامات التالية وصلت إلى حد التنبيه المحدد لها — يرجى التزويد
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((it, idx) => (
            <Card
              key={`${it.farkhType}-${it.productSizeId}-${idx}`}
              className="border-2 border-red-300 bg-red-50 shadow-sm"
            >
              <CardHeader className="pb-1 pt-4 px-4">
                <CardTitle className="text-base flex items-center gap-2 text-red-900">
                  <Package className="h-4 w-4 text-red-600" />
                  {it.sizeName}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <p className="text-xs text-red-700 mb-1">{it.farkhTypeLabel}</p>
                <p className="text-2xl font-bold text-red-800">{it.quantity}</p>
                <p className="text-xs text-red-600">{it.unit} — حد التنبيه {it.minimum}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        {onGoToInventory && (
          <Button
            type="button"
            variant="outline"
            className="border-red-300 text-red-800 hover:bg-red-100"
            onClick={onGoToInventory}
          >
            فتح مخزون الخامات
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
