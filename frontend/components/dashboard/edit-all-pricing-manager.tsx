"use client"

import React, { useState, useCallback, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { generalPrintPricingApi, generalCopyPricingApi, generalScanPricingApi, slovanPricingApi, bindingPricingApi, cardPricingApi, folderPricingApi, servicesPricingApi } from "@/lib/api"

const TABS = [
  { id: "print", label: "الطباعة" },
  { id: "copy", label: "التصوير" },
  { id: "scan", label: "Scan" },
  { id: "slovan", label: "السلوفان" },
  { id: "cards", label: "الكروت شخصية" },
  { id: "folder", label: "الفولدر" },
  { id: "services", label: "الخدمات" },
  { id: "binding", label: "التجليد" },
] as const

const SAVE_LABELS: Record<string, string> = {
  print: "حـفظ اسعار الطباعة",
  copy: "حـفظ اسعار التصوير",
  scan: "حـفظ اسعار الScan",
  slovan: "حـفظ اسعار السلوفان",
  cards: "حـفظ اسعار الكروت",
  folder: "حـفظ اسعار الفولدر",
  services: "حـفظ اسعار الخدمات",
  binding: "حـفظ اسعار التجليد",
}

// Print: المقاس، اللون، الكمية من، الي، السعر
const PRINT_ROWS = [
  { id: "15", size: "A4", color: "3 لون", from: "1", to: "1000000", price: "1.3" },
  { id: "16", size: "A4", color: "4 لون", from: "1", to: "1000000", price: "1.975" },
  { id: "20", size: "A4", color: "اسود", from: "1", to: "1000000", price: "0.25" },
  { id: "32", size: "A4", color: "انك جيت", from: "1", to: "1000000", price: "0.3" },
  { id: "14", size: "A4", color: "لون واحد", from: "1", to: "1000000", price: "0.925" },
  { id: "18", size: "A3", color: "3 لون", from: "1", to: "1000000", price: "2.6" },
  { id: "19", size: "A3", color: "4 لون", from: "1", to: "1000000", price: "3.95" },
  { id: "23", size: "A3", color: "اسود", from: "1", to: "1000000", price: "0.45" },
  { id: "34", size: "A3", color: "انك جيت", from: "1", to: "1000000", price: "0.5" },
  { id: "17", size: "A3", color: "لون واحد", from: "1", to: "1000000", price: "1.85" },
  { id: "36", size: "ربع فرخ 48x33", color: "3 لون", from: "1", to: "1000000", price: "2.6" },
  { id: "13", size: "ربع فرخ 48x33", color: "4 لون", from: "1", to: "1000000", price: "3.95" },
  { id: "24", size: "ربع فرخ 48x33", color: "5 لون", from: "1", to: "1000000", price: "4" },
  { id: "11", size: "ربع فرخ 48x33", color: "لون واحد", from: "1", to: "1000000", price: "1.85" },
  { id: "9", size: "44×33", color: "3 لون", from: "1", to: "1000000", price: "2.6" },
  { id: "10", size: "44×33", color: "4 لون", from: "1", to: "1000000", price: "3.95" },
  { id: "8", size: "44×33", color: "لون واحد", from: "1", to: "1000000", price: "1.85" },
  { id: "27", size: "A5 ", color: "اسود", from: "2", to: "1000000", price: "0.125" },
  { id: "35", size: "A5 ", color: "انك جيت", from: "1", to: "1000000", price: "0.15" },
  { id: "21", size: "B5", color: "اسود", from: "1", to: "100000", price: "0.25" },
  { id: "33", size: "B5", color: "انك جيت", from: "1", to: "1000000", price: "0.3" },
  { id: "22", size: "B4", color: "اسود", from: "1", to: "1000000", price: "0.35" },
  { id: "25", size: "1/3", color: "3 لون", from: "1", to: "1000000", price: "6" },
  { id: "26", size: "1/3", color: "4 لون", from: "1", to: "1000000", price: "6" },
]

// Scan: same columns as print/copy (المقاس، اللون، الكمية من، الي، السعر) – loaded from API
const SCAN_ROWS: PrintRow[] = []

// Copy: same columns
const COPY_ROWS = [
  { id: "2", size: "A4", color: "اسود", from: "0", to: "100000", price: "1.5" },
  { id: "30", size: "A3", color: "اسود", from: "1", to: "1000000", price: "0.4" },
  { id: "31", size: "A5 ", color: "اسود", from: "1", to: "1000000", price: "0.1" },
  { id: "29", size: "B5", color: "اسود", from: "1", to: "1000000", price: "0.2" },
  { id: "28", size: "B4", color: "اسود", from: "1", to: "1000000", price: "0.4" },
]

// Slovan: النوع، المقاس، الكمية من، الي، السعر
const SLOVAN_ROWS = [
  { id: "1", type: "سلوفان لامع", size: "A4", from: "1", to: "1000000", price: "0.5" },
  { id: "8", type: "سلوفان مط", size: "A4", from: "1", to: "1000000", price: "0.5" },
  { id: "7", type: "سلوفان مط", size: "A3", from: "1", to: "1000000", price: "1" },
  { id: "3", type: "سلوفان لامع", size: "A3", from: "1", to: "100000", price: "1" },
  { id: "2", type: "سلوفان لامع", size: "ربع فرخ 48x33", from: "1", to: "1000000", price: "1" },
  { id: "6", type: "سلوفان مط", size: "ربع فرخ 48x33", from: "1", to: "1000000", price: "1" },
  { id: "9", type: "قطيفة", size: "44×33", from: "1", to: "1000000", price: "5" },
  { id: "4", type: "سلوفان لامع", size: "44×33", from: "1", to: "1000000", price: "1" },
  { id: "5", type: "سلوفان مط", size: "44×33", from: "1", to: "1000000", price: "1" },
]

// Cards: نوع الكارت، الخامة، اوجة الطباعة، الكمية من، الي، السعر، السلوفان، قص عادي، قص زاوية، الاجمالي
const CARDS_ROWS = [
  { id: "10013", cardType: "كارت شخصي", material: "كوشية 350 جرام", sides: "وجه واحد", from: "1", to: "1000", price: "75", slovan: "5", normalCut: "0", angleCut: "10", total: "80" },
  { id: "10014", cardType: "كارت شخصي", material: "كوشية 350 جرام", sides: "وجه واحد", from: "1", to: "1000", price: "75", slovan: "5", normalCut: "0", angleCut: "10", total: "80" },
  { id: "10010", cardType: "كارت شخصي", material: "كوشية 350 جرام", sides: "وجهين", from: "1", to: "1000", price: "90", slovan: "10", normalCut: "0", angleCut: "10", total: "100" },
  { id: "10011", cardType: "كارت شخصي", material: "كوشية 350 جرام", sides: "وجهين", from: "1", to: "1000", price: "90", slovan: "10", normalCut: "0", angleCut: "10", total: "100" },
]

// Folder: الخامة، المقاس، التطبيق، الكمية من، الي، اوجة الطباعة، السعر، السلوفان، سعر التطبيق، الاجمالي
const FOLDER_ROWS = [
  { id: "2", material: "كوشية 350 جرام", size: "ربع فرخ 48x33", fold: "ثنائي الانثنائات", from: "0", to: "10", sides: "وجه واحد", price: "14", slovan: "1", foldPrice: "0", total: "15" },
  { id: "3", material: "كوشية 350 جرام", size: "ربع فرخ 48x33", fold: "ثنائي الانثنائات", from: "1", to: "10", sides: "وجه واحد", price: "14", slovan: "1", foldPrice: "0", total: "15" },
  { id: "4", material: "كوشية 350 جرام", size: "ربع فرخ 48x33", fold: "ثنائي الانثنائات", from: "11", to: "1000000", sides: "وجه واحد", price: "10", slovan: "1", foldPrice: "0", total: "11" },
  { id: "5", material: "كوشية 350 جرام", size: "ربع فرخ 48x33", fold: "ثنائي الانثنائات", from: "11", to: "1000000", sides: "وجه واحد", price: "11", slovan: "1", foldPrice: "0", total: "12" },
]

// Services: المجموعة، الخدمة، الكمية من، الي، السعر (sample)
const SERVICES_ROWS = [
  { id: "10152", group: "90 جرام", service: "خامة", from: "1", to: "1000000", price: "1" },
  { id: "10144", group: "استيكر تشريح", service: "بلاستيك", from: "1", to: "1000000", price: "45" },
  { id: "10146", group: "استيكر تشريح", service: "شفاف", from: "1", to: "1000000", price: "45" },
  { id: "10145", group: "استيكر تشريح", service: "كذا شكل", from: "1", to: "1000000", price: "45" },
  { id: "10147", group: "استيكر تشريح سادة", service: "شكل واحد", from: "1", to: "1000000", price: "35" },
  { id: "10119", group: "البوم", service: "a4", from: "1", to: "1000000", price: "260" },
  { id: "10113", group: "البوم", service: "a5", from: "1", to: "1000000", price: "132" },
  { id: "10120", group: "البوم", service: "B5", from: "1", to: "1000000", price: "200" },
  { id: "10122", group: "العيسوي هارد كفر", service: "A4", from: "1", to: "1000000", price: "0.01" },
  { id: "10118", group: "العيسوي هارد كفر", service: "a5", from: "1", to: "1000000", price: "0.01" },
]

// Binding: المجموعة، النوع، مقاس التكعيب، مقاس الطباعة، الكمية من، الي، السعر (sample)
const BINDING_ROWS = [
  { id: "25", group: "تجليد جلد", type: "تجليد جلد", bindSize: "—", printSize: "A3", from: "1", to: "50", price: "150" },
  { id: "27", group: "تجليد جلد", type: "تجليد جلد", bindSize: "—", printSize: "A4", from: "1", to: "50", price: "75" },
  { id: "29", group: "تجليد جلد", type: "تجليد جلد", bindSize: "—", printSize: "A5 ", from: "1", to: "50", price: "40" },
  { id: "31", group: "تجليد جلد", type: "تجليد جلد", bindSize: "—", printSize: "B4", from: "1", to: "50", price: "150" },
  { id: "33", group: "تجليد جلد", type: "تجليد جلد", bindSize: "—", printSize: "B5", from: "1", to: "50", price: "60" },
  { id: "10127", group: "تكعيب", type: "بلاستيك", bindSize: "10", printSize: "44×33", from: "1", to: "1000000", price: "20" },
  { id: "45", group: "تكعيب", type: "دبل واير", bindSize: "2-1", printSize: "A4", from: "1", to: "1000000", price: "15" },
  { id: "9", group: "سوفت كافر", type: "سوفت كافر", bindSize: "—", printSize: "A4", from: "1", to: "10", price: "10" },
  { id: "17", group: "هارد كافر", type: "هارد كافر", bindSize: "—", printSize: "A4", from: "1", to: "50", price: "60" },
]

type PrintRow = { id: string; size: string; color: string; from: string; to: string; price: string }
type SlovanRow = { id: string; type: string; size: string; from: string; to: string; price: string }
type CardRow = { id: string; cardType: string; material: string; sides: string; from: string; to: string; price: string; slovan: string; normalCut: string; angleCut: string; total: string }
type FolderRow = { id: string; material: string; size: string; fold: string; from: string; to: string; sides: string; price: string; slovan: string; foldPrice: string; total: string }
type ServiceRow = { id: string; group: string; service: string; from: string; to: string; price: string }
type BindingRow = { id: string; group: string; type: string; bindSize: string; printSize: string; from: string; to: string; price: string }

function EditableTablePrint({ rows, setRows }: { rows: PrintRow[]; setRows: (v: PrintRow[] | ((prev: PrintRow[]) => PrintRow[])) => void }) {
  const update = useCallback((index: number, field: "from" | "to" | "price", value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }, [setRows])
  return (
    <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: 600 }}>
        <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
          <tr>
            <th className="text-right font-bold p-2 border border-slate-300">المقاس</th>
            <th className="text-right font-bold p-2 border border-slate-300">اللون</th>
            <th className="text-center font-bold p-2 border border-slate-300">الكمية من</th>
            <th className="text-center font-bold p-2 border border-slate-300">الي</th>
            <th className="text-center font-bold p-2 border border-slate-300">السعر</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              <td className="p-1 border border-slate-200 text-right">{row.size}</td>
              <td className="p-1 border border-slate-200 text-right">{row.color}</td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.from} onChange={(e) => update(i, "from", e.target.value)} className="h-8 text-center w-full max-w-[100px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.to} onChange={(e) => update(i, "to", e.target.value)} className="h-8 text-center w-full max-w-[100px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.price} onChange={(e) => update(i, "price", e.target.value)} className="h-8 text-center w-full max-w-[100px] mx-auto" maxLength={7} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EditableTableSlovan({ rows, setRows }: { rows: SlovanRow[]; setRows: (v: SlovanRow[] | ((prev: SlovanRow[]) => SlovanRow[])) => void }) {
  const update = useCallback((index: number, field: "from" | "to" | "price", value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }, [setRows])
  return (
    <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: 520 }}>
        <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
          <tr>
            <th className="text-right font-bold p-2 border border-slate-300">النوع</th>
            <th className="text-right font-bold p-2 border border-slate-300">المقاس</th>
            <th className="text-center font-bold p-2 border border-slate-300">الكمية من</th>
            <th className="text-center font-bold p-2 border border-slate-300">الي</th>
            <th className="text-center font-bold p-2 border border-slate-300">السعر</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              <td className="p-1 border border-slate-200 text-right">{row.type}</td>
              <td className="p-1 border border-slate-200 text-right">{row.size}</td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.from} onChange={(e) => update(i, "from", e.target.value)} className="h-8 text-center w-full max-w-[90px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.to} onChange={(e) => update(i, "to", e.target.value)} className="h-8 text-center w-full max-w-[90px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.price} onChange={(e) => update(i, "price", e.target.value)} className="h-8 text-center w-full max-w-[90px] mx-auto" maxLength={7} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EditableTableCards({ rows, setRows }: { rows: CardRow[]; setRows: (v: CardRow[] | ((prev: CardRow[]) => CardRow[])) => void }) {
  const update = useCallback((index: number, field: keyof CardRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }, [setRows])
  const editable: (keyof CardRow)[] = ["from", "to", "price", "slovan", "normalCut", "angleCut"]
  return (
    <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: 900 }}>
        <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
          <tr>
            <th className="text-right font-bold p-2 border border-slate-300">نوع الكارت</th>
            <th className="text-right font-bold p-2 border border-slate-300">الخامة</th>
            <th className="text-right font-bold p-2 border border-slate-300">اوجة الطباعة</th>
            <th className="text-center font-bold p-2 border border-slate-300">الكمية من</th>
            <th className="text-center font-bold p-2 border border-slate-300">الي</th>
            <th className="text-center font-bold p-2 border border-slate-300">السعر</th>
            <th className="text-center font-bold p-2 border border-slate-300">السلوفان</th>
            <th className="text-center font-bold p-2 border border-slate-300">قص عادي</th>
            <th className="text-center font-bold p-2 border border-slate-300">قص زاوية</th>
            <th className="text-center font-bold p-2 border border-slate-300">الاجمالي</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              <td className="p-1 border border-slate-200 text-right">{row.cardType}</td>
              <td className="p-1 border border-slate-200 text-right">{row.material}</td>
              <td className="p-1 border border-slate-200 text-right">{row.sides}</td>
              {editable.map((f) => (
                <td key={f} className="p-1 border border-slate-200">
                  <Input type="text" value={row[f]} onChange={(e) => update(i, f, e.target.value)} className="h-8 text-center w-full max-w-[70px] mx-auto" maxLength={7} />
                </td>
              ))}
              <td className="p-1 border border-slate-200 text-center">{row.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EditableTableFolder({ rows, setRows }: { rows: FolderRow[]; setRows: (v: FolderRow[] | ((prev: FolderRow[]) => FolderRow[])) => void }) {
  const update = useCallback((index: number, field: "from" | "to" | "price" | "slovan" | "foldPrice", value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }, [setRows])
  return (
    <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: 800 }}>
        <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
          <tr>
            <th className="text-right font-bold p-2 border border-slate-300">الخامة</th>
            <th className="text-right font-bold p-2 border border-slate-300">المقاس</th>
            <th className="text-right font-bold p-2 border border-slate-300">التطبيق</th>
            <th className="text-center font-bold p-2 border border-slate-300">الكمية من</th>
            <th className="text-center font-bold p-2 border border-slate-300">الي</th>
            <th className="text-right font-bold p-2 border border-slate-300">اوجة الطباعة</th>
            <th className="text-center font-bold p-2 border border-slate-300">السعر</th>
            <th className="text-center font-bold p-2 border border-slate-300">السلوفان</th>
            <th className="text-center font-bold p-2 border border-slate-300">سعر التطبيق</th>
            <th className="text-center font-bold p-2 border border-slate-300">الاجمالي</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              <td className="p-1 border border-slate-200 text-right">{row.material}</td>
              <td className="p-1 border border-slate-200 text-right">{row.size}</td>
              <td className="p-1 border border-slate-200 text-right">{row.fold}</td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.from} onChange={(e) => update(i, "from", e.target.value)} className="h-8 text-center w-full max-w-[80px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.to} onChange={(e) => update(i, "to", e.target.value)} className="h-8 text-center w-full max-w-[80px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200 text-right">{row.sides}</td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.price} onChange={(e) => update(i, "price", e.target.value)} className="h-8 text-center w-full max-w-[80px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.slovan} onChange={(e) => update(i, "slovan", e.target.value)} className="h-8 text-center w-full max-w-[70px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.foldPrice} onChange={(e) => update(i, "foldPrice", e.target.value)} className="h-8 text-center w-full max-w-[70px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200 text-center">{row.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EditableTableServices({ rows, setRows }: { rows: ServiceRow[]; setRows: (v: ServiceRow[] | ((prev: ServiceRow[]) => ServiceRow[])) => void }) {
  const update = useCallback((index: number, field: "from" | "to" | "price", value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }, [setRows])
  return (
    <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: 520 }}>
        <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
          <tr>
            <th className="text-right font-bold p-2 border border-slate-300">المجموعة</th>
            <th className="text-right font-bold p-2 border border-slate-300">الخدمة</th>
            <th className="text-center font-bold p-2 border border-slate-300">الكمية من</th>
            <th className="text-center font-bold p-2 border border-slate-300">الي</th>
            <th className="text-center font-bold p-2 border border-slate-300">السعر</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              <td className="p-1 border border-slate-200 text-right">{row.group}</td>
              <td className="p-1 border border-slate-200 text-right">{row.service}</td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.from} onChange={(e) => update(i, "from", e.target.value)} className="h-8 text-center w-full max-w-[90px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.to} onChange={(e) => update(i, "to", e.target.value)} className="h-8 text-center w-full max-w-[90px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.price} onChange={(e) => update(i, "price", e.target.value)} className="h-8 text-center w-full max-w-[90px] mx-auto" maxLength={7} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EditableTableBinding({ rows, setRows }: { rows: BindingRow[]; setRows: (v: BindingRow[] | ((prev: BindingRow[]) => BindingRow[])) => void }) {
  const update = useCallback((index: number, field: "from" | "to" | "price", value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }, [setRows])
  return (
    <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: 700 }}>
        <thead className="sticky top-0 z-10 bg-[#3639A6] text-white">
          <tr>
            <th className="text-right font-bold p-2 border border-slate-300">المجموعة</th>
            <th className="text-right font-bold p-2 border border-slate-300">النوع</th>
            <th className="text-center font-bold p-2 border border-slate-300">مقاس التكعيب</th>
            <th className="text-right font-bold p-2 border border-slate-300">مقاس الطباعة</th>
            <th className="text-center font-bold p-2 border border-slate-300">الكمية من</th>
            <th className="text-center font-bold p-2 border border-slate-300">الي</th>
            <th className="text-center font-bold p-2 border border-slate-300">السعر</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              <td className="p-1 border border-slate-200 text-right">{row.group}</td>
              <td className="p-1 border border-slate-200 text-right">{row.type}</td>
              <td className="p-1 border border-slate-200 text-center">{row.bindSize}</td>
              <td className="p-1 border border-slate-200 text-right">{row.printSize}</td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.from} onChange={(e) => update(i, "from", e.target.value)} className="h-8 text-center w-full max-w-[80px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.to} onChange={(e) => update(i, "to", e.target.value)} className="h-8 text-center w-full max-w-[80px] mx-auto" maxLength={7} />
              </td>
              <td className="p-1 border border-slate-200">
                <Input type="text" value={row.price} onChange={(e) => update(i, "price", e.target.value)} className="h-8 text-center w-full max-w-[80px] mx-auto" maxLength={7} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function EditAllPricingManager() {
  const [activeTab, setActiveTab] = useState<string>("print")
  const [printRows, setPrintRows] = useState<PrintRow[]>(PRINT_ROWS)
  const [scanRows, setScanRows] = useState<PrintRow[]>(SCAN_ROWS)
  const [copyRows, setCopyRows] = useState<PrintRow[]>(COPY_ROWS)
  const [slovanRows, setSlovanRows] = useState<SlovanRow[]>(SLOVAN_ROWS)
  const [cardsRows, setCardsRows] = useState<CardRow[]>(CARDS_ROWS)
  const [folderRows, setFolderRows] = useState<FolderRow[]>(FOLDER_ROWS)
  const [servicesRows, setServicesRows] = useState<ServiceRow[]>(SERVICES_ROWS)
  const [bindingRows, setBindingRows] = useState<BindingRow[]>(BINDING_ROWS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      generalPrintPricingApi.getAll(),
      generalScanPricingApi.getAll(),
      generalCopyPricingApi.getAll(),
      slovanPricingApi.getAll(),
      bindingPricingApi.getAll(),
      cardPricingApi.getAll(),
      folderPricingApi.getAll(),
      servicesPricingApi.getAll(),
    ]).then(([printRes, scanRes, copyRes, slovanRes, bindingRes, cardsRes, folderRes, servicesRes]) => {
      if (cancelled) return
      setLoading(false)
      if (printRes.success && printRes.data?.length) {
        setPrintRows(printRes.data.map((r: { id: string; sizeLabel?: string; colorLabel?: string; from: string; to: string; price: string }) => ({
          id: r.id,
          size: r.sizeLabel ?? r.id,
          color: r.colorLabel ?? "",
          from: r.from ?? "",
          to: r.to ?? "",
          price: r.price ?? "",
        })))
      }
      if (scanRes.success && scanRes.data?.length) {
        setScanRows(scanRes.data.map((r: { id: string; sizeLabel?: string; colorLabel?: string; from: string; to: string; price: string }) => ({
          id: r.id,
          size: r.sizeLabel ?? r.id,
          color: r.colorLabel ?? "",
          from: r.from ?? "",
          to: r.to ?? "",
          price: r.price ?? "",
        })))
      }
      if (copyRes.success && copyRes.data?.length) {
        setCopyRows(copyRes.data.map((r: { id: string; sizeLabel?: string; colorLabel?: string; from: string; to: string; price: string }) => ({
          id: r.id,
          size: r.sizeLabel ?? r.id,
          color: r.colorLabel ?? "",
          from: r.from ?? "",
          to: r.to ?? "",
          price: r.price ?? "",
        })))
      }
      if (slovanRes.success && slovanRes.data?.length) {
        setSlovanRows(slovanRes.data.map((r: { id: string; typeLabel?: string; sizeLabel?: string; from: string; to: string; price: string }) => ({
          id: r.id,
          type: r.typeLabel ?? "",
          size: r.sizeLabel ?? r.id,
          from: r.from ?? "",
          to: r.to ?? "",
          price: r.price ?? "",
        })))
      }
      if (bindingRes.success && bindingRes.data?.length) {
        setBindingRows(
          bindingRes.data.map((r) => {
            const x = r as unknown as Record<string, unknown>
            return {
              id: String(x.id ?? ""),
              group: String(x.group ?? x.typeLabel ?? ""),
              type: String(x.typeLabel ?? ""),
              bindSize: "—",
              printSize: String((x.sizeLabel ?? x.printSize) ?? ""),
              from: String(x.from ?? ""),
              to: String(x.to ?? ""),
              price: String(x.price ?? ""),
            }
          })
        )
      }
      if (cardsRes.success && Array.isArray(cardsRes.data)) {
        setCardsRows(cardsRes.data.length ? cardsRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id ?? ""),
          cardType: String(r.cardType ?? ""),
          material: String(r.material ?? ""),
          sides: String(r.sides ?? ""),
          from: String(r.from ?? ""),
          to: String(r.to ?? ""),
          price: String(r.price ?? ""),
          slovan: String(r.slovan ?? ""),
          normalCut: String(r.normalCut ?? ""),
          angleCut: String(r.angleCut ?? ""),
          total: String(r.total ?? ""),
        })) : [])
      }
      if (folderRes.success && Array.isArray(folderRes.data)) {
        setFolderRows(folderRes.data.length ? folderRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id ?? ""),
          material: String(r.material ?? ""),
          size: String(r.size ?? ""),
          fold: String(r.fold ?? ""),
          from: String(r.from ?? ""),
          to: String(r.to ?? ""),
          sides: String(r.sides ?? ""),
          price: String(r.price ?? ""),
          slovan: String(r.slovan ?? ""),
          foldPrice: String(r.foldPrice ?? ""),
          total: String(r.total ?? ""),
        })) : [])
      }
      if (servicesRes.success && Array.isArray(servicesRes.data)) {
        setServicesRows(servicesRes.data.length ? servicesRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id ?? ""),
          group: String(r.group ?? ""),
          service: String(r.service ?? ""),
          from: String(r.from ?? ""),
          to: String(r.to ?? ""),
          price: String(r.price ?? ""),
        })) : [])
      }
    }).catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      if (activeTab === "print") {
        for (const row of printRows) {
          await generalPrintPricingApi.update(Number(row.id), { from: row.from, to: row.to, price: row.price })
        }
        ;(window as any).showToast?.(SAVE_LABELS.print, "success")
      } else if (activeTab === "scan") {
        for (const row of scanRows) {
          await generalScanPricingApi.update(Number(row.id), { from: row.from, to: row.to, price: row.price })
        }
        ;(window as any).showToast?.(SAVE_LABELS.scan, "success")
      } else if (activeTab === "copy") {
        for (const row of copyRows) {
          await generalCopyPricingApi.update(Number(row.id), { from: row.from, to: row.to, price: row.price })
        }
        ;(window as any).showToast?.(SAVE_LABELS.copy, "success")
      } else if (activeTab === "slovan") {
        for (const row of slovanRows) {
          await slovanPricingApi.update(Number(row.id), { quantity_from: row.from, quantity_to: row.to, price: row.price })
        }
        ;(window as any).showToast?.(SAVE_LABELS.slovan, "success")
      } else if (activeTab === "binding") {
        for (const row of bindingRows) {
          await bindingPricingApi.update(Number(row.id), { quantity_from: row.from, quantity_to: row.to, price: row.price })
        }
        ;(window as any).showToast?.(SAVE_LABELS.binding, "success")
      } else if (activeTab === "cards") {
        for (const row of cardsRows) {
          await cardPricingApi.update(Number(row.id), { from: row.from, to: row.to, price: row.price, slovan: row.slovan, normalCut: row.normalCut, angleCut: row.angleCut, total: row.total })
        }
        ;(window as any).showToast?.(SAVE_LABELS.cards, "success")
      } else if (activeTab === "folder") {
        for (const row of folderRows) {
          await folderPricingApi.update(Number(row.id), { from: row.from, to: row.to, price: row.price, slovan: row.slovan, foldPrice: row.foldPrice, total: row.total })
        }
        ;(window as any).showToast?.(SAVE_LABELS.folder, "success")
      } else if (activeTab === "services") {
        for (const row of servicesRows) {
          await servicesPricingApi.update(Number(row.id), { from: row.from, to: row.to, price: row.price })
        }
        ;(window as any).showToast?.(SAVE_LABELS.services, "success")
      } else {
        ;(window as any).showToast?.("تم حفظ التعديلات", "success")
      }
    } catch {
      ;(window as any).showToast?.("حدث خطأ أثناء الحفظ", "error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <h2 className="text-2xl font-bold text-slate-900">تعديل جميع الاسعار مرة واحدة</h2>

      <div className="border-b border-slate-200">
        <nav className="flex gap-1 overflow-x-auto pb-px" aria-label="تبويبات الأسعار">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "whitespace-nowrap px-4 py-2 text-sm font-bold border-b-2 -mb-px transition-colors",
                activeTab === tab.id
                  ? "border-[#3639A6] text-[#3639A6] bg-slate-50"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
              )}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <Card className="border border-slate-200 bg-white">
        <CardContent className="p-0">
          <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 bg-slate-50">
            <span className="text-sm text-slate-600">{TABS.find((t) => t.id === activeTab)?.label}{loading ? " (جاري التحميل...)" : ""}</span>
            <Button type="button" className="bg-[#3639A6] hover:bg-[#2a2d85] text-white" onClick={handleSave} disabled={saving || loading}>
              {saving ? "جاري الحفظ..." : (SAVE_LABELS[activeTab] ?? "حـفظ")}
            </Button>
          </div>
          <div className="min-h-[400px]">
            {activeTab === "print" && <EditableTablePrint rows={printRows} setRows={setPrintRows} />}
            {activeTab === "copy" && <EditableTablePrint rows={copyRows} setRows={setCopyRows} />}
            {activeTab === "scan" && (
              scanRows.length === 0 && !loading ? (
                <div className="p-8 text-center text-slate-500">لا توجد سجلات. أضف أسعار الـ Scan من إعدادات ما قبل الإنتاج.</div>
              ) : (
                <EditableTablePrint rows={scanRows} setRows={setScanRows} />
              )
            )}
            {activeTab === "slovan" && <EditableTableSlovan rows={slovanRows} setRows={setSlovanRows} />}
            {activeTab === "cards" && (
              cardsRows.length === 0 && !loading ? (
                <div className="p-8 text-center text-slate-500">لا توجد سجلات. أضف أسعار الكروت من صفحة الكروت الشخصية.</div>
              ) : (
                <EditableTableCards rows={cardsRows} setRows={setCardsRows} />
              )
            )}
            {activeTab === "folder" && (
              folderRows.length === 0 && !loading ? (
                <div className="p-8 text-center text-slate-500">لا توجد سجلات. أضف أسعار الفولدر من صفحة الفولدر.</div>
              ) : (
                <EditableTableFolder rows={folderRows} setRows={setFolderRows} />
              )
            )}
            {activeTab === "services" && (
              servicesRows.length === 0 && !loading ? (
                <div className="p-8 text-center text-slate-500">لا توجد سجلات. أضف أسعار الخدمات من صفحة تسعير الخدمات.</div>
              ) : (
                <EditableTableServices rows={servicesRows} setRows={setServicesRows} />
              )
            )}
            {activeTab === "binding" && <EditableTableBinding rows={bindingRows} setRows={setBindingRows} />}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
