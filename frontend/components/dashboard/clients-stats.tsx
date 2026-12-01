"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { UserCheck, FileCheck, DollarSign, TrendingUp, TrendingUp as TrendingUpIcon } from "lucide-react"
import { dashboardApi, type ClientsStatsData } from "@/lib/api"

interface StatBoxProps {
  title: string
  value: string | number
  icon: React.ReactNode
  change?: string
  trend?: "up" | "down" | "neutral"
  color?: "blue" | "green" | "purple" | "orange" | "red"
}

function StatBox({ title, value, icon, change, trend, color = "blue" }: StatBoxProps) {
  const colorClasses = {
    blue: "from-blue-500 to-blue-600",
    green: "from-green-500 to-green-600",
    purple: "from-purple-500 to-purple-600",
    orange: "from-orange-500 to-orange-600",
    red: "from-red-500 to-red-600",
  }

  const bgColorClasses = {
    blue: "bg-blue-50 border-blue-200",
    green: "bg-green-50 border-green-200",
    purple: "bg-purple-50 border-purple-200",
    orange: "bg-orange-50 border-orange-200",
    red: "bg-red-50 border-red-200",
  }

  return (
    <Card className={`${bgColorClasses[color]} border-2 hover:shadow-lg transition-all duration-300`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-600 mb-1">{title}</p>
            <p className="text-3xl font-bold text-slate-900 mb-2">{value}</p>
            {change && (
              <div className="flex items-center gap-1">
                <TrendingUpIcon
                  className={`h-4 w-4 ${
                    trend === "up"
                      ? "text-green-600"
                      : trend === "down"
                      ? "text-red-600"
                      : "text-slate-400"
                  }`}
                />
                <span
                  className={`text-sm font-medium ${
                    trend === "up"
                      ? "text-green-600"
                      : trend === "down"
                      ? "text-red-600"
                      : "text-slate-600"
                  }`}
                >
                  {change}
                </span>
              </div>
            )}
          </div>
          <div
            className={`p-4 rounded-xl bg-gradient-to-br ${colorClasses[color]} text-white shadow-lg`}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ClientsStats({ preloadedData }: { preloadedData?: ClientsStatsData }) {
  const [stats, setStats] = useState<
    Array<{
      title: string
      value: string | number
      icon: React.ReactNode
      change?: string
      trend: "up" | "down" | "neutral"
      color: "blue" | "green" | "purple" | "orange" | "red"
    }>
  >([
    { title: "إجمالي العملاء", value: "0", icon: <UserCheck className="h-6 w-6" />, change: "-", trend: "neutral", color: "blue" },
    { title: "العقود النشطة", value: "0", icon: <FileCheck className="h-6 w-6" />, change: "-", trend: "neutral", color: "green" },
    { title: "إجمالي الإيرادات", value: "0", icon: <DollarSign className="h-6 w-6" />, change: "-", trend: "neutral", color: "purple" },
    { title: "عملاء جدد", value: "0", icon: <TrendingUp className="h-6 w-6" />, change: "-", trend: "neutral", color: "orange" },
  ])
  const [loading, setLoading] = useState(!preloadedData)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (preloadedData) {
      const d = preloadedData
      setStats([
        { title: "إجمالي العملاء", value: d.total_clients, icon: <UserCheck className="h-6 w-6" />, change: d.total_clients_change, trend: "up", color: "blue" },
        { title: "العقود النشطة", value: d.active_contracts, icon: <FileCheck className="h-6 w-6" />, change: d.active_contracts_change, trend: "up", color: "green" },
        { title: "إجمالي الإيرادات", value: d.total_revenue, icon: <DollarSign className="h-6 w-6" />, change: d.total_revenue_change, trend: "up", color: "purple" },
        { title: "عملاء جدد", value: d.new_clients, icon: <TrendingUp className="h-6 w-6" />, change: d.new_clients_change, trend: "neutral", color: "orange" },
      ])
      return
    }
    let cancelled = false
    dashboardApi.getClientsStats().then((res) => {
      if (cancelled) return
      if (res.success && res.data) {
        const d = res.data
        setStats([
          { title: "إجمالي العملاء", value: d.total_clients, icon: <UserCheck className="h-6 w-6" />, change: d.total_clients_change, trend: "up", color: "blue" },
          { title: "العقود النشطة", value: d.active_contracts, icon: <FileCheck className="h-6 w-6" />, change: d.active_contracts_change, trend: "up", color: "green" },
          { title: "إجمالي الإيرادات", value: d.total_revenue, icon: <DollarSign className="h-6 w-6" />, change: d.total_revenue_change, trend: "up", color: "purple" },
          { title: "عملاء جدد", value: d.new_clients, icon: <TrendingUp className="h-6 w-6" />, change: d.new_clients_change, trend: "neutral", color: "orange" },
        ])
        setError(null)
      } else {
        setError(res.message ?? "فشل تحميل البيانات")
      }
      setLoading(false)
    }).catch(() => {
      if (!cancelled) {
        setError("فشل تحميل البيانات")
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [preloadedData])

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="border-2 animate-pulse">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="h-4 bg-slate-200 rounded w-24 mb-2" />
                  <div className="h-8 bg-slate-200 rounded w-16 mb-2" />
                  <div className="h-4 bg-slate-200 rounded w-20" />
                </div>
                <div className="w-14 h-14 bg-slate-200 rounded-xl" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
        {error}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {stats.map((stat, index) => (
        <StatBox key={index} {...stat} />
      ))}
    </div>
  )
}


