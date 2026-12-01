"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Users, UserCheck, UserPlus, Clock, TrendingUp } from "lucide-react"
import { employeeStatsApi } from "@/lib/api"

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

export function EmployeeStats() {
  const [stats, setStats] = useState([
    {
      title: "إجمالي الموظفين",
      value: "0",
      icon: <Users className="h-6 w-6" />,
      change: "+0 هذا الشهر",
      trend: "up" as const,
      color: "blue" as const,
    },
    {
      title: "الموظفين النشطين",
      value: "0",
      icon: <UserCheck className="h-6 w-6" />,
      change: "+0 هذا الشهر",
      trend: "up" as const,
      color: "green" as const,
    },
    {
      title: "موظفين جدد",
      value: "0",
      icon: <UserPlus className="h-6 w-6" />,
      change: "هذا الشهر",
      trend: "neutral" as const,
      color: "purple" as const,
    },
    {
      title: "الحضور اليوم",
      value: "0",
      icon: <Clock className="h-6 w-6" />,
      change: "0%",
      trend: "up" as const,
      color: "orange" as const,
    },
  ])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await employeeStatsApi.getStats()
        if (response.success && response.data) {
          const data = response.data
          setStats([
            {
              title: "إجمالي الموظفين",
              value: data.total_employees.toString(),
              icon: <Users className="h-6 w-6" />,
              change: data.total_employees_change,
              trend: "up" as const,
              color: "blue" as const,
            },
            {
              title: "الموظفين النشطين",
              value: data.active_employees.toString(),
              icon: <UserCheck className="h-6 w-6" />,
              change: data.active_employees_change,
              trend: "up" as const,
              color: "green" as const,
            },
            {
              title: "موظفين جدد",
              value: data.new_employees.toString(),
              icon: <UserPlus className="h-6 w-6" />,
              change: data.new_employees_change,
              trend: "neutral" as const,
              color: "purple" as const,
            },
            {
              title: "الحضور اليوم",
              value: data.attendance_today.toString(),
              icon: <Clock className="h-6 w-6" />,
              change: data.attendance_percentage,
              trend: "up" as const,
              color: "orange" as const,
            },
          ])
        }
      } catch {
        // Error state handled by loading=false and unchanged stats
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [])

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {[...Array(4)].map((_, index) => (
          <Card key={index} className="border-2 animate-pulse">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="h-4 bg-slate-200 rounded w-24 mb-2"></div>
                  <div className="h-8 bg-slate-200 rounded w-16 mb-2"></div>
                  <div className="h-4 bg-slate-200 rounded w-20"></div>
                </div>
                <div className="w-14 h-14 bg-slate-200 rounded-xl"></div>
              </div>
            </CardContent>
          </Card>
        ))}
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

