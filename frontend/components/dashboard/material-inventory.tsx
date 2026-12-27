"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { History, Minus, Package, Plus, RefreshCw, Search, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { clientApi } from "@/lib/api"
import {
  MATERIAL_STOCK_CHANGED,
  materialInventoryApi,
  materialStockError,
  materialStockName,
  type LegacyStockRow,
  type MaterialStockMovement,
  type MaterialStockRow,
  type StockAction,
} from "@/lib/material-inventory"

const selectClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"

const actionTitles: Record<StockAction, string> = {
  add: "إضافة إلى المخزون",
  remove: "صرف من المخزون",
  set: "جرد — تحديد الكمية الفعلية",
  alert: "حد التنبيه عند نقص المخزون",
}

const actionHelp: Record<StockAction, string> = {
  add: "تُضاف الكمية التي تدخلها إلى الرصيد الحالي لهذا المقاس فقط.",
  remove: "تُخصم الكمية التي تدخلها من الرصيد الحالي، مثل صرف يدوي أو هالك.",
  set: "أدخل الكمية الموجودة فعلياً بعد الجرد، وسيصبح الرصيد مساوياً لها.",
  alert: "يظهر تنبيه عندما يصل الرصيد إلى هذه الكمية أو يقل عنها.",
}

function movementLabel(m: MaterialStockMovement): string {
  switch (m.type) {
    case "IN":
      return "إضافة"
    case "OUT":
      return "صرف"
    case "RETURN":
      return "إرجاع"
    case "WASTE":
      return "هالك"
    case "ADJUST":
      return "تسوية جرد"
    default:
      return m.type
  }
}

interface Props {
  initialOwner?: "company" | "client"
  fixedClient?: { id: number; name: string }
  onOpenMaterials?: () => void
  onOpenSizes?: () => void
}

export function MaterialInventory({
  initialOwner = "company",
  fixedClient,
  onOpenMaterials,
  onOpenSizes,
}: Props) {
  const [owner, setOwner] = useState<"company" | "client">(fixedClient ? "client" : initialOwner)
  const [selectedClient, setSelectedClient] = useState(fixedClient?.id ?? 0)
  const [clients, setClients] = useState<Array<{ id: number; name: string }>>([])
  const [view, setView] = useState<"stock" | "history">("stock")
  const [rows, setRows] = useState<MaterialStockRow[]>([])
  const [permissions, setPermissions] = useState({ add: false, edit: false })
  const [legacyCount, setLegacyCount] = useState(0)
  const [showLegacy, setShowLegacy] = useState(false)
  const [legacy, setLegacy] = useState<LegacyStockRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<"all" | "available" | "low" | "empty">("all")

  const [editor, setEditor] = useState<{ action: StockAction; key: string; general: boolean } | null>(null)
  const [quantity, setQuantity] = useState("")
  const [reason, setReason] = useState("")
  const [editorError, setEditorError] = useState("")
  const [saving, setSaving] = useState(false)

  const [movements, setMovements] = useState<MaterialStockMovement[]>([])
  const [historyRow, setHistoryRow] = useState<MaterialStockRow | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)

  const [transfer, setTransfer] = useState<LegacyStockRow | null>(null)
  const [transferRows, setTransferRows] = useState<MaterialStockRow[]>([])
  const [transferKey, setTransferKey] = useState("")
  const [transferError, setTransferError] = useState("")

  const clientId = owner === "client" ? selectedClient : 0
  const needsClient = owner === "client" && clientId === 0
  const ownerName =
    owner === "company"
      ? "مخزون الشركة"
      : `مخزون العميل${
          fixedClient?.name || clients.find((c) => c.id === clientId)?.name
            ? ` — ${fixedClient?.name || clients.find((c) => c.id === clientId)?.name}`
            : ""
        }`

  useEffect(() => {
    if (owner !== "client" || fixedClient) return
    let cancelled = false
    clientApi.getAll().then((res) => {
      if (cancelled) return
      if (res.success && Array.isArray(res.data)) {
        setClients(res.data.map((c) => ({ id: Number(c.id), name: String(c.name ?? "") })))
      } else {
        setError(materialStockError(res))
      }
    })
    return () => {
      cancelled = true
    }
  }, [owner, fixedClient])

  const [reloadToken, setReloadToken] = useState(0)
  const reload = useCallback(() => setReloadToken((n) => n + 1), [])

  useEffect(() => {
    window.addEventListener(MATERIAL_STOCK_CHANGED, reload)
    window.addEventListener("focus", reload)
    return () => {
      window.removeEventListener(MATERIAL_STOCK_CHANGED, reload)
      window.removeEventListener("focus", reload)
    }
  }, [reload])

  useEffect(() => {
    let cancelled = false
    if (needsClient) {
      setRows([])
      setLoading(false)
      materialInventoryApi.legacy().then((res) => {
        if (!cancelled && res.success && Array.isArray(res.data)) {
          setLegacy(res.data)
          setLegacyCount(res.data.length)
        }
      })
      return () => {
        cancelled = true
      }
    }
    setLoading(true)
    materialInventoryApi.catalog(clientId).then((res) => {
      if (cancelled) return
      setLoading(false)
      if (res.success && res.data && Array.isArray(res.data.rows)) {
        setRows(res.data.rows)
        setPermissions(res.data.permissions)
        setLegacyCount(res.data.legacy_count)
        setError("")
      } else {
        setRows([])
        setError(materialStockError(res))
      }
    })
    if (showLegacy || fixedClient) {
      materialInventoryApi.legacy().then((res) => {
        if (!cancelled && res.success && Array.isArray(res.data)) setLegacy(res.data)
      })
    }
    return () => {
      cancelled = true
    }
  }, [clientId, needsClient, reloadToken, showLegacy, fixedClient])

  useEffect(() => {
    if (view !== "history" || needsClient) return
    let cancelled = false
    setHistoryLoading(true)
    materialInventoryApi.movements(clientId, historyRow?.id).then((res) => {
      if (cancelled) return
      setHistoryLoading(false)
      if (res.success && Array.isArray(res.data)) {
        setMovements(res.data)
      } else {
        setMovements([])
        setError(materialStockError(res))
      }
    })
    return () => {
      cancelled = true
    }
  }, [view, clientId, needsClient, historyRow, reloadToken])

  const materials = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>()
    for (const row of rows) {
      if (!map.has(row.product_material_id)) {
        map.set(row.product_material_id, { id: row.product_material_id, name: materialStockName(row) })
      }
    }
    return Array.from(map.values())
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (q && !`${materialStockName(row)} ${row.size_name} ${row.material_type ?? ""}`.toLowerCase().includes(q)) {
        return false
      }
      if (filter === "available") return row.quantity > 0
      if (filter === "low") return row.quantity > 0 && row.is_low_stock
      if (filter === "empty") return row.quantity <= 0
      return true
    })
  }, [rows, search, filter])

  const groups = useMemo(() => {
    const map = new Map<number, MaterialStockRow[]>()
    for (const row of filtered) {
      const list = map.get(row.product_material_id) ?? []
      list.push(row)
      map.set(row.product_material_id, list)
    }
    return Array.from(map.values())
  }, [filtered])

  const switchOwner = (next: "company" | "client") => {
    setOwner(next)
    setRows([])
    setHistoryRow(null)
    setView("stock")
    setSuccess("")
    setError("")
    setFilter("all")
  }

  const openEditor = (action: StockAction, row?: MaterialStockRow) => {
    const target = row ?? rows[0]
    if (!target) return
    setEditor({ action, key: target.key, general: !row })
    setQuantity(action === "set" ? String(Math.max(0, target.quantity)) : action === "alert" ? String(target.min_alert_quantity) : "")
    setReason("")
    setEditorError("")
  }

  const editorRow = editor ? rows.find((r) => r.key === editor.key) : undefined
  const entered = Number(quantity)
  const validQuantity =
    quantity.trim() !== "" &&
    Number.isInteger(entered) &&
    entered >= 0 &&
    (editor?.action === "set" || editor?.action === "alert" || entered > 0)
  const projected =
    editorRow && editor
      ? editor.action === "add"
        ? editorRow.quantity + entered
        : editor.action === "remove"
          ? editorRow.quantity - entered
          : entered
      : 0

  const submit = async () => {
    if (!editor || !editorRow || saving) return
    if (!validQuantity) {
      setEditorError(
        editor.action === "add" || editor.action === "remove"
          ? "أدخل عدداً صحيحاً أكبر من صفر."
          : "أدخل عدداً صحيحاً يساوي صفراً أو أكثر."
      )
      return
    }
    if (editor.action === "remove") {
      if (!reason.trim()) {
        setEditorError("اكتب سبب الصرف.")
        return
      }
      if (entered > editorRow.quantity) {
        setEditorError(`الكمية المتاحة ${editorRow.quantity} ${editorRow.unit} فقط.`)
        return
      }
    }
    setSaving(true)
    setEditorError("")
    const res = await materialInventoryApi.change({
      product_material_id: editorRow.product_material_id,
      product_size_id: editorRow.product_size_id,
      client_id: editorRow.client_id,
      action: editor.action,
      quantity: entered,
      ...(editor.action === "set" ? { expected_quantity: editorRow.quantity } : {}),
      reason: reason.trim() || undefined,
    })
    setSaving(false)
    if (!res.success) {
      setEditorError(materialStockError(res))
      return
    }
    setSuccess(
      `تم تحديث ${materialStockName(editorRow)} / ${editorRow.size_name}` +
        (editor.action === "alert" ? ` — حد التنبيه ${entered}` : ` — الرصيد الحالي ${projected} ${editorRow.unit}`)
    )
    setEditor(null)
  }

  const openTransfer = async (item: LegacyStockRow) => {
    setTransfer(item)
    setTransferKey("")
    setTransferRows([])
    setTransferError("")
    const res = await materialInventoryApi.catalog(item.client_id)
    if (!res.success || !res.data || !Array.isArray(res.data.rows)) {
      setTransferError(materialStockError(res))
      return
    }
    setTransferRows(res.data.rows)
    const name = item.name.trim()
    const matches = res.data.rows.filter(
      (r) =>
        (r.material_name.trim() === name || materialStockName(r) === name) &&
        (item.product_size_id == null || r.product_size_id === item.product_size_id)
    )
    if (matches.length === 1) setTransferKey(matches[0].key)
  }

  const submitTransfer = async (action: "transfer" | "archive") => {
    if (!transfer || saving) return
    const target = transferRows.find((r) => r.key === transferKey)
    if (action === "transfer" && !target) {
      setTransferError("اختر الخامة والمقاس اللذين سينتقل إليهما الرصيد.")
      return
    }
    if (
      action === "archive" &&
      !window.confirm(`سيتم إغلاق هذا الرصيد القديم (${transfer.quantity} ${transfer.unit}) دون نقله إلى أي خامة. هل تريد المتابعة؟`)
    ) {
      return
    }
    setSaving(true)
    setTransferError("")
    const res = await materialInventoryApi.resolveLegacy({
      legacy_type: transfer.legacy_type,
      legacy_id: transfer.legacy_id,
      action,
      ...(target && action === "transfer"
        ? { product_material_id: target.product_material_id, product_size_id: target.product_size_id }
        : {}),
    })
    setSaving(false)
    if (!res.success) {
      setTransferError(materialStockError(res))
      return
    }
    setSuccess(res.message || "تم تحديث الرصيد")
    setTransfer(null)
  }

  const visibleLegacy = fixedClient ? legacy.filter((l) => l.client_id === fixedClient.id) : legacy
  const legacyBannerCount = fixedClient ? visibleLegacy.length : legacyCount

  const actions = (row: MaterialStockRow) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {permissions.add && (
        <Button type="button" size="sm" variant="outline" className="h-8 gap-1" onClick={() => openEditor("add", row)}>
          <Plus className="h-3.5 w-3.5" /> إضافة
        </Button>
      )}
      {permissions.edit && (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 gap-1"
            disabled={row.quantity <= 0}
            onClick={() => openEditor("remove", row)}
          >
            <Minus className="h-3.5 w-3.5" /> صرف
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={() => openEditor("set", row)}>
            جرد
          </Button>
        </>
      )}
      {row.id && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 gap-1"
          onClick={() => {
            setHistoryRow(row)
            setView("history")
          }}
        >
          <History className="h-3.5 w-3.5" /> السجل
        </Button>
      )}
    </div>
  )

  const status = (row: MaterialStockRow) => {
    if (row.quantity < 0) {
      return <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">عجز {Math.abs(row.quantity)} {row.unit}</span>
    }
    if (row.quantity === 0) {
      return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">لا يوجد رصيد</span>
    }
    if (row.is_low_stock) {
      return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">مخزون منخفض</span>
    }
    return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">متوفر</span>
  }

  const tabClass = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
      active ? "bg-[#4e2775] text-white" : "bg-muted text-foreground hover:bg-muted/70"
    }`

  return (
    <div className="space-y-4 text-right" dir="rtl" data-testid="material-inventory">
      {!fixedClient && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Package className="h-6 w-6 text-[#4e2775]" /> مخزون الخامات
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              هذه هي نفس الخامات المعرّفة في إعدادات ما قبل الانتاج، ولكل خامة رصيد مستقل لكل مقاس.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onOpenMaterials && (
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={onOpenMaterials}>
                <Settings className="h-4 w-4" /> إعدادات الخامات
              </Button>
            )}
            {onOpenSizes && (
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={onOpenSizes}>
                <Settings className="h-4 w-4" /> إعدادات المقاسات
              </Button>
            )}
          </div>
        </div>
      )}

      <ol className="grid gap-2 rounded-xl border bg-muted/30 p-3 text-sm sm:grid-cols-3">
        <li><span className="font-semibold">1. تعريف الخامة:</span> من إعدادات ما قبل الانتاج، فتظهر هنا تلقائياً.</li>
        <li><span className="font-semibold">2. تسجيل الكمية:</span> أضف الرصيد لكل مقاس، للشركة أو للعميل.</li>
        <li><span className="font-semibold">3. الخصم التلقائي:</span> عند تأكيد أمر الشغل، وتعود الكمية إذا أُلغي قبل الإنتاج.</li>
      </ol>

      {!fixedClient && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={tabClass(owner === "company")} onClick={() => switchOwner("company")}>
            مخزون الشركة
          </button>
          <button type="button" className={tabClass(owner === "client")} onClick={() => switchOwner("client")}>
            مخزون العملاء
          </button>
        </div>
      )}

      {owner === "client" && !fixedClient && (
        <div className="max-w-md space-y-1">
          <label htmlFor="inventory-client" className="text-sm font-medium">اختر العميل</label>
          <select
            id="inventory-client"
            className={selectClass}
            value={selectedClient || ""}
            onChange={(e) => {
              setRows([])
              setHistoryRow(null)
              setSelectedClient(Number(e.target.value) || 0)
            }}
          >
            <option value="">— اختر العميل —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">خامات خاصة بالعميل ومحفوظة في المطبعة. تُخصم عندما يختار أمر الشغل مخزون هذا العميل.</p>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>
      )}
      {success && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")} aria-label="إخفاء الرسالة">×</button>
        </div>
      )}

      {legacyBannerCount > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="legacy-stock">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              توجد أرصدة مسجلة في المخزون السابق ({legacyBannerCount}). انقل كل رصيد إلى الخامة والمقاس المناسبين ليصبح جزءاً من هذا المخزون.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={() => setShowLegacy((v) => !v)}>
              {showLegacy ? "إخفاء" : "عرض الأرصدة السابقة"}
            </Button>
          </div>
          {showLegacy && (
            <div className="mt-3 space-y-2">
              {visibleLegacy.map((item) => (
                <div key={`${item.legacy_type}:${item.legacy_id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3 text-slate-900">
                  <div>
                    <p className="font-medium">
                      {item.name}
                      {item.product_size_id ? ` / ${item.size_name}` : ""}
                    </p>
                    <p className="text-xs text-slate-600">
                      {item.client_id ? `مخزون العميل — ${item.client_name ?? item.client_id}` : "مخزون الشركة"}
                      {" • "}
                      {item.quantity.toLocaleString("en-US")} {item.unit}
                    </p>
                  </div>
                  {permissions.edit && (
                    <Button type="button" size="sm" onClick={() => void openTransfer(item)}>نقل إلى خامة</Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {needsClient ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          اختر عميلاً لعرض مخزونه أو إضافة خامات إليه.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "عدد الخامات", value: materials.length, f: "all" as const },
              { label: "مقاسات متوفرة", value: rows.filter((r) => r.quantity > 0).length, f: "available" as const },
              { label: "مخزون منخفض", value: rows.filter((r) => r.quantity > 0 && r.is_low_stock).length, f: "low" as const },
              { label: "بدون رصيد", value: rows.filter((r) => r.quantity <= 0).length, f: "empty" as const },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => {
                  setFilter(card.f)
                  setView("stock")
                }}
                className={`rounded-xl border bg-card p-3 text-right ${view === "stock" && filter === card.f ? "border-[#4e2775]" : ""}`}
              >
                <span className="block text-xs text-muted-foreground">{card.label}</span>
                <span className="block text-xl font-bold text-foreground">{card.value}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div className="flex gap-2">
              <button type="button" className={tabClass(view === "stock")} onClick={() => setView("stock")}>الأرصدة</button>
              <button
                type="button"
                className={tabClass(view === "history")}
                onClick={() => {
                  setHistoryRow(null)
                  setView("history")
                }}
              >
                سجل حركات المخزون
              </button>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={reload}>
                <RefreshCw className="h-4 w-4" /> تحديث
              </Button>
              {permissions.add && (
                <Button type="button" size="sm" className="gap-1" disabled={rows.length === 0} onClick={() => openEditor("add")}>
                  <Plus className="h-4 w-4" /> إضافة مخزون
                </Button>
              )}
            </div>
          </div>

          {view === "stock" ? (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    aria-label="بحث في المخزون"
                    className={`${selectClass} pr-9`}
                    placeholder="ابحث باسم الخامة أو الوزن أو المقاس"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  aria-label="تصفية المخزون"
                  className={`${selectClass} sm:w-48`}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as typeof filter)}
                >
                  <option value="all">كل الخامات</option>
                  <option value="available">المتوفرة</option>
                  <option value="low">مخزون منخفض</option>
                  <option value="empty">بدون رصيد</option>
                </select>
              </div>

              {loading && rows.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">جاري تحميل المخزون...</div>
              ) : groups.length === 0 ? (
                <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                  {rows.length === 0 ? (
                    <div className="space-y-3">
                      <p>لا توجد خامات معرّفة. أضف الخامات من إعدادات ما قبل الانتاج لتظهر هنا.</p>
                      {onOpenMaterials && <Button type="button" onClick={onOpenMaterials}>إضافة خامة</Button>}
                    </div>
                  ) : (
                    "لا توجد نتائج مطابقة للبحث."
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {groups.map((group) => {
                    const first = group[0]
                    const allForMaterial = rows.filter((r) => r.product_material_id === first.product_material_id)
                    const total = allForMaterial.reduce((sum, r) => sum + r.quantity, 0)
                    return (
                      <section key={first.product_material_id} className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3">
                          <h3 className="font-semibold text-foreground">
                            {materialStockName(first)}
                            {first.material_type && (
                              <span className="mr-2 text-xs font-normal text-muted-foreground">
                                {" "}({({ "1": "ورق", "2": "رول", "3": "أخرى" } as Record<string, string>)[first.material_type] ?? first.material_type})
                              </span>
                            )}
                          </h3>
                          <span className="text-sm text-muted-foreground">
                            إجمالي كل المقاسات: <strong className="text-foreground">{total.toLocaleString("en-US")}</strong> {first.unit}
                          </span>
                        </div>
                        <div className="divide-y">
                          {group.map((row) => (
                            <div
                              key={row.key}
                              data-testid={`stock-row-${row.product_material_id}-${row.product_size_id}`}
                              className="grid grid-cols-2 items-center gap-3 px-4 py-3 md:grid-cols-[1fr_1fr_1.2fr_2fr]"
                            >
                              <div className="text-sm">
                                <span className="text-muted-foreground">المقاس: </span>
                                <strong className="text-foreground">{row.size_name}</strong>
                              </div>
                              <div className="text-sm">
                                <strong className="text-lg text-foreground" data-testid="stock-quantity">
                                  {row.quantity.toLocaleString("en-US")}
                                </strong>{" "}
                                <span className="text-muted-foreground">{row.unit}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {status(row)}
                                {permissions.edit && (
                                  <button
                                    type="button"
                                    className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                                    onClick={() => openEditor("alert", row)}
                                    title="تغيير حد التنبيه"
                                  >
                                    التنبيه عند {row.min_alert_quantity}
                                  </button>
                                )}
                              </div>
                              <div className="col-span-2 md:col-span-1">{actions(row)}</div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {historyRow && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span>حركات: <strong>{materialStockName(historyRow)} / {historyRow.size_name}</strong></span>
                  <Button type="button" size="sm" variant="outline" onClick={() => setHistoryRow(null)}>عرض كل الحركات</Button>
                </div>
              )}
              {historyLoading ? (
                <p className="p-8 text-center text-sm text-muted-foreground">جاري تحميل السجل...</p>
              ) : movements.length === 0 ? (
                <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">لا توجد حركات مسجلة بعد.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full min-w-[680px] text-right text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        {["التاريخ", "الخامة والمقاس", "الحركة", "الكمية", "قبل ← بعد", "السبب", "المستخدم"].map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {movements.map((m) => (
                        <tr key={m.id}>
                          <td className="whitespace-nowrap px-3 py-2">{m.created_at}</td>
                          <td className="px-3 py-2">{m.label}</td>
                          <td className="px-3 py-2">{movementLabel(m)}</td>
                          <td className={`px-3 py-2 font-semibold ${m.quantity_after >= m.quantity_before ? "text-emerald-700" : "text-red-700"}`}>
                            <span dir="ltr">{m.quantity_after >= m.quantity_before ? "+" : "-"}{m.quantity}</span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {m.quantity_before} ← {m.quantity_after}
                          </td>
                          <td className="px-3 py-2">{m.reason}</td>
                          <td className="px-3 py-2">{m.user_name || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <Dialog open={editor !== null} onOpenChange={(open) => { if (!open && !saving) setEditor(null) }}>
        <DialogContent dir="rtl" className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto text-right">
          {editor && editorRow && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                void submit()
              }}
            >
              <DialogHeader>
                <DialogTitle>{actionTitles[editor.action]}</DialogTitle>
                <DialogDescription>{ownerName} — {actionHelp[editor.action]}</DialogDescription>
              </DialogHeader>

              {editor.general ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>الخامة</span>
                    <select
                      className={selectClass}
                      value={editorRow.product_material_id}
                      onChange={(e) => {
                        const next = rows.find((r) => r.product_material_id === Number(e.target.value))
                        if (next) setEditor({ ...editor, key: next.key })
                      }}
                    >
                      {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>المقاس</span>
                    <select
                      className={selectClass}
                      value={editorRow.key}
                      onChange={(e) => setEditor({ ...editor, key: e.target.value })}
                    >
                      {rows.filter((r) => r.product_material_id === editorRow.product_material_id).map((r) => (
                        <option key={r.key} value={r.key}>{r.size_name}</option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <p className="font-semibold">{materialStockName(editorRow)} / {editorRow.size_name}</p>
              )}

              <div className="rounded-lg bg-muted/50 p-3 text-sm">
                الرصيد الحالي: <strong>{editorRow.quantity} {editorRow.unit}</strong>
              </div>

              <label className="block space-y-1 text-sm">
                <span>
                  {editor.action === "add"
                    ? "الكمية المضافة"
                    : editor.action === "remove"
                      ? "الكمية المصروفة"
                      : editor.action === "set"
                        ? "الكمية الفعلية بعد الجرد"
                        : "حد التنبيه"}{" "}
                  ({editorRow.unit})
                </span>
                <Input
                  autoFocus
                  type="number"
                  inputMode="numeric"
                  min={editor.action === "add" || editor.action === "remove" ? 1 : 0}
                  step={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </label>

              {editor.action !== "alert" && (
                <label className="block space-y-1 text-sm">
                  <span>{editor.action === "remove" ? "سبب الصرف (مطلوب)" : "ملاحظة (اختياري)"}</span>
                  <Input
                    value={reason}
                    maxLength={500}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={editor.action === "remove" ? "مثال: هالك أو تسليم للعميل" : editor.action === "add" ? "مثال: توريد من المورد" : ""}
                  />
                </label>
              )}

              {editor.action !== "alert" && validQuantity && (
                <p className={`text-sm ${projected < 0 ? "text-red-700" : "text-foreground"}`}>
                  الرصيد بعد الحفظ: <strong>{projected} {editorRow.unit}</strong>
                </p>
              )}
              {editorError && <p role="alert" className="text-sm text-red-700">{editorError}</p>}

              <div className="flex justify-start gap-2">
                <Button type="submit" disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ"}</Button>
                <Button type="button" variant="outline" disabled={saving} onClick={() => setEditor(null)}>إلغاء</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={transfer !== null} onOpenChange={(open) => { if (!open && !saving) setTransfer(null) }}>
        <DialogContent dir="rtl" className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto text-right">
          {transfer && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>نقل رصيد سابق إلى خامة</DialogTitle>
                <DialogDescription>
                  ينتقل الرصيد بالكامل إلى الخامة التي تختارها، ويبقى مملوكاً لنفس المالك.
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-lg bg-muted/50 p-3 text-sm">
                <p className="font-semibold">
                  {transfer.name}{transfer.product_size_id ? ` / ${transfer.size_name}` : ""}
                </p>
                <p>
                  {transfer.client_id ? `مخزون العميل — ${transfer.client_name ?? transfer.client_id}` : "مخزون الشركة"}
                  {" • "}{transfer.quantity} {transfer.unit}
                </p>
              </div>
              <label className="block space-y-1 text-sm">
                <span>الخامة والمقاس</span>
                <select className={selectClass} value={transferKey} onChange={(e) => setTransferKey(e.target.value)}>
                  <option value="">— اختر الخامة والمقاس —</option>
                  {transferRows.map((r) => (
                    <option key={r.key} value={r.key}>
                      {materialStockName(r)} / {r.size_name} (الرصيد الحالي {r.quantity} {r.unit})
                    </option>
                  ))}
                </select>
              </label>
              {transferError && <p role="alert" className="text-sm text-red-700">{transferError}</p>}
              <div className="flex flex-wrap justify-between gap-2">
                <div className="flex gap-2">
                  <Button type="button" disabled={saving || !transferKey} onClick={() => void submitTransfer("transfer")}>
                    {saving ? "جاري الحفظ..." : "نقل الرصيد"}
                  </Button>
                  <Button type="button" variant="outline" disabled={saving} onClick={() => setTransfer(null)}>إلغاء</Button>
                </div>
                <Button type="button" variant="ghost" className="text-red-700" disabled={saving} onClick={() => void submitTransfer("archive")}>
                  إغلاق الرصيد دون نقل
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
