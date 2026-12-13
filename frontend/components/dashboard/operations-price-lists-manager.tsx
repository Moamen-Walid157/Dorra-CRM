"use client"

import React, { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SectionLoader } from "@/components/ui/section-loader"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { priceListApi, type PriceListDataMap } from "@/lib/api"
import {
  materialPricingApi,
  generalPrintPricingApi,
  generalCopyPricingApi,
  generalScanPricingApi,
  slovanPricingApi,
  bindingPricingApi,
  coverSizePricingApi,
  rigPricingApi,
  servicesPricingApi,
  printerGroupApi,
} from "@/lib/api"
import type { Product } from "@/lib/api"
import { ListChecks, Plus, Save, Trash2, Pencil, Eye } from "lucide-react"
import { cn } from "@/lib/utils"

export interface PriceListItemRow {
  key: string
  source: string
  label: string
  mainPrice: string
}

interface OperationsPriceListsManagerProps {
  products: Product[]
}

export function OperationsPriceListsManager({ products }: OperationsPriceListsManagerProps) {
  const [allItems, setAllItems] = useState<PriceListItemRow[]>([])
  const [loadingItems, setLoadingItems] = useState(true)
  const [lists, setLists] = useState<{ id: number; title: string; addedDate?: string }[]>([])
  const [loadingLists, setLoadingLists] = useState(true)
  const [selectedListId, setSelectedListId] = useState<number | null>(null)
  const [listTitle, setListTitle] = useState("")
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newListName, setNewListName] = useState("")
  const [addItemOpen, setAddItemOpen] = useState(false)
  const [addItemSearch, setAddItemSearch] = useState("")
  const [addItemSelected, setAddItemSelected] = useState<Set<string>>(new Set())
  const [editingName, setEditingName] = useState(false)
  const [listDataLoading, setListDataLoading] = useState(false)

  const loadAllItems = useCallback(async () => {
    setLoadingItems(true)
    try {
      const [
        matRes,
        printRes,
        copyRes,
        scanRes,
        slovanRes,
        bindingRes,
        coverRes,
        rigRes,
        servicesRes,
        pgRes,
      ] = await Promise.all([
        materialPricingApi.getAll(),
        generalPrintPricingApi.getAll(),
        generalCopyPricingApi.getAll(),
        generalScanPricingApi.getAll(),
        slovanPricingApi.getAll(),
        bindingPricingApi.getAll(),
        coverSizePricingApi.getAll(),
        rigPricingApi.getAll(),
        servicesPricingApi.getAll(),
        printerGroupApi.getAll(),
      ])

      const rows: PriceListItemRow[] = []

      if (matRes.success && matRes.data?.length) {
        matRes.data.forEach((item: { id: string; material_label?: string; materialLabel?: string; size?: string; sizeLabel?: string; price: string }) => {
          rows.push({
            key: `material_${item.id}`,
            source: "إعدادات ما قبل الانتاج - خامات الطباعة",
            label: [item.materialLabel ?? item.material_label, item.sizeLabel ?? item.size].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (printRes.success && printRes.data?.length) {
        (printRes.data as { id: string; sizeLabel?: string; colorLabel?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `print_${item.id}`,
            source: "إعدادات ما قبل الانتاج - الطباعة",
            label: [item.sizeLabel, item.colorLabel].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (copyRes.success && copyRes.data?.length) {
        (copyRes.data as { id: string; sizeLabel?: string; colorLabel?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `copy_${item.id}`,
            source: "إعدادات ما قبل الانتاج - التصوير",
            label: [item.sizeLabel, item.colorLabel].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (scanRes.success && scanRes.data?.length) {
        (scanRes.data as { id: string; sizeLabel?: string; colorLabel?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `scan_${item.id}`,
            source: "إعدادات ما قبل الانتاج - Scan",
            label: [item.sizeLabel, item.colorLabel].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (slovanRes.success && slovanRes.data?.length) {
        (slovanRes.data as { id: string; typeLabel?: string; sizeLabel?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `slovan_${item.id}`,
            source: "إعدادات ما قبل الانتاج - السلوفان",
            label: [item.typeLabel, item.sizeLabel].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (bindingRes.success && bindingRes.data?.length) {
        (bindingRes.data as { id: string; typeLabel?: string; sizeLabel?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `binding_${item.id}`,
            source: "إعدادات ما قبل الانتاج - التجليد",
            label: [item.typeLabel, item.sizeLabel].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (coverRes.success && coverRes.data?.length) {
        (coverRes.data as { id: string; sizeLabel?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `cover_${item.id}`,
            source: "إعدادات ما قبل الانتاج - الغلاف",
            label: item.sizeLabel ?? String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (rigRes.success && rigRes.data?.length) {
        (rigRes.data as { id: string; typeLabel?: string; price?: string }[]).forEach((item) => {
          rows.push({
            key: `rig_${item.id}`,
            source: "إعدادات ما قبل الانتاج - الريجة",
            label: item.typeLabel ?? String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (servicesRes.success && servicesRes.data?.length) {
        (servicesRes.data as { id: string; group?: string; service?: string; price: string }[]).forEach((item) => {
          rows.push({
            key: `service_${item.id}`,
            source: "إعدادات ما قبل الانتاج - الخدمات",
            label: [item.group, item.service].filter(Boolean).join(" - ") || String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      if (pgRes.success && pgRes.data?.length) {
        pgRes.data.forEach((item: { id: number; name: string; price: number }) => {
          rows.push({
            key: `printer_${item.id}`,
            source: "إعدادات ما قبل الانتاج - مجموعة الماكينات",
            label: item.name ?? String(item.id),
            mainPrice: String(item.price ?? ""),
          })
        })
      }

      products.forEach((p) => {
        rows.push({
          key: `product_${p.id}`,
          source: "المنتجات",
          label: p.name ?? String(p.id),
          mainPrice: p.total_price != null ? String(p.total_price) : "",
        })
      })

      setAllItems(rows)
    } finally {
      setLoadingItems(false)
    }
  }, [products])

  useEffect(() => {
    loadAllItems()
  }, [loadAllItems])

  const loadLists = useCallback(() => {
    setLoadingLists(true)
    priceListApi.getAll().then((res) => {
      setLoadingLists(false)
      if (res.success && res.data && Array.isArray(res.data)) {
        setLists(
          res.data.map((p: { id: number | string; title?: string; addedDate?: string }) => ({
            id: typeof p.id === "string" ? parseInt(p.id, 10) : p.id,
            title: p.title ?? "",
            addedDate: p.addedDate ?? "",
          }))
        )
      } else {
        setLists([])
      }
    }).catch(() => setLoadingLists(false))
  }, [])

  useEffect(() => {
    loadLists()
  }, [loadLists])

  useEffect(() => {
    if (selectedListId == null) {
      setListTitle("")
      setSelectedKeys(new Set())
      setOverrides({})
      setEditingName(false)
      return
    }
    const list = lists.find((l) => l.id === selectedListId)
    if (list) setListTitle(list.title)
    setListDataLoading(true)
    priceListApi.getData(selectedListId).then((res) => {
      setListDataLoading(false)
      if (res.success && res.data?.itemsOverrides) {
        const keys = Object.keys(res.data.itemsOverrides)
        setSelectedKeys(new Set(keys))
        setOverrides({ ...res.data.itemsOverrides })
      } else {
        setSelectedKeys(new Set())
        setOverrides({})
      }
    }).catch(() => {
      setListDataLoading(false)
      setSelectedKeys(new Set())
      setOverrides({})
    })
  }, [selectedListId, lists])

  const handleCreateList = async () => {
    const name = newListName.trim()
    if (!name) {
      ;(window as any).showToast?.("أدخل اسم قائمة الاسعار", "error")
      return
    }
    setSaving(true)
    const res = await priceListApi.create({ title: name, type: "special" })
    setSaving(false)
    if (res.success && res.data) {
      ;(window as any).showToast?.("تم إنشاء القائمة", "success")
      setNewListName("")
      setCreating(false)
      loadLists()
      setSelectedListId(typeof res.data.id === "string" ? parseInt(res.data.id, 10) : res.data.id)
    } else {
      ;(window as any).showToast?.(res.message ?? "فشل الإنشاء", "error")
    }
  }

  const toggleItemInList = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
    setOverrides((prev) => {
      const item = allItems.find((i) => i.key === key)
      if (!item) return prev
      const next = { ...prev }
      if (!next[key]) next[key] = item.mainPrice
      return next
    })
  }

  const setOverridePrice = (key: string, value: string) => {
    setOverrides((prev) => ({ ...prev, [key]: value }))
  }

  const removeItemFromList = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      next.delete(key)
      return next
    })
    setOverrides((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const addItemsToList = (keysToAdd: string[]) => {
    if (!keysToAdd.length) return
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      keysToAdd.forEach((k) => next.add(k))
      return next
    })
    setOverrides((prev) => {
      const next = { ...prev }
      keysToAdd.forEach((key) => {
        const item = allItems.find((i) => i.key === key)
        if (item && next[key] === undefined) next[key] = item.mainPrice
      })
      return next
    })
    setAddItemOpen(false)
    setAddItemSearch("")
    setAddItemSelected(new Set())
  }

  const saveListData = async () => {
    if (selectedListId == null) return
    setSaving(true)
    const existingRes = await priceListApi.getData(selectedListId)
    const existing: PriceListDataMap = existingRes.success && existingRes.data ? existingRes.data : {}
    const itemsOverrides: Record<string, string> = {}
    selectedKeys.forEach((key) => {
      const val = overrides[key]
      if (val !== undefined && val !== "") itemsOverrides[key] = String(val).trim()
    })
    const res = await priceListApi.putAllData(selectedListId, { ...existing, itemsOverrides })
    setSaving(false)
    if (res.success) {
      ;(window as any).showToast?.("تم حفظ قائمة الاسعار", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "فشل الحفظ", "error")
    }
  }

  const updateListTitle = async () => {
    if (selectedListId == null || !listTitle.trim()) return
    setSaving(true)
    const res = await priceListApi.update(selectedListId, { title: listTitle.trim() })
    setSaving(false)
    if (res.success) {
      ;(window as any).showToast?.("تم تحديث الاسم", "success")
      loadLists()
    } else {
      ;(window as any).showToast?.(res.message ?? "فشل التحديث", "error")
    }
  }

  const selectedRows = allItems.filter((r) => selectedKeys.has(r.key))
  const availableToAdd = allItems.filter(
    (r) => !selectedKeys.has(r.key) && (r.label.toLowerCase().includes(addItemSearch.trim().toLowerCase()) || r.source.includes(addItemSearch.trim()))
  )

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">قوائم الاسعار</h2>
        <p className="text-slate-600">إنشاء قائمة اسعار وعرضها مع إضافة البنود وتعديل الاسعار داخل القائمة فقط (لا يؤثر على السعر الأساسي للبند)</p>
      </div>

      {loadingItems && <p className="text-slate-500">جاري تحميل البنود...</p>}

      {/* إنشاء قائمة جديدة */}
      <Card className="border border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Plus className="h-5 w-5" />
            إنشاء قائمة اسعار جديدة
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!creating ? (
            <Button
              type="button"
              onClick={() => setCreating(true)}
              variant="outline"
              className="gap-2 border-slate-300"
            >
              <Plus className="h-4 w-4" />
              إنشاء قائمة
            </Button>
          ) : (
            <div className="space-y-3 flex flex-wrap items-end gap-3">
              <div className="min-w-[200px]">
                <Label className="block mb-1 text-sm font-semibold">اسم قائمة الاسعار</Label>
                <Input
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="اسم القائمة"
                  className="rounded-lg border-slate-200"
                />
              </div>
              <div className="flex gap-2">
                <Button type="button" onClick={handleCreateList} disabled={saving} className="gap-1 bg-[#3639A6] hover:bg-[#2a2d85] text-white">
                  {saving ? "جاري الإنشاء..." : "إنشاء"}
                </Button>
                <Button type="button" variant="outline" onClick={() => { setCreating(false); setNewListName("") }}>
                  إلغاء
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* قائمة القوائم - اضغط لعرض */}
      <Card className="border border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">قوائم الاسعار</CardTitle>
          <p className="text-sm text-slate-600">اضغط على عرض لمشاهدة القائمة كاملاً وإضافة البنود وتعديلها</p>
        </CardHeader>
        <CardContent>
          {loadingLists ? (
            <SectionLoader variant="compact" className="py-4" />
          ) : lists.length === 0 ? (
            <p className="text-slate-500 text-sm">لا توجد قوائم. أنشئ قائمة أعلاه.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {lists.map((l) => (
                <Card
                  key={l.id}
                  className={cn(
                    "cursor-pointer border-2 transition-all min-w-[180px]",
                    selectedListId === l.id ? "border-[#3639A6] bg-slate-50" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                  )}
                  onClick={() => setSelectedListId(l.id)}
                >
                  <CardContent className="p-4 flex flex-col gap-2">
                    <span className="font-semibold text-slate-900 truncate" title={l.title}>{l.title}</span>
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1 w-full bg-[#3639A6] hover:bg-[#2a2d85] text-white"
                      onClick={(e) => { e.stopPropagation(); setSelectedListId(l.id) }}
                    >
                      <Eye className="h-4 w-4" />
                      عرض
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* عرض القائمة كاملاً عند اختيارها */}
      {selectedListId != null && (
        <Card className="border-2 border-[#3639A6]/30 bg-white shadow-md">
          <CardHeader className="pb-2 flex flex-row flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
              {editingName ? (
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <Input
                    value={listTitle}
                    onChange={(e) => setListTitle(e.target.value)}
                    placeholder="اسم قائمة الاسعار"
                    className="rounded-lg border-slate-200 max-w-xs"
                    onKeyDown={(e) => e.key === "Enter" && updateListTitle()}
                  />
                  <Button type="button" size="sm" onClick={updateListTitle} disabled={saving}>حفظ الاسم</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditingName(false)}>إلغاء</Button>
                </div>
              ) : (
                <>
                  <CardTitle className="text-xl flex items-center gap-2">
                    <ListChecks className="h-5 w-5" />
                    {listTitle || "قائمة الاسعار"}
                  </CardTitle>
                  <Button type="button" size="sm" variant="outline" className="gap-1 w-fit" onClick={() => setEditingName(true)}>
                    <Pencil className="h-4 w-4" />
                    تعديل الاسم
                  </Button>
                </>
              )}
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button
                type="button"
                onClick={() => setAddItemOpen(true)}
                className="gap-2 bg-[#3639A6] hover:bg-[#2a2d85] text-white"
              >
                <Plus className="h-4 w-4" />
                إضافة بند
              </Button>
              <Button type="button" variant="outline" onClick={() => setSelectedListId(null)}>
                إغلاق
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">الاسعار المعدّلة هنا تطبق داخل هذه القائمة فقط ولا تغيّر السعر الأساسي للبند.</p>

            {listDataLoading ? (
              <p className="text-slate-500 py-4">جاري تحميل القائمة...</p>
            ) : selectedRows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center text-slate-600">
                لا توجد بنود في هذه القائمة. اضغط &quot;إضافة بند&quot; لإضافة بنود من إعدادات ما قبل الانتاج أو المنتجات.
              </div>
            ) : (
              <>
                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="p-2 font-semibold">#</th>
                        <th className="p-2 font-semibold">المصدر</th>
                        <th className="p-2 font-semibold">البند</th>
                        <th className="p-2 font-semibold">السعر الأساسي</th>
                        <th className="p-2 font-semibold">سعر في القائمة</th>
                        <th className="p-2 w-20">حذف</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRows.map((row, idx) => (
                        <tr key={row.key} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="p-2 text-slate-500">{idx + 1}</td>
                          <td className="p-2 text-slate-700">{row.source}</td>
                          <td className="p-2 font-medium">{row.label}</td>
                          <td className="p-2 text-slate-600">{row.mainPrice}</td>
                          <td className="p-2">
                            <Input
                              type="text"
                              inputMode="decimal"
                              value={overrides[row.key] ?? row.mainPrice}
                              onChange={(e) => setOverridePrice(row.key, e.target.value)}
                              className="w-28 rounded border-slate-200 text-sm h-8"
                            />
                          </td>
                          <td className="p-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                              onClick={() => removeItemFromList(row.key)}
                              title="حذف من القائمة"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end">
                  <Button type="button" onClick={saveListData} disabled={saving} className="gap-2 bg-[#3639A6] hover:bg-[#2a2d85] text-white">
                    <Save className="h-4 w-4" />
                    {saving ? "جاري الحفظ..." : "حفظ قائمة الاسعار"}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* نافذة إضافة بند */}
      <Dialog open={addItemOpen} onOpenChange={setAddItemOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col" dir="rtl">
          <DialogHeader>
            <DialogTitle>إضافة بند إلى القائمة</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 flex-1 min-h-0 flex flex-col">
            <Input
              placeholder="بحث (اسم البند أو المصدر)..."
              value={addItemSearch}
              onChange={(e) => setAddItemSearch(e.target.value)}
              className="rounded-lg border-slate-200"
            />
            <div className="border border-slate-200 rounded-lg overflow-hidden flex-1 min-h-[200px] overflow-y-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-100 sticky top-0">
                  <tr>
                    <th className="p-2 w-10">
                      <input
                        type="checkbox"
                        checked={availableToAdd.length > 0 && availableToAdd.every((r) => addItemSelected.has(r.key))}
                        onChange={(e) => {
                          if (e.target.checked) setAddItemSelected(new Set(availableToAdd.map((r) => r.key)))
                          else setAddItemSelected(new Set())
                        }}
                        className="rounded border-slate-300"
                      />
                    </th>
                    <th className="p-2 font-semibold">المصدر</th>
                    <th className="p-2 font-semibold">البند</th>
                    <th className="p-2 font-semibold">السعر الأساسي</th>
                  </tr>
                </thead>
                <tbody>
                  {availableToAdd.length === 0 ? (
                    <tr><td colSpan={4} className="p-4 text-center text-slate-500">لا توجد بنود متاحة أو مطابقة للبحث</td></tr>
                  ) : (
                    availableToAdd.map((row) => (
                      <tr key={row.key} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-2">
                          <input
                            type="checkbox"
                            checked={addItemSelected.has(row.key)}
                            onChange={() => {
                              setAddItemSelected((prev) => {
                                const next = new Set(prev)
                                if (next.has(row.key)) next.delete(row.key)
                                else next.add(row.key)
                                return next
                              })
                            }}
                            className="rounded border-slate-300"
                          />
                        </td>
                        <td className="p-2 text-slate-700">{row.source}</td>
                        <td className="p-2 font-medium">{row.label}</td>
                        <td className="p-2 text-slate-600">{row.mainPrice}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <DialogFooter className="gap-2 flex-shrink-0">
            <Button type="button" variant="outline" onClick={() => { setAddItemOpen(false); setAddItemSearch(""); setAddItemSelected(new Set()) }}>
              إلغاء
            </Button>
            <Button
              type="button"
              className="bg-[#3639A6] hover:bg-[#2a2d85] text-white"
              onClick={() => addItemsToList(Array.from(addItemSelected))}
              disabled={addItemSelected.size === 0}
            >
              إضافة المحدد ({addItemSelected.size})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
