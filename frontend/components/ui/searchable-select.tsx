"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface SearchableSelectOption {
  value: string
  label: string
}

export interface SearchableSelectProps {
  options: SearchableSelectOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Optional: placeholder for the search input inside */
  searchPlaceholder?: string
  /** Optional: empty option at top (e.g. "— اختر —") */
  emptyOption?: SearchableSelectOption
}

export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "بحث...",
  searchPlaceholder = "بحث...",
  disabled = false,
  className,
  emptyOption,
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  const displayOptions = React.useMemo(() => {
    const list = emptyOption ? [emptyOption, ...options] : options
    if (!search.trim()) return list
    const q = search.trim().toLowerCase()
    return list.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)
    )
  }, [options, emptyOption, search])

  const selectedLabel = React.useMemo(() => {
    if (emptyOption && value === emptyOption.value) return emptyOption.label
    const opt = options.find((o) => o.value === value)
    return opt?.label ?? value
  }, [options, value, emptyOption])

  React.useEffect(() => {
    if (open) {
      setSearch("")
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const handleSelect = (val: string) => {
    onValueChange(val)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between font-normal h-10 rounded-lg border-slate-200 bg-white text-slate-900 hover:bg-slate-50 hover:text-slate-900",
            !selectedLabel && "text-slate-500 hover:text-slate-600",
            className
          )}
        >
          <span className="truncate text-right w-full">{selectedLabel || placeholder}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <div className="p-2 border-b border-slate-100">
          <Input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 rounded-md border-slate-200 text-sm text-right"
          />
        </div>
        <div className="max-h-64 overflow-y-auto custom-scrollbar p-1">
          {displayOptions.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-500">لا توجد نتائج</div>
          ) : (
            displayOptions.map((o) => (
              <button
                key={o.value}
                type="button"
                className={cn(
                  "w-full text-right rounded-md px-3 py-2 text-sm hover:bg-slate-100 transition-colors",
                  value === o.value && "bg-slate-100 font-medium"
                )}
                onClick={() => handleSelect(o.value)}
              >
                {o.label}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
