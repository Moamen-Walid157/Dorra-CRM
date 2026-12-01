/**
 * إعدادات الخامات - مقاسات الخامات (Material Sizes)
 *
 * The source of truth for size options is the API/database:
 * - productSizeApi.getAll() (product-sizes) — use useMaterialSizes() hook to fetch.
 *
 * All these panels get their size options from the API:
 * - مقاسات التجليد (binding_sizes)
 * - مقاسات الاسكان (scanner_sizes)
 * - مقاسات الغلاف (cover_sizes)
 * - مقاسات الفولدر (folder_sizes)
 * - مقاسات السلوفان (slovan_sizes)
 * - مقاسات الاستاندات (stand size settings)
 *
 * Legacy fallback only — prefer useMaterialSizes() from @/hooks/use-material-sizes.
 */
export const MATERIAL_SIZES = [
  { id: "1", label: "A4" },
  { id: "2", label: "A3" },
  { id: "9", label: "بالمتر" },
  { id: "10", label: "ربع فرخ 48x33" },
  { id: "32", label: "44×33" },
  { id: "35", label: "A5" },
  { id: "1033", label: "B5" },
  { id: "1034", label: "B4" },
  { id: "2033", label: "1/3" },
  { id: "2034", label: "b5 صغير" },
  { id: "2035", label: "a5 صغير" },
  { id: "2036", label: "a6" },
] as const

export type MaterialSizeId = (typeof MATERIAL_SIZES)[number]["id"]
