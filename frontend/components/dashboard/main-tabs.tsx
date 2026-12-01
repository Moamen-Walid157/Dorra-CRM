"use client"

import { cn } from "@/lib/utils"

interface MainTab {
  id: string
  label: string
}

interface MainTabsProps {
  tabs: MainTab[]
  activeTab: string
  onTabChange: (tabId: string) => void
}

export function MainTabs({ tabs, activeTab, onTabChange }: MainTabsProps) {
  return (
    <div className="flex border-b-2 border-blue-100 bg-transparent px-5">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "relative px-6 py-4 text-base font-bold transition-all duration-250",
            "border-b-3 border-transparent",
            activeTab === tab.id
              ? "border-b-primary bg-white text-primary-strong"
              : "text-gray-600 hover:bg-primary/6 hover:text-primary"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}


