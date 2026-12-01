"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Download, FileText, MoreHorizontal, Printer, Search, Pencil, Trash2, Eye, Plus } from "lucide-react"
import { Input } from "@/components/ui/input"
import { exportToExcel, exportToPDF, printTable } from "@/lib/export"
import { cn } from "@/lib/utils"
import { useState } from "react"

interface Column {
  header: string
  accessor: string
}

interface AdvancedDataTableProps {
  title: string
  columns: Column[]
  data: Record<string, any>[]
  tableId: string
  showExport?: boolean
  showSearch?: boolean
  onEdit?: (row: Record<string, any>) => void
  onDelete?: (row: Record<string, any>) => void
  onView?: (row: Record<string, any>) => void
  /** Optional header for the actions column (e.g. "التشغيل") */
  actionsColumnHeader?: string
  /** Optional extra action buttons per row (e.g. "اضافة امر شغل") */
  customRowActions?: Array<{
    label: string
    icon?: React.ReactNode
    onClick: (row: Record<string, any>) => void
    className?: string
  }>
  /** Lighter borders, smaller type, no heavy gradients */
  visualVariant?: "default" | "minimal"
}

export function AdvancedDataTable({
  title,
  columns,
  data,
  tableId,
  showExport = true,
  showSearch = true,
  onEdit,
  onDelete,
  onView,
  actionsColumnHeader,
  customRowActions,
  visualVariant = "default",
}: AdvancedDataTableProps) {
  const minimal = visualVariant === "minimal"
  const [searchQuery, setSearchQuery] = useState("")
  const [sortConfig, setSortConfig] = useState<{
    key: string | null
    direction: "asc" | "desc"
  } | null>(null)

  const filteredData = data.filter((row) =>
    Object.values(row).some((value) =>
      String(value).toLowerCase().includes(searchQuery.toLowerCase())
    )
  )

  const getSortableValue = (value: any) => {
    if (value && typeof value === "object") {
      if (value.type === "badge" && typeof value.text !== "undefined") {
        return String(value.text)
      }
      if (value.type === "custom" && typeof value.sortValue !== "undefined") {
        return String(value.sortValue)
      }
      if (typeof value.value !== "undefined") {
        return String(value.value)
      }
    }
    return String(value ?? "")
  }

  const sortedData = sortConfig?.key
    ? [...filteredData].sort((a, b) => {
        const aVal = getSortableValue(a[sortConfig.key!])
        const bVal = getSortableValue(b[sortConfig.key!])

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1
        return 0
      })
    : filteredData

  const handleSort = (key: string) => {
    setSortConfig((current) => {
      if (!current || current.key !== key) {
        return { key, direction: "asc" }
      }
      if (current.direction === "asc") {
        return { key, direction: "desc" }
      }
      return { key: null, direction: "asc" }
    })
  }

  const getSortIndicator = (key: string) => {
    if (!sortConfig || sortConfig.key !== key) return "↕"
    return sortConfig.direction === "asc" ? "↑" : "↓"
  }

  const handleExport = (type: "excel" | "pdf" | "print") => {
    if (type === "excel") {
      exportToExcel(tableId, title)
    } else if (type === "pdf") {
      exportToPDF(tableId, title)
    } else if (type === "print") {
      void printTable(tableId, title)
    }
  }

  return (
    <Card
      className={cn(
        minimal ? "border border-border/80 shadow-sm" : "border-slate-200 shadow-lg"
      )}
    >
      <CardHeader
        className={cn(
          "border-b",
          minimal
            ? "border-border bg-muted/25 py-4"
            : "border-slate-200 bg-gradient-to-r from-slate-50 to-white"
        )}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <CardTitle
            className={cn(
              minimal ? "text-base font-semibold text-foreground" : "text-xl font-bold text-slate-900"
            )}
          >
            {title}
          </CardTitle>
          {showExport && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "gap-2 w-full sm:w-auto",
                    minimal && "border-border text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">تصدير</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport("excel")}>
                  <FileText className="mr-2 h-4 w-4" />
                  Excel
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("pdf")}>
                  <FileText className="mr-2 h-4 w-4" />
                  PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("print")}>
                  <Printer className="mr-2 h-4 w-4" />
                  طباعة
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {showSearch && (
          <div className={cn(minimal ? "mt-3" : "mt-4")}>
            <div className="relative">
              <Search
                className={cn(
                  "absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2",
                  minimal ? "text-muted-foreground" : "text-slate-400"
                )}
              />
              <Input
                type="search"
                placeholder="بحث في الجدول..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={cn(
                  "w-full rounded-lg pr-10",
                  minimal
                    ? "border-border bg-background h-9 text-sm"
                    : "border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                )}
              />
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table id={tableId} className="w-full">
            <thead>
              <tr
                className={cn(
                  "border-b",
                  minimal
                    ? "border-border bg-muted/30"
                    : "border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100/50"
                )}
              >
                {columns.map((column) => (
                  <th
                    key={column.accessor}
                    onClick={() => handleSort(column.accessor)}
                    className={cn(
                      "px-4 sm:px-6 text-right whitespace-nowrap cursor-pointer select-none",
                      minimal
                        ? "py-2.5 text-xs font-medium text-muted-foreground"
                        : "py-4 text-sm font-semibold text-slate-700"
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      <span>{column.header}</span>
                      <span
                        className={cn(
                          "text-xs",
                          minimal ? "text-muted-foreground/70" : "text-slate-400"
                        )}
                      >
                        {getSortIndicator(column.accessor)}
                      </span>
                    </span>
                  </th>
                ))}
                <th
                  className={cn(
                    "w-12 px-4 text-right",
                    minimal
                      ? "py-2.5 text-xs font-medium text-muted-foreground"
                      : "py-4 text-sm font-semibold text-slate-700"
                  )}
                >
                  {actionsColumnHeader ?? ""}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredData.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={cn(
                      "px-6 py-12 text-center",
                      minimal ? "text-sm text-muted-foreground" : "text-slate-500"
                    )}
                  >
                    لا توجد نتائج
                  </td>
                </tr>
              ) : (
                sortedData.map((row, index) => {
                  const isBadge = (value: any) =>
                    typeof value === "object" && value?.type === "badge"
                  
                  const isCustom = (value: any) =>
                    typeof value === "object" && value?.type === "custom"

                  return (
                    <tr
                      key={index}
                      className={cn(
                        "border-b transition-colors",
                        minimal
                          ? "border-border/60 hover:bg-muted/20"
                          : "border-slate-100 hover:bg-slate-50/50"
                      )}
                    >
                      {columns.map((column) => {
                        const value = row[column.accessor]
                        return (
                          <td
                            key={column.accessor}
                            className={cn(
                              "px-4 sm:px-6 text-sm",
                              minimal ? "py-2.5 text-foreground/90" : "py-4 text-slate-700"
                            )}
                          >
                            {isBadge(value) ? (
                              <Badge variant={value.variant as any} className="font-medium">
                                {value.text}
                              </Badge>
                            ) : isCustom(value) ? (
                              value.content
                            ) : (
                              value
                            )}
                          </td>
                        )
                      })}
                      <td className="px-2">
                        <div className="flex gap-2 justify-end flex-wrap">
                          {customRowActions?.map((action, idx) => (
                            <Button
                              key={idx}
                              variant="outline"
                              size="sm"
                              onClick={() => action.onClick(row)}
                              className={cn("h-8 px-2", action.className)}
                              title={action.label}
                            >
                              {action.icon !== undefined ? action.icon : <Plus className="h-4 w-4" />}
                              <span className="mr-1 hidden sm:inline">{action.label}</span>
                            </Button>
                          ))}
                          {onView && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onView(row)}
                              className={cn(
                                "h-8 px-2",
                                minimal
                                  ? "border-border text-muted-foreground hover:bg-muted/60"
                                  : "text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                              )}
                              title="عرض التفاصيل"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          {onEdit && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onEdit(row)}
                              className={cn(
                                "h-8 px-2",
                                minimal && "border-border text-muted-foreground hover:bg-muted/60"
                              )}
                              title="تعديل"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {onDelete && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onDelete(row)}
                              className={cn(
                                "h-8 px-2",
                                minimal
                                  ? "border-border text-destructive/80 hover:bg-destructive/5"
                                  : "text-red-600 hover:bg-red-50 hover:text-red-700"
                              )}
                              title="حذف"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                          {(!onView && !onEdit && !onDelete) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem>عرض</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
