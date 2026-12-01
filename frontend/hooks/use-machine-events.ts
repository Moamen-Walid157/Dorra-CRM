'use client'

import { useEffect, useRef } from 'react'
import type { WorkOrderItemProcessStep } from '@/lib/api'

export interface MachineSseQueueItem {
  id: number
  item_name: string
  item_status: string
  machine_slot_label: string | null
  work_order_id: number | null
  invoice_number: string | null
  process_steps: WorkOrderItemProcessStep[] | unknown
}

export interface MachineSseSlot {
  id: number
  label: string
  is_free: boolean
  work_order_item_id: number | null
  work_order_id?: number | null
  item_status?: string | null
}

export interface MachineSseUpdate {
  type: 'update' | 'close'
  items?: MachineSseQueueItem[]
  slots?: MachineSseSlot[]
  ts?: string
}

function getApiBase(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || '/backend/api').replace(/\/$/, '')
  if (raw.startsWith('http')) return raw
  if (typeof window !== 'undefined') {
    const path = raw.startsWith('/') ? raw : `/${raw}`
    return `${window.location.origin}${path}`
  }
  return 'http://127.0.0.1:8000/api'
}

/** Interval between polls in milliseconds */
const POLL_INTERVAL_MS = 2000

interface UseMachineEventsOptions {
  machineCode: string | null
  onUpdate: (update: MachineSseUpdate) => void
  onConnectionChange?: (connected: boolean) => void
  enabled?: boolean
}

/**
 * Polls /machines/{code}/poll every 2 seconds instead of keeping an SSE connection open.
 * This prevents PHP's single-threaded dev server from blocking scan API requests.
 */
export function useMachineEvents({
  machineCode,
  onUpdate,
  onConnectionChange,
  enabled = true,
}: UseMachineEventsOptions): void {
  const onUpdateRef = useRef(onUpdate)
  onUpdateRef.current = onUpdate
  const onConnRef = useRef(onConnectionChange)
  onConnRef.current = onConnectionChange

  useEffect(() => {
    if (!machineCode || !enabled || typeof window === 'undefined') return

    let stopped = false
    let timerId: ReturnType<typeof setTimeout> | null = null

    const token = localStorage.getItem('auth_token')
    const base = getApiBase()
    const url = `${base}/machines/${encodeURIComponent(machineCode)}/poll${
      token ? `?token=${encodeURIComponent(token)}` : ''
    }`

    const poll = async () => {
      if (stopped) return
      try {
        const res = await fetch(url)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as MachineSseUpdate
        if (!stopped) {
          onConnRef.current?.(true)
          onUpdateRef.current(data)
        }
      } catch {
        if (!stopped) onConnRef.current?.(false)
      }
      if (!stopped) timerId = setTimeout(poll, POLL_INTERVAL_MS)
    }

    onConnRef.current?.(false)
    poll()

    return () => {
      stopped = true
      if (timerId) clearTimeout(timerId)
      onConnRef.current?.(false)
    }
  }, [machineCode, enabled])
}
