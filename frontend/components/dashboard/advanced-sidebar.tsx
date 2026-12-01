"use client"

import { cn } from "@/lib/utils"
import { ChevronLeft } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface Subtab {
  id: string
  label: string
  count?: number
  nested?: NestedSubtab[]
  icon?: React.ReactNode
  separator?: boolean
  /** If set, clicking this item navigates to this URL instead of calling onSubtabChange */
  href?: string
}

interface NestedSubtab {
  id: string
  label: string
}

interface AdvancedSidebarProps {
  title: string
  subtabs: Subtab[]
  activeSubtab: string
  activeNestedSubtab?: string
  onSubtabChange: (subtabId: string) => void
  onNestedSubtabChange?: (nestedSubtabId: string) => void
}

export function AdvancedSidebar({
  title,
  subtabs,
  activeSubtab,
  activeNestedSubtab,
  onSubtabChange,
  onNestedSubtabChange,
}: AdvancedSidebarProps) {
  return (
    <aside className="hidden lg:flex h-[calc(100vh-4rem)] w-72 flex-col border-l border-[#e2d8f0] bg-white shadow-[inset_-1px_0_0_#e2d8f0]">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-[#e2d8f0] px-5 py-4 bg-white">
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl shadow-[0_4px_14px_rgba(78,39,117,0.25)]"
          style={{ backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" }}
        >
          <div className="h-2.5 w-2.5 rounded-full bg-white/90" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-[#1e1a2e]">{title}</h2>
          <p className="text-xs text-[#7a6a8a]">لوحة التحكم</p>
        </div>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <nav className="space-y-0.5">
          {subtabs.map((subtab) => {
            if (subtab.separator) {
              return (
                <div key={`separator-${subtab.id}`} className="my-3 border-t border-[#e2d8f0]" />
              )
            }

            const isActive = activeSubtab === subtab.id

            return (
              <div key={subtab.id}>
                <button
                  onClick={() => {
                    if (subtab.href) {
                      window.open(subtab.href, '_blank')
                    } else {
                      onSubtabChange(subtab.id)
                    }
                  }}
                  className={cn(
                    "group relative flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-right transition-all duration-200 ease",
                    isActive
                      ? "text-white shadow-[0_4px_20px_rgba(78,39,117,0.3)]"
                      : "text-[#1e1a2e] hover:bg-[#f0eaf8] hover:text-[#4e2775]"
                  )}
                  style={
                    isActive
                      ? { backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" }
                      : undefined
                  }
                >
                  {/* Active left accent (RTL = right) */}
                  {isActive && (
                    <div className="absolute right-0 top-[20%] h-[60%] w-1 rounded-l-full bg-[#24b094]" />
                  )}

                  <div className="flex items-center gap-3">
                    {subtab.icon && (
                      <span className={cn(
                        "transition-colors duration-200",
                        isActive ? "text-white/90" : "text-[#7a6a8a] group-hover:text-[#4e2775]"
                      )}>
                        {subtab.icon}
                      </span>
                    )}
                    <span className="text-sm font-medium">{subtab.label}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {subtab.count !== undefined && (
                      <span className={cn(
                        "inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-[#e2d8f0] text-[#4e2775]"
                      )}>
                        {subtab.count}
                      </span>
                    )}
                    <ChevronLeft
                      className={cn(
                        "h-3.5 w-3.5 transition-all duration-200",
                        isActive
                          ? "text-white/70 rotate-180"
                          : "text-[#7a6a8a] opacity-0 group-hover:opacity-100"
                      )}
                    />
                  </div>
                </button>
              </div>
            )
          })}
        </nav>
      </div>

      {/* Footer */}
      <div className="border-t border-[#e2d8f0] p-4">
        <div
          className="rounded-xl p-3 border border-[#e2d8f0]"
          style={{ backgroundImage: "linear-gradient(135deg, #f0eaf8 0%, #e8e0f4 100%)" }}
        >
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-[#24b094]" />
            <p className="text-xs font-semibold text-[#4e2775]">الإصدار 2.0</p>
          </div>
          <p className="text-xs text-[#7a6a8a] mt-0.5 mr-4">آخر تحديث: اليوم</p>
        </div>
      </div>
    </aside>
  )
}
