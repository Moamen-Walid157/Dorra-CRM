"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface SearchableSelectOption {
  value: string
  label: string
  disabled?: boolean
  /** Optional muted secondary text (e.g. "موجود") */
  hint?: string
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
  /** Allow committing a typed value that is not in options */
  allowCustomValue?: boolean
  /** Label prefix when offering to create custom value */
  createLabel?: string
}

export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "اختر...",
  searchPlaceholder = "ابحث...",
  disabled = false,
  className,
  emptyOption,
  allowCustomValue = false,
  createLabel = "استخدام",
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
    return opt?.label ?? (value ? value : "")
  }, [options, value, emptyOption])

  const customCandidate = search.trim()
  const showCreate =
    allowCustomValue &&
    customCandidate.length > 0 &&
    !options.some(
      (o) =>
        o.value.toLowerCase() === customCandidate.toLowerCase() ||
        o.label.toLowerCase() === customCandidate.toLowerCase()
    ) &&
    !(emptyOption && emptyOption.value.toLowerCase() === customCandidate.toLowerCase())

  React.useEffect(() => {
    if (open) {
      setSearch("")
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const handleSelect = (val: string, optionDisabled?: boolean) => {
    if (optionDisabled) return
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
            "group w-full justify-between font-normal h-11 rounded-xl border-slate-200/90 bg-white text-slate-900 shadow-sm shadow-slate-200/40",
            "hover:border-slate-300 hover:bg-white hover:shadow-md hover:shadow-slate-200/50",
            "focus-visible:ring-2 focus-visible:ring-slate-400/25 focus-visible:border-slate-400",
            "transition-all duration-200",
            open && "border-slate-400 ring-2 ring-slate-400/20 shadow-md",
            !selectedLabel && "text-slate-400",
            className
          )}
        >
          <span className="truncate text-right w-full">{selectedLabel || placeholder}</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
              open && "rotate-180 text-slate-600"
            )}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0 overflow-hidden rounded-xl border-slate-200 shadow-xl shadow-slate-300/30"
        align="start"
      >
        <div className="relative p-2.5 border-b border-slate-100 bg-slate-50/80">
          <Search className="pointer-events-none absolute right-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && showCreate) {
                e.preventDefault()
                handleSelect(customCandidate)
              }
            }}
            placeholder={searchPlaceholder}
            className="h-10 rounded-lg border-slate-200 bg-white pr-9 text-sm text-right shadow-none focus-visible:ring-slate-300/40"
          />
        </div>
        <div className="max-h-64 overflow-y-auto custom-scrollbar p-1.5">
          {showCreate && (
            <button
              type="button"
              className="mb-1 flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
              onClick={() => handleSelect(customCandidate)}
            >
              <span className="truncate text-right">
                {createLabel}: <span className="font-semibold text-slate-900">{customCandidate}</span>
              </span>
              <Plus className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            </button>
          )}
          {displayOptions.length === 0 && !showCreate ? (
            <div className="py-6 text-center text-sm text-slate-400">لا توجد نتائج</div>
          ) : (
            displayOptions.map((o) => {
              const selected = value === o.value
              return (
                <button
                  key={o.value === "" ? "__empty__" : o.value}
                  type="button"
                  disabled={o.disabled}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors text-right",
                    o.disabled
                      ? "cursor-not-allowed text-slate-300"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                    selected && !o.disabled && "bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
                  )}
                  onClick={() => handleSelect(o.value, o.disabled)}
                >
                  <span className="truncate">
                    {o.label}
                    {o.hint ? (
                      <span className={cn("mr-1 text-xs", selected ? "text-slate-300" : "text-slate-400")}>
                        {o.hint}
                      </span>
                    ) : null}
                  </span>
                  {selected && !o.disabled ? <Check className="h-3.5 w-3.5 shrink-0 opacity-90" /> : null}
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
