"use client"

import { useState, useEffect } from "react"

interface PageAuthState {
  isAdmin: boolean
  permissions: string[]
  hasPermission: (perm: string) => boolean
  ready: boolean
}

export function usePageAuth(): PageAuthState {
  const [isAdmin, setIsAdmin] = useState(false)
  const [permissions, setPermissions] = useState<string[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}")
      setIsAdmin((user?.role || "").toString().toLowerCase() === "admin")
    } catch {
      setIsAdmin(false)
    }
    try {
      const stored = localStorage.getItem("userPermissions")
      const perms = stored ? JSON.parse(stored) : []
      setPermissions(Array.isArray(perms) ? perms : [])
    } catch {
      setPermissions([])
    }
    setReady(true)
  }, [])

  const hasPermission = (perm: string) => permissions.includes(perm)

  return { isAdmin, permissions, hasPermission, ready }
}
