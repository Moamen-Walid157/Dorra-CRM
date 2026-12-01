'use client'

import { useState } from 'react'
import { Plus, Trash2, ChevronUp, ChevronDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Machine, WorkOrderItemInput } from '@/lib/api'

interface Props {
  machines: Machine[]
  value: WorkOrderItemInput[]
  onChange: (items: WorkOrderItemInput[]) => void
  disabled?: boolean
}

const DEFAULT_STEP_SUGGESTIONS = ['طباعة', 'تغليف', 'سلوفان', 'تجليد', 'ريجة', 'تجميع']

function emptyItem(sortOrder: number): WorkOrderItemInput {
  return {
    machine_id: 0,
    item_name: '',
    quantity: 1,
    process_steps: [],
    sort_order: sortOrder,
  }
}

export function WorkOrderItemsForm({ machines, value, onChange, disabled = false }: Props) {
  const addItem = () => {
    onChange([...value, emptyItem(value.length)])
  }

  const removeItem = (index: number) => {
    const updated = value.filter((_, i) => i !== index).map((item, i) => ({ ...item, sort_order: i }))
    onChange(updated)
  }

  const updateItem = (index: number, patch: Partial<WorkOrderItemInput>) => {
    const updated = value.map((item, i) => (i === index ? { ...item, ...patch } : item))
    onChange(updated)
  }

  const moveItem = (index: number, direction: 'up' | 'down') => {
    const newArr = [...value]
    const target = direction === 'up' ? index - 1 : index + 1
    if (target < 0 || target >= newArr.length) return
    ;[newArr[index], newArr[target]] = [newArr[target], newArr[index]]
    onChange(newArr.map((item, i) => ({ ...item, sort_order: i })))
  }

  return (
    <div dir="rtl" className="space-y-4">
      {value.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-slate-400">
          <p className="text-sm">لا توجد عناصر بعد</p>
          <p className="text-xs mt-1">اضغط على «إضافة عنصر» لإضافة عنصر جديد</p>
        </div>
      ) : (
        <div className="space-y-3">
          {value.map((item, index) => {
            const machine = machines.find((m) => m.id === item.machine_id)
            const accentColor = machine?.color ?? '#6366f1'

            return (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                style={{ borderRight: `4px solid ${accentColor}` }}
              >
                {/* Row header */}
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-500">عنصر #{index + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveItem(index, 'up')}
                      disabled={disabled || index === 0}
                      className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-30"
                      title="تحريك لأعلى"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(index, 'down')}
                      disabled={disabled || index === value.length - 1}
                      className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-30"
                      title="تحريك لأسفل"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      disabled={disabled}
                      className="rounded p-1 text-red-400 hover:text-red-600 disabled:opacity-30"
                      title="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Machine selector */}
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">الماكينة *</Label>
                    <select
                      value={item.machine_id || ''}
                      onChange={(e) => updateItem(index, { machine_id: Number(e.target.value) })}
                      disabled={disabled}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-50"
                    >
                      <option value="">اختر الماكينة</option>
                      {machines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.code ? `(${m.code})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Item name */}
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">اسم العنصر *</Label>
                    <Input
                      value={item.item_name}
                      onChange={(e) => updateItem(index, { item_name: e.target.value })}
                      placeholder="مثال: فلايرات A5"
                      disabled={disabled}
                      className="text-sm"
                    />
                  </div>

                  {/* Quantity */}
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">الكمية</Label>
                    <Input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => updateItem(index, { quantity: Math.max(1, Number(e.target.value)) })}
                      disabled={disabled}
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* Process steps */}
                <div className="mt-3 space-y-1.5">
                  <Label className="text-xs text-slate-600">خطوات التنفيذ</Label>
                  <StepsInput
                    steps={item.process_steps}
                    onChange={(steps) => updateItem(index, { process_steps: steps })}
                    disabled={disabled}
                    accentColor={accentColor}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={addItem}
        disabled={disabled}
        className="w-full border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50 hover:border-indigo-400"
      >
        <Plus className="h-4 w-4 ml-2" />
        إضافة عنصر
      </Button>
    </div>
  )
}

interface StepsInputProps {
  steps: string[]
  onChange: (steps: string[]) => void
  disabled: boolean
  accentColor: string
}

function StepsInput({ steps, onChange, disabled, accentColor }: StepsInputProps) {
  const [inputVal, setInputVal] = useState('')

  const addStep = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed || steps.includes(trimmed)) return
    onChange([...steps, trimmed])
    setInputVal('')
  }

  const removeStep = (idx: number) => {
    onChange(steps.filter((_, i) => i !== idx))
  }

  const suggestions = DEFAULT_STEP_SUGGESTIONS.filter((s) => !steps.includes(s))

  return (
    <div className="space-y-2">
      {/* Current steps */}
      {steps.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium"
              style={{ borderColor: accentColor + '60', backgroundColor: accentColor + '12', color: accentColor }}
            >
              <span>{idx + 1}. {step}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  className="rounded-full p-0.5 hover:opacity-70"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Input + suggestions */}
      {!disabled && (
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <Input
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addStep(inputVal)
                }
              }}
              placeholder="اكتب اسم الخطوة واضغط Enter"
              className="text-xs h-8"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => addStep(inputVal)}
              className="h-8 px-3 text-xs shrink-0"
            >
              إضافة
            </Button>
          </div>
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addStep(s)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-500 hover:border-slate-300 hover:bg-slate-100"
                >
                  + {s}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
