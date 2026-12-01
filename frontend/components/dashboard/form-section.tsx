"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

interface FormField {
  name: string
  label: string
  type: "text" | "email" | "tel" | "date" | "number" | "select" | "textarea"
  placeholder?: string
  options?: { value: string; label: string }[]
}

interface FormSectionProps {
  title: string
  fields: FormField[]
  onSubmit: (data: Record<string, any>) => void
  submitLabel?: string
}

export function FormSection({
  title,
  fields,
  onSubmit,
  submitLabel = "حفظ",
}: FormSectionProps) {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const data: Record<string, any> = {}
    
    fields.forEach((field) => {
      data[field.name] = formData.get(field.name) || ""
    })
    
    onSubmit(data)
    
    // Show success toast
    if ((window as any).showToast) {
      ;(window as any).showToast("تم الحفظ بنجاح", "success")
    }
    
    // Reset form
    e.currentTarget.reset()
  }

  return (
    <div className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-6">
      <h3 className="mb-5 text-xl font-semibold" style={{ color: "rgb(31, 79, 179)" }}>
        {title}
      </h3>
      <form onSubmit={handleSubmit} className="space-y-5">
        {fields.map((field) => (
          <div key={field.name} className="space-y-2">
            <Label htmlFor={field.name} className="text-gray-700 font-medium">
              {field.label}
            </Label>
            {field.type === "select" ? (
              <Select
                id={field.name}
                name={field.name}
                className="w-full"
              >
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
                className="min-h-[100px]"
              />
            ) : (
              <Input
                id={field.name}
                name={field.name}
                type={field.type}
                placeholder={field.placeholder}
                className="w-full"
              />
            )}
          </div>
        ))}
        <Button
          type="submit"
          className="btn-primary-gradient shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all"
        >
          {submitLabel}
        </Button>
      </form>
    </div>
  )
}


