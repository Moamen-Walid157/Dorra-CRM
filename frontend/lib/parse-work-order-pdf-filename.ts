/**
 * Parse print-shop PDF filenames into work-order hints.
 *
 * Example: "43c 40.30 80g koshi zeroimms bedaya.pdf"
 * - 43c              → copies quantity = 43
 * - 40.30            → size (skipped — employee chooses)
 * - 80g              → weight grams = 80
 * - 2s / 1s          → double-sided / single-sided printing
 * - 3L               → number of printing colors = 3
 * - koshi            → material alias → كوشيه (matched against catalog + weight)
 * - zeroimms bedaya  → skipped junk after the material keyword
 *
 * Anything else is ignored; the employee must still verify all fields.
 */

export type PdfFilenameMaterialCandidate = {
  id: number | string
  name: string
  weight_grams?: number | null
  colors?: Record<string, boolean> | null
  double_face?: boolean | null
}

export type ParsedWorkOrderPdfFilename = {
  quantity: number | null
  weightGrams: number | null
  faces: "1" | "2" | null
  colors: string | null
  printWarnings: string[]
  /** Raw material keyword from the filename (e.g. "koshi") */
  materialToken: string | null
  /** Canonical display label when a known alias was found (e.g. "كوشيه") */
  materialLabel: string | null
  /** Expanded Arabic/English labels tried for matching */
  materialAliases: string[]
  /** Matched catalog material id as string, if any */
  materialId: string | null
  /** Matched catalog material display name */
  materialName: string | null
  /** True when at least one useful field was extracted */
  hasHints: boolean
  /** Size-like tokens that were intentionally ignored */
  skippedSizeTokens: string[]
}

/** Common shop aliases → first entry is the canonical Arabic label. */
const MATERIAL_ALIAS_GROUPS: string[][] = [
  ["كوشيه", "كوشية", "كوشي", "koshi", "koshe", "couche", "coated", "couch"],
  ["اوفست", "أوفست", "offset", "ofset"],
  ["برستول", "bristol"],
  ["آرت", "ارت", "art"],
  ["كرافت", "craft", "kraft"],
  ["دوبلكس", "دوبليكس", "duplex"],
  ["ستان", "satin"],
  ["لماع", "glossy", "gloss"],
  ["مطفي", "مطفيء", "matte", "matt"],
]

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/u, "")
}

function normalizeToken(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[_]+/g, " ")
    .trim()
    .toLowerCase()
}

/** Fold Arabic presentation forms / hamza variants for loose matching. */
function foldArabic(s: string): string {
  return s
    .replace(/[أإآا]/gu, "ا")
    .replace(/ة/gu, "ه")
    .replace(/ى/gu, "ي")
    .replace(/ؤ/gu, "و")
    .replace(/ئ/gu, "ي")
    .replace(/[\u064B-\u065F\u0670]/gu, "")
}

function normalizeForMatch(s: string): string {
  return foldArabic(normalizeToken(s)).replace(/\s+/g, "")
}

function tokenizeFilename(stem: string): string[] {
  return stem
    .replace(/[\\/]+/g, " ")
    .split(/[\s,_+\-–—]+/u)
    .map((t) => t.trim())
    .filter(Boolean)
}

function isCopiesToken(token: string): number | null {
  // 43c / 43C / 43ن / 43نسخه
  const m = token.match(/^(\d+)\s*(?:c|ن|نسخه|نسخة|copy|copies)$/iu)
  if (!m) return null
  const n = parseInt(m[1], 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

function isWeightToken(token: string): number | null {
  // 130g / 130G / 130جم / 130جرام / 130gr
  const m = token.match(/^(\d+)\s*(?:g|gr|gram|grams|جم|جرام|جرامات)$/iu)
  if (!m) return null
  const n = parseInt(m[1], 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

function isSizeToken(token: string): boolean {
  // Shop sizes like 40.30 / 30.40 / 21x29.7 — intentionally skipped
  if (/^\d+[.,]\d+$/u.test(token)) return true
  if (/^\d+\s*[xX×]\s*\d+(?:[.,]\d+)?$/u.test(token)) return true
  if (/^a\d{1,2}$/iu.test(token)) return true
  return false
}

/** Return alias group if token is a known material keyword; otherwise null. */
function knownMaterialGroup(token: string): string[] | null {
  const norm = normalizeForMatch(token)
  if (!norm) return null
  for (const group of MATERIAL_ALIAS_GROUPS) {
    if (group.some((a) => {
      const ga = normalizeForMatch(a)
      return ga === norm || ga.includes(norm) || norm.includes(ga)
    })) {
      return group
    }
  }
  return null
}

/** Prefer weight_grams; fall back to digits embedded in the name ("… 80 جرام"). */
function materialWeightGrams(material: PdfFilenameMaterialCandidate): number | null {
  if (material.weight_grams != null && Number.isFinite(Number(material.weight_grams))) {
    return Number(material.weight_grams)
  }
  const fromName = String(material.name ?? "").match(/(\d+)\s*(?:g|جرام|جم)\b/iu)
  if (fromName) {
    const n = parseInt(fromName[1], 10)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function scoreMaterialMatch(
  material: PdfFilenameMaterialCandidate,
  aliases: string[],
  weightGrams: number | null
): number {
  const nameNorm = normalizeForMatch(material.name)
  if (!nameNorm) return 0

  let score = 0
  for (const alias of aliases) {
    const a = normalizeForMatch(alias)
    if (!a) continue
    if (nameNorm === a) score = Math.max(score, 100)
    else if (nameNorm.includes(a)) score = Math.max(score, 80)
    else if (a.includes(nameNorm) && nameNorm.length >= 3) score = Math.max(score, 60)
  }
  if (score === 0) return 0

  if (weightGrams != null) {
    const matWeight = materialWeightGrams(material)
    if (matWeight != null && matWeight === weightGrams) {
      score += 50
    } else if (matWeight != null) {
      // Name matched but weight differs — keep as weak candidate
      score -= 25
    }
  }
  return score
}

export function matchMaterialFromFilenameHints(
  materials: PdfFilenameMaterialCandidate[],
  aliases: string[],
  weightGrams: number | null
): PdfFilenameMaterialCandidate | null {
  if (!materials.length || aliases.length === 0) return null
  let best: PdfFilenameMaterialCandidate | null = null
  let bestScore = 0
  for (const mat of materials) {
    const score = scoreMaterialMatch(mat, aliases, weightGrams)
    if (score > bestScore) {
      bestScore = score
      best = mat
    }
  }
  // Name hit required; with a weight hint prefer the weighted row (score >= 80+50=130 ideal,
  // but name-only still allowed at >= 80 so empty catalog retries can still bind later).
  return bestScore >= 80 ? best : null
}

function buildFilenameHintBits(parsed: ParsedWorkOrderPdfFilename): string[] {
  const bits: string[] = []
  if (parsed.quantity != null) bits.push(`كمية ${parsed.quantity}`)
  if (parsed.weightGrams != null) bits.push(`وزن ${parsed.weightGrams}g`)
  if (parsed.materialName) {
    const w = parsed.weightGrams != null ? ` ${parsed.weightGrams} جرام` : ""
    bits.push(`${parsed.materialName}${w}`.trim())
  } else if (parsed.materialLabel) {
    bits.push(parsed.materialLabel)
  } else if (parsed.materialToken) {
    bits.push(`خامة؟ ${parsed.materialToken}`)
  }
  if (parsed.faces != null) bits.push(parsed.faces === "2" ? "وجهين" : "وجه واحد")
  if (parsed.colors != null) bits.push(parsed.colors === "1" ? "لون واحد" : `${parsed.colors} لون`)
  bits.push(...parsed.printWarnings)
  return bits
}

/** Apply filename print settings while respecting the selected material's options. */
export function filenamePrintSettingsForMaterial(
  parsed: ParsedWorkOrderPdfFilename,
  material?: PdfFilenameMaterialCandidate | null
): { faces: "1" | "2" | null; colors: string | null; hint: string | null } {
  let faces = parsed.faces
  let colors = parsed.colors
  const warnings = [...parsed.printWarnings]
  if (material) {
    if (faces === "2" && !material.double_face) {
      faces = "1"
      warnings.push("الخامة لا تدعم الطباعة على وجهين، تم اختيار وجه واحد")
    }
    const allowed = material.colors
    if (colors != null && allowed && typeof allowed === "object" && Object.keys(allowed).length > 0 && !allowed[colors]) {
      warnings.push(`${colors} لون غير متاح لهذه الخامة، اختر عدد الألوان`)
      colors = Object.keys(allowed).find((key) => allowed[key]) ?? ""
    }
  }
  return {
    faces,
    colors,
    hint: formatWorkOrderPdfFilenameHint({ ...parsed, faces, colors: colors === "" ? null : colors, printWarnings: warnings }),
  }
}

/** Human-readable hint line for UI banners. */
export function formatWorkOrderPdfFilenameHint(parsed: ParsedWorkOrderPdfFilename): string | null {
  const bits = buildFilenameHintBits(parsed)
  return bits.length > 0 ? bits.join(" · ") : null
}

/**
 * Parse a PDF filename into optional quantity / weight / material hints.
 * Size-like tokens and trailing junk after a known material keyword are skipped.
 */
export function parseWorkOrderPdfFilename(
  filename: string,
  materials: PdfFilenameMaterialCandidate[] = []
): ParsedWorkOrderPdfFilename {
  const stem = stripExtension(filename)
  const tokens = tokenizeFilename(stem)

  let quantity: number | null = null
  let weightGrams: number | null = null
  let faces: "1" | "2" | null = null
  let colors: string | null = null
  const printWarnings: string[] = []
  const skippedSizeTokens: string[] = []
  let materialToken: string | null = null
  let materialAliases: string[] = []
  let materialLabel: string | null = null
  let sawMaterial = false

  for (const raw of tokens) {
    const token = normalizeToken(raw)
    if (!token) continue

    const copies = isCopiesToken(token)
    if (copies != null) {
      if (quantity == null) quantity = copies
      continue
    }

    const weight = isWeightToken(token)
    if (weight != null) {
      if (weightGrams == null) weightGrams = weight
      continue
    }

    const printToken = token
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .match(/^(\d+)(s|l|ل)$/u)
    if (printToken) {
      const n = parseInt(printToken[1], 10)
      if (printToken[2] === "s") {
        if (n === 1 || n === 2) {
          if (faces == null) faces = n === 2 ? "2" : "1"
        } else {
          printWarnings.push(`${raw}: عدد الأوجه يجب أن يكون 1 أو 2`)
        }
      } else if (n >= 1 && n <= 7) {
        if (colors == null) colors = String(n)
      } else {
        printWarnings.push(`${raw}: عدد الألوان يجب أن يكون من 1 إلى 7`)
      }
      continue
    }

    if (isSizeToken(token)) {
      skippedSizeTokens.push(token)
      continue
    }

    // Ignore pure noise tokens
    if (/^\d+$/u.test(token)) continue
    if (token.length < 2) continue

    // First known material keyword wins; everything after is skipped (client/job words).
    if (sawMaterial) continue

    const group = knownMaterialGroup(token)
    if (group) {
      sawMaterial = true
      materialToken = token
      materialAliases = [...group]
      materialLabel = group[0] ?? token
      continue
    }

    // Unknown word before any material keyword — skip (don't treat as material)
  }

  const matched = matchMaterialFromFilenameHints(materials, materialAliases, weightGrams)

  return {
    quantity,
    weightGrams,
    faces,
    colors,
    printWarnings,
    materialToken,
    materialLabel,
    materialAliases,
    materialId: matched ? String(matched.id) : null,
    materialName: matched?.name ?? null,
    hasHints: quantity != null || weightGrams != null || matched != null || materialLabel != null
      || faces != null || colors != null || printWarnings.length > 0,
    skippedSizeTokens,
  }
}
