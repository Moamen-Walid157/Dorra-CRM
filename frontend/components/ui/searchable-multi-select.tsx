"use client"

import * as React from "react"
import { ChevronDown, Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface SearchableMultiSelectOption {
  value: string
  label: string
}

export interface SearchableMultiSelectProps {
  options: SearchableMultiSelectOption[]
  value: string[]
  onValueChange: (value: string[]) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  searchPlaceholder?: string
  /** Max height of the options list in rem (default 16) */
  maxHeight?: number
  /** When multiple selected, trigger shows "{count} {selectedCountLabel}" (default: "عناصر مختارة") */
  selectedCountLabel?: string
}

export function SearchableMultiSelect({
  options,
  value,
  onValueChange,
  placeholder = "اختر...",
  searchPlaceholder = "بحث...",
  disabled = false,
  className,
  maxHeight = 16,
  selectedCountLabel = "عناصر مختارة",
}: SearchableMultiSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const valueSet = React.useMemo(() => new Set(value), [value])

  const displayOptions = React.useMemo(() => {
    if (!search.trim()) return options
    const q = search.trim().toLowerCase()
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)
    )
  }, [options, search])

  const selectedLabels = React.useMemo(
    () => value.map((v) => options.find((o) => o.value === v)?.label ?? v),
    [value, options]
  )
  const triggerLabel =
    value.length === 0
      ? placeholder
      : value.length === 1
        ? selectedLabels[0]
        : `${value.length} ${selectedCountLabel}`

  React.useEffect(() => {
    if (open) {
      setSearch("")
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const handleToggle = (optValue: string) => {
    const next = valueSet.has(optValue)
      ? value.filter((v) => v !== optValue)
      : [...value, optValue]
    onValueChange(next)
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
            "w-full justify-between font-normal min-h-10 rounded-lg border-slate-200 bg-white text-slate-900 hover:bg-slate-50 hover:text-slate-900",
            value.length === 0 && "text-slate-500 hover:text-slate-600",
            className
          )}
        >
          <span className="truncate text-right w-full">{triggerLabel}</span>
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
        <div
          className="overflow-y-auto custom-scrollbar p-1"
          style={{ maxHeight: `${maxHeight}rem` }}
        >
          {displayOptions.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-500">لا توجد نتائج</div>
          ) : (
            displayOptions.map((o) => {
              const isSelected = valueSet.has(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  className={cn(
                    "w-full text-right rounded-md px-3 py-2 text-sm hover:bg-slate-100 transition-colors flex items-center gap-2 justify-end",
                    isSelected && "bg-slate-100 font-medium"
                  )}
                  onClick={() => handleToggle(o.value)}
                >
                  <span className="flex-1 truncate">{o.label}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-slate-700" />}
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
