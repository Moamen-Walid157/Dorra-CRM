'use client'

import { useEffect, useRef, useState, useMemo } from 'react'
import type { MachineSseUpdate } from '@/hooks/use-machine-events'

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

/**
 * Polls /machines/{code}/poll for every machine code every 2 seconds.
 * Replaces EventSource (SSE) to avoid blocking PHP workers on the dev server.
 */
export function useAllMachineEvents(
  machineCodes: string[],
  enabled: boolean,
  onUpdate: (machineCode: string, update: MachineSseUpdate) => void
): { connectedByCode: Record<string, boolean> } {
  const [connectedByCode, setConnectedByCode] = useState<Record<string, boolean>>({})
  const onUpdateRef = useRef(onUpdate)
  onUpdateRef.current = onUpdate

  const codesKey = useMemo(
    () => [...new Set(machineCodes)].filter(Boolean).sort().join('|'),
    [machineCodes]
  )

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    const codes = codesKey ? codesKey.split('|').filter(Boolean) : []
    if (codes.length === 0) {
      setConnectedByCode({})
      return
    }

    const token = localStorage.getItem('auth_token')
    const base = getApiBase()
    const disposers: Array<() => void> = []

    const patchConn = (code: string, open: boolean) => {
      setConnectedByCode((prev) => (prev[code] === open ? prev : { ...prev, [code]: open }))
    }

    for (const code of codes) {
      let stopped = false
      let timerId: ReturnType<typeof setTimeout> | null = null

      const url = `${base}/machines/${encodeURIComponent(code)}/poll${
        token ? `?token=${encodeURIComponent(token)}` : ''
      }`

      const poll = async () => {
        if (stopped) return
        try {
          const res = await fetch(url)
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data = (await res.json()) as MachineSseUpdate
          if (!stopped) {
            patchConn(code, true)
            onUpdateRef.current(code, data)
          }
        } catch {
          if (!stopped) patchConn(code, false)
        }
        if (!stopped) timerId = setTimeout(poll, POLL_INTERVAL_MS)
      }

      poll()
      disposers.push(() => {
        stopped = true
        if (timerId) clearTimeout(timerId)
      })
    }

    return () => {
      disposers.forEach((d) => d())
      setConnectedByCode({})
    }
  }, [enabled, codesKey])

  return { connectedByCode }
}
