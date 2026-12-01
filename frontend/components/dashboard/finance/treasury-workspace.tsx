"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { usePermissions } from "@/hooks/use-permissions"
import { financeDownload, financeRequest, formatMoney, newIdempotencyKey, toast } from "@/lib/finance-api"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  AgingCards, DataTable, day, Field, labelOf, Pager, SafeSelect, SelectField,
  StatementTable, STATUS_LABEL, usePaged, useSafes, type SafeOption,
} from "./finance-ui"

type Can = (permission: string) => boolean
type Section =
  | "dashboard" | "safes" | "transfers"
  | "expenses" | "customers" | "suppliers" | "cheques" | "closing" | "reports" | "settings" | "audit"

export function TreasuryWorkspace({ section }: { section: string }) {
  const current = (section || "dashboard") as Section
  const { isAdmin, hasPermission } = usePermissions()
  const can: Can = (permission) => isAdmin || hasPermission(permission)

  return (
    <div className="space-y-6" dir="rtl">
      {current === "dashboard" && <Dashboard can={can} />}
      {current === "safes" && <Safes can={can} />}
      {current === "transfers" && <Transfers can={can} />}
      {current === "expenses" && <Expenses can={can} />}
      {current === "customers" && <Customers can={can} />}
      {current === "suppliers" && <Suppliers can={can} />}
      {current === "cheques" && <Cheques can={can} />}
      {current === "closing" && <Closing can={can} />}
      {current === "reports" && <Reports can={can} />}
      {current === "settings" && can("finance.settings.view") && <Settings can={can} />}
      {current === "audit" && <Audit />}
    </div>
  )
}

function PageTitle({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1e1a2e]">{title}</h2>
      <p className="text-sm text-[#7a6a8a]">{text}</p>
    </div>
  )
}

function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 rounded-2xl border border-[#e2d8f0] bg-white p-4 md:grid-cols-3">{children}</div>
}

function Dashboard({ can }: { can: Can }) {
  const { safes } = useSafes()
  const [safeId, setSafeId] = useState("")
  const [currency, setCurrency] = useState("")
  const [data, setData] = useState<Record<string, unknown> | null>(null)

  const load = () => {
    const params = new URLSearchParams()
    if (safeId) params.set("safe_id", safeId)
    if (currency) params.set("currency", currency)
    const query = params.toString()
    financeRequest<Record<string, unknown>>(`/dashboard${query ? `?${query}` : ""}`).then((res) => {
      if (res.success) setData(res.data || null)
      else toast(res.message || "تعذر تحميل اللوحة", "error")
    })
  }
  useEffect(() => { load() }, [safeId, currency])

  if (!data) return <p className="text-sm text-[#7a6a8a]">جارٍ تحميل لوحة الخزينة...</p>
  const cards = [
    ["النقدية", formatMoney(data.cash_total as string)],
    ["قبض اليوم", formatMoney(data.today_income as string)],
    ["مصروف اليوم", formatMoney(data.today_expense as string)],
    ["صافي الشهر", formatMoney(data.month_profit as string)],
    ["ذمم العملاء", formatMoney(data.receivables as string)],
    ["ذمم الموردين", formatMoney(data.payables as string)],
    ["فواتير متأخرة", String(data.overdue_invoices ?? 0)],
    ["شيكات هذا الأسبوع", String(data.cheques_due_week ?? 0)],
    ["بانتظار الاعتماد", String(data.pending_approvals ?? 0)],
    ["قيد التحويل", formatMoney(data.in_transit as string)],
  ]
  const charts = (data.charts || {}) as {
    income_expense?: { month: string; income: string; expense: string }[]
    expense_by_category?: { name: string; amount: string }[]
    top_debtors?: { name: string; amount: string }[]
    cash_by_safe?: { name: string; balance: string }[]
  }
  const trend = (charts.income_expense || []).map((row) => ({ month: row.month, income: Number(row.income), expense: Number(row.expense) }))
  const bySafe = (charts.cash_by_safe || []).map((row) => ({ name: row.name, balance: Number(row.balance) }))
  const byCategory = (charts.expense_by_category || []).map((row) => ({ name: row.name, amount: Number(row.amount) }))
  const alerts = (data.alerts as { message: string }[]) || []

  return (
    <div className="space-y-4">
      <PageTitle title="لوحة الخزينة" text="أرصدة الخزائن، التدفق، والذمم. أمين الخزينة يرى خزائنه فقط." />
      <div className="grid gap-3 md:grid-cols-3">
        <SafeSelect label="الخزينة" value={safeId} onChange={setSafeId} safes={safes} allowEmpty />
        <Field label="العملة (مثل EGP)" value={currency} onChange={setCurrency} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-[#e2d8f0] bg-white p-4">
            <p className="text-xs text-[#7a6a8a]">{label}</p>
            <p className="mt-1 text-lg font-bold text-[#4e2775]">{value}</p>
          </div>
        ))}
      </div>
      {alerts.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {alerts.map((alert) => <p key={alert.message}>{alert.message}</p>)}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="القبض مقابل المصروف — 12 شهراً">
          <BarChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="income" fill="#24b094" name="قبض" />
            <Bar dataKey="expense" fill="#4e2775" name="مصروف" />
          </BarChart>
        </ChartCard>
        <ChartCard title="النقدية حسب الخزينة">
          <BarChart data={bySafe}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="balance" fill="#4e2775" name="الرصيد" />
          </BarChart>
        </ChartCard>
        <ChartCard title="المصروف حسب البند — هذا الشهر">
          <BarChart data={byCategory}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="amount" fill="#c47b2b" name="المصروف" />
          </BarChart>
        </ChartCard>
        <div className="rounded-2xl border border-[#e2d8f0] bg-white p-4">
          <p className="mb-2 text-sm font-semibold">أكبر المدينين</p>
          <DataTable headers={["العميل", "المديونية"]} rows={(charts.top_debtors || []).map((row) => [row.name, formatMoney(row.amount)])} />
        </div>
      </div>
      {can("finance.reports.export") && (
        <Button variant="outline" onClick={() => financeDownload("/reports/profit-loss?export=csv", "profit-loss.csv").catch((e) => toast(e.message, "error"))}>
          تصدير الأرباح والخسائر
        </Button>
      )}
    </div>
  )
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="h-72 rounded-2xl border border-[#e2d8f0] bg-white p-4">
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <ResponsiveContainer width="100%" height="85%">{children}</ResponsiveContainer>
    </div>
  )
}

type SafeNode = SafeOption & {
  name_en?: string
  own_balance: string
  descendants_balance: string
  rollup_balance: string
  children: SafeNode[]
}

function SafeNodeView({ node, onOpen }: { node: SafeNode; onOpen: (node: SafeNode) => void }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="mr-3 border-r border-[#e2d8f0] pr-3">
      <button type="button" className="flex w-full items-center justify-between gap-3 py-2 text-right" onClick={() => setOpen(!open)}>
        <span>
          <span className="font-semibold text-[#1e1a2e]">{node.name_ar}</span>
          <span className="mr-2 text-xs text-[#7a6a8a]">{node.code} · {node.type === "main" ? "رئيسية" : "فرعية"}</span>
        </span>
        <span className="flex items-center gap-3 text-sm text-[#4e2775]">
          <span>الخاص {formatMoney(node.own_balance, node.currency)}</span>
          <span>الإجمالي {formatMoney(node.rollup_balance, node.currency)}</span>
          <span className="text-xs underline" onClick={(e) => { e.stopPropagation(); onOpen(node) }}>تفاصيل</span>
        </span>
      </button>
      {open && node.children?.map((child) => <SafeNodeView key={child.id} node={child} onOpen={onOpen} />)}
    </div>
  )
}

function Safes({ can }: { can: Can }) {
  const [tree, setTree] = useState<SafeNode[]>([])
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null)
  const [form, setForm] = useState({ name_ar: "", name_en: "", parent_id: "", opening_balance: "", safe_kind: "cash", min_balance_alert: "", max_balance_limit: "" })
  const [busy, setBusy] = useState(false)
  const load = () => financeRequest<SafeNode[]>("/safes/tree").then((res) => res.success && setTree(res.data || []))
  useEffect(() => { load() }, [])

  const open = async (node: SafeNode) => {
    const res = await financeRequest<Record<string, unknown>>(`/safes/${node.id}`)
    if (!res.success) return toast(res.message || "تعذر فتح الخزينة", "error")
    setSelected(res.data || null)
    setForm((prev) => ({ ...prev, parent_id: String(node.id) }))
  }

  const submit = async () => {
    setBusy(true)
    const res = await financeRequest("/safes", {
      method: "POST",
      idempotencyKey: newIdempotencyKey(),
      body: {
        name_ar: form.name_ar,
        name_en: form.name_en || null,
        parent_id: form.parent_id ? Number(form.parent_id) : null,
        opening_balance: form.opening_balance || "0",
        safe_kind: form.safe_kind,
        min_balance_alert: form.min_balance_alert || null,
        max_balance_limit: form.max_balance_limit || null,
      },
    })
    setBusy(false)
    if (!res.success) return toast(res.message || "فشل الحفظ", "error")
    toast("تم إنشاء الخزينة")
    setForm({ name_ar: "", name_en: "", parent_id: "", opening_balance: "", safe_kind: "cash", min_balance_alert: "", max_balance_limit: "" })
    load()
  }

  return (
    <div className="space-y-4">
      <PageTitle title="الخزائن" text="الرصيد الخاص يظهر منفصلاً عن إجمالي الخزائن الفرعية. الخزينة ذات السجل تُوقف ولا تُحذف." />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="rounded-2xl border border-[#e2d8f0] bg-white p-4">
          {tree.map((node) => <SafeNodeView key={node.id} node={node} onOpen={open} />)}
          {tree.length === 0 && <p className="text-sm text-[#7a6a8a]">لا توجد خزائن ضمن صلاحيتك</p>}
        </div>
        {selected && <SafeDrawer safe={selected} can={can} onChanged={() => { load(); if (selected.id) open({ id: Number(selected.id) } as SafeNode) }} />}
      </div>
      {can("finance.safes.create") && (
        <FormGrid>
          <Field label="الاسم بالعربية" value={form.name_ar} onChange={(v) => setForm({ ...form, name_ar: v })} />
          <Field label="الاسم بالإنجليزية" value={form.name_en} onChange={(v) => setForm({ ...form, name_en: v })} />
          <SelectField label="الخزينة الأم" value={form.parent_id} onChange={(v) => setForm({ ...form, parent_id: v })}>
            <option value="">خزينة رئيسية جديدة</option>
            {flatten(tree).map((node) => <option key={node.id} value={node.id}>{node.name_ar}</option>)}
          </SelectField>
          <Field label="رصيد الافتتاح" value={form.opening_balance} onChange={(v) => setForm({ ...form, opening_balance: v })} />
          <Field label="تنبيه الحد الأدنى" value={form.min_balance_alert} onChange={(v) => setForm({ ...form, min_balance_alert: v })} />
          <Field label="سقف الرصيد" value={form.max_balance_limit} onChange={(v) => setForm({ ...form, max_balance_limit: v })} />
          <SelectField label="النوع" value={form.safe_kind} onChange={(v) => setForm({ ...form, safe_kind: v })}>
            <option value="cash">نقدي</option>
            <option value="bank">بنك</option>
            <option value="wallet">محفظة</option>
            <option value="custody">عهدة</option>
          </SelectField>
          <div className="flex items-end">
            <Button disabled={busy || !form.name_ar} onClick={submit}>{form.parent_id ? "إضافة خزينة فرعية" : "إضافة خزينة"}</Button>
          </div>
        </FormGrid>
      )}
    </div>
  )
}

function flatten(nodes: SafeNode[]): SafeNode[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children || [])])
}

function SafeDrawer({ safe, can, onChanged }: { safe: Record<string, unknown>; can: Can; onChanged: () => void }) {
  const [min, setMin] = useState(safe.min_balance_alert ? String(safe.min_balance_alert) : "")
  const [max, setMax] = useState(safe.max_balance_limit ? String(safe.max_balance_limit) : "")
  const [allowNegative, setAllowNegative] = useState(Boolean(safe.allow_negative))
  const [notes, setNotes] = useState(String(safe.notes || ""))
  const [users, setUsers] = useState<{ id: number; name: string }[]>([])
  const [picked, setPicked] = useState<number[]>(((safe.assigned_users || safe.assignedUsers) as { id: number }[] | undefined)?.map((user) => user.id) || [])
  useEffect(() => {
    setMin(safe.min_balance_alert ? String(safe.min_balance_alert) : "")
    setMax(safe.max_balance_limit ? String(safe.max_balance_limit) : "")
    setAllowNegative(Boolean(safe.allow_negative))
    setNotes(String(safe.notes || ""))
    setPicked((((safe.assigned_users || safe.assignedUsers) as { id: number }[] | undefined) || []).map((user) => user.id))
  }, [safe])
  useEffect(() => {
    if (!can("finance.settings.view")) return
    financeRequest<{ id: number; name: string }[]>("/settings/users").then((res) => res.success && setUsers(res.data || []))
  }, [can])

  const save = async () => {
    const res = await financeRequest(`/safes/${safe.id}`, {
      method: "PUT",
      body: {
        min_balance_alert: min || null,
        max_balance_limit: max || null,
        allow_negative: allowNegative,
        notes,
        ...(can("finance.settings.view") ? { user_ids: picked } : {}),
      },
    })
    if (!res.success) return toast(res.message || "فشل التحديث", "error")
    toast("تم تحديث الخزينة")
    onChanged()
  }

  return (
    <aside className="space-y-3 rounded-2xl border border-[#e2d8f0] bg-white p-4">
      <div>
        <p className="text-lg font-bold text-[#1e1a2e]">{String(safe.name_ar)}</p>
        <p className="text-xs text-[#7a6a8a]">{String(safe.code)} · {String(safe.safe_kind)} · {safe.is_active ? "نشطة" : "موقوفة"}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <p>الرصيد الحالي: {formatMoney(safe.current_balance as string, String(safe.currency || "EGP"))}</p>
        <p>الافتتاح: {formatMoney(safe.opening_balance as string, String(safe.currency || "EGP"))}</p>
      </div>
      {can("finance.safes.update") && (
        <>
          <Field label="تنبيه الحد الأدنى" value={min} onChange={setMin} />
          <Field label="سقف الرصيد" value={max} onChange={setMax} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} /> السماح بالرصيد السالب</label>
          <Field label="ملاحظات" value={notes} onChange={setNotes} />
          {users.length > 0 && (
            <div className="max-h-40 space-y-1 overflow-auto rounded-lg border p-2 text-sm">
              <p className="font-semibold">المستخدمون المصرّح لهم</p>
              {users.map((user) => (
                <label key={user.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={picked.includes(user.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, user.id] : picked.filter((id) => id !== user.id))} />
                  {user.name}
                </label>
              ))}
            </div>
          )}
          <Button onClick={save}>حفظ</Button>
        </>
      )}
      {can("finance.safes.delete") && (
        <Button variant="outline" onClick={async () => {
          if (!window.confirm("إيقاف الخزينة؟ الخزينة ذات الحركات لا تُحذف.")) return
          const res = await financeRequest(`/safes/${safe.id}`, { method: "DELETE" })
          if (!res.success) toast(res.message || "فشل", "error")
          else { toast(res.message || "تم"); onChanged() }
        }}>إيقاف / أرشفة</Button>
      )}
    </aside>
  )
}

function Transfers({ can }: { can: Can }) {
  const { safes } = useSafes()
  const [form, setForm] = useState({ from_safe_id: "", to_safe_id: "", amount: "" })
  const [busy, setBusy] = useState(false)
  const list = usePaged<Record<string, unknown>>("/transfers", {})
  return (
    <div className="space-y-4">
      <PageTitle title="التحويلات" text="التحويل يحدّث الخزينتين معاً." />
      {can("finance.safe_transfers.create") && (
        <FormGrid>
          <SafeSelect label="من خزينة" value={form.from_safe_id} onChange={(v) => setForm({ ...form, from_safe_id: v })} safes={safes} />
          <SafeSelect label="إلى خزينة" value={form.to_safe_id} onChange={(v) => setForm({ ...form, to_safe_id: v })} safes={safes} />
          <Field label="المبلغ" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
          <div className="flex items-end">
            <Button disabled={busy || !form.from_safe_id || !form.to_safe_id || !form.amount} onClick={async () => {
              if (!window.confirm("تأكيد التحويل؟")) return
              setBusy(true)
              const res = await financeRequest("/transfers", {
                method: "POST",
                idempotencyKey: newIdempotencyKey(),
                body: {
                  from_safe_id: Number(form.from_safe_id),
                  to_safe_id: Number(form.to_safe_id),
                  amount: form.amount,
                },
              })
              setBusy(false)
              if (!res.success) return toast(res.message || "فشل التحويل", "error")
              toast("تم التحويل")
              list.load(1)
            }}>تحويل</Button>
          </div>
        </FormGrid>
      )}
      <DataTable
        headers={["الرقم", "من", "إلى", "المبلغ", "الحالة"]}
        rows={list.rows.map((row) => [
          String(row.transfer_no),
          (row.from_safe as { name_ar?: string } | undefined)?.name_ar || String(row.from_safe_id),
          (row.to_safe as { name_ar?: string } | undefined)?.name_ar || String(row.to_safe_id),
          formatMoney(row.amount as string),
          labelOf(STATUS_LABEL, String(row.status)),
        ])}
        actions={list.rows.map((row) => row.status === "pending" && can("finance.safe_transfers.update") ? (
          <span key={String(row.id)} className="flex gap-2">
            <Button size="sm" onClick={() => act(`/transfers/${row.id}/confirm`, {}, "تم الاستلام", list.load)}>استلام</Button>
            <Button size="sm" variant="outline" onClick={() => {
              const reason = window.prompt("سبب الرفض") || ""
              if (!reason) return
              void act(`/transfers/${row.id}/reject`, { reason }, "تم الرفض", list.load)
            }}>رفض</Button>
          </span>
        ) : null)}
      />
      <Pager meta={list.meta} page={list.page} onPage={list.setPage} />
    </div>
  )
}

function Expenses({ can }: { can: Can }) {
  const { safes } = useSafes()
  const [categories, setCategories] = useState<{ id: number; name_ar: string }[]>([])
  const [form, setForm] = useState({ safe_id: "", category_id: "", amount: "", description: "" })
  const list = usePaged<Record<string, string>>("/expenses", {})
  useEffect(() => { financeRequest<{ id: number; name_ar: string }[]>("/categories").then((res) => res.success && setCategories(res.data || [])) }, [])
  return (
    <div className="space-y-4">
      <PageTitle title="المصروفات" text="سجّل المصروف على الخزينة والبند." />
      {can("finance.expenses.create") && (
        <FormGrid>
          <SafeSelect label="الخزينة" value={form.safe_id} onChange={(v) => setForm({ ...form, safe_id: v })} safes={safes} />
          <SelectField label="البند" value={form.category_id} onChange={(v) => setForm({ ...form, category_id: v })}>
            <option value="">اختر</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name_ar}</option>)}
          </SelectField>
          <Field label="المبلغ" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
          <Field label="البيان" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
          <div className="flex items-end"><Button disabled={!form.safe_id || !form.category_id || !form.amount} onClick={async () => {
            const res = await financeRequest("/expenses", {
              method: "POST",
              idempotencyKey: newIdempotencyKey(),
              body: {
                ...form,
                safe_id: Number(form.safe_id),
                category_id: Number(form.category_id),
              },
            })
            if (!res.success) toast(res.message || "فشل", "error")
            else { toast("تم تسجيل المصروف"); list.load(1) }
          }}>حفظ</Button></div>
        </FormGrid>
      )}
      <DataTable
        headers={["الرقم", "التاريخ", "المبلغ", "الحالة"]}
        rows={list.rows.map((row) => [row.expense_no, day(row.expense_date), formatMoney(row.amount), labelOf(STATUS_LABEL, row.status)])}
        actions={can("finance.expenses.approve") ? list.rows.map((row) => row.status === "pending_approval" ? (
          <Button key={row.id} size="sm" onClick={() => act(`/expenses/${row.id}/approve`, {}, "تم الاعتماد", list.load)}>اعتماد</Button>
        ) : null) : undefined}
      />
      <Pager meta={list.meta} page={list.page} onPage={list.setPage} />
    </div>
  )
}

function Customers({ can }: { can: Can }) {
  const [clientId, setClientId] = useState("")
  const [limit, setLimit] = useState("")
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const load = async () => {
    const res = await financeRequest<Record<string, unknown>>(`/customer-accounts/${clientId}/statement`)
    if (!res.success) toast(res.message || "فشل", "error")
    else setData(res.data || null)
  }
  const party = (data?.party || {}) as Record<string, string>
  const aging = (data?.aging || {}) as { buckets?: Record<string, string> }
  return (
    <div className="space-y-4">
      <PageTitle title="حسابات العملاء" text="الفواتير وأوامر الشغل في المدين، وسندات القبض في الدائن. الرصيد الموجب مديونية." />
      <div className="grid gap-3 md:grid-cols-4">
        <Field label="رقم العميل" value={clientId} onChange={setClientId} />
        <div className="flex items-end gap-2">
          <Button onClick={load}>عرض الكشف</Button>
          {can("finance.reports.export") && clientId && (
            <>
              <Button variant="outline" onClick={() => financeDownload(`/customer-accounts/${clientId}/statement?export=csv`, "statement.csv")}>Excel</Button>
              <Button variant="outline" onClick={() => financeDownload(`/customer-accounts/${clientId}/statement?export=pdf`, "statement.pdf").catch((e) => toast(e.message, "error"))}>PDF</Button>
            </>
          )}
        </div>
      </div>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-3">
            <p>الرصيد الختامي: {formatMoney(party.closing_balance)}</p>
            <p>رصيد دائن: {formatMoney(party.finance_credit)}</p>
            <p>الحد: {party.credit_limit == null ? "بدون حد" : formatMoney(party.credit_limit)}</p>
          </div>
          <AgingCards buckets={aging.buckets} />
          <StatementTable lines={data.lines as { date?: string; label?: string; debit?: string; credit?: string; balance?: string }[]} />
          {can("finance.customer_accounts.update") && (
            <div className="flex max-w-md items-end gap-2">
              <Field label="حد ائتماني جديد" value={limit} onChange={setLimit} />
              <Button onClick={async () => {
                const res = await financeRequest(`/customer-accounts/${clientId}/credit-limit`, { method: "PUT", body: { credit_limit: limit || null } })
                if (!res.success) toast(res.message || "فشل", "error")
                else { toast("تم تحديث الحد"); load() }
              }}>حفظ الحد</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Suppliers({ can }: { can: Can }) {
  const [vendorId, setVendorId] = useState("")
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [bill, setBill] = useState({ vendor_id: "", bill_number: "", total: "" })
  const party = (data?.party || {}) as Record<string, string>
  const aging = (data?.aging || {}) as { buckets?: Record<string, string> }
  return (
    <div className="space-y-4">
      <PageTitle title="حسابات الموردين" text="فاتورة المورد تزيد المديونية، وسند الصرف يخفضها." />
      {can("finance.supplier_accounts.create") && (
        <FormGrid>
          <Field label="المورد" value={bill.vendor_id} onChange={(v) => setBill({ ...bill, vendor_id: v })} />
          <Field label="رقم الفاتورة" value={bill.bill_number} onChange={(v) => setBill({ ...bill, bill_number: v })} />
          <Field label="الإجمالي" value={bill.total} onChange={(v) => setBill({ ...bill, total: v })} />
          <div className="flex items-end"><Button onClick={async () => {
            const res = await financeRequest("/supplier-bills", { method: "POST", body: { ...bill, vendor_id: Number(bill.vendor_id), total: bill.total } })
            if (!res.success) toast(res.message || "فشل", "error")
            else toast("تم تسجيل الفاتورة")
          }}>فاتورة مورد</Button></div>
        </FormGrid>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Field label="رقم المورد للكشف" value={vendorId} onChange={setVendorId} />
        <Button onClick={async () => {
          const res = await financeRequest<Record<string, unknown>>(`/supplier-accounts/${vendorId}/statement`)
          if (!res.success) toast(res.message || "فشل", "error")
          else setData(res.data || null)
        }}>كشف الحساب</Button>
        {can("finance.reports.export") && vendorId && <Button variant="outline" onClick={() => financeDownload(`/supplier-accounts/${vendorId}/statement?export=csv`, "supplier.csv")}>Excel</Button>}
      </div>
      {data && (
        <>
          <p className="text-sm">الرصيد المستحق: {formatMoney(party.closing_balance)} — {party.name}</p>
          <AgingCards buckets={aging.buckets} />
          <StatementTable lines={data.lines as { date?: string; label?: string; debit?: string; credit?: string; balance?: string }[]} />
        </>
      )}
    </div>
  )
}

function Cheques({ can }: { can: Can }) {
  const { safes } = useSafes()
  const [form, setForm] = useState({ cheque_no: "", direction: "received", bank_name: "", due_date: "", amount: "", safe_id: "" })
  const list = usePaged<Record<string, string>>("/cheques", {})
  return (
    <div className="space-y-4">
      <PageTitle title="الشيكات" text="الشيك المقبوض يُرحَّل إلى الخزينة المختارة عند التحصيل." />
      {can("finance.cheques.create") && (
        <FormGrid>
          <Field label="رقم الشيك" value={form.cheque_no} onChange={(v) => setForm({ ...form, cheque_no: v })} />
          <SelectField label="الاتجاه" value={form.direction} onChange={(v) => setForm({ ...form, direction: v })}>
            <option value="received">وارد</option>
            <option value="issued">صادر</option>
          </SelectField>
          <Field label="البنك" value={form.bank_name} onChange={(v) => setForm({ ...form, bank_name: v })} />
          <Field label="الاستحقاق" type="date" value={form.due_date} onChange={(v) => setForm({ ...form, due_date: v })} />
          <Field label="المبلغ" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
          <SafeSelect label="خزينة التحصيل" value={form.safe_id} onChange={(v) => setForm({ ...form, safe_id: v })} safes={safes} />
          <div className="flex items-end"><Button disabled={!form.cheque_no || !form.amount || !form.due_date || !form.bank_name} onClick={async () => {
            const res = await financeRequest("/cheques", { method: "POST", idempotencyKey: newIdempotencyKey(), body: { ...form, safe_id: form.safe_id ? Number(form.safe_id) : null } })
            if (!res.success) toast(res.message || "فشل", "error")
            else { toast("تم"); list.load(1) }
          }}>تسجيل</Button></div>
        </FormGrid>
      )}
      <DataTable
        headers={["الرقم", "الاستحقاق", "المبلغ", "الحالة"]}
        rows={list.rows.map((row) => [row.cheque_no, day(row.due_date), formatMoney(row.amount), labelOf(STATUS_LABEL, row.status)])}
        actions={list.rows.map((row) => can("finance.cheques.update") && row.status !== "cleared" ? (
          <span key={row.id} className="flex gap-2">
            <Button size="sm" onClick={() => act(`/cheques/${row.id}/status`, { status: "cleared", safe_id: row.safe_id ? Number(row.safe_id) : undefined }, "تم التحصيل", list.load)}>تحصيل</Button>
            <Button size="sm" variant="outline" onClick={() => act(`/cheques/${row.id}/status`, { status: "bounced" }, "تم تسجيل الارتداد", list.load)}>مرتد</Button>
          </span>
        ) : null)}
      />
      <Pager meta={list.meta} page={list.page} onPage={list.setPage} />
    </div>
  )
}

const NOTES = [200, 100, 50, 20, 10, 5, 1]

function Closing({ can }: { can: Can }) {
  const { safes } = useSafes()
  const [form, setForm] = useState({ safe_id: "", business_date: "", actual_balance: "", reason: "" })
  const [counts, setCounts] = useState<Record<number, string>>({})
  const list = usePaged<Record<string, unknown>>("/closings", { safe_id: form.safe_id })
  const counted = NOTES.reduce((sum, note) => sum + note * Number(counts[note] || 0), 0)
  return (
    <div className="space-y-4">
      <PageTitle title="إقفال الخزينة" text="فرق الجرد ينشئ قيد تسوية يحتاج اعتماد المدير، واليوم يُقفل أمام الحركات بتاريخه." />
      {can("finance.safe_closing.create") && (
        <FormGrid>
          <SafeSelect label="الخزينة" value={form.safe_id} onChange={(v) => setForm({ ...form, safe_id: v })} safes={safes} />
          <Field label="التاريخ" type="date" value={form.business_date} onChange={(v) => setForm({ ...form, business_date: v })} />
          <Field label="الجرد الفعلي" value={form.actual_balance} onChange={(v) => setForm({ ...form, actual_balance: v })} />
          <Field label="سبب الفرق" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} />
          <div className="md:col-span-3 grid grid-cols-3 gap-2 md:grid-cols-7">
            {NOTES.map((note) => (
              <Field key={note} label={`${note}`} value={counts[note] || ""} onChange={(v) => {
                const next = { ...counts, [note]: v }
                setCounts(next)
                const total = NOTES.reduce((sum, item) => sum + item * Number((item === note ? v : next[item]) || 0), 0)
                setForm((prev) => ({ ...prev, actual_balance: total.toFixed(2) }))
              }} />
            ))}
          </div>
          <p className="text-sm text-[#7a6a8a] md:col-span-3">مجموع الفئات: {counted.toFixed(2)}</p>
          <Button disabled={!form.safe_id || !form.business_date || form.actual_balance === ""} onClick={async () => {
            const denominations = NOTES.filter((note) => Number(counts[note] || 0) > 0).map((note) => ({ value: note, count: Number(counts[note]) }))
            const countedMatches = Math.abs(counted - Number(form.actual_balance || 0)) < 0.009
            const res = await financeRequest("/closings", {
              method: "POST",
              idempotencyKey: newIdempotencyKey(),
              body: { ...form, safe_id: Number(form.safe_id), actual_balance: form.actual_balance, denominations: countedMatches && denominations.length ? denominations : undefined },
            })
            if (!res.success) toast(res.message || "فشل الإقفال", "error")
            else { toast(res.message || "تم الإقفال"); list.load(1) }
          }}>إقفال اليوم</Button>
        </FormGrid>
      )}
      <DataTable
        headers={["الخزينة", "التاريخ", "المتوقع", "الفعلي", "الفرق", "الحالة"]}
        rows={list.rows.map((row) => [
          (row.safe as { name_ar?: string } | undefined)?.name_ar || String(row.safe_id),
          day(String(row.business_date || "")),
          formatMoney(row.expected_balance as string),
          formatMoney(row.actual_balance as string),
          formatMoney(row.difference as string),
          labelOf(STATUS_LABEL, String(row.status)),
        ])}
        actions={can("finance.safe_closing.approve") ? list.rows.map((row) => String(row.status) === "pending_approval" ? (
          <Button key={String(row.id)} size="sm" onClick={() => act(`/closings/${row.id}/approve`, {}, "تم اعتماد التسوية", list.load)}>اعتماد الفرق</Button>
        ) : null) : undefined}
      />
      <Pager meta={list.meta} page={list.page} onPage={list.setPage} />
    </div>
  )
}

const REPORTS: [string, string][] = [
  ["safe-statement", "كشف خزينة"],
  ["income", "تقرير الدخل"],
  ["expenses", "تقرير المصروف"],
  ["cash-flow", "التدفق النقدي"],
  ["profit-loss", "الأرباح والخسائر"],
  ["job-profitability", "ربحية أوامر الشغل"],
  ["customer-aging", "أعمار ديون العملاء"],
  ["supplier-aging", "أعمار ديون الموردين"],
  ["transfers", "التحويلات"],
  ["closings", "الإقفال والعجز"],
  ["audit", "سجل التدقيق"],
]

function Reports({ can }: { can: Can }) {
  const { safes } = useSafes()
  const [filters, setFilters] = useState({ safe_id: "", from: "", to: "", client_id: "", vendor_id: "" })
  const [title, setTitle] = useState("")
  const [reportKey, setReportKey] = useState("")
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const query = () => {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value) })
    return params.toString()
  }
  const lines = ((result?.lines || result?.rows) as Record<string, unknown>[] | undefined) || []
  const columns = lines[0] ? Object.keys(lines[0]).filter((key) => ["string", "number"].includes(typeof lines[0][key]) || lines[0][key] == null).slice(0, 8) : []
  return (
    <div className="space-y-4">
      <PageTitle title="التقارير" text="التصفية بالتاريخ والخزينة. Excel يُصدَّر CSV يفتح في إكسل، وPDF من الخادم." />
      <div className="grid gap-3 md:grid-cols-3">
        <SafeSelect label="الخزينة" value={filters.safe_id} onChange={(v) => setFilters({ ...filters, safe_id: v })} safes={safes} allowEmpty />
        <Field label="من" type="date" value={filters.from} onChange={(v) => setFilters({ ...filters, from: v })} />
        <Field label="إلى" type="date" value={filters.to} onChange={(v) => setFilters({ ...filters, to: v })} />
        <Field label="رقم العميل" value={filters.client_id} onChange={(v) => setFilters({ ...filters, client_id: v })} />
        <Field label="رقم المورد" value={filters.vendor_id} onChange={(v) => setFilters({ ...filters, vendor_id: v })} />
      </div>
      <div className="flex flex-wrap gap-2">
        {REPORTS.map(([key, label]) => (
          <Button key={key} variant="outline" onClick={async () => {
            const res = await financeRequest<Record<string, unknown>>(`/reports/${key}?${query()}`)
            if (!res.success) toast(res.message || "فشل", "error")
            else { setTitle(label); setReportKey(key); setResult(res.data || null) }
          }}>{label}</Button>
        ))}
        <Button variant="outline" onClick={async () => {
          const today = new Date().toISOString().slice(0, 10)
          const params = new URLSearchParams(query())
          params.set("from", today)
          params.set("to", today)
          const res = await financeRequest<Record<string, unknown>>(`/reports/cash-flow?${params.toString()}`)
          if (!res.success) toast(res.message || "فشل", "error")
          else { setTitle("النقدية اليومية"); setReportKey("cash-flow"); setResult(res.data || null) }
        }}>النقدية اليومية</Button>
      </div>
      {can("finance.reports.export") && title && (
        <div className="flex gap-2">
          <Button onClick={() => financeDownload(`/reports/${reportKey || "job-profitability"}?export=csv&${query()}`, `${reportKey || "report"}.csv`).catch((e) => toast(String(e.message), "error"))}>تصدير Excel</Button>
          <Button variant="outline" onClick={() => financeDownload(`/reports/${reportKey || "job-profitability"}?export=pdf&${query()}`, `${reportKey || "report"}.pdf`).catch((e) => toast(String(e.message), "error"))}>تصدير PDF</Button>
        </div>
      )}
      {result && (
        <div className="space-y-3">
          <p className="font-semibold">{title}</p>
          {result.opening_balance != null && <p className="text-sm">افتتاحي {formatMoney(result.opening_balance as string)} · ختامي {formatMoney(result.closing_balance as string)}</p>}
          {result.totals != null && <p className="text-sm">{JSON.stringify(result.totals)}</p>}
          {(result.aging as { buckets?: Record<string, string> } | undefined)?.buckets && <AgingCards buckets={(result.aging as { buckets: Record<string, string> }).buckets} />}
          {columns.length > 0 && (
            <DataTable headers={columns} rows={lines.map((row) => columns.map((column) => {
              const value = row[column]
              if (typeof value === "number" || (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) && column !== "date" && !column.endsWith("_id") && column !== "number")) return formatMoney(value)
              return String(value ?? "—")
            }))} />
          )}
        </div>
      )}
    </div>
  )
}

function Settings({ can }: { can: Can }) {
  const [form, setForm] = useState({ approval_threshold: "5000", pending_transfer_hours: "24", default_currency: "EGP", max_balance_mode: "block", credit_limit_mode: "block" })
  const [userId, setUserId] = useState("")
  const [role, setRole] = useState("finance")
  const [users, setUsers] = useState<{ id: number; name: string; email: string }[]>([])
  useEffect(() => {
    financeRequest<typeof form>("/settings").then((res) => {
      if (!res.success || !res.data) return
      setForm({
        approval_threshold: String(res.data.approval_threshold ?? "5000"),
        pending_transfer_hours: String(res.data.pending_transfer_hours ?? "24"),
        default_currency: String(res.data.default_currency ?? "EGP"),
        max_balance_mode: String(res.data.max_balance_mode ?? "block"),
        credit_limit_mode: String(res.data.credit_limit_mode ?? "block"),
      })
    })
    financeRequest<{ id: number; name: string; email: string }[]>("/settings/users").then((res) => res.success && setUsers(res.data || []))
  }, [])
  return (
    <div className="space-y-4">
      <PageTitle title="إعدادات الخزينة" text="حد الاعتماد، ومهلة التحويل المعلق، وتعيين أمين الخزينة أو مدير المالية." />
      <FormGrid>
        <Field label="حد الاعتماد" value={form.approval_threshold} onChange={(v) => setForm({ ...form, approval_threshold: v })} />
        <Field label="ساعات التحويل المعلق" value={form.pending_transfer_hours} onChange={(v) => setForm({ ...form, pending_transfer_hours: v })} />
        <Field label="العملة الافتراضية" value={form.default_currency} onChange={(v) => setForm({ ...form, default_currency: v })} />
        <SelectField label="تجاوز سقف الخزينة" value={form.max_balance_mode} onChange={(v) => setForm({ ...form, max_balance_mode: v })}>
          <option value="block">منع</option>
          <option value="warn">تحذير</option>
        </SelectField>
        <SelectField label="تجاوز حد العميل" value={form.credit_limit_mode} onChange={(v) => setForm({ ...form, credit_limit_mode: v })}>
          <option value="block">منع</option>
          <option value="warn">تحذير</option>
        </SelectField>
        <div className="flex items-end"><Button disabled={!can("finance.settings.update")} onClick={async () => {
          const res = await financeRequest("/settings", { method: "PUT", body: form })
          if (!res.success) toast(res.message || "فشل", "error")
          else toast("تم الحفظ")
        }}>حفظ الإعدادات</Button></div>
      </FormGrid>
      <FormGrid>
        <SelectField label="المستخدم" value={userId} onChange={setUserId}>
          <option value="">اختر</option>
          {users.map((user) => <option key={user.id} value={user.id}>{user.name} — {user.email}</option>)}
        </SelectField>
        <SelectField label="الدور" value={role} onChange={setRole}>
          <option value="finance">أمين خزينة</option>
          <option value="finance_manager">مدير مالي</option>
        </SelectField>
        <div className="flex items-end"><Button disabled={!can("finance.settings.update") || !userId} onClick={async () => {
          const res = await financeRequest("/settings/roles", { method: "POST", body: { user_id: Number(userId), role } })
          if (!res.success) toast(res.message || "فشل", "error")
          else toast("تم تعيين الدور. يسري بعد تحديث الجلسة")
        }}>تعيين الدور</Button></div>
      </FormGrid>
    </div>
  )
}

function Audit() {
  const [action, setAction] = useState("")
  const list = usePaged<Record<string, string>>("/audit-logs", { action })
  return (
    <div className="space-y-3">
      <PageTitle title="سجل التدقيق" text="سجل إلحاق فقط. لا يُعدَّل ولا يُحذف." />
      <Field label="تصفية بالعملية" value={action} onChange={setAction} />
      <DataTable headers={["العملية", "الكيان", "الرقم", "المستخدم", "الوقت"]} rows={list.rows.map((row) => [row.action, row.entity_type, String(row.entity_id ?? ""), (row.user as unknown as { name?: string } | undefined)?.name || "", String(row.created_at)])} />
      <Pager meta={list.meta} page={list.page} onPage={list.setPage} />
    </div>
  )
}

async function act(path: string, body: Record<string, unknown>, ok: string, reload: (page?: number) => Promise<unknown>) {
  const res = await financeRequest(path, { method: "POST", body })
  if (!res.success) toast(res.message || "فشل", "error")
  else { toast(ok); await reload(1) }
}
