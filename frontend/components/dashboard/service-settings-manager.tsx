"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SectionLoader } from "@/components/ui/section-loader"
import {
  serviceGroupsApi,
  servicesApi,
  type ServiceGroupItem,
} from "@/lib/api"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Checkbox } from "@/components/ui/checkbox"
import { Pencil, Trash2, Plus, ChevronDown, ChevronUp } from "lucide-react"

export function ServiceSettingsManager() {
  const [groups, setGroups] = useState<ServiceGroupItem[]>([])
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [groupName, setGroupName] = useState("")
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null)
  const [expandedGroupId, setExpandedGroupId] = useState<number | null>(null)
  const [serviceGroupId, setServiceGroupId] = useState("")
  const [serviceName, setServiceName] = useState("")
  const [serviceUnitPrice, setServiceUnitPrice] = useState("")
  const [servicePinPrice, setServicePinPrice] = useState(false)
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ type: "group" | "service"; id: number; name: string } | null>(null)
  const groupFormRef = useRef<HTMLDivElement>(null)
  const serviceFormRef = useRef<HTMLDivElement>(null)

  const loadGroups = () => {
    setGroupsLoading(true)
    serviceGroupsApi.getAll().then((res) => {
      if (res.success && res.data) setGroups(res.data)
    }).finally(() => setGroupsLoading(false))
  }

  useEffect(() => { loadGroups() }, [])

  const resetGroupForm = () => {
    setGroupName("")
    setEditingGroupId(null)
  }
  const resetServiceForm = () => {
    setServiceGroupId("")
    setServiceName("")
    setServiceUnitPrice("")
    setServicePinPrice(false)
    setEditingServiceId(null)
  }

  const handleSaveGroup = async () => {
    if (!groupName.trim()) {
      ;(window as any).showToast?.("اسم المجموعة مطلوب", "error")
      return
    }
    if (editingGroupId) {
      const res = await serviceGroupsApi.update(editingGroupId, { name: groupName.trim() })
      if (res.success) {
        ;(window as any).showToast?.("تم التحديث", "success")
        loadGroups()
        resetGroupForm()
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await serviceGroupsApi.create({ name: groupName.trim(), value: `g-${Date.now()}` })
      if (res.success) {
        ;(window as any).showToast?.("تمت الإضافة", "success")
        loadGroups()
        resetGroupForm()
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
  }

  const handleSaveService = async () => {
    const gid = serviceGroupId ? Number(serviceGroupId) : 0
    if (!gid || !serviceName.trim()) {
      ;(window as any).showToast?.("المجموعة واسم الخدمة مطلوبان", "error")
      return
    }
    const priceVal = serviceUnitPrice.trim() ? parseFloat(serviceUnitPrice) : null
    if (editingServiceId) {
      const res = await servicesApi.update(editingServiceId, {
        name: serviceName.trim(),
        price: priceVal,
        pin_price: servicePinPrice,
      })
      if (res.success) {
        ;(window as any).showToast?.("تم التحديث", "success")
        loadGroups()
        resetServiceForm()
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await servicesApi.create({
        service_group_id: gid,
        name: serviceName.trim(),
        value: `s-${Date.now()}`,
        price: priceVal,
        pin_price: servicePinPrice,
      })
      if (res.success) {
        ;(window as any).showToast?.("تمت الإضافة", "success")
        loadGroups()
        resetServiceForm()
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
  }

  const handleDeleteGroupOrService = async () => {
    if (!deleteTarget) return
    if (deleteTarget.type === "group") {
      const res = await serviceGroupsApi.delete(deleteTarget.id)
      if (res.success) {
        ;(window as any).showToast?.("تم الحذف", "success")
        loadGroups()
        setDeleteTarget(null)
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    } else {
      const res = await servicesApi.delete(deleteTarget.id)
      if (res.success) {
        ;(window as any).showToast?.("تم الحذف", "success")
        loadGroups()
        setDeleteTarget(null)
      } else {
        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
      }
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="text-center md:text-right">
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">إعدادات الخدمات</h1>
        <p className="text-slate-500 mt-1 text-sm">مجموعات الخدمات والخدمات</p>
      </div>

      <Card ref={groupFormRef}>
        <CardHeader>
          <CardTitle className="text-lg">{editingGroupId ? "تعديل مجموعة" : "إضافة مجموعة"}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5">
            <Label>اسم المجموعة</Label>
            <Input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="مثال: طباعة ID" className="w-48" />
          </div>
          <Button onClick={handleSaveGroup} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {editingGroupId ? "حفظ التعديل" : "إضافة مجموعة"}
          </Button>
          {editingGroupId && (
            <Button variant="outline" onClick={resetGroupForm}>إلغاء</Button>
          )}
        </CardContent>
      </Card>

      <Card ref={serviceFormRef}>
        <CardHeader>
          <CardTitle className="text-lg">{editingServiceId ? "تعديل خدمة" : "إضافة خدمة"}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5 w-48">
            <Label>المجموعة</Label>
            <SearchableSelect
              options={groups.map((g) => ({ value: String(g.id), label: g.name }))}
              value={serviceGroupId}
              onValueChange={setServiceGroupId}
              placeholder="— اختر المجموعة —"
              searchPlaceholder="بحث عن مجموعة..."
              emptyOption={{ value: "", label: "— اختر المجموعة —" }}
            />
          </div>
          <div className="space-y-1.5">
            <Label>اسم الخدمة</Label>
            <Input value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="طباعة وجه واحد" className="w-48" />
          </div>
          <div className="space-y-1.5">
            <Label>سعر الوحدة</Label>
            <Input type="number" min={0} step={0.01} value={serviceUnitPrice} onChange={(e) => setServiceUnitPrice(e.target.value)} placeholder="0" className="w-28" />
          </div>
          <div className="flex items-center gap-2 pt-6">
            <Checkbox
              id="service-pin-price"
              checked={servicePinPrice}
              onCheckedChange={(c) => setServicePinPrice(Boolean(c))}
            />
            <label htmlFor="service-pin-price" className="text-xs text-muted-foreground cursor-pointer whitespace-nowrap">
              تثبيت في أمر الشغل
            </label>
          </div>
          <Button onClick={handleSaveService} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {editingServiceId ? "حفظ التعديل" : "إضافة خدمة"}
          </Button>
          {editingServiceId && (
            <Button variant="outline" onClick={resetServiceForm}>إلغاء</Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">المجموعات والخدمات</CardTitle>
        </CardHeader>
        <CardContent>
          {groupsLoading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : groups.length === 0 ? (
            <p className="text-slate-500 py-4">لا توجد مجموعات. أضف مجموعة أعلاه.</p>
          ) : (
            <div className="space-y-2">
              {groups.map((g) => (
                <div key={g.id} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div
                    className="flex items-center justify-between p-3 bg-slate-50 cursor-pointer"
                    onClick={() => setExpandedGroupId(expandedGroupId === g.id ? null : g.id)}
                  >
                    <div className="flex items-center gap-2">
                      {expandedGroupId === g.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      <span className="font-medium">{g.name}</span>
                    </div>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditingGroupId(g.id); setGroupName(g.name); groupFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600" onClick={() => setDeleteTarget({ type: "group", id: g.id, name: g.name })}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {expandedGroupId === g.id && (
                    <div className="p-3 border-t border-slate-200 bg-white">
                      {g.services.length === 0 ? (
                        <p className="text-slate-500 text-sm">لا توجد خدمات في هذه المجموعة</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {g.services.map((s) => (
                            <li
                              key={s.id}
                              className={`flex flex-wrap items-center justify-between gap-2 py-1.5 px-2 rounded-lg border transition-colors ${
                                s.pin_price
                                  ? "border-l-2 border-l-primary bg-primary/5 dark:bg-primary/10 border-border"
                                  : "border border-transparent bg-slate-50"
                              }`}
                            >
                              <span className="min-w-0 flex-1">
                                {s.name}
                                {s.price != null && s.price !== "" ? ` — ${s.price} ج.م` : ""}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <div className="flex items-center gap-1.5">
                                  <Checkbox
                                    id={`pin-svc-${s.id}`}
                                    checked={!!s.pin_price}
                                    onCheckedChange={async (c) => {
                                      const res = await servicesApi.update(s.id, { pin_price: Boolean(c) })
                                      if (res.success) loadGroups()
                                      else {
                                        ;(window as any).showToast?.(res.message ?? "خطأ", "error")
                                      }
                                    }}
                                  />
                                  <label htmlFor={`pin-svc-${s.id}`} className="text-[11px] text-muted-foreground cursor-pointer whitespace-nowrap">
                                    تثبيت في أمر الشغل
                                  </label>
                                </div>
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingServiceId(s.id); setServiceGroupId(String(g.id)); setServiceName(s.name); setServiceUnitPrice(s.price ?? ""); setServicePinPrice(!!s.pin_price); serviceFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-red-600" onClick={() => setDeleteTarget({ type: "service", id: s.id, name: s.name })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <DeleteDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد الحذف"
        description={deleteTarget ? `هل تريد حذف "${deleteTarget.name}"؟` : ""}
        onConfirm={handleDeleteGroupOrService}
      />
    </div>
  )
}
