"use client"

import { useState, useEffect, useRef, useMemo, type ReactNode } from "react"
import {
  DndContext,
  type DragEndEvent,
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
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import {
  type Product,
  type ProductPart,
  type ProductPartSerialized,
  type ProductAssembly,
  type ProductPartStepsFlags,
  type ProductAssemblyStepsFlags,
  createEmptyProductPartStepsFlags,
  createEmptyProductAssembly,
} from "@/lib/api"
import type { ProductionStepOrderEntry } from "@/lib/production-steps-order"
import { cn } from "@/lib/utils"

// ─── Constants ────────────────────────────────────────────────────────────────

const PART_STEP_FIELDS = [
  { key: "bashr" as const, label: "البشر" },
  { key: "tiba3a" as const, label: "الطباعة" },
  { key: "slofan" as const, label: "السلوفان" },
  { key: "rega" as const, label: "الريجة" },
  { key: "tajleed" as const, label: "التجليد" },
  { key: "taghlef" as const, label: "التغليف" },
  { key: "qas_taarish" as const, label: "القص تعريش" },
]

const ASSEMBLY_STEP_FIELDS = [
  ...PART_STEP_FIELDS,
  { key: "raqabet_jawda" as const, label: "رقابة الجودة" },
]

/** Map UI labels to legacy `production_steps_order` keys accepted by the API. */
const LABEL_TO_LEGACY_PRODUCTION_KEY: Record<string, string> = {
  الطباعة: "طباعة",
  السلوفان: "سلوفان",
  الريجة: "ريجة",
  التجليد: "تجليد",
  التغليف: "غلاف",
  الغلاف: "غلاف",
}

function deriveProductionStepsOrderFromAssembly(
  assemblyOrder: string[]
): ProductionStepOrderEntry[] {
  const keys: string[] = []
  for (const label of assemblyOrder) {
    const k = LABEL_TO_LEGACY_PRODUCTION_KEY[label]
    if (k && !keys.includes(k)) keys.push(k)
  }
  return keys as ProductionStepOrderEntry[]
}

function PartSection({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <div className="rounded-xl border border-gray-200/90 dark:border-gray-700/90 bg-gradient-to-b from-muted/40 to-transparent dark:from-gray-900/40 p-4 space-y-3">
      <div className="space-y-0.5 pb-2 border-b border-border/50">
        <h4 className="text-sm font-bold text-foreground">{title}</h4>
        {subtitle ? (
          <p className="text-[11px] text-muted-foreground leading-snug">{subtitle}</p>
        ) : null}
      </div>
      {children}
    </div>
  )
}

function createEmptyPart(): ProductPart {
  const ts = Date.now().toString()
  return {
    id: ts + Math.random().toString(36).slice(2),
    description: "",
    steps_flags: createEmptyProductPartStepsFlags(),
    steps_order: [],
  }
}

function defaultPartStepsFlags(raw: unknown): ProductPartStepsFlags {
  const d = createEmptyProductPartStepsFlags()
  if (!raw || typeof raw !== "object") return d
  const o = raw as Record<string, unknown>
  for (const k of Object.keys(d) as (keyof ProductPartStepsFlags)[]) {
    if (k in o && typeof o[k] === "boolean") {
      d[k] = o[k] as boolean
    }
  }
  return d
}

function defaultStepsOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((x): x is string => typeof x === "string")
}

function normalizeAssemblyFromProduct(raw: unknown): ProductAssembly {
  const empty = createEmptyProductAssembly()
  if (!raw || typeof raw !== "object") return empty
  const r = raw as Record<string, unknown>
  const flagsRaw = r.steps_flags
  const nextFlags: ProductAssemblyStepsFlags = { ...empty.steps_flags }
  if (flagsRaw && typeof flagsRaw === "object") {
    const fo = flagsRaw as Record<string, unknown>
    for (const k of Object.keys(nextFlags) as (keyof ProductAssemblyStepsFlags)[]) {
      if (k in fo && typeof fo[k] === "boolean") {
        nextFlags[k] = fo[k] as boolean
      }
    }
  }
  return {
    steps_flags: nextFlags,
    steps_order: defaultStepsOrder(r.steps_order),
  }
}

/** Legacy keys in parts[] JSON before per-part field rename */
type LegacySerializedPart = ProductPartSerialized & {
  material_name?: string | null
  size_name?: string | null
  printer_group_name?: string | null
  print_types?: unknown
  slovan?: unknown
  rig?: unknown
  binding?: unknown
  cover?: unknown
}

function serializeParts(parts: ProductPart[]): ProductPartSerialized[] {
  return parts
    .filter(
      (p) => p.description.trim() !== "" || Object.values(p.steps_flags).some(Boolean)
    )
    .map((p) => ({
      description: p.description.trim(),
      printer_group: null,
      material: null,
      size: null,
      print_faces: null,
      print_colors: null,
      steps_flags: { ...p.steps_flags },
      steps_order: [...p.steps_order],
    }))
}

function deserializeParts(saved: ProductPartSerialized[] | null | undefined): ProductPart[] {
  if (!Array.isArray(saved) || saved.length === 0) return [createEmptyPart()]
  return saved.map((raw) => {
    const p = raw as LegacySerializedPart
    return {
      id: Date.now().toString() + Math.random().toString(36).slice(2),
      description: p.description ?? "",
      steps_flags: defaultPartStepsFlags(p.steps_flags),
      steps_order: defaultStepsOrder(p.steps_order),
    }
  })
}

// ─── Drag sortable row (matches ProductionStepsArrangement pill style) ────────

function SortableStepRow({
  id,
  index,
  label,
}: {
  id: string
  index: number
  label: string
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } =
    useSortable({ id })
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
          aria-label="سحب لإعادة الترتيب"
        >
          <span
            className={cn(
              "w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center flex-shrink-0",
              "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
              "ring-2 ring-white dark:ring-gray-900 shadow-inner"
            )}
          >
            {index + 1}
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
        <div className="flex-1 min-w-0 flex items-center">
          <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">{label}</span>
        </div>
      </div>
    </div>
  )
}

function StepsOrderSortableList({
  scopeId,
  orderedLabels,
  onReorder,
  emptyText,
}: {
  scopeId: string
  orderedLabels: string[]
  onReorder: (next: string[]) => void
  emptyText: string
}) {
  const ids = useMemo(
    () => orderedLabels.map((label) => `${scopeId}__${label}`),
    [scopeId, orderedLabels]
  )

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = ids.indexOf(active.id as string)
    const newIndex = ids.indexOf(over.id as string)
    if (oldIndex >= 0 && newIndex >= 0) {
      onReorder(arrayMove(orderedLabels, oldIndex, newIndex))
    }
  }

  if (orderedLabels.length === 0) {
    return (
      <p className="text-sm text-muted-foreground rounded-lg border border-dashed border-border bg-muted/20 px-4 py-3 text-center">
        {emptyText}
      </p>
    )
  }

  return (
    <div className="relative" dir="rtl">
      <div className="absolute right-[27px] top-6 bottom-6 w-px bg-gradient-to-b from-blue-200 via-blue-100 to-transparent dark:from-blue-900 dark:via-blue-950 pointer-events-none" />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {orderedLabels.map((label, idx) => (
              <SortableStepRow key={ids[idx]} id={ids[idx]!} index={idx} label={label} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}

// ─── ProductPartCard ──────────────────────────────────────────────────────────

interface ProductPartCardProps {
  part: ProductPart
  partIndex: number
  onUpdatePart: (updates: Partial<Omit<ProductPart, "id">>) => void
  onRemovePart: () => void
  canRemove: boolean
}

function ProductPartCard({
  part,
  partIndex,
  onUpdatePart,
  onRemovePart,
  canRemove,
}: ProductPartCardProps) {
  function togglePartFlag(key: keyof ProductPartStepsFlags, checked: boolean) {
    const field = PART_STEP_FIELDS.find((f) => f.key === key)
    if (!field) return
    const nextFlags = { ...part.steps_flags, [key]: checked }
    let order = [...part.steps_order]
    if (checked) {
      if (!order.includes(field.label)) order = [...order, field.label]
    } else {
      order = order.filter((l) => l !== field.label)
    }
    onUpdatePart({ steps_flags: nextFlags, steps_order: order })
  }

  return (
    <div
      className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden"
      dir="rtl"
    >
      <div className="flex items-center justify-between px-5 py-3 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-sm font-medium flex items-center justify-center flex-shrink-0">
            {partIndex + 1}
          </span>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {part.description || `جزء ${partIndex + 1}`}
          </span>
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={onRemovePart}
            className="text-xs text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors px-2 py-1 rounded-md hover:bg-red-50 dark:hover:bg-red-950"
          >
            حذف الجزء
          </button>
        )}
      </div>

      <div className="p-5 space-y-5">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
            اسم الجزء
          </label>
          <Input
            value={part.description}
            onChange={(e) => onUpdatePart({ description: e.target.value })}
            placeholder="مثال: الغلاف الخارجي، الجزء الداخلي..."
            className="h-9 text-sm"
          />
        </div>

        <PartSection title="مراحل هذا الجزء" subtitle="حدد المراحل المطلوبة لهذا الجزء">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PART_STEP_FIELDS.map(({ key, label }) => (
              <div key={key} className="flex items-center gap-2.5">
                <Checkbox
                  id={`${part.id}-${key}`}
                  checked={part.steps_flags[key]}
                  onCheckedChange={(c) => togglePartFlag(key, c === true)}
                />
                <Label
                  htmlFor={`${part.id}-${key}`}
                  className="text-sm font-medium leading-none cursor-pointer"
                >
                  {label}
                </Label>
              </div>
            ))}
          </div>
        </PartSection>

        <div className="space-y-2">
          <p className="text-sm font-bold text-foreground">ترتيب مراحل هذا الجزء</p>
          <StepsOrderSortableList
            scopeId={`part-${part.id}`}
            orderedLabels={part.steps_order}
            onReorder={(next) => onUpdatePart({ steps_order: next })}
            emptyText="لم يتم تحديد أي مراحل بعد"
          />
        </div>
      </div>
    </div>
  )
}

// ─── AddProductForm ───────────────────────────────────────────────────────────

interface AddProductFormProps {
  onSubmit?: (data: Record<string, unknown>) => void
  onAfterSubmit?: () => void
  initialProduct?: Product | null
  productId?: number | null
}

const PREPRODUCTION_NOTE = "جميع الخيارات من إعدادات ما قبل التشغيل"

export function AddProductForm({
  onSubmit,
  onAfterSubmit,
  initialProduct,
  productId,
}: AddProductFormProps) {
  const [productName, setProductName] = useState("")
  const [notes, setNotes] = useState("")
  const [manufacturerCode, setManufacturerCode] = useState("")
  const [assembly, setAssembly] = useState<ProductAssembly>(createEmptyProductAssembly())
  const [parts, setParts] = useState<ProductPart[]>([createEmptyPart()])

  const lastEditProductKey = useRef<string | null>(null)
  const hasInitializedEdit = useRef(false)
  useEffect(() => {
    if (!initialProduct) {
      lastEditProductKey.current = null
      hasInitializedEdit.current = false
      return
    }
    const key = `product:${initialProduct.id}`
    if (lastEditProductKey.current !== key) {
      lastEditProductKey.current = key
      hasInitializedEdit.current = false
    }
    if (hasInitializedEdit.current) return
    hasInitializedEdit.current = true
    setProductName(initialProduct.name || "")
    setNotes(initialProduct.notes || "")
    setManufacturerCode(initialProduct.manufacturer_code?.trim() ?? "")
    setAssembly(normalizeAssemblyFromProduct(initialProduct.assembly))
    setParts(deserializeParts(initialProduct.parts))
  }, [initialProduct])

  function addPart() {
    setParts((prev) => [...prev, createEmptyPart()])
  }

  function removePart(partId: string) {
    setParts((prev) => prev.filter((p) => p.id !== partId))
  }

  function updatePartFields(partId: string, updates: Partial<Omit<ProductPart, "id">>) {
    setParts((prev) =>
      prev.map((p) => (p.id === partId ? { ...p, ...updates } : p))
    )
  }

  function toggleAssemblyFlag(key: keyof ProductAssemblyStepsFlags, checked: boolean) {
    const field = ASSEMBLY_STEP_FIELDS.find((f) => f.key === key)
    if (!field) return
    setAssembly((prev) => {
      const nextFlags = { ...prev.steps_flags, [key]: checked }
      let order = [...prev.steps_order]
      if (checked) {
        if (!order.includes(field.label)) order = [...order, field.label]
      } else {
        order = order.filter((l) => l !== field.label)
      }
      return { steps_flags: nextFlags, steps_order: order }
    })
  }

  const handleSubmit = async () => {
    if (!productName.trim()) {
      const w = window as Window & { showToast?: (m: string, t: string) => void }
      w.showToast?.("يرجى إدخال اسم المنتج", "error")
      return
    }
    const serializedParts = serializeParts(parts)

    const productionStepsOrder = deriveProductionStepsOrderFromAssembly(assembly.steps_order)

    const payload: Record<string, unknown> = {
      name: productName.trim(),
      minQuantity: 1,
      status: "active",
      notes: notes.trim() || undefined,
      production_steps_order: productionStepsOrder,
      parts: serializedParts.length > 0 ? serializedParts : null,
      assembly: {
        steps_flags: { ...assembly.steps_flags },
        steps_order: [...assembly.steps_order],
      },
    }

    if (productId != null) {
      payload.manufacturerCode = manufacturerCode.trim() ? manufacturerCode.trim() : null
    }

    try {
      await onSubmit?.(payload)
      if (productId == null) {
        onAfterSubmit?.()
        setManufacturerCode("")
        setAssembly(createEmptyProductAssembly())
        setParts([createEmptyPart()])
      }
    } catch {
      /* parent shows error toast */
    }
  }

  return (
    <div className="space-y-6 bg-muted/50 -m-2 p-2 rounded-xl">
      <Card className="border border-border bg-white shadow-sm">
        <CardHeader className="py-4 px-6 border-b border-border bg-muted/80">
          <CardTitle className="text-lg font-bold text-foreground">البيانات الأساسية</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">{PREPRODUCTION_NOTE}</p>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-foreground text-sm">
              اسم المنتج <span className="text-red-500">*</span>
            </Label>
            <Input
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="اسم المنتج"
              className="bg-white border-border text-foreground"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-foreground text-sm">ملاحظات</Label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات إضافية (اختياري)"
              rows={2}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-white shadow-sm">
        <CardHeader className="py-4 px-6 border-b border-border bg-muted/80">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-foreground">أجزاء المنتج</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                كل جزء يمثل مكوناً مستقلاً في المنتج — مثال: غلاف خارجي، جزء داخلي
              </p>
            </div>
            <span className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 px-2 py-1 rounded-md font-mono">
              {parts.length} {parts.length === 1 ? "جزء" : "أجزاء"}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-4" dir="rtl">
            <div className="relative">
              {parts.length > 1 && (
                <div className="absolute right-3.5 top-4 bottom-4 w-px bg-gray-200 dark:bg-gray-800 pointer-events-none" />
              )}
              <div className="space-y-4">
                {parts.map((part, idx) => (
                  <ProductPartCard
                    key={part.id}
                    part={part}
                    partIndex={idx}
                    onUpdatePart={(updates) => updatePartFields(part.id, updates)}
                    onRemovePart={() => removePart(part.id)}
                    canRemove={parts.length > 1}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={addPart}
              className={cn(
                "w-full py-3 rounded-xl border-2 border-dashed transition-colors text-sm font-medium",
                "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-500",
                "hover:border-blue-300 dark:hover:border-blue-700 hover:text-blue-600 dark:hover:text-blue-400",
                "hover:bg-blue-50 dark:hover:bg-blue-950/30"
              )}
            >
              + إضافة جزء جديد للمنتج
            </button>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-white shadow-sm">
        <CardHeader className="py-4 px-6 border-b border-border bg-muted/80">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg font-bold text-foreground">التجميع</CardTitle>
              <Badge variant="secondary" className="font-normal text-muted-foreground">
                اختياري
              </Badge>
            </div>
            <span className="text-xs font-medium text-muted-foreground sm:text-right max-sm:w-full">
              مرحلة التجميع
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-5" dir="rtl">
          <div className="space-y-3">
            <p className="text-sm font-bold text-foreground">المراحل</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ASSEMBLY_STEP_FIELDS.map(({ key, label }) => (
                <div key={key} className="flex items-center gap-2.5">
                  <Checkbox
                    id={`assembly-${key}`}
                    checked={assembly.steps_flags[key]}
                    onCheckedChange={(c) => toggleAssemblyFlag(key, c === true)}
                  />
                  <Label
                    htmlFor={`assembly-${key}`}
                    className="text-sm font-medium leading-none cursor-pointer"
                  >
                    {label}
                  </Label>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-bold text-foreground">ترتيب مراحل التجميع</p>
            <StepsOrderSortableList
              scopeId="assembly-main"
              orderedLabels={assembly.steps_order}
              onReorder={(next) => setAssembly((a) => ({ ...a, steps_order: next }))}
              emptyText="لم يتم تحديد أي مراحل بعد"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button
          onClick={handleSubmit}
          disabled={!productName.trim()}
          className="bg-primary hover:bg-[#7d4db5] text-white transition-all duration-200 hover:shadow-[0_4px_15px_rgba(78,39,117,0.35)]"
        >
          {productId != null ? "حفظ التغييرات" : "حفظ المنتج"}
        </Button>
      </div>
    </div>
  )
}
