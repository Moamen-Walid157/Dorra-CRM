import { useEffect, useState, useCallback } from 'react'
import type { InventoryStand } from '@/lib/types/inventory-stands'
import { inventoryStandApi } from '@/lib/api'

export function useInventoryStands() {
  const [stands, setStands] = useState<InventoryStand[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await inventoryStandApi.getAll()
      setStands(data)
    } catch {
      setError('فشل تحميل الرفوف')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { stands, loading, error, reload: load }
}

