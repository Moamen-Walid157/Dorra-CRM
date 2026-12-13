"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { standSizeSettingApi } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

const ROLL_UP_TYPES = [
  { value: "1", label: "رول اب" },
  { value: "2", label: "بوب اب" },
  { value: "3", label: "اكس بانر" },
]

/** مقاسات الاستاندات: options from إعدادات الخامات - مقاسات الخامات (API) */
export function StandSizesManager() {
  const { sizes: SIZES, loading: sizesLoading } = useMaterialSizes()
  const [rollUpType, setRollUpType] = useState("1")
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [loadingSettings, setLoadingSettings] = useState(true)
  const [saving, setSaving] = useState(false)
  const loading = sizesLoading || loadingSettings

  useEffect(() => {
    if (!rollUpType) return
    let cancelled = false
    setLoadingSettings(true)
    standSizeSettingApi.get(rollUpType).then((res) => {
      if (cancelled || !res.success || !res.data) return
      const ids = (res.data.enabled_size_ids ?? []).map(String)
      setChecked((prev) => {
        const next = { ...prev }
        SIZES.forEach((s) => {
          next[s.id] = ids.includes(s.id)
        })
        return next
      })
    }).finally(() => { if (!cancelled) setLoadingSettings(false) })
    return () => { cancelled = true }
  }, [rollUpType, SIZES])

  const toggle = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleSave = async () => {
    setSaving(true)
    const enabledSizeIds = SIZES.filter((s) => checked[s.id] === true).map((s) => s.id)
    const res = await standSizeSettingApi.update(rollUpType, enabledSizeIds)
    setSaving(false)
    if (res.success) {
      if ((window as any).showToast) (window as any).showToast("تم الحفظ بنجاح", "success")
    } else {
      if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">مقاسات الاستاندات</h2>
        <p className="text-slate-600">تفعيل المقاسات حسب النوع</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900">المقاسات</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="roll-up-type" className="text-sm font-semibold text-slate-700">
                النوع
              </Label>
              <Select
                id="roll-up-type"
                value={rollUpType}
                onChange={(e) => setRollUpType(e.target.value)}
                className="rounded-lg border-slate-200"
              >
                {ROLL_UP_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {loading ? (
            <SectionLoader variant="compact" className="py-8" />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {SIZES.map((size) => (
                <label
                  key={size.id}
                  className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <Checkbox
                    checked={checked[size.id] ?? false}
                    onCheckedChange={() => toggle(size.id)}
                  />
                  <span className="text-sm font-medium text-slate-700">{size.label}</span>
                </label>
              ))}
              {SIZES.length === 0 && !sizesLoading && (
                <p className="col-span-full text-slate-500">لا توجد مقاسات. أضف مقاسات من إعدادات الخامات - مقاسات الخامات.</p>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 text-center">
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a]"
            >
              {saving ? "جاري الحفظ..." : "حـفظ"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
