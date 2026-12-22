"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cashierPrintApi, type CashierPrintAgentRow } from "@/lib/api"
import { printCashierTestPage } from "@/lib/cashier-print-agent"
import { Copy, Printer, RefreshCw, Trash2 } from "lucide-react"

function showToast(message: string, variant: "success" | "error") {
  const w = typeof window !== "undefined" ? (window as Window & { showToast?: (m: string, v: string) => void }) : null
  w?.showToast?.(message, variant)
}

export function CashierPrintersPanel() {
  const [agents, setAgents] = useState<CashierPrintAgentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [agentName, setAgentName] = useState("جهاز الكاشير")
  const [creating, setCreating] = useState(false)
  const [commandByAgent, setCommandByAgent] = useState<Record<number, string>>({})
  const [printerForms, setPrinterForms] = useState<Record<number, { name: string; ip: string; port: string }>>({})
  const [testingPrinterId, setTestingPrinterId] = useState<number | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    const res = await cashierPrintApi.list()
    if (res.success && Array.isArray(res.data)) {
      setAgents(res.data)
    } else if (!silent) {
      showToast(res.message || "تعذر تحميل وكلاء الطباعة", "error")
    }
    if (!silent) setLoading(false)
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(true), 3000)
    return () => window.clearInterval(timer)
  }, [load])

  const createAgent = async () => {
    const name = agentName.trim()
    if (!name) {
      showToast("اكتب اسم جهاز الكاشير", "error")
      return
    }
    setCreating(true)
    const res = await cashierPrintApi.createAgent(name)
    setCreating(false)
    if (!res.success || !res.data) {
      showToast(res.message || "تعذر إنشاء وكيل الطباعة", "error")
      return
    }
    setCommandByAgent((prev) => ({ ...prev, [res.data!.agent.id]: res.data!.powershell }))
    showToast("انسخ أمر PowerShell وشغّله على جهاز الكاشير", "success")
    await load(true)
  }

  const refreshCommand = async (agentId: number) => {
    const res = await cashierPrintApi.refreshPairing(agentId)
    if (!res.success || !res.data) {
      showToast(res.message || "تعذر إنشاء أمر جديد", "error")
      return
    }
    setCommandByAgent((prev) => ({ ...prev, [agentId]: res.data!.powershell }))
    showToast("تم تجهيز أمر PowerShell جديد", "success")
  }

  const copyCommand = async (command: string) => {
    try {
      await navigator.clipboard.writeText(command)
      showToast("تم نسخ الأمر", "success")
    } catch {
      showToast("انسخ الأمر يدويًا", "error")
    }
  }

  const addPrinter = async (agentId: number) => {
    const form = printerForms[agentId] ?? { name: "", ip: "", port: "9100" }
    if (!form.name.trim() || !form.ip.trim()) {
      showToast("اكتب اسم الطابعة وعنوان IP", "error")
      return
    }
    const res = await cashierPrintApi.addPrinter(agentId, {
      name: form.name.trim(),
      ip: form.ip.trim(),
      port: Number(form.port) || 9100,
      paper_width_mm: 80,
    })
    if (!res.success) {
      showToast(res.message || "تعذر إضافة الطابعة", "error")
      return
    }
    setPrinterForms((prev) => ({ ...prev, [agentId]: { name: "", ip: "", port: "9100" } }))
    showToast("تم حفظ الطابعة", "success")
    await load(true)
  }

  const testPrint = async (printer: { id: number; name: string; ip: string; port: number }) => {
    setTestingPrinterId(printer.id)
    try {
      await printCashierTestPage(printer)
      showToast(`تم إرسال طباعة تجريبية إلى ${printer.name}`, "success")
    } catch (error) {
      showToast(error instanceof Error ? error.message : "تعذر إرسال الطباعة التجريبية", "error")
    } finally {
      setTestingPrinterId(null)
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">طابعات الكاشير</h2>
        <p className="text-slate-600">
          اربط جهاز الكاشير، وبعد ما يظهر Online أضف طابعات الإيصال بعنوان IP على نفس الشبكة.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <Label htmlFor="cashier-agent-name">اسم جهاز الكاشير</Label>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            id="cashier-agent-name"
            value={agentName}
            onChange={(e) => setAgentName(e.target.value)}
            placeholder="كاشير الاستقبال"
          />
          <Button onClick={() => void createAgent()} disabled={creating}>
            {creating ? "جارٍ الإنشاء..." : "إضافة وكيل طباعة"}
          </Button>
        </div>
      </div>

      {loading && agents.length === 0 ? (
        <p className="text-sm text-slate-500">جارٍ التحميل...</p>
      ) : null}

      {agents.map((agent) => {
        const command = commandByAgent[agent.id]
        const form = printerForms[agent.id] ?? { name: "", ip: "", port: "9100" }
        return (
          <div key={agent.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-block h-3 w-3 rounded-full ${agent.online ? "bg-emerald-500" : "bg-slate-300"}`}
                  aria-label={agent.online ? "Online" : "Offline"}
                />
                <div>
                  <div className="font-semibold text-slate-900">{agent.name}</div>
                  <div className="text-xs text-slate-500">
                    {agent.online ? "Online" : "Offline"}
                    {agent.hostname ? ` · ${agent.hostname}` : ""}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => void refreshCommand(agent.id)}>
                  <RefreshCw className="h-4 w-4 ml-1" />
                  أمر PowerShell
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void cashierPrintApi.deleteAgent(agent.id).then((res) => {
                      if (!res.success) showToast(res.message || "تعذر الحذف", "error")
                      else void load(true)
                    })
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {command ? (
              <div className="space-y-2">
                <Label>شغّل هذا الأمر في PowerShell على جهاز الكاشير</Label>
                <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-950 text-slate-50 p-3 text-xs" dir="ltr">
                  {command}
                </pre>
                <Button variant="outline" size="sm" onClick={() => void copyCommand(command)}>
                  <Copy className="h-4 w-4 ml-1" />
                  نسخ الأمر
                </Button>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                {agent.paired
                  ? "الوكيل مربوط. لو محتاج تعيد التثبيت، أنشئ أمر PowerShell جديد."
                  : "الوكيل لسه مش متصل. أنشئ أمر PowerShell وشغّله على الجهاز."}
              </p>
            )}

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex items-center gap-2 font-medium text-slate-800">
                <Printer className="h-4 w-4" />
                طابعات هذا الجهاز
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <Input
                  value={form.name}
                  onChange={(e) =>
                    setPrinterForms((prev) => ({ ...prev, [agent.id]: { ...form, name: e.target.value } }))
                  }
                  placeholder="اسم الطابعة"
                />
                <Input
                  value={form.ip}
                  onChange={(e) =>
                    setPrinterForms((prev) => ({ ...prev, [agent.id]: { ...form, ip: e.target.value } }))
                  }
                  placeholder="192.168.1.50"
                  dir="ltr"
                />
                <Input
                  value={form.port}
                  onChange={(e) =>
                    setPrinterForms((prev) => ({ ...prev, [agent.id]: { ...form, port: e.target.value } }))
                  }
                  placeholder="9100"
                  dir="ltr"
                />
                <Button onClick={() => void addPrinter(agent.id)} disabled={!agent.online}>
                  إضافة طابعة
                </Button>
              </div>
              {!agent.online ? (
                <p className="text-xs text-amber-700">شغّل وكيل الطباعة الأول، وبعد ما اللمبة تبقى Online أضف الطابعة.</p>
              ) : null}

              <div className="space-y-2">
                {agent.printers.length === 0 ? (
                  <p className="text-sm text-slate-500">لا توجد طابعات مضافة بعد.</p>
                ) : (
                  agent.printers.map((printer) => (
                    <div key={printer.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {printer.name}
                          {printer.is_default ? " · افتراضية" : ""}
                        </div>
                        <div className="text-xs text-slate-500" dir="ltr">
                          {printer.ip}:{printer.port}
                          {" · "}
                          {printer.last_probe_ok == null
                            ? "بانتظار الفحص"
                            : printer.last_probe_ok
                              ? "ظاهرة على الشبكة"
                              : "غير ظاهرة على الشبكة"}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {!printer.is_default ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void cashierPrintApi.setDefaultPrinter(printer.id).then(() => load(true))}
                          >
                            افتراضية
                          </Button>
                        ) : null}
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!agent.online || testingPrinterId === printer.id}
                          onClick={() => void testPrint(printer)}
                        >
                          {testingPrinterId === printer.id ? "جارٍ الطباعة..." : "طباعة تجريبية"}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void cashierPrintApi.probePrinter(printer.id).then(() => load(true))}
                        >
                          فحص
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void cashierPrintApi.deletePrinter(printer.id).then(() => load(true))}
                        >
                          حذف
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
