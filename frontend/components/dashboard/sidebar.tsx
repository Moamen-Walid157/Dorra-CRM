"use client"

import { cn } from "@/lib/utils"
import { ChevronLeft } from "lucide-react"

interface Subtab {
  id: string
  label: string
  count?: number
  nested?: NestedSubtab[]
}

interface NestedSubtab {
  id: string
  label: string
}

interface SidebarProps {
  title: string
  subtabs: Subtab[]
  activeSubtab: string
  activeNestedSubtab?: string
  onSubtabChange: (subtabId: string) => void
  onNestedSubtabChange?: (nestedSubtabId: string) => void
}

export function Sidebar({
  title,
  subtabs,
  activeSubtab,
  activeNestedSubtab,
  onSubtabChange,
  onNestedSubtabChange,
}: SidebarProps) {
  return (
    <div className="min-h-full w-[270px] border-l border-blue-200/50 bg-gradient-to-b from-blue-50/50 via-indigo-50/30 to-blue-50/50 px-4 py-5 shadow-[inset_0_0_24px_rgba(47,107,255,0.05)]">
      <div className="mb-4 flex items-center gap-2">
        <div className="h-3 w-3 rounded-full shadow-[0_0_0_6px_rgba(78,39,117,0.12)]" style={{ backgroundImage: "linear-gradient(135deg, #4e2775, #7d4db5)" }} />
        <h2 className="font-bold" style={{ color: "rgb(31, 79, 179)" }}>{title}</h2>
      </div>
      <div className="flex flex-col gap-2">
        {subtabs.map((subtab) => {
          const isActive = activeSubtab === subtab.id
          const hasNested = subtab.nested && subtab.nested.length > 0

          return (
            <div key={subtab.id}>
              <button
                onClick={() => onSubtabChange(subtab.id)}
                className={cn(
                  "relative flex w-full items-center justify-between rounded-lg border border-transparent px-4 py-3 text-right transition-all duration-300",
                  isActive
                    ? "text-white shadow-[0_4px_14px_rgba(78,39,117,0.28)]"
                    : "hover:bg-[#f0eaf8] hover:text-[#4e2775] hover:shadow-sm"
                )}
                style={isActive ? { backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" } : undefined}
              >
                <span className="flex-1 text-right">{subtab.label}</span>
                {subtab.count !== undefined && (
                  <span
                    className={cn(
                      "rounded-xl border px-2.5 py-1 text-xs font-semibold",
                      isActive
                        ? "border-white/20 bg-white/20 text-white"
                        : "border-primary/16 bg-primary/8"
                    )}
                    style={!isActive ? { color: "rgb(31, 79, 179)" } : {}}
                  >
                    {subtab.count}
                  </span>
                )}
                <ChevronLeft
                  className={cn(
                    "h-4 w-4 transition-transform",
                    isActive ? "translate-x-[-2px] opacity-90" : "opacity-60"
                  )}
                />
              </button>
              {hasNested && isActive && (
                <div className="mt-2 flex flex-col gap-1.5 border-t border-dashed border-blue-200/50 pl-2 pr-2 pt-3">
                  {subtab.nested!.map((nested) => {
                    const isNestedActive = activeNestedSubtab === nested.id
                    return (
                      <button
                        key={nested.id}
                        onClick={() =>
                          onNestedSubtabChange?.(nested.id)
                        }
                        className={cn(
                          "flex w-full items-center justify-end rounded-lg border border-transparent px-3 py-2 text-right text-sm transition-all duration-300",
                          isNestedActive
                            ? "text-white shadow-[0_2px_8px_rgba(78,39,117,0.22)]"
                            : "hover:bg-[#f0eaf8] hover:text-[#4e2775]"
                        )}
                        style={isNestedActive ? { backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" } : undefined}
                      >
                        <span className="mr-2 opacity-60">•</span>
                        {nested.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}


