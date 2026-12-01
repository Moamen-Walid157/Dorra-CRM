"use client"

import { useCallback, useEffect, useState } from "react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Checkbox } from "@/components/ui/checkbox"
import { telegramApi, type TelegramSetting } from "@/lib/api"
import {
  Wallet,
  ClipboardList,
  Package,
  Tag,
  ShoppingBag,
  Bot,
  PowerOff,
  Zap,
} from "lucide-react"

function showToast(message: string, variant: "success" | "error") {
  const w = typeof window !== "undefined" ? (window as Window & { showToast?: (m: string, v: string) => void }) : null
  if (w?.showToast) w.showToast(message, variant)
}

const FEATURE_META: Record<string, { icon: ReactNode; label: string }> = {
  balance_check: { icon: <Wallet className="h-4 w-4" />, label: "استعلام الرصيد" },
  payment_history: { icon: <ClipboardList className="h-4 w-4" />, label: "سجل المعاملات" },
  work_order_check: { icon: <Package className="h-4 w-4" />, label: "تتبع أمر الشغل" },
  offers: { icon: <Tag className="h-4 w-4" />, label: "العروض والخصومات" },
  products_list: { icon: <ShoppingBag className="h-4 w-4" />, label: "قائمة المنتجات" },
}

export function TelegramSettingsPanel() {
  const [settings, setSettings] = useState<TelegramSetting[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [offerEdit, setOfferEdit] = useState("")
  const [offerDirty, setOfferDirty] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await telegramApi.getSettings()
    if (res.success && res.data && Array.isArray(res.data)) {
      setSettings(res.data)
      const offers = res.data.find((s) => s.key === "offers")
      setOfferEdit(offers?.offer_content ?? "")
      setOfferDirty(false)
    } else {
      showToast(res.message || "فشل تحميل إعدادات Telegram", "error")
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function toggleFeature(key: string, enabled: boolean) {
    setSaving(key)
    try {
      const res = await telegramApi.updateSetting(key, { enabled })
      if (!res.success || !res.data) {
        showToast(res.message || "فشل تحديث الإعداد", "error")
        return
      }
      setSettings((prev) => prev.map((s) => (s.key === key ? res.data! : s)))
      showToast(enabled ? "تم تفعيل الخدمة" : "تم إيقاف الخدمة", "success")
    } catch {
      showToast("فشل تحديث الإعداد", "error")
    } finally {
      setSaving(null)
    }
  }

  async function saveOfferContent() {
    const offersRow = settings.find((s) => s.key === "offers")
    setSaving("offer_content")
    try {
      const res = await telegramApi.updateSetting("offers", {
        enabled: offersRow?.enabled ?? true,
        offer_content: offerEdit,
      })
      if (!res.success) {
        showToast(res.message || "فشل حفظ العروض", "error")
        return
      }
      if (res.data) {
        setSettings((prev) => prev.map((s) => (s.key === "offers" ? res.data! : s)))
      }
      setOfferDirty(false)
      showToast("تم حفظ نص العروض", "success")
    } catch {
      showToast("فشل حفظ العروض", "error")
    } finally {
      setSaving(null)
    }
  }

  async function bulkToggle(enabled: boolean) {
    setSaving("bulk")
    try {
      const res = await telegramApi.bulkUpdate(enabled)
      if (!res.success || !res.data) {
        showToast(res.message || "فشل تحديث الإعدادات", "error")
        return
      }
      setSettings(res.data)
      const offers = res.data.find((s) => s.key === "offers")
      if (offers) setOfferEdit(offers.offer_content ?? "")
      showToast(
        res.message || (enabled ? "تم تفعيل جميع الخدمات" : "تم إيقاف جميع الخدمات"),
        "success"
      )
    } catch {
      showToast("فشل تحديث الإعدادات", "error")
    } finally {
      setSaving(null)
    }
  }

  const allEnabled = settings.length > 0 && settings.every((s) => s.enabled)
  const allDisabled = settings.length > 0 && settings.every((s) => !s.enabled)

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary shrink-0" />
          <div>
            <h2 className="text-base font-bold text-foreground">إعدادات بوت Telegram</h2>
            <p className="text-xs text-muted-foreground">
              تحكم في الخدمات المتاحة للعملاء عبر البوت
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => bulkToggle(false)}
            disabled={saving === "bulk" || allDisabled}
            className="gap-1.5 text-xs"
          >
            <PowerOff className="h-3 w-3" />
            إيقاف الكل
          </Button>
          <Button
            size="sm"
            onClick={() => bulkToggle(true)}
            disabled={saving === "bulk" || allEnabled}
            className="gap-1.5 text-xs"
          >
            <Zap className="h-3 w-3" />
            تفعيل الكل
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {settings.map((setting) => {
            const meta = FEATURE_META[setting.key]
            return (
              <div
                key={setting.key}
                className={`rounded-xl border p-4 transition-colors ${
                  setting.enabled
                    ? "border-primary/20 bg-primary/5 dark:bg-primary/10"
                    : "border-border/50 bg-muted/20"
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex-shrink-0 rounded-lg p-2 ${
                        setting.enabled
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {meta?.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          {meta?.label ?? setting.key}
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-1.5 py-0 ${
                            setting.enabled
                              ? "border-green-300 text-green-600 bg-green-50 dark:bg-green-900/20"
                              : "border-gray-300 text-gray-400"
                          }`}
                        >
                          {setting.enabled ? "مفعّل" : "موقف"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {setting.description}
                      </p>
                    </div>
                  </div>

                  <Checkbox
                    checked={setting.enabled}
                    onCheckedChange={(v) =>
                      toggleFeature(setting.key, v === true)
                    }
                    disabled={saving === setting.key || saving === "bulk"}
                    className="shrink-0"
                    aria-label={setting.enabled ? "إيقاف الخدمة" : "تفعيل الخدمة"}
                  />
                </div>

                {setting.key === "offers" && setting.enabled && (
                  <div className="mt-3 border-t border-border/30 pt-3 space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      نص العروض الذي سيُرسل للعملاء
                    </label>
                    <Textarea
                      value={offerEdit}
                      onChange={(e) => {
                        setOfferEdit(e.target.value)
                        setOfferDirty(true)
                      }}
                      placeholder="مثال: خصم 20% على الطباعة الملونة حتى نهاية الشهر..."
                      className="text-sm min-h-[80px] resize-none"
                      dir="rtl"
                    />
                    {offerDirty && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => saveOfferContent()}
                        disabled={saving === "offer_content"}
                        className="text-xs"
                      >
                        {saving === "offer_content" ? "جارٍ الحفظ..." : "حفظ نص العروض"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
