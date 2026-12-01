"use client"

import { cn } from "@/lib/utils"

interface NestedTab {
  id: string
  label: string
}

interface PageNestedTabsProps {
  tabs: NestedTab[]
  activeTab: string
  onTabChange: (tabId: string) => void
  visible: boolean
}

export function PageNestedTabs({
  tabs,
  activeTab,
  onTabChange,
  visible,
}: PageNestedTabsProps) {
  if (!visible) return null

  return (
    <div className="mb-4 border-b border-dashed border-blue-200/50 pb-3">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "rounded-xl border px-4 py-2 text-sm font-semibold transition-all duration-200",
              activeTab === tab.id
                ? "border-transparent text-white shadow-[0_4px_14px_rgba(78,39,117,0.28)]"
                : "border-[#e2d8f0] bg-[#f8f5ff] text-[#4e2775] hover:border-[#4e2775] hover:bg-[#f0eaf8]"
            )}
            style={activeTab === tab.id ? { backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" } : undefined}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  )
}


