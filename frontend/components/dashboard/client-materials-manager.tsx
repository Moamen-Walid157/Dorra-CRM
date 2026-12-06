"use client"

import { useEffect, useState } from "react"
import { clientApi, stockFailureText, type Client, type ClientInventoryItem } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StockMovementsTable } from "@/components/dashboard/stock-movements-table"

export function ClientMaterialsManager() {
  const [clients, setClients] = useState<Client[]>([])
  const [clientId, setClientId] = useState<number | "">("")
  const [items, setItems] = useState<ClientInventoryItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [unit, setUnit] = useState("ورقة")
  const [quantity, setQuantity] = useState("0")
  const [minAlert, setMinAlert] = useState("5")
  const [editing, setEditing] = useState<number | null>(null)
  const [editName, setEditName] = useState("")
  const [editUnit, setEditUnit] = useState("")
  const [editMinAlert, setEditMinAlert] = useState("")
  const [adjustQty, setAdjustQty] = useState<Record<number, string>>({})
  const [adjustReason, setAdjustReason] = useState<Record<number, string>>({})
  const [openMoves, setOpenMoves] = useState<number | null>(null)

  const loadItems = async (id: number) => {
    const res = await clientApi.getInventory(id)
    if (res.success && res.data) setItems(res.data)
    else setItems([])
  }

  useEffect(() => {
    clientApi.getAll().then((res) => {
      if (res.success && res.data) setClients(res.data)
    })
  }, [])

  useEffect(() => {
    if (clientId === "") {
      setItems([])
      return
    }
    void loadItems(clientId)
  }, [clientId])

  const addItem = async () => {
    if (clientId === "" || name.trim() === "" || unit.trim() === "") return
    setError(null)
    const res = await clientApi.addInventoryItem(clientId, {
      item_name: name.trim(),
      quantity: Number(quantity) || 0,
      min_alert_quantity: Number(minAlert) || 0,
      unit: unit.trim(),
    })
    if (!res.success) {
      setError(stockFailureText(res))
      return
    }
    setName("")
    setQuantity("0")
    await loadItems(clientId)
  }

  const saveEdit = async (item: ClientInventoryItem) => {
    if (clientId === "") return
    setError(null)
    const alertNum = Number(editMinAlert)
    const res = await clientApi.updateInventoryItem(clientId, item.id, {
      item_name: editName.trim() || item.item_name,
      unit: editUnit.trim() || item.unit,
      min_alert_quantity: Number.isFinite(alertNum) && alertNum >= 0 ? Math.floor(alertNum) : item.min_alert_quantity,
    })
    if (!res.success) {
      setError(stockFailureText(res))
      return
    }
    setEditing(null)
    await loadItems(clientId)
    if (typeof window !== "undefined" && (window as Window & { showToast?: (m: string, t: string) => void }).showToast) {
      ;(window as Window & { showToast?: (m: string, t: string) => void }).showToast!("تم تحديث الخامة وحد التنبيه", "success")
    }
  }

  const adjust = async (item: ClientInventoryItem, direction: "increase" | "decrease") => {
    if (clientId === "") return
    const qty = Number(adjustQty[item.id] || 0)
    const reason = (adjustReason[item.id] || "").trim()
    if (qty < 1 || reason === "") {
      setError("التسوية تحتاج كمية وسبباً.")
      return
    }
    setError(null)
    const res = await clientApi.adjustInventoryItem(clientId, item.id, { direction, quantity: qty, reason })
    if (!res.success) {
      setError(stockFailureText(res) || res.message || "فشل تعديل الكمية")
      return
    }
    setAdjustQty((prev) => ({ ...prev, [item.id]: "" }))
    setAdjustReason((prev) => ({ ...prev, [item.id]: "" }))
    await loadItems(clientId)
    if (typeof window !== "undefined" && (window as Window & { showToast?: (m: string, t: string) => void }).showToast) {
      ;(window as Window & { showToast?: (m: string, t: string) => void }).showToast!(
        direction === "increase" ? `تمت زيادة الكمية بـ ${qty}` : `تم إنقاص الكمية بـ ${qty}`,
        "success"
      )
    }
  }

  return (
    <div className="space-y-4 max-w-4xl" data-testid="client-materials">
      <h1 className="text-2xl font-bold text-slate-800">خامات العملاء</h1>
      <div className="max-w-sm">
        <Label>العميل</Label>
        <select
          className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
          value={clientId === "" ? "" : String(clientId)}
          onChange={(e) => setClientId(e.target.value ? Number(e.target.value) : "")}
        >
          <option value="">— اختر العميل —</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>{client.name}</option>
          ))}
        </select>
      </div>

      {error ? (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="client-material-error">{error}</p>
      ) : null}

      {clientId !== "" ? (
        <div className="rounded-lg border border-slate-200 p-3 space-y-3">
          <p className="text-sm text-slate-600">أضف خامة لهذا العميل. الاسم والوحدة مطلوبان. الكمية هي الرصيد الافتتاحي، وحد التنبيه يظهر تنبيهاً عندما تصل الكمية إليه أو أقل.</p>
          <div className="grid gap-3 sm:grid-cols-5 items-end">
            <div className="space-y-1">
              <Label htmlFor="client-material-name">اسم الخامة</Label>
              <Input id="client-material-name" placeholder="مثال: حبر أسود" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="client-material-unit">الوحدة</Label>
              <Input id="client-material-unit" placeholder="مثال: ورقة، كجم، متر" value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="client-material-qty">الكمية الحالية</Label>
              <Input id="client-material-qty" type="number" min={0} placeholder="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="client-material-alert">حد التنبيه</Label>
              <Input id="client-material-alert" type="number" min={0} placeholder="5" value={minAlert} onChange={(e) => setMinAlert(e.target.value)} />
            </div>
            <Button type="button" onClick={() => void addItem()}>إضافة</Button>
          </div>
        </div>
      ) : null}

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              {editing === item.id ? (
                <>
                  <Input className="max-w-[180px]" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="اسم الخامة" />
                  <Input className="max-w-[120px]" value={editUnit} onChange={(e) => setEditUnit(e.target.value)} placeholder="الوحدة" />
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">حد التنبيه</Label>
                    <Input
                      className="w-24"
                      type="number"
                      min={0}
                      value={editMinAlert}
                      onChange={(e) => setEditMinAlert(e.target.value)}
                      placeholder="حد التنبيه"
                    />
                  </div>
                  <Button type="button" size="sm" onClick={() => void saveEdit(item)}>حفظ</Button>
                </>
              ) : (
                <>
                  <span className="font-semibold text-slate-900">{item.item_name}</span>
                  <span className="text-sm text-slate-600">{item.quantity} {item.unit}</span>
                  <span className="text-xs text-slate-500">حد التنبيه: {item.min_alert_quantity}</span>
                  {item.is_low_stock ? (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">مخزون منخفض</span>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(item.id)
                      setEditName(item.item_name)
                      setEditUnit(item.unit)
                      setEditMinAlert(String(item.min_alert_quantity ?? 0))
                    }}
                  >
                    تعديل
                  </Button>
                </>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label className="text-xs text-slate-500">كمية التسوية</Label>
                <Input className="w-24" type="number" min={1} placeholder="كمية" value={adjustQty[item.id] ?? ""} onChange={(e) => setAdjustQty((prev) => ({ ...prev, [item.id]: e.target.value }))} />
              </div>
              <div className="space-y-1 min-w-[180px] flex-1">
                <Label className="text-xs text-slate-500">سبب التسوية</Label>
                <Input placeholder="مطلوب عند الزيادة أو النقص" required value={adjustReason[item.id] ?? ""} onChange={(e) => setAdjustReason((prev) => ({ ...prev, [item.id]: e.target.value }))} />
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => void adjust(item, "increase")}>زيادة</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void adjust(item, "decrease")}>نقص</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpenMoves(openMoves === item.id ? null : item.id)}>الحركات</Button>
            </div>
            {openMoves === item.id ? (
              <StockMovementsTable stockType="client_inventory" stockId={item.id} title={`حركات ${item.item_name}`} />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}
