"use client"

import { useEffect, useMemo, useState } from "react"
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"
import {
  type ProductionStepOrderEntry,
  flattenEntry,
  mergeSlotsAt,
  splitParallelSlot,
} from "@/lib/production-steps-order"

const ALL_STEPS = [
  { key: "طباعة", label: "الطباعة", icon: "print" },
  { key: "تجليد", label: "التجليد", icon: "book" },
  { key: "غلاف", label: "الغلاف", icon: "layers" },
  { key: "سلوفان", label: "السلوفان", icon: "wrap" },
  { key: "ريجة", label: "الريجة", icon: "cut" },
] as const

export const ALL_STEPS_MAP: Record<string, { key: string; label: string }> = ALL_STEPS.reduce(
  (acc, s) => {
    acc[s.key] = { key: s.key, label: s.label }
    return acc
  },
  {} as Record<string, { key: string; label: string }>
)

export interface ProductionStepsArrangementProps {
  binding: unknown
  covers: unknown
  slovan: unknown
  rig: unknown
  value: ProductionStepOrderEntry[]
  onChange: (steps: ProductionStepOrderEntry[]) => void
}

function isFieldFilled(val: unknown): boolean {
  if (val === null || val === undefined || val === "") return false
  if (Array.isArray(val)) return val.length > 0
  if (typeof val === "object") return Object.keys(val as object).length > 0
  if (typeof val === "string") return val.trim().length > 0
  return Boolean(val)
}

function isBindingOrCoverActive(val: unknown): boolean {
  if (val === 0 || val === "0") return false
  return isFieldFilled(val)
}

function slotIds(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `slot-${i}`)
}

function SortableSlotRow({
  slotId,
  slotIndex,
  children,
}: {
  slotId: string
  slotIndex: number
  children: React.ReactNode
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: slotId,
  })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group rounded-xl border select-none touch-none",
        "bg-gradient-to-br from-white to-gray-50/80 dark:from-gray-900 dark:to-gray-950/80",
        "border-gray-200/90 dark:border-gray-700",
        "shadow-sm shadow-gray-200/40 dark:shadow-none",
        "outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-950",
        isDragging
          ? "opacity-[0.35] border-blue-400/80 dark:border-blue-500 scale-[0.98] shadow-none ring-2 ring-blue-400/20"
          : cn(
              "hover:border-blue-300/70 dark:hover:border-blue-600/50",
              "hover:shadow-md hover:shadow-blue-500/10 dark:hover:shadow-blue-900/20",
              "hover:-translate-y-px active:translate-y-0",
              isOver && "border-blue-400 dark:border-blue-500 ring-1 ring-blue-400/30"
            ),
        "transition-[transform,box-shadow,border-color,opacity] duration-200 ease-out"
      )}
    >
      <div className="flex items-stretch gap-2 px-3 py-2.5 sm:px-4 sm:py-3.5">
        <button
          type="button"
          className={cn(
            "flex items-center gap-2 flex-shrink-0 cursor-grab active:cursor-grabbing",
            "text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400",
            "touch-none px-1 rounded-lg hover:bg-gray-100/80 dark:hover:bg-gray-800/80"
          )}
          {...attributes}
          {...listeners}
          aria-label="سحب لإعادة ترتيب المجموعة"
        >
          <span
            className={cn(
              "w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center flex-shrink-0",
              "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
              "ring-2 ring-white dark:ring-gray-900 shadow-inner"
            )}
          >
            {slotIndex + 1}
          </span>
          <svg width="14" height="18" viewBox="0 0 12 16" fill="currentColor" aria-hidden>
            <circle cx="3" cy="3" r="1.5" />
            <circle cx="9" cy="3" r="1.5" />
            <circle cx="3" cy="8" r="1.5" />
            <circle cx="9" cy="8" r="1.5" />
            <circle cx="3" cy="13" r="1.5" />
            <circle cx="9" cy="13" r="1.5" />
          </svg>
        </button>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  )
}

export function ProductionStepsArrangement({
  binding,
  covers,
  slovan,
  rig,
  value,
  onChange,
}: ProductionStepsArrangementProps) {
  const activeKeys = useMemo(() => {
    const active = new Set<string>(["طباعة"])
    if (isBindingOrCoverActive(binding)) active.add("تجليد")
    if (isBindingOrCoverActive(covers)) active.add("غلاف")
    if (isFieldFilled(slovan)) active.add("سلوفان")
    if (isFieldFilled(rig)) active.add("ريجة")
    return active
  }, [binding, covers, slovan, rig])

  useEffect(() => {
    const present = new Set<string>()
    const filtered: ProductionStepOrderEntry[] = []
    for (const slot of value) {
      const keys = flattenEntry(slot).filter((k) => activeKeys.has(k))
      if (keys.length === 0) continue
      if (keys.length === 1) filtered.push(keys[0])
      else filtered.push(keys)
      keys.forEach((k) => present.add(k))
    }
    for (const k of activeKeys) {
      if (!present.has(k)) {
        filtered.push(k)
        present.add(k)
      }
    }
    if (JSON.stringify(filtered) !== JSON.stringify(value)) {
      onChange(filtered)
    }
  }, [activeKeys, value, onChange])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const [activeId, setActiveId] = useState<string | null>(null)
  const ids = slotIds(value.length)
  const orderedActiveKeys = value

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = ids.indexOf(active.id as string)
    const newIndex = ids.indexOf(over.id as string)
    if (oldIndex !== -1 && newIndex !== -1) {
      onChange(arrayMove(value, oldIndex, newIndex))
    }
  }

  const stepsToShow = orderedActiveKeys
    .map((entry) => {
      const keys = flattenEntry(entry)
      return keys
        .map((k) => ALL_STEPS.find((s) => s.key === k))
        .filter((s): s is (typeof ALL_STEPS)[number] => s != null)
    })
    .filter((row) => row.length > 0)

  const activeSlotIndex = activeId ? ids.indexOf(activeId) : -1

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-gray-200">ترتيب مراحل الإنتاج</p>
          <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
            اسحب الصف لإعادة ترتيب المراحل. استخدم «دمج متوازي مع التالي» لتنفيذ أكثر من مرحلة في نفس الوقت، أو «فصل
            المجموعة» لإرجاعها خطوة بخطوة.
          </p>
        </div>
        <span className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 px-2 py-1 rounded-md font-mono">
          {stepsToShow.length} مراحل
        </span>
      </div>

      {stepsToShow.length === 0 ? (
        <div className="text-center py-6 text-sm text-gray-400 dark:text-gray-600 border border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
          لا توجد مراحل — أضف خامة أو تجليد أو غلاف أو سلوفان أو ريجة لظهور المراحل
        </div>
      ) : (
        <div className="relative">
          <div className="absolute right-[27px] top-6 bottom-6 w-px bg-gradient-to-b from-blue-200 via-blue-100 to-transparent dark:from-blue-900 dark:via-blue-950 pointer-events-none" />

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={(e) => setActiveId(e.active.id as string)}
            onDragEnd={(e) => {
              handleDragEnd(e)
              setActiveId(null)
            }}
            onDragCancel={() => setActiveId(null)}
          >
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {orderedActiveKeys.map((entry, idx) => {
                  const keys = flattenEntry(entry)
                  const metaRows = keys
                    .map((k) => ALL_STEPS.find((s) => s.key === k))
                    .filter((s): s is (typeof ALL_STEPS)[number] => s != null)
                  const isParallel = keys.length > 1
                  return (
                    <div key={ids[idx] ?? `slot-${idx}`} className="space-y-1.5">
                      <SortableSlotRow slotId={ids[idx] ?? `slot-${idx}`} slotIndex={idx}>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                            {isParallel && (
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 rounded-md border border-violet-200/80 dark:border-violet-800">
                                متزامن
                              </span>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {metaRows.map((step, mi) => (
                                <span key={step.key} className="inline-flex items-center gap-1.5">
                                  {mi > 0 && (
                                    <span className="text-xs font-bold text-violet-500 dark:text-violet-400 px-0.5">
                                      +
                                    </span>
                                  )}
                                  <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                                    {step.label}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>
                          {isParallel ? (
                            <button
                              type="button"
                              onClick={() => onChange(splitParallelSlot(value, idx))}
                              className="text-xs text-violet-600 dark:text-violet-400 hover:underline shrink-0 self-end sm:self-center"
                            >
                              فصل المجموعة
                            </button>
                          ) : null}
                        </div>
                      </SortableSlotRow>
                      {idx < orderedActiveKeys.length - 1 && (
                        <div className="flex justify-center pr-8 sm:pr-10">
                          <button
                            type="button"
                            onClick={() => onChange(mergeSlotsAt(value, idx))}
                            className="text-[11px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50/90 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200/70 dark:border-blue-800 rounded-lg px-3 py-1.5 transition-colors"
                          >
                            دمج متوازي مع التالي
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </SortableContext>
            <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.25, 1, 0.5, 1)" }}>
              {activeSlotIndex >= 0 && stepsToShow[activeSlotIndex]?.[0] ? (
                <div
                  className={cn(
                    "flex items-center gap-3 px-4 py-3.5 rounded-xl border min-w-[min(100%,280px)] max-w-md",
                    "bg-gradient-to-br from-white to-blue-50/50 dark:from-gray-900 dark:to-blue-950/30",
                    "border-blue-400 dark:border-blue-500",
                    "shadow-xl shadow-blue-500/25 dark:shadow-blue-900/40",
                    "ring-2 ring-blue-400/25 dark:ring-blue-500/30",
                    "cursor-grabbing rotate-[0.5deg] scale-[1.02]"
                  )}
                >
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white dark:bg-blue-500 text-xs font-semibold flex items-center justify-center shadow-md">
                    {activeSlotIndex + 1}
                  </span>
                  <span className="flex-1 text-sm font-semibold text-gray-900 dark:text-gray-100 text-right">
                    {stepsToShow[activeSlotIndex].map((s) => s.label).join(" + ")}
                  </span>
                  <span className="text-[11px] text-blue-700/80 dark:text-blue-300 font-mono tabular-nums px-2 py-0.5 rounded-md bg-blue-100/90 dark:bg-blue-950/80 border border-blue-200/80 dark:border-blue-800">
                    جاري النقل…
                  </span>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}

      {(() => {
        const flat = orderedActiveKeys.flatMap((e) => flattenEntry(e))
        const inactiveSteps = ALL_STEPS.filter((s) => !flat.includes(s.key))
        if (inactiveSteps.length === 0) return null
        return (
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="text-xs text-gray-400 dark:text-gray-600 self-center">غير مفعّل:</span>
            {inactiveSteps.map((s) => (
              <span
                key={s.key}
                className="text-xs px-2 py-1 rounded-md bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-600 border border-dashed border-gray-200 dark:border-gray-700"
              >
                {s.label}
              </span>
            ))}
          </div>
        )
      })()}
    </div>
  )
}
