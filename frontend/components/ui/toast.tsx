"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { X, CheckCircle2, AlertCircle, Info } from "lucide-react"

export type ToastType = "success" | "warning" | "error" | "info"

interface Toast {
  id: string
  message: string
  type: ToastType
}

interface ToastProps {
  toast: Toast
  onClose: (id: string) => void
}

function Toast({ toast, onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(toast.id)
    }, 4000)

    return () => clearTimeout(timer)
  }, [toast.id, onClose])

  const icons = {
    success: CheckCircle2,
    warning: AlertCircle,
    error: AlertCircle,
    info: Info,
  }

  const colors = {
    success: "border-green-500 bg-green-50 text-green-800",
    warning: "border-yellow-500 bg-yellow-50 text-yellow-800",
    error: "border-red-500 bg-red-50 text-red-800",
    info: "border-slate-500 bg-slate-50 text-slate-800",
  }

  const Icon = icons[toast.type]

  return (
    <div
      className={cn(
        "min-w-[220px] animate-slide-in rounded-lg border-r-4 bg-white p-4 shadow-lg",
        colors[toast.type]
      )}
    >
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 shrink-0" />
        <p className="flex-1 text-sm font-medium">{toast.message}</p>
        <button
          onClick={() => onClose(toast.id)}
          className="shrink-0 opacity-60 transition-opacity hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    const showToast = (message: string, type: ToastType = "success") => {
      const id = Math.random().toString(36).substring(7)
      setToasts((prev) => [...prev, { id, message, type }])
    }

    // Make it available globally
    ;(window as any).showToast = showToast
  }, [])

  const handleClose = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }

  return (
    <div className="fixed left-5 top-5 z-[9999] flex flex-col gap-2.5">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onClose={handleClose} />
      ))}
    </div>
  )
}

