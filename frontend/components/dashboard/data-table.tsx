"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Download, FileText, Printer } from "lucide-react"
import { exportToExcel, exportToPDF, printTable } from "@/lib/export"

interface Column {
  header: string
  accessor: string
}

interface DataTableProps {
  title: string
  columns: Column[]
  data: Record<string, any>[]
  tableId: string
  showExport?: boolean
}

export function DataTable({
  title,
  columns,
  data,
  tableId,
  showExport = true,
}: DataTableProps) {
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
    <div className="mb-6 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="mb-5 text-xl font-semibold" style={{ color: "rgb(31, 79, 179)" }}>
        {title}
      </h3>
      {showExport && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleExport("excel")}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            تصدير Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport("pdf")}
            className="gap-2"
          >
            <FileText className="h-4 w-4" />
            تصدير PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport("print")}
            className="gap-2"
          >
            <Printer className="h-4 w-4" />
            طباعة
          </Button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table
          id={tableId}
          className="w-full border-collapse bg-white text-right"
        >
          <thead>
            <tr className="text-white" style={{ backgroundImage: "linear-gradient(to left, #4e2775, #7d4db5)" }}>
              {columns.map((column) => (
                <th
                  key={column.accessor}
                  className="px-4 py-4 text-right font-semibold"
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => (
              <tr
                key={index}
                className="border-b border-gray-200 transition-colors hover:bg-gray-50"
              >
                {columns.map((column) => {
                  const value = row[column.accessor]
                  const isBadge = typeof value === "object" && value?.type === "badge"
                  
                  return (
                    <td key={column.accessor} className="px-4 py-4">
                      {isBadge ? (
                        <Badge variant={value.variant as any}>
                          {value.text}
                        </Badge>
                      ) : (
                        value
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}


