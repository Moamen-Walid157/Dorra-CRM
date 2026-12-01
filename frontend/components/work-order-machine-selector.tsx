'use client'

import * as React from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { ChevronDown } from 'lucide-react'
import { Machine } from '@/lib/api'

interface WorkOrderMachineSelectorProps {
  machines: Machine[]
  value: number | null
  onChange: (machineId: number) => void
  itemLabel: string
  disabled?: boolean
}

export function WorkOrderMachineSelectorInline({
  machines,
  value,
  onChange,
  itemLabel,
  disabled = false,
}: WorkOrderMachineSelectorProps) {
  if (machines.length === 0) return null

  const selected = machines.find((m) => m.id === value)

  return (
    <div className="flex items-center gap-2 mt-1.5">
      <span className="text-xs text-muted-foreground shrink-0">الماكينة المسؤولة عن {itemLabel}:</span>
      <SelectPrimitive.Root
        value={value != null ? String(value) : ''}
        onValueChange={(v) => onChange(Number(v))}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-ring/30"
          aria-label="اختر الماكينة"
        >
          {selected ? (
            <>
              <span
                className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: selected.color }}
              />
              <SelectPrimitive.Value>{selected.name}</SelectPrimitive.Value>
            </>
          ) : (
            <SelectPrimitive.Value placeholder="اختر ماكينة…" />
          )}
          <ChevronDown className="h-3 w-3 opacity-60 shrink-0" />
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            className="z-[200] overflow-hidden rounded-lg border border-border bg-popover shadow-lg"
            position="popper"
            sideOffset={4}
            dir="rtl"
          >
            <SelectPrimitive.Viewport className="p-1">
              {machines.map((machine) => (
                <SelectPrimitive.Item
                  key={machine.id}
                  value={String(machine.id)}
                  className="relative flex cursor-pointer select-none items-center gap-2 rounded-md px-3 py-1.5 text-sm text-foreground outline-none hover:bg-muted data-[highlighted]:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                >
                  <span
                    className="inline-block w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: machine.color }}
                  />
                  <SelectPrimitive.ItemText>{machine.name}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  )
}
