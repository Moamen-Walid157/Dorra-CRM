"use client"

import { useRef, useEffect } from "react"
import { Bold, Italic, Underline, List, ListOrdered, AlignRight, Heading2, Heading3, RemoveFormatting } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  className?: string
  dir?: "rtl" | "ltr"
  minHeight?: string
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "أدخل النص...",
  className,
  dir = "rtl",
  minHeight = "280px",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (el.innerHTML !== value) {
      el.innerHTML = value || ""
    }
  }, [value])

  const handleInput = () => {
    const html = editorRef.current?.innerHTML ?? ""
    onChange(html)
  }

  const exec = (command: string, value?: string) => {
    document.execCommand(command, false, value)
    editorRef.current?.focus()
    handleInput()
  }

  return (
    <div className={cn("rounded-xl border-2 border-slate-200 bg-slate-50/50 overflow-hidden", className)}>
      {/* Toolbar - word design tools and controls */}
      <div className="flex flex-wrap items-center gap-1 p-2 border-b border-slate-200 bg-white">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("bold")}
          title="عريض"
        >
          <Bold className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("italic")}
          title="مائل"
        >
          <Italic className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("underline")}
          title="تحته خط"
        >
          <Underline className="h-4 w-4" />
        </Button>
        <span className="w-px h-5 bg-slate-200 mx-1" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("insertUnorderedList")}
          title="قائمة نقطية"
        >
          <List className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("insertOrderedList")}
          title="قائمة مرقمة"
        >
          <ListOrdered className="h-4 w-4" />
        </Button>
        <span className="w-px h-5 bg-slate-200 mx-1" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("justifyRight")}
          title="محاذاة لليمين"
        >
          <AlignRight className="h-4 w-4" />
        </Button>
        <span className="w-px h-5 bg-slate-200 mx-1" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("formatBlock", "h2")}
          title="عنوان 2"
        >
          <Heading2 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("formatBlock", "h3")}
          title="عنوان 3"
        >
          <Heading3 className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => exec("removeFormat")}
          title="إزالة التنسيق"
        >
          <RemoveFormatting className="h-4 w-4" />
        </Button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        dir={dir}
        data-placeholder={placeholder}
        className="min-w-0 px-4 py-3 text-base leading-relaxed text-slate-800 outline-none [&:empty::before]:content-[attr(data-placeholder)] [&:empty::before]:text-slate-400"
        style={{ minHeight }}
        onInput={handleInput}
        onBlur={handleInput}
        suppressContentEditableWarning
      />
    </div>
  )
}
