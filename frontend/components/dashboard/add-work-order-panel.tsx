"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { clientApi, workOrderApi, Client } from "@/lib/api"
import type { WorkOrder } from "@/lib/api"
import { Search, Receipt, Pencil, FileText, Package, Layers, Database, UserPlus, Loader2 } from "lucide-react"
import { ClientInventoryDialog } from "@/components/dashboard/client-inventory-dialog"

const SECTION_ICONS: Record<string, React.ReactNode> = {
  "الطباعة": <FileText className="h-4 w-4 text-white" />,
  "السلوفان": <Layers className="h-4 w-4 text-white" />,
  "الريجة": <FileText className="h-4 w-4 text-white" />,
  "التجليد": <Package className="h-4 w-4 text-white" />,
  "الغلاف": <FileText className="h-4 w-4 text-white" />,
}

export interface AddWorkOrderPanelProps {
  setActiveMainTab?: (tab: string) => void
  setActiveSubtab?: (subtab: string) => void
  setActiveNestedSubtab?: (subtab: string) => void
  /** When true, hide all prices and totals in تفاصيل الفاتورة (e.g. for employee dashboard) */
  hidePrices?: boolean
}

const WORK_ORDER_STATUS_LABEL: Record<string, string> = {
  draft: "مسودة",
  confirmed: "مؤكدة",
  completed: "مكتملة",
  cancelled: "ملغاة",
}

const emptyClientForm: Partial<Client> = {
  name: "",
  code: "",
  email: "",
  phone: "",
  mobile: "",
  company: "",
  address: "",
}

export function AddWorkOrderPanel({
  setActiveMainTab,
  setActiveSubtab,
  setActiveNestedSubtab,
  hidePrices = false,
}: AddWorkOrderPanelProps) {
  const [clients, setClients] = useState<Client[]>([])
  const [clientsLoading, setClientsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [lastCreatedClient, setLastCreatedClient] = useState<Client | null>(null)
  const [clientForm, setClientForm] = useState<Partial<Client>>(emptyClientForm)
  const [isSavingClient, setIsSavingClient] = useState(false)
  const [clientWorkOrders, setClientWorkOrders] = useState<WorkOrder[]>([])
  const [loadingWorkOrders, setLoadingWorkOrders] = useState(false)
  const [clientInventoryOpen, setClientInventoryOpen] = useState(false)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const suggestRef = useRef<HTMLDivElement>(null)

  // Load all clients once for suggestions
  useEffect(() => {
    let cancelled = false
    setClientsLoading(true)
    clientApi.getAll().then((res) => {
      setClientsLoading(false)
      if (!cancelled && res.success && res.data) setClients(res.data)
    })
    return () => { cancelled = true }
  }, [])

  // Filter clients by code, name, or phone as user types
  const suggestions = useMemo(() => {
    const q = searchQuery.trim()
    if (!q) return []
    const lower = q.toLowerCase()
    return clients.filter(
      (c) =>
        c.code?.toString().toLowerCase().includes(lower) ||
        c.name?.toLowerCase().includes(lower) ||
        c.phone?.includes(q) ||
        c.mobile?.includes(q)
    ).slice(0, 15)
  }, [clients, searchQuery])

  const currentClientForInvoice = selectedClient ?? lastCreatedClient

  // When selected or created client changes, load work orders for them
  useEffect(() => {
    const clientId = selectedClient?.id ?? lastCreatedClient?.id
    if (!clientId) {
      setClientWorkOrders([])
      return
    }
    const load = async () => {
      setLoadingWorkOrders(true)
      const res = await workOrderApi.getAll({ client_id: clientId, per_page: 100 })
      setLoadingWorkOrders(false)
      if (res.success && res.data?.items) {
        setClientWorkOrders(res.data.items)
      } else {
        setClientWorkOrders([])
      }
    }
    load()
  }, [selectedClient?.id, lastCreatedClient?.id])

  const handleSelectSuggestion = async (client: Client) => {
    setSearchQuery("")
    setSuggestOpen(false)
    setSelectedClient(client)
    setLastCreatedClient(null)
    const res = await clientApi.getById(client.id)
    if (res.success && res.data) {
      setClientForm({
        name: res.data.name,
        code: res.data.code ?? "",
        email: res.data.email ?? "",
        phone: res.data.phone ?? "",
        mobile: res.data.mobile ?? "",
        company: res.data.company ?? "",
        address: res.data.address ?? "",
      })
    } else {
      setClientForm({
        name: client.name,
        code: client.code ?? "",
        email: client.email ?? "",
        phone: client.phone ?? "",
        mobile: client.mobile ?? "",
        company: client.company ?? "",
        address: client.address ?? "",
      })
    }
  }

  const handleClearForm = () => {
    setSelectedClient(null)
    setLastCreatedClient(null)
    setClientForm(emptyClientForm)
    setSearchQuery("")
    setClientWorkOrders([])
  }

  const handleSaveClient = async () => {
    if (!selectedClient) return
    if (!clientForm.name?.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("الاسم مطلوب", "error")
      }
      return
    }
    setIsSavingClient(true)
    try {
      const res = await clientApi.update(selectedClient.id, {
        name: clientForm.name?.trim(),
        code: clientForm.code?.trim() || undefined,
        email: clientForm.email?.trim() || undefined,
        phone: clientForm.phone?.trim() || undefined,
        mobile: clientForm.mobile?.trim() || undefined,
        company: clientForm.company?.trim() || undefined,
        address: clientForm.address?.trim() || undefined,
      })
      if (res.success && res.data) {
        setSelectedClient(res.data)
        setClientForm({
          name: res.data.name,
          code: res.data.code ?? "",
          email: res.data.email ?? "",
          phone: res.data.phone ?? "",
          mobile: res.data.mobile ?? "",
          company: res.data.company ?? "",
          address: res.data.address ?? "",
        })
        if ((window as any).showToast) (window as any).showToast("تم تحديث بيانات العميل بنجاح", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "فشل التحديث", "error")
      }
    } catch (e) {
      if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء الحفظ", "error")
    } finally {
      setIsSavingClient(false)
    }
  }

  const handleCreateNewClient = async () => {
    if (!clientForm.name?.trim()) {
      if ((window as any).showToast) (window as any).showToast("الاسم مطلوب لإضافة عميل جديد", "error")
      return
    }
    if (selectedClient) {
      if ((window as any).showToast) (window as any).showToast("لحفظ التعديلات على العميل الحالي استخدم «حفظ التعديلات»", "error")
      return
    }
    setIsSavingClient(true)
    try {
      const res = await clientApi.create({
        name: clientForm.name.trim(),
        code: clientForm.code?.trim() || undefined,
        email: clientForm.email?.trim() || undefined,
        phone: clientForm.phone?.trim() || undefined,
        mobile: clientForm.mobile?.trim() || undefined,
        company: clientForm.company?.trim() || undefined,
        address: clientForm.address?.trim() || undefined,
      })
      if (res.success && res.data) {
        setLastCreatedClient(res.data)
        setSelectedClient(null)
        setClientForm({
          name: res.data.name,
          code: res.data.code ?? "",
          email: res.data.email ?? "",
          phone: res.data.phone ?? "",
          mobile: res.data.mobile ?? "",
          company: res.data.company ?? "",
          address: res.data.address ?? "",
        })
        setClients((prev) => (prev.some((c) => c.id === res.data!.id) ? prev : [...prev, res.data!]))
        if ((window as any).showToast) (window as any).showToast("تم إضافة العميل بنجاح", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "فشل الإضافة", "error")
      }
    } catch (e) {
      if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء إضافة العميل", "error")
    } finally {
      setIsSavingClient(false)
    }
  }

  const handleAddNewInvoice = () => {
    const client = currentClientForInvoice
    if (!client) {
      if ((window as any).showToast) (window as any).showToast("اختر عميلاً أو أضف عميلاً جديداً ثم اضغط إضافة فاتورة", "error")
      return
    }
    try {
      sessionStorage.setItem(
        "newInvoiceClient",
        JSON.stringify({
          id: client.id,
          name: client.name,
          code: client.code,
          email: client.email,
          phone: client.phone,
          mobile: client.mobile,
          company: client.company,
          address: client.address,
        })
      )
    } catch {
      if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء حفظ بيانات العميل", "error")
      return
    }
    window.location.assign("/work-order/new")
  }

  const formatDate = (d: string | null | undefined) =>
    d ? new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }) : "—"

  const handleGoToWorkOrderHistory = () => {
    setActiveMainTab?.("operations")
    setActiveSubtab?.("work-orders")
    setActiveNestedSubtab?.("invoice-history")
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">اضافة امر شغل</h2>
      </div>

      {/* Single search input with suggest-as-you-type */}
      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-6">
          <div className="space-y-2" ref={suggestRef}>
            <Label htmlFor="client-search">ابحث عن العميل ثم عدّل بياناته أو أضف فاتورة جديدة</Label>
            <div className="relative">
              <Input
                id="client-search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSuggestOpen(true)
                }}
                onFocus={() => searchQuery.trim() && setSuggestOpen(true)}
                onBlur={() => setTimeout(() => setSuggestOpen(false), 200)}
                placeholder="كود العميل، الاسم، أو رقم الهاتف..."
                className="bg-white border-slate-200 pr-10 pl-10"
                aria-busy={clientsLoading}
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              {clientsLoading && (
                <Loader2
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-slate-700 pointer-events-none"
                  aria-hidden
                />
              )}
              {suggestOpen && clientsLoading && searchQuery.trim() !== "" && (
                <div
                  className="absolute z-10 w-full mt-1 px-4 py-4 bg-white border border-slate-200 rounded-lg shadow-lg flex items-center justify-center gap-2 text-slate-700"
                  role="status"
                  aria-live="polite"
                >
                  <Loader2 className="h-5 w-5 animate-spin text-slate-800" />
                  <span className="text-sm font-medium">جاري تحميل العملاء...</span>
                </div>
              )}
              {suggestOpen && !clientsLoading && suggestions.length > 0 && (
                <ul
                  className="absolute z-10 w-full mt-1 py-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-auto"
                  role="listbox"
                >
                  {suggestions.map((c) => (
                    <li
                      key={c.id}
                      role="option"
                      className="px-4 py-2 cursor-pointer hover:bg-slate-100 text-right text-slate-800"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handleSelectSuggestion(c)
                      }}
                    >
                      <span className="font-medium">{c.name}</span>
                      {c.code && <span className="text-slate-500 mr-2">({c.code})</span>}
                      {c.mobile && <span className="text-slate-400 text-sm"> — {c.mobile}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Client form — always visible, empty by default; fill when selecting from search */}
      <Card className="border border-slate-200 bg-white">
        <CardHeader className="border-b border-slate-200 pb-4 flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-lg font-semibold text-slate-900">بيانات العميل</CardTitle>
          <div className="flex items-center gap-2">
            {(selectedClient || lastCreatedClient) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-slate-500 hover:text-slate-700"
                onClick={handleClearForm}
              >
                مسح / عميل جديد
              </Button>
            )}
            {selectedClient && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 border-slate-300 text-slate-700"
                onClick={() => setClientInventoryOpen(true)}
              >
                <Database className="h-4 w-4" />
                مخزون العميل
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-6 pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>الاسم</Label>
              <Input
                value={clientForm.name ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                placeholder="الاسم"
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>الكود</Label>
              <Input
                value={clientForm.code ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, code: e.target.value })}
                placeholder="الكود"
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>البريد الإلكتروني</Label>
              <Input
                type="email"
                value={clientForm.email ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                placeholder="البريد"
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>رقم الهاتف</Label>
              <Input
                value={clientForm.phone ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                placeholder="الهاتف"
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>المحمول</Label>
              <Input
                value={clientForm.mobile ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, mobile: e.target.value })}
                placeholder="المحمول"
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label>الشركة</Label>
              <Input
                value={clientForm.company ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, company: e.target.value })}
                placeholder="الشركة"
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>العنوان</Label>
              <Input
                value={clientForm.address ?? ""}
                onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
                placeholder="العنوان"
                className="bg-white border-slate-200"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!selectedClient && !lastCreatedClient && (
              <Button
                type="button"
                onClick={handleCreateNewClient}
                disabled={isSavingClient || !clientForm.name?.trim()}
                className="bg-emerald-700 hover:bg-emerald-800 text-white gap-1.5"
              >
                <UserPlus className="h-4 w-4" />
                {isSavingClient ? "جاري الحفظ..." : "إضافة عميل جديد"}
              </Button>
            )}
            {selectedClient && (
              <Button
                type="button"
                onClick={handleSaveClient}
                disabled={isSavingClient}
                className="bg-slate-900 hover:bg-slate-800 text-white"
              >
                {isSavingClient ? "جاري الحفظ..." : "حفظ التعديلات"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {currentClientForInvoice && (
        <>
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={handleAddNewInvoice}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white"
            >
              <Receipt className="mr-2 h-4 w-4" />
              اضافة فاتورة جديدة
            </Button>
          </div>

          {/* أوامر الشغل الخاصة بالعميل */}
          <Card className="border border-slate-200 bg-white">
            <CardHeader className="border-b border-slate-200 pb-4">
              <CardTitle className="text-lg font-semibold text-slate-900">أوامر الشغل (فواتير العميل)</CardTitle>
              <p className="text-sm text-slate-500 mt-1">أوامر الشغل المرتبطة بهذا العميل</p>
            </CardHeader>
            <CardContent className="p-6 pt-4">
              {loadingWorkOrders ? (
                <div className="py-8 flex justify-center">
                  <div className="h-8 w-8 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
                </div>
              ) : clientWorkOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="py-3 px-4 font-semibold text-slate-900">رقم أمر الشغل</th>
                        <th className="py-3 px-4 font-semibold text-slate-900">التاريخ</th>
                        {!hidePrices && (
                          <th className="py-3 px-4 font-semibold text-slate-900">المجموع</th>
                        )}
                        <th className="py-3 px-4 font-semibold text-slate-900">الحالة</th>
                        <th className="py-3 px-4 font-semibold text-slate-900">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clientWorkOrders.map((order) => (
                        <tr key={order.id} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="py-3 px-4 text-slate-700 font-medium">{order.invoice_number || "-"}</td>
                          <td className="py-3 px-4 text-slate-700">{formatDate(order.created_at)}</td>
                          {!hidePrices && (
                            <td className="py-3 px-4 text-slate-700">{Number(order.total).toLocaleString()} ج.م</td>
                          )}
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                                order.status === "completed"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : order.status === "cancelled"
                                    ? "bg-red-100 text-red-800"
                                    : order.status === "confirmed"
                                      ? "bg-sky-100 text-sky-800"
                                      : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {WORK_ORDER_STATUS_LABEL[order.status] ?? order.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex gap-2 justify-end">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleGoToWorkOrderHistory}
                              >
                                <Pencil className="h-4 w-4 ml-1" />
                                تعديل من السجل
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">لا توجد أوامر شغل لهذا العميل</p>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {selectedClient && (
        <ClientInventoryDialog
          open={clientInventoryOpen}
          onOpenChange={setClientInventoryOpen}
          clientId={selectedClient.id}
          clientName={selectedClient.name ?? `العميل #${selectedClient.id}`}
        />
      )}
    </div>
  )
}
