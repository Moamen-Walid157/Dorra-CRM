"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { inventoryTypesApi, type InventoryTypeItem } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

/**
 * Displays محتويات المخازن: fetches and lists انواع المخزون (inventory types).
 */
export function StoreContentsList() {
  const [items, setItems] = useState<InventoryTypeItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    inventoryTypesApi.getAll().then((res) => {
      if (res.success && res.data) setItems(res.data)
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="text-center md:text-right">
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">محتويات المخازن</h1>
        <p className="text-slate-500 mt-1 text-sm">انواع المخزون</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">انواع المخزون</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : items.length === 0 ? (
            <p className="text-slate-500 py-4">لا توجد أنواع. أضف أنواعاً من تبويب &quot;انواع المخزون&quot;.</p>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50 border border-slate-100 text-right"
                >
                  <span className="font-medium text-slate-800">{item.name}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
