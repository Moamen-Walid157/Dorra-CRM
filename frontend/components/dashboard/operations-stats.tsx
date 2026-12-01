"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { ClipboardList, CheckCircle2, Clock, AlertCircle, TrendingUp } from "lucide-react"
import { dashboardApi, type OperationsStatsData } from "@/lib/api"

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
                <TrendingUp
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

export function OperationsStats({ preloadedData }: { preloadedData?: OperationsStatsData }) {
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
    { title: "إجمالي المهام", value: "0", icon: <ClipboardList className="h-6 w-6" />, change: "-", trend: "neutral", color: "blue" },
    { title: "المهام المكتملة", value: "0", icon: <CheckCircle2 className="h-6 w-6" />, change: "-", trend: "neutral", color: "green" },
    { title: "قيد التنفيذ", value: "0", icon: <Clock className="h-6 w-6" />, change: "-", trend: "neutral", color: "orange" },
    { title: "المهام المتأخرة", value: "0", icon: <AlertCircle className="h-6 w-6" />, change: "-", trend: "neutral", color: "red" },
  ])
  const [loading, setLoading] = useState(!preloadedData)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (preloadedData) {
      const d = preloadedData
      setStats([
        { title: "إجمالي المهام", value: d.total_tasks, icon: <ClipboardList className="h-6 w-6" />, change: d.total_tasks_change, trend: "up", color: "blue" },
        { title: "المهام المكتملة", value: d.completed_tasks, icon: <CheckCircle2 className="h-6 w-6" />, change: d.completed_tasks_change, trend: "up", color: "green" },
        { title: "قيد التنفيذ", value: d.in_progress, icon: <Clock className="h-6 w-6" />, change: d.in_progress_percentage, trend: "neutral", color: "orange" },
        { title: "المهام المتأخرة", value: d.overdue, icon: <AlertCircle className="h-6 w-6" />, change: d.overdue_change, trend: "down", color: "red" },
      ])
      return
    }
    let cancelled = false
    dashboardApi.getOperationsStats().then((res) => {
      if (cancelled) return
      if (res.success && res.data) {
        const d = res.data
        setStats([
          { title: "إجمالي المهام", value: d.total_tasks, icon: <ClipboardList className="h-6 w-6" />, change: d.total_tasks_change, trend: "up", color: "blue" },
          { title: "المهام المكتملة", value: d.completed_tasks, icon: <CheckCircle2 className="h-6 w-6" />, change: d.completed_tasks_change, trend: "up", color: "green" },
          { title: "قيد التنفيذ", value: d.in_progress, icon: <Clock className="h-6 w-6" />, change: d.in_progress_percentage, trend: "neutral", color: "orange" },
          { title: "المهام المتأخرة", value: d.overdue, icon: <AlertCircle className="h-6 w-6" />, change: d.overdue_change, trend: "down", color: "red" },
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


