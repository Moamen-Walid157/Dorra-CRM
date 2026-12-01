"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { TrendingUp, FileText, BarChart3, Download, Eye } from "lucide-react"
import { dashboardApi, type ReportsStatsData } from "@/lib/api"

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

export function ReportsStats({ preloadedData }: { preloadedData?: ReportsStatsData }) {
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
    { title: "إجمالي التقارير", value: "0", icon: <FileText className="h-6 w-6" />, change: "-", trend: "neutral", color: "blue" },
    { title: "التقارير المولدة", value: "0", icon: <BarChart3 className="h-6 w-6" />, change: "-", trend: "neutral", color: "green" },
    { title: "التقارير المصدّرة", value: "0", icon: <Download className="h-6 w-6" />, change: "-", trend: "neutral", color: "purple" },
    { title: "المشاهدات", value: "0", icon: <Eye className="h-6 w-6" />, change: "-", trend: "neutral", color: "orange" },
  ])
  const [loading, setLoading] = useState(!preloadedData)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (preloadedData) {
      const d = preloadedData
      setStats([
        { title: "إجمالي التقارير", value: d.total_reports.toLocaleString(), icon: <FileText className="h-6 w-6" />, change: d.total_reports_change, trend: "up", color: "blue" },
        { title: "التقارير المولدة", value: d.generated.toLocaleString(), icon: <BarChart3 className="h-6 w-6" />, change: d.generated_change, trend: "up", color: "green" },
        { title: "التقارير المصدّرة", value: d.exported.toLocaleString(), icon: <Download className="h-6 w-6" />, change: d.exported_change, trend: "up", color: "purple" },
        { title: "المشاهدات", value: d.views.toLocaleString(), icon: <Eye className="h-6 w-6" />, change: d.views_change, trend: "up", color: "orange" },
      ])
      return
    }
    let cancelled = false
    dashboardApi.getReportsStats().then((res) => {
      if (cancelled) return
      if (res.success && res.data) {
        const d = res.data
        setStats([
          { title: "إجمالي التقارير", value: d.total_reports.toLocaleString(), icon: <FileText className="h-6 w-6" />, change: d.total_reports_change, trend: "up", color: "blue" },
          { title: "التقارير المولدة", value: d.generated.toLocaleString(), icon: <BarChart3 className="h-6 w-6" />, change: d.generated_change, trend: "up", color: "green" },
          { title: "التقارير المصدّرة", value: d.exported.toLocaleString(), icon: <Download className="h-6 w-6" />, change: d.exported_change, trend: "up", color: "purple" },
          { title: "المشاهدات", value: d.views.toLocaleString(), icon: <Eye className="h-6 w-6" />, change: d.views_change, trend: "up", color: "orange" },
        ])
        setError(null)
      } else {
        setError(res.message ?? "فشل تحميل البيانات")
      }
      setLoading(false)
    }).catch(() => {
      if (!cancelled) { setError("فشل تحميل البيانات"); setLoading(false) }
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
    return <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">{error}</div>
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {stats.map((stat, index) => (
        <StatBox key={index} {...stat} />
      ))}
    </div>
  )
}

