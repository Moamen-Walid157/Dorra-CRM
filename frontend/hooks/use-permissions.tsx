"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { authApi } from "@/lib/api"

interface PermissionContextType {
  permissions: string[]
  isAdmin: boolean
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: string[]) => boolean
  hasAllPermissions: (permissions: string[]) => boolean
  setPermissions: (permissions: string[]) => void
  refreshPermissions: () => Promise<void>
}

const PermissionContext = createContext<PermissionContextType | undefined>(undefined)

function getStoredRole(): string {
  if (typeof window === "undefined") return ""
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}")
    return (user?.role || "").toString().toLowerCase()
  } catch {
    return ""
  }
}

export function PermissionProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissionsState] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("userPermissions")
      if (stored) {
        try {
          return JSON.parse(stored)
        } catch {
          return []
        }
      }
    }
    return []
  })

  const [isAdmin, setIsAdmin] = useState<boolean>(() => getStoredRole() === "admin")

  const refreshPermissions = async () => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("auth_token")
      if (token) {
        try {
          const response = await authApi.getUser()
          if (response.success && response.data) {
            const newPermissions = response.data.permissions || []
            setPermissionsState(newPermissions)
            localStorage.setItem("userPermissions", JSON.stringify(newPermissions))
          }
        } catch (error) {
          console.error("Failed to fetch permissions:", error)
        }
      }
      setIsAdmin(getStoredRole() === "admin")
    }
  }

  useEffect(() => {
    // Fetch permissions on mount if user is logged in
    refreshPermissions()
  }, [])

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("userPermissions", JSON.stringify(permissions))
    }
  }, [permissions])

  const hasPermission = (permission: string): boolean => {
    return permissions.includes(permission)
  }

  const hasAnyPermission = (requiredPermissions: string[]): boolean => {
    return requiredPermissions.some((perm) => permissions.includes(perm))
  }

  const hasAllPermissions = (requiredPermissions: string[]): boolean => {
    return requiredPermissions.every((perm) => permissions.includes(perm))
  }

  const setPermissions = (newPermissions: string[]) => {
    setPermissionsState(newPermissions)
  }

  return (
    <PermissionContext.Provider
      value={{
        permissions,
        isAdmin,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        setPermissions,
        refreshPermissions,
      }}
    >
      {children}
    </PermissionContext.Provider>
  )
}

export function usePermissions() {
  const context = useContext(PermissionContext)
  if (context === undefined) {
    throw new Error("usePermissions must be used within a PermissionProvider")
  }
  return context
}

