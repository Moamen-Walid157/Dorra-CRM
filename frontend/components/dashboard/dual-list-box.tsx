"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowUp, ArrowDown, GripVertical } from "lucide-react"
import { cn } from "@/lib/utils"

interface DualListBoxProps {
  sourceItems: string[]
  selectedItems: string[]
  onSelectionChange: (items: string[]) => void
}

export function DualListBox({ sourceItems, selectedItems, onSelectionChange }: DualListBoxProps) {
  const [sourceSelected, setSourceSelected] = useState<string[]>([])
  const [destSelected, setDestSelected] = useState<string[]>([])
  const [draggedItem, setDraggedItem] = useState<string | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [isDraggingFromSource, setIsDraggingFromSource] = useState(false)

  const availableItems = sourceItems.filter((item) => !selectedItems.includes(item))

  const handleMoveToRight = () => {
    const newSelected = [...selectedItems, ...sourceSelected]
    onSelectionChange(newSelected)
    setSourceSelected([])
  }

  const handleMoveAllToRight = () => {
    onSelectionChange([...selectedItems, ...availableItems])
    setSourceSelected([])
  }

  const handleMoveToLeft = () => {
    const newSelected = selectedItems.filter((item) => !destSelected.includes(item))
    onSelectionChange(newSelected)
    setDestSelected([])
  }

  const handleMoveAllToLeft = () => {
    onSelectionChange([])
    setDestSelected([])
  }

  const handleMoveUp = () => {
    if (destSelected.length !== 1) return
    const index = selectedItems.indexOf(destSelected[0])
    if (index <= 0) return
    const newItems = [...selectedItems]
    ;[newItems[index - 1], newItems[index]] = [newItems[index], newItems[index - 1]]
    onSelectionChange(newItems)
    setDestSelected([newItems[index - 1]])
  }

  const handleMoveDown = () => {
    if (destSelected.length !== 1) return
    const index = selectedItems.indexOf(destSelected[0])
    if (index >= selectedItems.length - 1) return
    const newItems = [...selectedItems]
    ;[newItems[index], newItems[index + 1]] = [newItems[index + 1], newItems[index]]
    onSelectionChange(newItems)
    setDestSelected([newItems[index + 1]])
  }

  const toggleSourceSelection = (item: string) => {
    setSourceSelected((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    )
  }

  const toggleDestSelection = (item: string) => {
    setDestSelected((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    )
  }

  // Drag and drop handlers for destination list
  const handleDragStart = (item: string, index: number, fromSource: boolean) => {
    setDraggedItem(item)
    setIsDraggingFromSource(fromSource)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    setDragOverIndex(index)
  }

  const handleDragLeave = () => {
    setDragOverIndex(null)
  }

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault()
    if (!draggedItem) return

    if (isDraggingFromSource) {
      // Moving from source to destination
      const newItems = [...selectedItems]
      newItems.splice(dropIndex, 0, draggedItem)
      onSelectionChange(newItems)
      setSourceSelected((prev) => prev.filter((i) => i !== draggedItem))
    } else {
      // Reordering within destination
      const currentIndex = selectedItems.indexOf(draggedItem)
      if (currentIndex === -1) return

      const newItems = [...selectedItems]
      newItems.splice(currentIndex, 1)
      newItems.splice(dropIndex, 0, draggedItem)
      onSelectionChange(newItems)
    }

    setDraggedItem(null)
    setDragOverIndex(null)
  }

  const handleDragEnd = () => {
    setDraggedItem(null)
    setDragOverIndex(null)
    setIsDraggingFromSource(false)
  }

  return (
    <div className="flex gap-4">
      {/* Source List */}
      <Card className="flex-1">
        <div className="p-4 border-b bg-gradient-to-r from-slate-50 to-white">
          <h4 className="text-sm font-semibold text-slate-900">المتاح</h4>
        </div>
        <div className="p-3">
          <div className="flex gap-2 mb-3 justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={handleMoveToRight}
              disabled={sourceSelected.length === 0}
              title="إضافة المحدد"
              className="gap-1.5 hover:bg-slate-100 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
              <span className="text-xs">إضافة</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleMoveAllToRight}
              disabled={availableItems.length === 0}
              title="إضافة الكل"
              className="gap-1.5 hover:bg-slate-100 transition-colors"
            >
              <ChevronsRight className="h-4 w-4" />
              <span className="text-xs">الكل</span>
            </Button>
          </div>
          <div className="border rounded-lg h-[250px] overflow-y-auto bg-white shadow-inner">
            <ul className="divide-y">
              {availableItems.map((item, index) => (
                <li
                  key={item}
                  draggable
                  onDragStart={() => handleDragStart(item, index, true)}
                  onDragEnd={handleDragEnd}
                  onClick={() => toggleSourceSelection(item)}
                  className={cn(
                    "px-3 py-2.5 cursor-pointer hover:bg-slate-50 transition-all flex items-center gap-2 group",
                    sourceSelected.includes(item) && "bg-blue-50 border-r-2 border-r-blue-500 font-medium"
                  )}
                >
                  <GripVertical className="h-4 w-4 text-slate-400 group-hover:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <span className="flex-1">{item}</span>
                </li>
              ))}
              {availableItems.length === 0 && (
                <li className="px-3 py-2 text-slate-400 text-center">لا توجد عناصر متاحة</li>
              )}
            </ul>
          </div>
        </div>
      </Card>

      {/* Destination List */}
      <Card className="flex-1">
        <div className="p-4 border-b bg-gradient-to-r from-slate-50 to-white">
          <h4 className="text-sm font-semibold text-slate-900">المحدد</h4>
        </div>
        <div className="p-3">
          <div className="flex gap-2 mb-3 justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={handleMoveUp}
              disabled={destSelected.length !== 1}
              title="نقل لأعلى"
              className="gap-1.5 hover:bg-slate-100 transition-colors"
            >
              <ArrowUp className="h-4 w-4" />
              <span className="text-xs">أعلى</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleMoveDown}
              disabled={destSelected.length !== 1}
              title="نقل لأسفل"
              className="gap-1.5 hover:bg-slate-100 transition-colors"
            >
              <ArrowDown className="h-4 w-4" />
              <span className="text-xs">أسفل</span>
            </Button>
          </div>
          <div 
            className="border rounded-lg h-[250px] overflow-y-auto bg-white shadow-inner"
            onDragOver={(e) => {
              e.preventDefault()
              if (isDraggingFromSource && selectedItems.length === 0) {
                setDragOverIndex(0)
              }
            }}
            onDragLeave={handleDragLeave}
            onDrop={(e) => {
              e.preventDefault()
              if (isDraggingFromSource && draggedItem) {
                const newItems = [...selectedItems, draggedItem]
                onSelectionChange(newItems)
                setSourceSelected((prev) => prev.filter((i) => i !== draggedItem))
                setDraggedItem(null)
                setDragOverIndex(null)
                setIsDraggingFromSource(false)
              }
            }}
          >
            <ul className="divide-y">
              {selectedItems.map((item, index) => (
                <li
                  key={`${item}-${index}`}
                  draggable
                  onDragStart={() => handleDragStart(item, index, false)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, index)}
                  onDragEnd={handleDragEnd}
                  onClick={() => toggleDestSelection(item)}
                  className={cn(
                    "px-3 py-2.5 cursor-move hover:bg-slate-50 transition-all flex items-center gap-2 group",
                    destSelected.includes(item) && "bg-blue-50 border-r-2 border-r-blue-500 font-medium",
                    dragOverIndex === index && "bg-blue-100 border-r-2 border-r-blue-600",
                    draggedItem === item && "opacity-50"
                  )}
                >
                  <GripVertical className="h-4 w-4 text-slate-400 group-hover:text-slate-600" />
                  <span className="flex-1">{item}</span>
                </li>
              ))}
              {selectedItems.length === 0 && (
                <li 
                  className={cn(
                    "px-3 py-2 text-slate-400 text-center transition-colors",
                    dragOverIndex === 0 && "bg-blue-100"
                  )}
                >
                  {isDraggingFromSource ? "افلت العنصر هنا" : "لا توجد عناصر محددة"}
                </li>
              )}
            </ul>
          </div>
          <div className="flex gap-2 mt-3 justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={handleMoveToLeft}
              disabled={destSelected.length === 0}
              title="إزالة المحدد"
              className="gap-1.5 hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="text-xs">إزالة</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleMoveAllToLeft}
              disabled={selectedItems.length === 0}
              title="إزالة الكل"
              className="gap-1.5 hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition-colors"
            >
              <ChevronsLeft className="h-4 w-4" />
              <span className="text-xs">الكل</span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
