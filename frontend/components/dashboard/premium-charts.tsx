"use client"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { SectionLoader } from "@/components/ui/section-loader"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart"
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  AreaChart,
  Area,
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  ResponsiveContainer,
  ComposedChart
} from "recharts"
import { TrendingUp, DollarSign, Users, ShoppingCart, Activity, HeartPulse } from "lucide-react"

const salesConfig = {
  مبيعات: {
    label: "المبيعات",
    color: "#3b82f6",
  },
  إيرادات: {
    label: "الإيرادات",
    color: "#10b981",
  },
} as const

const revenueConfig = {
  قيمة: {
    label: "الإيرادات",
    color: "#8b5cf6",
  },
} as const

const expensesConfig = {
  مصروفات: {
    label: "المصروفات",
    color: "#ef4444",
  },
  ربح: {
    label: "الربح",
    color: "#10b981",
  },
} as const

const ordersConfig = {
  طلبات: {
    label: "الطلبات",
    color: "#3b82f6",
  },
} as const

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
} as const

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
} as const

export type SalesRevenueChartPoint = { name: string; مبيعات: number; إيرادات: number }
export type RevenueTrendChartPoint = { name: string; قيمة: number }
export type ExpensesProfitChartPoint = { name: string; مصروفات: number; ربح: number }
export type OrdersTrendChartPoint = { name: string; طلبات: number }
export type DistributionChartItem = { name: string; value: number; percentage?: number; fill: string }

function ChartSkeleton() {
  return (
    <div className="h-[350px] w-full rounded-xl bg-gradient-to-br from-slate-50 to-slate-100/80 flex items-center justify-center border border-slate-100">
      <SectionLoader label="جاري تحميل الرسم" />
    </div>
  )
}

export function PremiumSalesRevenueChart({
  data: dataProp,
  loading,
  error,
}: {
  data?: SalesRevenueChartPoint[]
  loading?: boolean
  error?: string | null
} = {}) {
  const data = dataProp ?? []

  return (
    <Card className="border border-slate-200 shadow-lg bg-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">المبيعات والإيرادات</CardTitle>
            <CardDescription className="text-slate-600 mt-1">مقارنة شهري للمبيعات والإيرادات</CardDescription>
          </div>
          <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 mb-4">{error}</div>
        )}
        {loading ? (
          <ChartSkeleton />
        ) : (
        <ChartContainer config={salesConfig} className="h-[350px]">
          <ComposedChart data={data.length ? data : [{ name: '-', مبيعات: 0, إيرادات: 0 }]}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis 
              dataKey="name" 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`}
            />
            <ChartTooltip 
              content={<ChartTooltipContent />}
              cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Area 
              type="monotone" 
              dataKey="إيرادات" 
              fill="#10b981" 
              fillOpacity={0.2}
              stroke="#10b981"
              strokeWidth={2}
            />
            <Bar 
              dataKey="مبيعات" 
              fill="#3b82f6" 
              radius={[8, 8, 0, 0]}
              barSize={40}
            />
          </ComposedChart>
        </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

export function PremiumRevenueTrendChart({
  data: dataProp,
  loading,
  error,
}: {
  data?: RevenueTrendChartPoint[]
  loading?: boolean
  error?: string | null
} = {}) {
  const data = dataProp ?? []

  return (
    <Card className="border border-slate-200 shadow-lg bg-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">اتجاه الإيرادات</CardTitle>
            <CardDescription className="text-slate-600 mt-1">نمو الإيرادات على مدى 6 أشهر</CardDescription>
          </div>
          <div className="p-3 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 text-white shadow-lg">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 mb-4">{error}</div>
        )}
        {loading ? (
          <ChartSkeleton />
        ) : (
        <ChartContainer config={revenueConfig} className="h-[350px]">
          <AreaChart data={data.length ? data : [{ name: '-', قيمة: 0 }]}>
            <defs>
              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis 
              dataKey="name" 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`}
            />
            <ChartTooltip 
              content={<ChartTooltipContent />}
              cursor={{ stroke: '#8b5cf6', strokeWidth: 2 }}
            />
            <Area 
              type="monotone" 
              dataKey="قيمة" 
              stroke="#8b5cf6" 
              strokeWidth={3}
              fill="url(#colorRevenue)"
              dot={{ fill: "#8b5cf6", r: 5, strokeWidth: 2, stroke: "#fff" }}
              activeDot={{ r: 7, stroke: "#8b5cf6", strokeWidth: 2, fill: "#fff" }}
            />
          </AreaChart>
        </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

export function PremiumExpensesProfitChart({
  data: dataProp,
  loading,
  error,
}: {
  data?: ExpensesProfitChartPoint[]
  loading?: boolean
  error?: string | null
} = {}) {
  const data = dataProp ?? []

  return (
    <Card className="border border-slate-200 shadow-lg bg-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">المصروفات والربح</CardTitle>
            <CardDescription className="text-slate-600 mt-1">تحليل الربحية الشهرية</CardDescription>
          </div>
          <div className="p-3 rounded-xl bg-gradient-to-br from-green-500 to-green-600 text-white shadow-lg">
            <Activity className="h-6 w-6" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 mb-4">{error}</div>
        )}
        {loading ? (
          <ChartSkeleton />
        ) : (
        <ChartContainer config={expensesConfig} className="h-[350px]">
          <ComposedChart data={data.length ? data : [{ name: '-', مصروفات: 0, ربح: 0 }]}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis 
              dataKey="name" 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`}
            />
            <ChartTooltip 
              content={<ChartTooltipContent />}
              cursor={{ fill: 'rgba(239, 68, 68, 0.1)' }}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar 
              dataKey="مصروفات" 
              fill="#ef4444" 
              radius={[8, 8, 0, 0]}
              barSize={35}
            />
            <Bar 
              dataKey="ربح" 
              fill="#10b981" 
              radius={[8, 8, 0, 0]}
              barSize={35}
            />
          </ComposedChart>
        </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

export function PremiumOrdersTrendChart({
  data: dataProp,
  loading,
  error,
}: {
  data?: OrdersTrendChartPoint[]
  loading?: boolean
  error?: string | null
} = {}) {
  const data = dataProp ?? []

  return (
    <Card className="border border-slate-200 shadow-lg bg-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">اتجاه الطلبات</CardTitle>
            <CardDescription className="text-slate-600 mt-1">عدد الطلبات الشهرية</CardDescription>
          </div>
          <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg">
            <ShoppingCart className="h-6 w-6" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 mb-4">{error}</div>
        )}
        {loading ? (
          <ChartSkeleton />
        ) : (
        <ChartContainer config={ordersConfig} className="h-[350px]">
          <LineChart data={data.length ? data : [{ name: '-', طلبات: 0 }]}>
            <defs>
              <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis 
              dataKey="name" 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis 
              tick={{ fill: '#64748b', fontSize: 12 }}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <ChartTooltip 
              content={<ChartTooltipContent />}
              cursor={{ stroke: '#3b82f6', strokeWidth: 2 }}
            />
            <Area 
              type="monotone" 
              dataKey="طلبات" 
              stroke="#3b82f6" 
              strokeWidth={3}
              fill="url(#colorOrders)"
              dot={{ fill: "#3b82f6", r: 5, strokeWidth: 2, stroke: "#fff" }}
              activeDot={{ r: 7, stroke: "#3b82f6", strokeWidth: 2, fill: "#fff" }}
            />
          </LineChart>
        </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

export function PremiumEmployeesDistributionChart({
  data: dataProp,
  loading,
  error,
}: {
  data?: DistributionChartItem[]
  loading?: boolean
  error?: string | null
} = {}) {
  const totalFromProp = (dataProp ?? []).reduce((s, i) => s + i.value, 0)
  const data = (dataProp && dataProp.length > 0)
    ? dataProp.map((d) => ({
        ...d,
        percentage: d.percentage ?? (totalFromProp > 0 ? Math.round((d.value / totalFromProp) * 100) : 0),
      }))
    : [{ name: 'لا يوجد', value: 0, percentage: 0, fill: '#94a3b8' }]
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <Card className="border border-slate-200 shadow-lg bg-white w-full overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">توزيع الموظفين</CardTitle>
            <CardDescription className="text-slate-600 mt-1">حسب الأقسام</CardDescription>
          </div>
          <div className="p-3 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 text-white shadow-lg">
            <Users className="h-6 w-6" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-hidden">
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 mb-4">{error}</div>
        )}
        {loading ? (
          <ChartSkeleton />
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center w-full min-w-0">
          {/* Statistics List */}
          <div className="flex flex-col gap-3 w-full min-w-0">
            {data.map((item, index) => (
              <div key={`emp-${item.name}-${index}`} className="flex items-center gap-4 p-3 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors w-full min-w-0">
                <div 
                  className="w-4 h-4 rounded-full flex-shrink-0" 
                  style={{ backgroundColor: item.fill }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-base truncate">{item.name}</p>
                </div>
                <div className="text-xl font-bold flex-shrink-0" style={{ color: item.fill }}>
                  {item.percentage}%
                </div>
              </div>
            ))}
          </div>

          {/* Donut Chart */}
          <ChartContainer config={employeesConfig} className="h-[300px] w-full min-w-0">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={(entry: any) => {
                  const item = data.find(d => d.name === entry.name)
                  return `${item?.percentage}%`
                }}
                outerRadius={100}
                innerRadius={50}
                fill="#8884d8"
                dataKey="value"
                paddingAngle={2}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} stroke="#fff" strokeWidth={2} />
                ))}
              </Pie>
              <ChartTooltip 
                content={<ChartTooltipContent />}
                formatter={(value: number | undefined, name?: string, props?: { payload?: { name?: string } }) => {
                  const item = data.find(d => d.name === props?.payload?.name)
                  return [`${item?.percentage ?? 0}%`, name ?? ""]
                }}
              />
            </PieChart>
          </ChartContainer>
        </div>
        )}
      </CardContent>
    </Card>
  )
}

export function PremiumMachinesStatusChart({
  data: dataProp,
  loading,
  error,
}: {
  data?: DistributionChartItem[]
  loading?: boolean
  error?: string | null
} = {}) {
  const data = (dataProp && dataProp.length > 0)
    ? dataProp
    : [
        { name: 'نشطة', value: 0, percentage: 0, fill: '#10b981' },
        { name: 'قيد الصيانة', value: 0, percentage: 0, fill: '#f59e0b' },
        { name: 'معطلة', value: 0, percentage: 0, fill: '#ef4444' },
      ]
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <Card className="border border-slate-200 shadow-lg bg-white w-full overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-slate-900">حالة الماكينات</CardTitle>
            <CardDescription className="text-slate-600 mt-1">نظرة عامة على حالة الماكينات</CardDescription>
          </div>
          <div className="p-3 rounded-xl bg-gradient-to-br from-green-500 to-green-600 text-white shadow-lg">
            <HeartPulse className="h-6 w-6" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-hidden">
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 mb-4">{error}</div>
        )}
        {loading ? (
          <ChartSkeleton />
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center w-full min-w-0">
          {/* Statistics List */}
          <div className="flex flex-col gap-3 w-full min-w-0">
            {data.map((item, index) => (
              <div key={`mach-${item.name}-${index}`} className="flex items-center gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors w-full min-w-0">
                <div 
                  className="w-5 h-5 rounded-full flex-shrink-0" 
                  style={{ backgroundColor: item.fill }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-base mb-1 truncate">{item.name}</p>
                  <p className="text-sm text-slate-600">{item.value} ماكينة</p>
                </div>
                <div className="text-2xl font-bold flex-shrink-0" style={{ color: item.fill }}>
                  {item.percentage ?? 0}%
                </div>
              </div>
            ))}
          </div>

          {/* Donut Chart */}
          <ChartContainer config={machinesConfig} className="h-[300px] w-full min-w-0">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={(entry: any) => {
                  const item = data.find(d => d.name === entry.name)
                  return `${item?.percentage}%`
                }}
                outerRadius={100}
                innerRadius={50}
                fill="#8884d8"
                dataKey="value"
                paddingAngle={2}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} stroke="#fff" strokeWidth={2} />
                ))}
              </Pie>
              <ChartTooltip 
                content={<ChartTooltipContent />}
                formatter={(value: number | undefined, name?: string, props?: { payload?: { name?: string } }) => {
                  const item = data.find(d => d.name === props?.payload?.name)
                  return [`${item?.value ?? 0} ماكينة (${item?.percentage ?? 0}%)`, name ?? ""]
                }}
              />
            </PieChart>
          </ChartContainer>
        </div>
        )}
      </CardContent>
    </Card>
  )
}
