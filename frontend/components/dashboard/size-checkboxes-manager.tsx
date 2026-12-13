"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { materialSizeSettingApi, type MaterialSizeSettingCategory } from "@/lib/api"
import { useMaterialSizes } from "@/hooks/use-material-sizes"
import { SectionLoader } from "@/components/ui/section-loader"

interface SizeCheckboxesManagerProps {
  pageTitle: string
  /** Initial checked state by size id (used when category is not provided) */
  defaultCheckedIds?: string[]
  /** API category for load/save. When provided, data is fetched and saved via API. */
  category?: MaterialSizeSettingCategory
}

export function SizeCheckboxesManager({
  pageTitle,
  defaultCheckedIds = ["1", "2", "10", "32", "35", "1033", "1034"],
  category,
}: SizeCheckboxesManagerProps) {
  const { sizes: SIZES, loading: sizesLoading } = useMaterialSizes()
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [loadingSettings, setLoadingSettings] = useState(!!category)
  const [saving, setSaving] = useState(false)
  const loading = sizesLoading || loadingSettings

  useEffect(() => {
    if (SIZES.length === 0) return
    if (!category) {
      setChecked(() => {
        const initial: Record<string, boolean> = {}
        SIZES.forEach((s) => {
          initial[s.id] = defaultCheckedIds.includes(s.id)
        })
        return initial
      })
      return
    }
    let cancelled = false
    setLoadingSettings(true)
    materialSizeSettingApi.get(category).then((res) => {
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
  }, [category, SIZES, defaultCheckedIds])

  const toggle = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleSave = async () => {
    if (category) {
      setSaving(true)
      const enabledSizeIds = SIZES.filter((s) => checked[s.id] === true).map((s) => s.id)
      const res = await materialSizeSettingApi.update(category, enabledSizeIds)
      setSaving(false)
      if (res.success) {
        if ((window as any).showToast) (window as any).showToast("تم الحفظ بنجاح", "success")
      } else {
        if ((window as any).showToast) (window as any).showToast(res.message ?? "خطأ", "error")
      }
    } else {
      if ((window as any).showToast) (window as any).showToast("تم الحفظ بنجاح", "success")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">{pageTitle}</h2>
        <p className="text-slate-600">تفعيل أو إلغاء تفعيل المقاسات</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <CardTitle className="text-lg font-bold text-slate-900 text-center">
            المقاسات
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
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
          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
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
