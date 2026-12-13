"use client"

import { useState, useEffect, useCallback } from "react"
import { AdvancedDataTable } from "./advanced-data-table"
import { productApi, Product } from "@/lib/api"
import type { ProductionStepOrderEntry } from "@/lib/production-steps-order"
import { formatProductionStepsOrderDisplay } from "@/lib/production-steps-order"
import { SectionLoader } from "@/components/ui/section-loader"

interface ProductDisplay {
  id: string | number
  name: string
  barcodeValue?: string | null
  createdAt: string
  status: string
  production_steps_order?: ProductionStepOrderEntry[] | null
  partsCount: number
}

interface ProductsHistoryProps {
  products?: ProductDisplay[]
  onView?: (product: ProductDisplay) => void
  onRefresh?: () => void
}

function mapApiProductToDisplay(p: Product): ProductDisplay {
  return {
    id: p.id,
    name: p.name,
    barcodeValue: p.barcode_value ?? null,
    createdAt: p.created_at ? new Date(p.created_at).toLocaleDateString("ar-SA") : "",
    status: p.status === "active" ? "نشط" : "غير نشط",
    production_steps_order: p.production_steps_order ?? null,
    partsCount: Array.isArray(p.parts) ? p.parts.length : 0,
  }
}

export function ProductsHistory({
  products: propProducts,
  onView,
  onRefresh,
}: ProductsHistoryProps) {
  const [products, setProducts] = useState<ProductDisplay[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadProducts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await productApi.getAll()
      if (response.success && response.data) {
        setProducts(response.data.map((p) => mapApiProductToDisplay(p)))
      } else {
        setError(response.message || "فشل تحميل المنتجات")
      }
    } catch (err) {
      setError("حدث خطأ أثناء تحميل المنتجات")
      console.error("Error loading products:", err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (propProducts !== undefined) {
      setProducts(propProducts)
      setIsLoading(false)
      return
    }
    void loadProducts()
  }, [propProducts, loadProducts])

  useEffect(() => {
    if (onRefresh) {
      ;(window as unknown as { refreshProducts?: () => void }).refreshProducts = loadProducts
    }
  }, [onRefresh])

  const tableData = products.map((product) => ({
    id: product.id,
    name: product.name,
    barcode: product.barcodeValue?.trim() || "—",
    partsCount: product.partsCount > 0 ? String(product.partsCount) : "—",
    productionSteps:
      Array.isArray(product.production_steps_order) && product.production_steps_order.length > 0
        ? formatProductionStepsOrderDisplay(product.production_steps_order)
        : "—",
    createdAt: product.createdAt,
    status: {
      type: "badge",
      text: product.status,
      variant: product.status === "نشط" ? "secondary" : "outline",
    },
    _original: product,
  }))

  const headerBlock = (
    <header className="space-y-1 border-b border-border/60 pb-4">
      <h2 className="text-lg font-semibold text-foreground tracking-tight">سجل المنتجات</h2>
      <p className="text-sm text-muted-foreground">عرض المنتجات والبحث والتصدير</p>
    </header>
  )

  if (isLoading) {
    return (
      <div className="space-y-5">
        {headerBlock}
        <div className="flex items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 py-14">
          <SectionLoader variant="compact" className="py-6" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-5">
        {headerBlock}
        <div className="flex items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 py-10">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {headerBlock}
      <AdvancedDataTable
        title="قائمة المنتجات"
        tableId="products-history-table"
        visualVariant="minimal"
        actionsColumnHeader="عرض"
        columns={[
          { header: "اسم المنتج", accessor: "name" },
          { header: "الباركود", accessor: "barcode" },
          { header: "الأجزاء", accessor: "partsCount" },
          { header: "ترتيب الإنتاج", accessor: "productionSteps" },
          { header: "تاريخ الإنشاء", accessor: "createdAt" },
          { header: "الحالة", accessor: "status" },
        ]}
        data={tableData}
        onView={onView ? (row) => onView((row._original as ProductDisplay) || row) : undefined}
      />
    </div>
  )
}
