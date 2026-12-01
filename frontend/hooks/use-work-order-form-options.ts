"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import {
  productMaterialApi,
  productSizeApi,
  productBindingApi,
  materialSizeSettingApi,
  slovanTypeApi,
  rigTypeApi,
  printerGroupApi,
  materialPricingApi,
  generalPrintPricingApi,
  slovanPricingApi,
  rigPricingApi,
  bindingPricingApi,
  coverPricingApi,
  coverSizePricingApi,
  type MaterialPricingItem,
  type GeneralPrintPricingRow,
  type SlovanPricingItem,
  type RigPricingItem,
  type BindingPricingItem,
  type CoverSizePricingItem,
  type PrinterGroup,
} from "@/lib/api"

/** Product material as returned by API (قائمة الخامات) — for الطباعة سجل التسعير dropdown */
export interface ProductMaterialFullItem {
  id: number
  name: string
  material_type?: string | null
  selected_sizes?: string[] | null
  price?: number | null
  colors?: Record<string, boolean> | null
  double_face?: boolean | null
  weight_grams?: number | null
}

/** Product size with farkh_type for مقاس + نوع الفرخ display */
export interface ProductSizeFullItem {
  id: number
  name: string
  farkh_type?: string | null
}

export interface WorkOrderOption {
  value: string
  label: string
}

export interface WorkOrderFormOptionsState {
  // Dropdown options from API
  materials: WorkOrderOption[]
  sizes: WorkOrderOption[]
  coverSizes: WorkOrderOption[]
  printers: WorkOrderOption[]
  slovanTypes: WorkOrderOption[]
  rigTypes: WorkOrderOption[]
  bindingTypes: WorkOrderOption[]
  coverMaterials: WorkOrderOption[]
  // Pricing data for lookup
  materialPricing: MaterialPricingItem[]
  printPricing: GeneralPrintPricingRow[]
  slovanPricing: SlovanPricingItem[]
  rigPricing: RigPricingItem[]
  bindingPricing: BindingPricingItem[]
  coverPricing: Record<string, unknown>[]
  /** تسعير مقاس الغلاف (من اعدادات ما قبل الانتاج — تسعير الغلاف) for الغلاف سجل التسعير */
  coverSizePricing: CoverSizePricingItem[]
  /** Full product materials (قائمة الخامات) for الطباعة سجل التسعير */
  productMaterialsFull: ProductMaterialFullItem[]
  /** Full product sizes (مقاسات الخامات) with farkh_type for مقاس dropdown + inventory */
  productSizesFull: ProductSizeFullItem[]
  /** Printer groups with price (for ماكينة الطباعة = price × كمية الورق) */
  printerGroups: PrinterGroup[]
  // Meta
  loading: boolean
  error: string | null
  refetch: () => void
}

const COVER_MATERIAL_PLACEHOLDER: WorkOrderOption = { value: "0", label: "حدد خامة الغلاف" }
const SLOVAN_NONE: WorkOrderOption = { value: "0", label: "بدون سلوفان" }
const RIG_NONE: WorkOrderOption = { value: "0", label: "بدون ريجة" }
const BINDING_NONE: WorkOrderOption = { value: "0", label: "بدون تجليد" }

/** When false, no APIs run (use for list view; set true when Edit modal opens). */
/** priceListOverrides: optional map itemKey -> price (قائمة اسعار) — applied so order total uses list prices */
export function useWorkOrderFormOptions(enabled = true, priceListOverrides?: Record<string, string> | null): WorkOrderFormOptionsState {
  const [materials, setMaterials] = useState<WorkOrderOption[]>([])
  const [sizes, setSizes] = useState<WorkOrderOption[]>([])
  const [coverSizes, setCoverSizes] = useState<WorkOrderOption[]>([])
  const [printers, setPrinters] = useState<WorkOrderOption[]>([])
  const [slovanTypes, setSlovanTypes] = useState<WorkOrderOption[]>([])
  const [rigTypes, setRigTypes] = useState<WorkOrderOption[]>([])
  const [bindingTypes, setBindingTypes] = useState<WorkOrderOption[]>([])
  const [coverMaterials, setCoverMaterials] = useState<WorkOrderOption[]>([])
  const [materialPricing, setMaterialPricing] = useState<MaterialPricingItem[]>([])
  const [printPricing, setPrintPricing] = useState<GeneralPrintPricingRow[]>([])
  const [slovanPricing, setSlovanPricing] = useState<SlovanPricingItem[]>([])
  const [rigPricing, setRigPricing] = useState<RigPricingItem[]>([])
  const [bindingPricing, setBindingPricing] = useState<BindingPricingItem[]>([])
  const [coverPricing, setCoverPricing] = useState<Record<string, unknown>[]>([])
  const [coverSizePricing, setCoverSizePricing] = useState<CoverSizePricingItem[]>([])
  const [productMaterialsFull, setProductMaterialsFull] = useState<ProductMaterialFullItem[]>([])
  const [productSizesFull, setProductSizesFull] = useState<ProductSizeFullItem[]>([])
  const [printerGroups, setPrinterGroups] = useState<PrinterGroup[]>([])
  const [loading, setLoading] = useState(!!enabled)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [
        materialsRes,
        sizesRes,
        coverSizesSettingRes,
        printersRes,
        slovanTypesRes,
        rigTypesRes,
        bindingRes,
        materialPricingRes,
        printPricingRes,
        slovanPricingRes,
        rigPricingRes,
        bindingPricingRes,
        coverPricingRes,
        coverSizePricingRes,
      ] = await Promise.all([
        productMaterialApi.getAll(),
        productSizeApi.getAll(),
        materialSizeSettingApi.get("cover_sizes"),
        printerGroupApi.getAll(),
        slovanTypeApi.getAll(),
        rigTypeApi.getAll(),
        productBindingApi.getAll(),
        materialPricingApi.getAll(),
        generalPrintPricingApi.getAll(),
        slovanPricingApi.getAll(),
        rigPricingApi.getAll(),
        bindingPricingApi.getAll(),
        coverPricingApi.getAll(),
        coverSizePricingApi.getAll(),
      ])

      if (materialsRes.success && materialsRes.data && Array.isArray(materialsRes.data)) {
        const raw = materialsRes.data as ProductMaterialFullItem[]
        setProductMaterialsFull(raw)
        const list = raw.map((item) => ({
          value: String(item.id),
          label: item.name,
        }))
        setMaterials(list)
        // الغلاف - الخامة: options as "الخامة - وزن"
        const coverList = raw.map((item) => ({
          value: String(item.id),
          label: `${item.name} - ${item.weight_grams != null ? item.weight_grams + " جرام" : "—"}`,
        }))
        setCoverMaterials([COVER_MATERIAL_PLACEHOLDER, ...coverList])
      }

      if (sizesRes.success && sizesRes.data && Array.isArray(sizesRes.data)) {
        const rawSizes = sizesRes.data as ProductSizeFullItem[]
        setProductSizesFull(rawSizes)
        const allSizes = rawSizes.map((item) => ({
          value: String(item.id),
          label: item.farkh_type?.trim() ? `${item.name} ( ${item.farkh_type} )` : item.name,
        }))
        setSizes(allSizes)
        if (coverSizesSettingRes.success && coverSizesSettingRes.data?.enabled_size_ids) {
          const enabledIds = new Set(coverSizesSettingRes.data.enabled_size_ids.map(String))
          setCoverSizes(allSizes.filter((s) => enabledIds.has(s.value)))
        } else {
          setCoverSizes(allSizes)
        }
      }

      if (printersRes.success && printersRes.data && Array.isArray(printersRes.data)) {
        const groups = printersRes.data as PrinterGroup[]
        setPrinterGroups(groups)
        setPrinters(
          groups.map((item) => ({
            value: String(item.id),
            label: item.name,
          }))
        )
      }

      if (slovanTypesRes.success && slovanTypesRes.data && Array.isArray(slovanTypesRes.data)) {
        setSlovanTypes([
          SLOVAN_NONE,
          ...slovanTypesRes.data.map((item: { id: number; name: string }) => ({
            value: String(item.id),
            label: item.name,
          })),
        ])
      }

      if (rigTypesRes.success && rigTypesRes.data && Array.isArray(rigTypesRes.data)) {
        setRigTypes([
          RIG_NONE,
          ...rigTypesRes.data.map((item: { id: number; name: string }) => ({
            value: String(item.id),
            label: item.name,
          })),
        ])
      }

      if (bindingRes.success && bindingRes.data && Array.isArray(bindingRes.data)) {
        setBindingTypes([
          BINDING_NONE,
          ...bindingRes.data.map((item: { id: number; name: string }) => ({
            value: String(item.id),
            label: item.name,
          })),
        ])
      }

      if (materialPricingRes.success && materialPricingRes.data && Array.isArray(materialPricingRes.data)) {
        setMaterialPricing(materialPricingRes.data)
      }
      if (printPricingRes.success && printPricingRes.data && Array.isArray(printPricingRes.data)) {
        setPrintPricing(printPricingRes.data)
      }
      if (slovanPricingRes.success && slovanPricingRes.data && Array.isArray(slovanPricingRes.data)) {
        setSlovanPricing(slovanPricingRes.data)
      }
      if (rigPricingRes.success && rigPricingRes.data && Array.isArray(rigPricingRes.data)) {
        setRigPricing(rigPricingRes.data)
      }
      if (bindingPricingRes.success && bindingPricingRes.data && Array.isArray(bindingPricingRes.data)) {
        setBindingPricing(bindingPricingRes.data)
      }
      if (coverPricingRes.success && coverPricingRes.data && Array.isArray(coverPricingRes.data)) {
        setCoverPricing(coverPricingRes.data)
      }
      if (coverSizePricingRes.success && coverSizePricingRes.data && Array.isArray(coverSizePricingRes.data)) {
        setCoverSizePricing(coverSizePricingRes.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل تحميل البيانات")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (enabled) load()
    else setLoading(false)
  }, [enabled, load])

  const { materialPricingResolved, printPricingResolved, slovanPricingResolved, rigPricingResolved, bindingPricingResolved, coverSizePricingResolved, printerGroupsResolved } = useMemo(() => {
    const map = (priceListOverrides ?? {}) as Record<string, string>
    const resolve = (key: string, mainPrice: string | number) =>
      map[key] != null && map[key] !== "" ? map[key]! : String(mainPrice ?? "")
    return {
      materialPricingResolved: materialPricing.map((m) => ({ ...m, price: resolve(`material_${m.id}`, m.price) })),
      printPricingResolved: printPricing.map((p) => ({ ...p, price: resolve(`print_${p.id}`, p.price) })),
      slovanPricingResolved: slovanPricing.map((s) => ({ ...s, price: resolve(`slovan_${s.id}`, s.price) })),
      rigPricingResolved: rigPricing.map((r) => ({ ...r, price: resolve(`rig_${r.id}`, r.price) })),
      bindingPricingResolved: bindingPricing.map((b) => ({ ...b, price: resolve(`binding_${b.id}`, b.price) })),
      coverSizePricingResolved: coverSizePricing.map((c) => ({ ...c, price: resolve(`cover_${c.id}`, c.price) })),
      printerGroupsResolved: printerGroups.map((pg) => ({ ...pg, price: Number(resolve(`printer_${pg.id}`, pg.price)) || 0 })),
    }
  }, [priceListOverrides, materialPricing, printPricing, slovanPricing, rigPricing, bindingPricing, coverSizePricing, printerGroups])

  return {
    materials,
    sizes,
    coverSizes,
    printers,
    slovanTypes,
    rigTypes,
    bindingTypes,
    coverMaterials,
    materialPricing: materialPricingResolved,
    printPricing: printPricingResolved,
    slovanPricing: slovanPricingResolved,
    rigPricing: rigPricingResolved,
    bindingPricing: bindingPricingResolved,
    coverPricing,
    coverSizePricing: coverSizePricingResolved,
    productMaterialsFull,
    productSizesFull,
    printerGroups: printerGroupsResolved,
    loading,
    error,
    refetch: load,
  }
}
