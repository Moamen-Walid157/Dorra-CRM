"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart"
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"

const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4']

const salesConfig = {
  مبيعات: {
    label: "المبيعات",
    color: "#3b82f6",
  },
  إيرادات: {
    label: "الإيرادات",
    color: "#10b981",
  },
}

const revenueConfig = {
  قيمة: {
    label: "الإيرادات",
    color: "#8b5cf6",
  },
}

const expensesConfig = {
  مصروفات: {
    label: "المصروفات",
    color: "#ef4444",
  },
  ربح: {
    label: "الربح",
    color: "#10b981",
  },
}

const ordersConfig = {
  طلبات: {
    label: "الطلبات",
    color: "#3b82f6",
  },
}

const employeesConfig = {
  المبيعات: {
    label: "المبيعات",
    color: "#3b82f6",
  },
  التسويق: {
    label: "التسويق",
    color: "#10b981",
  },
  المحاسبة: {
    label: "المحاسبة",
    color: "#8b5cf6",
  },
  الإنتاج: {
    label: "الإنتاج",
    color: "#f59e0b",
  },
  الصيانة: {
    label: "الصيانة",
    color: "#ef4444",
  },
}

const machinesConfig = {
  نشطة: {
    label: "نشطة",
    color: "#10b981",
  },
  "قيد الصيانة": {
    label: "قيد الصيانة",
    color: "#f59e0b",
  },
  معطلة: {
    label: "معطلة",
    color: "#ef4444",
  },
}

export function SalesChart() {
  const data = [
    { name: 'يناير', مبيعات: 2400000, إيرادات: 3200000 },
    { name: 'فبراير', مبيعات: 2800000, إيرادات: 3500000 },
    { name: 'مارس', مبيعات: 3200000, إيرادات: 3800000 },
    { name: 'أبريل', مبيعات: 2900000, إيرادات: 3600000 },
    { name: 'مايو', مبيعات: 3500000, إيرادات: 4200000 },
    { name: 'يونيو', مبيعات: 3800000, إيرادات: 4500000 },
  ]

  return (
    <Card className="border-2 border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900">المبيعات والإيرادات</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={salesConfig} className="h-[300px]">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="مبيعات" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            <Bar dataKey="إيرادات" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function RevenueTrendChart() {
  const data = [
    { name: 'يناير', قيمة: 3200000 },
    { name: 'فبراير', قيمة: 3500000 },
    { name: 'مارس', قيمة: 3800000 },
    { name: 'أبريل', قيمة: 3600000 },
    { name: 'مايو', قيمة: 4200000 },
    { name: 'يونيو', قيمة: 4500000 },
  ]

  return (
    <Card className="border-2 border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900">اتجاه الإيرادات</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={revenueConfig} className="h-[300px]">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line 
              type="monotone" 
              dataKey="قيمة" 
              stroke="#8b5cf6" 
              strokeWidth={3}
              dot={{ fill: "#8b5cf6", r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function EmployeesDistributionChart() {
  const data = [
    { name: 'المبيعات', value: 45, fill: '#3b82f6' },
    { name: 'التسويق', value: 28, fill: '#10b981' },
    { name: 'المحاسبة', value: 32, fill: '#8b5cf6' },
    { name: 'الإنتاج', value: 38, fill: '#f59e0b' },
    { name: 'الصيانة', value: 15, fill: '#ef4444' },
  ]

  return (
    <Card className="border-2 border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900">توزيع الموظفين حسب الأقسام</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={employeesConfig} className="h-[300px]">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function MachinesStatusChart() {
  const data = [
    { name: 'نشطة', value: 21, fill: '#10b981' },
    { name: 'قيد الصيانة', value: 2, fill: '#f59e0b' },
    { name: 'معطلة', value: 1, fill: '#ef4444' },
  ]

  return (
    <Card className="border-2 border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900">حالة الماكينات</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={machinesConfig} className="h-[300px]">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, value }) => `${name}: ${value}`}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function ExpensesChart() {
  const data = [
    { name: 'يناير', مصروفات: 1800000, ربح: 1400000 },
    { name: 'فبراير', مصروفات: 1900000, ربح: 1600000 },
    { name: 'مارس', مصروفات: 2000000, ربح: 1800000 },
    { name: 'أبريل', مصروفات: 1850000, ربح: 1750000 },
    { name: 'مايو', مصروفات: 2100000, ربح: 2100000 },
    { name: 'يونيو', مصروفات: 2200000, ربح: 2300000 },
  ]

  return (
    <Card className="border-2 border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900">المصروفات والربح</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={expensesConfig} className="h-[300px]">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="مصروفات" fill="#ef4444" radius={[4, 4, 0, 0]} />
            <Bar dataKey="ربح" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function OrdersTrendChart() {
  const data = [
    { name: 'يناير', طلبات: 1050 },
    { name: 'فبراير', طلبات: 1120 },
    { name: 'مارس', طلبات: 1180 },
    { name: 'أبريل', طلبات: 1150 },
    { name: 'مايو', طلبات: 1230 },
    { name: 'يونيو', طلبات: 1247 },
  ]

  return (
    <Card className="border-2 border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900">اتجاه الطلبات</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={ordersConfig} className="h-[300px]">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line 
              type="monotone" 
              dataKey="طلبات" 
              stroke="#3b82f6" 
              strokeWidth={3}
              dot={{ fill: "#3b82f6", r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
