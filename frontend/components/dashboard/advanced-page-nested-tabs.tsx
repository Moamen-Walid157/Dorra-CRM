"use client"

import { cn } from "@/lib/utils"

interface NestedTab {
  id: string
  label: string
  disabled?: boolean
}

interface AdvancedPageNestedTabsProps {
  tabs: NestedTab[]
  activeTab: string
  onTabChange: (tabId: string) => void
  visible: boolean
}

export function AdvancedPageNestedTabs({
  tabs,
  activeTab,
  onTabChange,
  visible,
}: AdvancedPageNestedTabsProps) {
  if (!visible) return null

  return (
    <div className="mb-6 animate-fade-in rounded-2xl border border-[#e2d8f0] bg-white p-3 shadow-[0_2px_12px_rgba(78,39,117,0.06)]">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id && !tab.disabled
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tab.disabled}
              onClick={() => !tab.disabled && onTabChange(tab.id)}
              className={cn(
                "relative rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200",
                tab.disabled && "cursor-not-allowed opacity-40",
                isActive
                  ? "text-white shadow-[0_4px_14px_rgba(78,39,117,0.28)]"
                  : !tab.disabled
                    ? "border border-[#e2d8f0] bg-[#f8f5ff] text-[#4e2775] hover:border-[#4e2775] hover:bg-[#f0eaf8] hover:shadow-[0_2px_8px_rgba(78,39,117,0.1)]"
                    : "border border-[#e2d8f0] bg-[#f8f5ff] text-[#7a6a8a]"
              )}
              style={isActive ? { backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" } : undefined}
            >
              {tab.label}
              {/* Teal accent dot for active */}
              {isActive && (
                <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-[#24b094] border-2 border-white shadow-sm" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
