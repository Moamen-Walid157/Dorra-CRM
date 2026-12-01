"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { Save, Trash2, Pencil } from "lucide-react"
import type { Regulation } from "@/lib/api"

interface BehaviorGeneralRegulationFormProps {
  existingRegulation: Regulation | undefined
  onSave: (data: { regulationTitle: string; regulationContent: string }) => Promise<void>
  onDelete: () => Promise<void>
}

export function BehaviorGeneralRegulationForm({
  existingRegulation,
  onSave,
  onDelete,
}: BehaviorGeneralRegulationFormProps) {
  const [title, setTitle] = useState(existingRegulation?.title ?? "")
  const [content, setContent] = useState(existingRegulation?.content ?? "")

  useEffect(() => {
    setTitle(existingRegulation?.title ?? "")
    setContent(existingRegulation?.content ?? "")
  }, [existingRegulation?.id, existingRegulation?.title, existingRegulation?.content])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedContent = content.trim() || ""
    if (!trimmedTitle) {
      if ((window as any).showToast) (window as any).showToast("أدخل عنوان اللائحة", "error")
      return
    }
    if (!trimmedContent || trimmedContent === "<br>" || trimmedContent === "<p><br></p>") {
      if ((window as any).showToast) (window as any).showToast("أدخل محتوى اللائحة", "error")
      return
    }
    await onSave({ regulationTitle: trimmedTitle, regulationContent: trimmedContent })
  }

  return (
    <Card className="border-slate-200 shadow-lg" key={existingRegulation?.id ?? "new"}>
      <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">السلوك العام</CardTitle>
            <CardDescription className="text-slate-600">قم بتحديث لائحة السلوك العام</CardDescription>
          </div>
          {/* Edit and Delete options in header */}
          <div className="flex items-center gap-2">
            {existingRegulation && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 hover:border-red-300"
                onClick={onDelete}
              >
                <Trash2 className="h-4 w-4 ml-2" />
                حذف اللائحة
              </Button>
            )}
            <Button type="submit" form="behavior-general-form" className="bg-slate-900 hover:bg-slate-800 text-white" size="sm">
              <Pencil className="h-4 w-4 ml-2" />
              تعديل / حفظ
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-6">
        <form id="behavior-general-form" onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="regulationTitle" className="text-sm font-semibold text-slate-700">
              عنوان اللائحة <span className="text-red-500">*</span>
            </Label>
            <Input
              id="regulationTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="أدخل عنوان اللائحة"
              required
              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="regulationContent" className="text-sm font-semibold text-slate-700">
              محتوى اللائحة (ملخص ونص اللائحة) <span className="text-red-500">*</span>
            </Label>
            <RichTextEditor
              value={content}
              onChange={setContent}
              placeholder="أدخل محتوى اللائحة أو ملخصها بنص منسق (استخدم شريط الأدوات: عريض، مائل، قوائم، محاذاة)..."
              dir="rtl"
              minHeight="280px"
            />
          </div>
          <Separator />
          <div className="flex flex-wrap items-center justify-end gap-3">
            {existingRegulation && (
              <Button
                type="button"
                variant="outline"
                className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 hover:border-red-300"
                onClick={onDelete}
              >
                <Trash2 className="h-4 w-4 ml-2" />
                حذف اللائحة
              </Button>
            )}
            <Button type="submit" className="bg-slate-900 hover:bg-slate-800 text-white">
              <Save className="h-4 w-4 ml-2" />
              حفظ التغييرات
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
