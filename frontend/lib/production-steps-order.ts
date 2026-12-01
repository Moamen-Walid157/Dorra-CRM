/** One slot: single step key, or multiple keys running in parallel */
export type ProductionStepOrderEntry = string | string[]

const STEP_KEYS = new Set(["طباعة", "تجليد", "غلاف", "سلوفان", "ريجة"])

function isStepKey(s: string): boolean {
  return STEP_KEYS.has(s)
}

/** Normalize API / legacy value to ordered slots (string or parallel string[]). */
export function normalizeProductionStepsOrder(raw: unknown): ProductionStepOrderEntry[] {
  if (!Array.isArray(raw) || raw.length === 0) return ["طباعة"]
  const out: ProductionStepOrderEntry[] = []
  for (const item of raw) {
    if (typeof item === "string" && item && isStepKey(item)) {
      out.push(item)
    } else if (Array.isArray(item)) {
      const arr = item.filter((x): x is string => typeof x === "string" && isStepKey(x))
      if (arr.length === 1) out.push(arr[0])
      else if (arr.length > 1) out.push(arr)
    }
  }
  return out.length > 0 ? out : ["طباعة"]
}

export function flattenProductionStepsOrder(raw: unknown): string[] {
  const slots = normalizeProductionStepsOrder(raw)
  const keys: string[] = []
  for (const e of slots) {
    if (typeof e === "string") keys.push(e)
    else keys.push(...e)
  }
  return keys
}

const LABELS: Record<string, string> = {
  طباعة: "الطباعة",
  تجليد: "التجليد",
  غلاف: "الغلاف",
  سلوفان: "السلوفان",
  ريجة: "الريجة",
}

export function stepKeyToLabel(key: string): string {
  return LABELS[key] ?? key
}

/** Human-readable flow: «الطباعة ← (السلوفان + الريجة) ← التجليد» */
export function formatProductionStepsOrderDisplay(raw: unknown): string {
  const slots = normalizeProductionStepsOrder(raw)
  return slots
    .map((e) => {
      const keys = typeof e === "string" ? [e] : e
      const parts = keys.map((k) => stepKeyToLabel(k))
      return parts.length > 1 ? `(${parts.join(" + ")})` : parts[0] ?? ""
    })
    .filter(Boolean)
    .join(" ← ")
}

export function flattenEntry(entry: ProductionStepOrderEntry): string[] {
  return typeof entry === "string" ? [entry] : entry
}

/** Merge slot at index with the following slot into one parallel group. */
export function mergeSlotsAt(value: ProductionStepOrderEntry[], index: number): ProductionStepOrderEntry[] {
  if (index < 0 || index >= value.length - 1) return value
  const a = flattenEntry(value[index])
  const b = flattenEntry(value[index + 1])
  const merged = [...a, ...b]
  return [...value.slice(0, index), merged, ...value.slice(index + 2)]
}

/** Split a parallel slot into separate single-step slots. */
export function splitParallelSlot(value: ProductionStepOrderEntry[], index: number): ProductionStepOrderEntry[] {
  const slot = value[index]
  if (typeof slot === "string") return value
  if (!Array.isArray(slot) || slot.length <= 1) return value
  const singles: ProductionStepOrderEntry[] = slot.map((k) => k)
  return [...value.slice(0, index), ...singles, ...value.slice(index + 1)]
}
