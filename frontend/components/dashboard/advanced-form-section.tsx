"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { Save } from "lucide-react"

interface FormField {
  name: string
  label: string
  type: "text" | "email" | "tel" | "date" | "time" | "number" | "select" | "textarea"
  placeholder?: string
  options?: { value: string; label: string }[]
  required?: boolean
}

interface AdvancedFormSectionProps {
  title: string
  description?: string
  fields: FormField[]
  onSubmit: (data: Record<string, any>) => void
  submitLabel?: string
}

export function AdvancedFormSection({
  title,
  description,
  fields,
  onSubmit,
  submitLabel = "حفظ",
}: AdvancedFormSectionProps) {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const data: Record<string, any> = {}

    fields.forEach((field) => {
      data[field.name] = formData.get(field.name) || ""
    })

    onSubmit(data)

    if ((window as any).showToast) {
      ;(window as any).showToast("تم الحفظ بنجاح", "success")
    }

    e.currentTarget.reset()
  }

  return (
    <Card className="border-slate-200 shadow-lg">
      <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
        <CardTitle className="text-xl font-bold text-slate-900">{title}</CardTitle>
        {description && (
          <CardDescription className="text-slate-600">{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            {fields.map((field) => (
              <div key={field.name} className="space-y-2 md:col-span-1">
                <Label htmlFor={field.name} className="text-sm font-semibold text-slate-700">
                  {field.label}
                  {field.required && <span className="mr-1 text-red-500">*</span>}
                </Label>
                {field.type === "select" ? (
                  <Select
                    id={field.name}
                    name={field.name}
                    required={field.required}
                    className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  >
                    <option value="">اختر...</option>
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                ) : field.type === "textarea" ? (
                  <Textarea
                    id={field.name}
                    name={field.name}
                    placeholder={field.placeholder}
                    required={field.required}
                    className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  />
                ) : field.type === "time" ? (
                  <Input
                    id={field.name}
                    name={field.name}
                    type="time"
                    required={field.required}
                    className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  />
                ) : (
                  <Input
                    id={field.name}
                    name={field.name}
                    type={field.type}
                    placeholder={field.placeholder}
                    required={field.required}
                    className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  />
                )}
              </div>
            ))}
          </div>
          <Separator />
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={(e) => {
                e.currentTarget.closest("form")?.reset()
              }}
              className="w-full sm:w-auto"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              className="w-full sm:w-auto bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <Save className="mr-2 h-4 w-4" />
              {submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
