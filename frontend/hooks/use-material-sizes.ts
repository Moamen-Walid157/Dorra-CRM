"use client"

import { useState, useEffect, useCallback } from "react"
import { productSizeApi } from "@/lib/api"

export interface MaterialSizeOption {
  id: string
  label: string
  /** اسم نوع المخزون — for display e.g. "A3 ( كرتونة A3 )" */
  farkhType?: string | null
}

const CACHE_TTL_MS = 2 * 60 * 1000 // 2 minutes

let sharedCache: {
  data: MaterialSizeOption[]
  timestamp: number
} | null = null

let sharedPromise: Promise<MaterialSizeOption[]> | null = null

function parseSizes(res: { success: boolean; data?: unknown }): MaterialSizeOption[] {
  if (!res.success || !res.data || !Array.isArray(res.data)) return []
  return res.data.map((item: { id: number; name: string; farkh_type?: string | null }) => ({
    id: String(item.id),
    label: item.name ?? String(item.id),
    farkhType: item.farkh_type ?? null,
  }))
}

export function invalidateMaterialSizes() {
  sharedCache = null
}

function fetchMaterialSizesOnce(forceRefetch = false): Promise<MaterialSizeOption[]> {
  const now = Date.now()
  if (!forceRefetch && sharedCache && now - sharedCache.timestamp < CACHE_TTL_MS) {
    return Promise.resolve(sharedCache.data)
  }
  if (!forceRefetch && sharedPromise) {
    return sharedPromise
  }
  sharedPromise = productSizeApi
    .getAll()
    .then((res) => {
      const data = parseSizes(res)
      sharedCache = { data, timestamp: Date.now() }
      sharedPromise = null
      return data
    })
    .catch((err) => {
      sharedPromise = null
      throw err
    })
  return sharedPromise
}

/**
 * Fetches material sizes from API (إعدادات الخامات - مقاسات الخامات / product-sizes).
 * Uses a shared cache and single in-flight request to avoid 429 (Too Many Requests)
 * when multiple components use this hook.
 */
export function useMaterialSizes(): {
  sizes: MaterialSizeOption[]
  loading: boolean
  error: string | null
  refetch: () => void
} {
  const [sizes, setSizes] = useState<MaterialSizeOption[]>(() => sharedCache?.data ?? [])
  const [loading, setLoading] = useState(!sharedCache)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((forceRefetch = false) => {
    setLoading(true)
    setError(null)
    fetchMaterialSizesOnce(forceRefetch)
      .then((data) => {
        setSizes(data)
      })
      .catch((err) => {
        setError(err?.message ?? "فشل تحميل المقاسات")
        setSizes([])
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load(false)
  }, [load])

  const refetch = useCallback(() => {
    load(true)
  }, [load])

  return { sizes, loading, error, refetch }
}
