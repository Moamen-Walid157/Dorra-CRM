"use client"

import { cn } from "@/lib/utils"
import { Users, Briefcase, UserCheck, Receipt, Wallet, Building2, Monitor, ClipboardList } from "lucide-react"

interface MainTab {
  id: string
  label: string
  icon?: React.ReactNode
  badge?: number
}

interface AdvancedMainTabsProps {
  tabs: MainTab[]
  activeTab: string
  onTabChange: (tabId: string) => void
}

const iconMap: Record<string, React.ReactNode> = {
  employees: <Users className="h-4 w-4" />,
  operations: <Briefcase className="h-4 w-4" />,
  clients: <UserCheck className="h-4 w-4" />,
  tax: <Receipt className="h-4 w-4" />,
  finance: <Wallet className="h-4 w-4" />,
  "company-info": <Building2 className="h-4 w-4" />,
  "machine-screens": <Monitor className="h-4 w-4" />,
  "pending-work-orders": <ClipboardList className="h-4 w-4" />,
}

export function AdvancedMainTabs({
  tabs,
  activeTab,
  onTabChange,
}: AdvancedMainTabsProps) {
  return (
    <div className="border-b border-[#e2d8f0] bg-white shadow-[0_1px_0_#e2d8f0] overflow-x-auto">
      <div className="flex gap-0.5 px-4 sm:px-6 min-w-max">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          const icon = iconMap[tab.id] || tab.icon
          const badge = typeof tab.badge === "number" && tab.badge > 0 ? tab.badge : null

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "group relative flex items-center gap-2 px-4 py-3.5 text-sm font-semibold transition-all duration-200 whitespace-nowrap",
                isActive
                  ? "text-[#4e2775]"
                  : "text-[#7a6a8a] hover:text-[#4e2775]"
              )}
            >
              <span className={cn(
                "transition-colors duration-200",
                isActive ? "text-[#4e2775]" : "text-[#7a6a8a] group-hover:text-[#4e2775]"
              )}>
                {icon}
              </span>
              <span className="hidden sm:inline">{tab.label}</span>
              {badge != null && (
                <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {badge > 99 ? "99+" : badge}
                </span>
              )}

              {/* Active indicator */}
              {isActive && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full"
                  style={{ backgroundImage: "linear-gradient(to left, #4e2775, #7d4db5)" }}
                />
              )}
              {/* Hover indicator */}
              {!isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-[#e2d8f0] opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
