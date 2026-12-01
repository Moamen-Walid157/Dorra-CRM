"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Package } from "lucide-react"
import { storeContentsApi, productSizeApi } from "@/lib/api"
import { playLowStockAlarm } from "@/lib/low-stock-alarm"

const LOW_STOCK_THRESHOLD = 20

const FARKH_TYPE_LABELS: Record<string, string> = {
  "geer-88-66": "جاير 88×66",
  "kamel-70-100": "كامل 70×100",
  "teba-geer-80-60": "طبع جاير 80×60",
}

interface LowStockItem {
  sizeName: string
  farkhTypeLabel: string
  quantity: number
  productSizeId: number
  farkhType: string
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
    Promise.all([storeContentsApi.getTotals({ store_type: 'company' }), productSizeApi.getAll()]).then(
      ([totalsRes, sizesRes]) => {
        if (cancelled) return
        if (!totalsRes.success || !totalsRes.data || !sizesRes.success || !sizesRes.data) {
          setLoading(false)
          return
        }
        const rows = totalsRes.data as { farkh_type: string; product_size_id: number; quantity: number }[]
        const sizes = sizesRes.data as { id: number; name: string }[]
        const sizeMap = Object.fromEntries(sizes.map((s) => [String(s.id), s.name]))
        const low: LowStockItem[] = []
        rows.forEach((r) => {
          if (r.quantity <= LOW_STOCK_THRESHOLD) {
            low.push({
              sizeName: sizeMap[String(r.product_size_id)] ?? `مقاس #${r.product_size_id}`,
              farkhTypeLabel: FARKH_TYPE_LABELS[r.farkh_type] ?? r.farkh_type,
              quantity: r.quantity,
              productSizeId: r.product_size_id,
              farkhType: r.farkh_type,
            })
          }
        })
        setItems(low)
        // Play alarm when opening home or التشغيل tab and there is low stock (once per mount)
        if (low.length > 0 && !hasPlayedAlarmRef.current) {
          hasPlayedAlarmRef.current = true
          playLowStockAlarm()
        }
      }
    ).finally(() => { if (!cancelled) setLoading(false) })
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
          المقاسات التالية عند {LOW_STOCK_THRESHOLD} أو أقل — يرجى التزويد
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
                <p className="text-xs text-red-600">الكمية الحالية</p>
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
            فتح محتويات المخازن
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
