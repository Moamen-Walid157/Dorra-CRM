'use client'

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type RefObject,
} from 'react'
import type React from 'react'
import {
  isWorkOrderItemBarcodeToken,
  parseDeliveryHandoffToken,
  workOrderItemBarcodeIsStart,
} from '@/lib/item-barcode-scan'
import { fetchPublicScanPost } from '@/lib/public-scan-api'
import type { DeliveryHandoffPayload, ScanResult, ScanSuccess } from '@/lib/machine-scan-types'
import { scanResultFromApiJson } from '@/lib/machine-scan-types'

export interface UseMachineBarcodeScanOptions {
  machineCode: string
  /** When false, listeners and scan processing are disabled */
  enabled: boolean
  refreshData: () => Promise<void>
  /**
   * After a successful PR (start) scan: load queue row and optionally open UI.
   * `scanInputRef` is the hidden input used for the wedge — refocus after opening a sheet.
   */
  onPrScanSuccess?: (
    result: ScanSuccess,
    ctx: { scanInputRef: RefObject<HTMLInputElement | null> }
  ) => void | Promise<void>
  /**
   * Called synchronously before the PR scan request (after token validation).
   * Use to open the item panel from locally cached queue rows.
   */
  onBeforePrScan?: (token: string) => void
  /**
   * Called when the PR scan flow has finished (success or failure) after server refresh / sheet merge.
   */
  onPrScanFinished?: () => void
}

export interface UseMachineBarcodeScanReturn {
  scanInputRef: RefObject<HTMLInputElement | null>
  scanBuffer: string
  setScanBuffer: React.Dispatch<React.SetStateAction<string>>
  handleScanChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  handleScanKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void
  scanning: boolean
  scanResult: ScanResult | null
  setScanResult: React.Dispatch<React.SetStateAction<ScanResult | null>>
  deliveryHandoffModal: DeliveryHandoffPayload | null
  setDeliveryHandoffModal: React.Dispatch<React.SetStateAction<DeliveryHandoffPayload | null>>
  deliveryModalCountdown: number
  deliveryModalAutoCloseRef: React.MutableRefObject<ReturnType<typeof setInterval> | null>
}

export function useMachineBarcodeScan({
  machineCode,
  enabled,
  refreshData,
  onPrScanSuccess,
  onBeforePrScan,
  onPrScanFinished,
}: UseMachineBarcodeScanOptions): UseMachineBarcodeScanReturn {
  const scanInputRef = useRef<HTMLInputElement>(null)
  const scanBufferRef = useRef('')
  const [scanBuffer, setScanBuffer] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanResult, setScanResult] = useState<ScanResult | null>(null)
  const [deliveryHandoffModal, setDeliveryHandoffModal] = useState<DeliveryHandoffPayload | null>(null)
  const scanDismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scanInFlightRef = useRef(false)
  const [deliveryModalCountdown, setDeliveryModalCountdown] = useState(5)
  const deliveryModalAutoCloseRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Auto-close deliveryHandoffModal after 5 seconds
  useEffect(() => {
    if (!deliveryHandoffModal) {
      if (deliveryModalAutoCloseRef.current) {
        clearInterval(deliveryModalAutoCloseRef.current)
        deliveryModalAutoCloseRef.current = null
      }
      setDeliveryModalCountdown(5)
      return
    }

    setDeliveryModalCountdown(5)
    let remaining = 5
    deliveryModalAutoCloseRef.current = setInterval(() => {
      remaining -= 1
      setDeliveryModalCountdown(remaining)
      if (remaining <= 0) {
        clearInterval(deliveryModalAutoCloseRef.current!)
        deliveryModalAutoCloseRef.current = null
        setDeliveryHandoffModal(null)
        setTimeout(() => scanInputRef.current?.focus(), 50)
      }
    }, 1000)

    return () => {
      if (deliveryModalAutoCloseRef.current) {
        clearInterval(deliveryModalAutoCloseRef.current)
        deliveryModalAutoCloseRef.current = null
      }
    }
  }, [deliveryHandoffModal])

  const processScan = useCallback(
    async (token: string) => {
      const t = token.trim().toUpperCase()

      const dhToken = parseDeliveryHandoffToken(t)
      if (dhToken) {
        if (scanInFlightRef.current) return
        scanInFlightRef.current = true
        setScanning(true)
        setScanResult(null)
        let dhOk = false
        try {
          const { status, json: data } = await fetchPublicScanPost(
            `/public/work-orders/delivery-handoff/${encodeURIComponent(dhToken)}`
          )
          const typed = data as { success?: boolean; message?: string } | null
          if (!typed) {
            setScanResult({
              success: false,
              scanType: 'delivery',
              message:
                status >= 500
                  ? `خطأ من الخادم (HTTP ${status}). أعد المحاولة أو راجع السجلات.`
                  : `رد غير متوقع من الخادم (HTTP ${status}).`,
            })
          } else if (typed.success) {
            dhOk = true
            setScanResult({
              success: true,
              scanType: 'delivery',
              message: typed.message ?? 'تم التسليم',
              item_id: 0,
              item_name: '',
              item_status: 'delivered',
              invoice_number: null,
              machine_slot_label: null,
            })
          } else {
            setScanResult({
              success: false,
              scanType: 'delivery',
              message: typed.message ?? 'فشل المسح',
            })
          }
        } catch (e) {
          setScanResult({
            success: false,
            scanType: 'delivery',
            message: e instanceof Error ? e.message : 'خطأ في الاتصال بالخادم',
          })
        } finally {
          scanInFlightRef.current = false
          setScanning(false)
        }
        if (dhOk) {
          try {
            await refreshData()
            await new Promise((r) => setTimeout(r, 120))
            await refreshData()
          } catch {
            /* optional */
          }
        }
        if (scanDismissTimer.current) clearTimeout(scanDismissTimer.current)
        scanDismissTimer.current = setTimeout(() => setScanResult(null), 8000)
        return
      }

      if (!isWorkOrderItemBarcodeToken(t)) return

      if (scanInFlightRef.current) return
      scanInFlightRef.current = true
      setScanning(true)
      setScanResult(null)
      setDeliveryHandoffModal(null)

      const isStart = workOrderItemBarcodeIsStart(t)
      if (isStart) {
        onBeforePrScan?.(t)
      }
      scanInputRef.current?.focus()
      const q = `?machine_code=${encodeURIComponent(machineCode)}`
      const endpoint = isStart
        ? `/public/items/scan-start/${encodeURIComponent(t)}${q}`
        : `/public/items/scan-done/${encodeURIComponent(t)}${q}`

      let resultForRefresh: ScanResult | null = null
      try {
        const { status, json: data } = await fetchPublicScanPost(endpoint)
        if (!data) {
          setScanResult({
            success: false,
            scanType: isStart ? 'start' : 'done',
            message:
              status >= 500
                ? `خطأ من الخادم (HTTP ${status}). أعد المحاولة.`
                : `رد غير متوقع من الخادم (HTTP ${status}). قد يكون المسار أو الخادم غير متاح.`,
          })
        } else {
          const result = scanResultFromApiJson(data, isStart ? 'start' : 'done')
          resultForRefresh = result
          setScanResult(result)

          if (result.success && !isStart && result.delivery_handoff) {
            setDeliveryHandoffModal(result.delivery_handoff)
          }
        }
      } catch (e) {
        setScanResult({
          success: false,
          scanType: isStart ? 'start' : 'done',
          message: e instanceof Error ? e.message : 'خطأ في الاتصال بالخادم',
        })
      } finally {
        scanInFlightRef.current = false
        setScanning(false)
      }

      try {
        await refreshData()
        await new Promise((r) => setTimeout(r, 120))
        await refreshData()
      } catch {
        /* keep scan result visible */
      }

      if (isStart) {
        try {
          if (resultForRefresh?.success === true) {
            const s = resultForRefresh as ScanSuccess
            if (onPrScanSuccess) {
              try {
                await onPrScanSuccess(s, { scanInputRef })
              } catch {
                /* opening sheet / toast is optional */
              }
            }
          }
        } finally {
          onPrScanFinished?.()
        }
      }

      if (scanDismissTimer.current) clearTimeout(scanDismissTimer.current)
      scanDismissTimer.current = setTimeout(() => setScanResult(null), 6000)
    },
    [machineCode, refreshData, onPrScanSuccess, onBeforePrScan, onPrScanFinished]
  )

  // Focus the scan input on mount and when window regains focus (tab switch, ALT+TAB, etc.)
  useEffect(() => {
    if (!enabled) return
    // Focus on first render so scanner can start working immediately
    scanInputRef.current?.focus()
    const onWindowFocus = () => {
      // Only refocus if no other meaningful element has focus
      const el = document.activeElement
      if (!el || el === document.body) {
        scanInputRef.current?.focus()
      }
    }
    window.addEventListener('focus', onWindowFocus)
    document.addEventListener('visibilitychange', onWindowFocus)
    return () => {
      window.removeEventListener('focus', onWindowFocus)
      document.removeEventListener('visibilitychange', onWindowFocus)
    }
  }, [enabled])

  // Global capture for wedge when focus is not on hidden input
  useEffect(() => {
    if (!enabled) return

    let buf = ''
    let lastAt = 0

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const el = document.activeElement
      if (el === scanInputRef.current) return
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
        return
      }
      if (el instanceof HTMLElement && el.isContentEditable) return

      const now = Date.now()
      if (now - lastAt > 450) buf = ''
      lastAt = now

      if (e.key === 'Enter') {
        const val = buf.trim()
        buf = ''
        if (val) {
          e.preventDefault()
          void processScan(val)
        }
        return
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buf += e.key
      }
    }

    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [enabled, processScan])

  const handleScanKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        const val = scanBufferRef.current.trim()
        scanBufferRef.current = ''
        setScanBuffer('')
        scanInputRef.current?.focus()
        if (val) void processScan(val)
      }
    },
    [processScan]
  )

  const handleScanChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value
    scanBufferRef.current = v
    setScanBuffer(v)
  }, [])

  return {
    scanInputRef,
    scanBuffer,
    setScanBuffer,
    handleScanChange,
    handleScanKeyDown,
    scanning,
    scanResult,
    setScanResult,
    deliveryHandoffModal,
    setDeliveryHandoffModal,
    deliveryModalCountdown,
    deliveryModalAutoCloseRef,
  }
}
