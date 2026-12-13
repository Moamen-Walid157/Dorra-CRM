"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { bindingCubeSettingApi } from "@/lib/api"
import { SectionLoader } from "@/components/ui/section-loader"

const PLASTIC_ITEMS = [
  { id: "21", label: "10" },
  { id: "22", label: "12" },
  { id: "23", label: "14" },
  { id: "24", label: "16" },
  { id: "25", label: "18" },
  { id: "26", label: "20" },
  { id: "27", label: "28" },
  { id: "28", label: "51" },
]

const DOUBLE_WIRE_ITEMS = [
  { id: "1", label: "3-1/4" },
  { id: "2", label: "3-5/16" },
  { id: "3", label: "3-3/8" },
  { id: "4", label: "3-7/16" },
  { id: "5", label: "3-1/2" },
  { id: "6", label: "3-9/16" },
  { id: "7", label: "3-5/8" },
  { id: "8", label: "2-5/8" },
  { id: "9", label: "2-3/4" },
  { id: "10", label: "2-7/8" },
  { id: "11", label: "2-1" },
  { id: "12", label: "2-1-1/8" },
  { id: "13", label: "2-1/4" },
]

const SPIRAL_ITEMS = [
  { id: "14", label: "10" },
  { id: "15", label: "11" },
  { id: "16", label: "12" },
  { id: "17", label: "13" },
  { id: "18", label: "14" },
  { id: "19", label: "15" },
  { id: "20", label: "16" },
]

export function BindingTypesSizesManager() {
  const [plasticEnabled, setPlasticEnabled] = useState(true)
  const [doubleWireEnabled, setDoubleWireEnabled] = useState(true)
  const [spiralEnabled, setSpiralEnabled] = useState(false)

  const [plasticChecked, setPlasticChecked] = useState<Record<string, boolean>>({})
  const [doubleWireChecked, setDoubleWireChecked] = useState<Record<string, boolean>>({})
  const [spiralChecked, setSpiralChecked] = useState<Record<string, boolean>>({})

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    bindingCubeSettingApi.get().then((res) => {
      setLoading(false)
      if (res.success && res.data) {
        const d = res.data
        setPlasticEnabled(d.plasticEnabled ?? true)
        setDoubleWireEnabled(d.doubleWireEnabled ?? true)
        setSpiralEnabled(d.spiralEnabled ?? false)
        setPlasticChecked(
          PLASTIC_ITEMS.reduce<Record<string, boolean>>((acc, item) => {
            acc[item.id] = (d.plasticSizeIds ?? []).includes(item.id)
            return acc
          }, {})
        )
        setDoubleWireChecked(
          DOUBLE_WIRE_ITEMS.reduce<Record<string, boolean>>((acc, item) => {
            acc[item.id] = (d.doubleWireSizeIds ?? []).includes(item.id)
            return acc
          }, {})
        )
        setSpiralChecked(
          SPIRAL_ITEMS.reduce<Record<string, boolean>>((acc, item) => {
            acc[item.id] = (d.spiralSizeIds ?? []).includes(item.id)
            return acc
          }, {})
        )
      }
    }).catch(() => setLoading(false))
  }, [])

  const togglePlastic = (id: string) =>
    setPlasticChecked((prev) => ({ ...prev, [id]: !prev[id] }))
  const toggleDoubleWire = (id: string) =>
    setDoubleWireChecked((prev) => ({ ...prev, [id]: !prev[id] }))
  const toggleSpiral = (id: string) =>
    setSpiralChecked((prev) => ({ ...prev, [id]: !prev[id] }))

  const handleSave = async () => {
    setSaving(true)
    const plasticSizeIds = PLASTIC_ITEMS.filter((item) => plasticChecked[item.id]).map((item) => item.id)
    const doubleWireSizeIds = DOUBLE_WIRE_ITEMS.filter((item) => doubleWireChecked[item.id]).map((item) => item.id)
    const spiralSizeIds = SPIRAL_ITEMS.filter((item) => spiralChecked[item.id]).map((item) => item.id)
    const res = await bindingCubeSettingApi.update({
      plastic_enabled: plasticEnabled,
      plastic_size_ids: plasticSizeIds,
      double_wire_enabled: doubleWireEnabled,
      double_wire_size_ids: doubleWireSizeIds,
      spiral_enabled: spiralEnabled,
      spiral_size_ids: spiralSizeIds,
    })
    setSaving(false)
    if (res.success) {
      ;(window as any).showToast?.("تم الحفظ", "success")
    } else {
      ;(window as any).showToast?.(res.message ?? "خطأ", "error")
    }
  }

  if (loading) {
    return <SectionLoader variant="compact" className="py-8" />
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">انواع ومقاسات التكعيب</h2>
        <p className="text-slate-600">تفعيل أنواع التكعيب (بلاستيك، دبل واير، لولبي) ومقاسات كل نوع</p>
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardContent className="p-4 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-200 rounded-lg">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-slate-200 p-3 text-right w-1/3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={plasticEnabled}
                        onCheckedChange={(v) => setPlasticEnabled(!!v)}
                      />
                      <span className="font-semibold text-slate-800">بلاستيك</span>
                    </label>
                  </th>
                  <th className="border border-slate-200 p-3 text-right w-1/3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={doubleWireEnabled}
                        onCheckedChange={(v) => setDoubleWireEnabled(!!v)}
                      />
                      <span className="font-semibold text-slate-800">دبل واير</span>
                    </label>
                  </th>
                  <th className="border border-slate-200 p-3 text-right w-1/3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={spiralEnabled}
                        onCheckedChange={(v) => setSpiralEnabled(!!v)}
                      />
                      <span className="font-semibold text-slate-800">لولبي</span>
                    </label>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-200 p-3 align-top">
                    <div className="flex flex-wrap gap-3">
                      {PLASTIC_ITEMS.map((item) => (
                        <label key={item.id} className="flex items-center gap-2 cursor-pointer">
                          <Checkbox
                            checked={plasticChecked[item.id] ?? false}
                            onCheckedChange={() => togglePlastic(item.id)}
                            disabled={!plasticEnabled}
                          />
                          <Label className="text-sm font-medium">{item.label}</Label>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="border border-slate-200 p-3 align-top">
                    <div className="flex flex-wrap gap-3">
                      {DOUBLE_WIRE_ITEMS.map((item) => (
                        <label key={item.id} className="flex items-center gap-2 cursor-pointer">
                          <Checkbox
                            checked={doubleWireChecked[item.id] ?? false}
                            onCheckedChange={() => toggleDoubleWire(item.id)}
                            disabled={!doubleWireEnabled}
                          />
                          <Label className="text-sm font-medium">{item.label}</Label>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="border border-slate-200 p-3 align-top">
                    <div className="flex flex-wrap gap-3">
                      {SPIRAL_ITEMS.map((item) => (
                        <label key={item.id} className="flex items-center gap-2 cursor-pointer">
                          <Checkbox
                            checked={spiralChecked[item.id] ?? false}
                            onCheckedChange={() => toggleSpiral(item.id)}
                            disabled={!spiralEnabled}
                          />
                          <Label className="text-sm font-medium">{item.label}</Label>
                        </label>
                      ))}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-6 text-center">
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="font-bold bg-[#3639A6] hover:bg-[#2d2f8a]"
            >
              {saving ? "جاري الحفظ..." : "حفظ"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
