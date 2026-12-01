"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  ArrowRight,
  Package,
  Users,
  MapPin,
  CheckCircle2,
  ArrowDownRight,
  Warehouse,
  Layers,
  FileText,
  Sparkles,
  Monitor,
  Navigation,
  Box,
  Truck,
  ClipboardCheck,
  Settings,
  Cpu,
  Play,
  Pause,
  RotateCcw,
  Eye,
  MousePointer,
  X,
  Info,
  Clock,
  AlertCircle,
  Target,
} from "lucide-react"

// Step details with machine and operation info
interface StepDetail {
  stepId: string
  stepName: string
  machineName: string
  machineNumber: string
  description: string
  duration: string
  requirements: string[]
  finalLocation: string
  finalLocationId: string
  instructions: string[]
}

const stepDetails: { [key: string]: StepDetail } = {
  "A1": {
    stepId: "A1",
    stepName: "تجهيز السلوفان اللامع",
    machineName: "ماكينة التغليف الحراري",
    machineNumber: "TM-001",
    description: "تطبيق طبقة السلوفان اللامع على الأسطح المطبوعة",
    duration: "15-20 دقيقة",
    requirements: ["سلوفان لامع", "حرارة 120 درجة", "ضغط متوسط"],
    finalLocation: "مخزن رقم 1 - ستاند 7 - رف رقم 4",
    finalLocationId: "م1-س7-ر4",
    instructions: [
      "تجهيز الماكينة وضبط درجة الحرارة",
      "وضع السلوفان على المادة المطبوعة",
      "تمرير المادة عبر الماكينة",
      "التأكد من الالتصاق الكامل",
      "نقل الناتج إلى مخزن 1 - ستاند 7 - رف 4",
    ],
  },
  "C3": {
    stepId: "C3",
    stepName: "تطبيق السلوفان UV",
    machineName: "ماكينة UV المتقدمة",
    machineNumber: "UV-003",
    description: "تطبيق طبقة حماية UV للحفاظ على الألوان",
    duration: "10-15 دقيقة",
    requirements: ["سلوفان UV", "مصباح UV", "تهوية جيدة"],
    finalLocation: "مخزن رقم 1 - ستاند 7 - رف رقم 4",
    finalLocationId: "م1-س7-ر4",
    instructions: [
      "تشغيل مصباح UV وتسخينه",
      "وضع السلوفان UV على السطح",
      "تمرير المادة تحت الأشعة",
      "الانتظار للتجفيف الكامل",
      "نقل الناتج إلى مخزن 1 - ستاند 7 - رف 4",
    ],
  },
  "A3": {
    stepId: "A3",
    stepName: "طباعة على ورق 80 جرام",
    machineName: "طابعة ديجيتال كبيرة",
    machineNumber: "PR-002",
    description: "طباعة عالية الجودة على ورق 80 جرام",
    duration: "30-40 دقيقة",
    requirements: ["ورق 80 جرام", "حبر ملون", "ملف التصميم"],
    finalLocation: "مخزن رقم 1 - ستاند 7 - رف رقم 4",
    finalLocationId: "م1-س7-ر4",
    instructions: [
      "تحميل ملف التصميم على الطابعة",
      "وضع ورق 80 جرام في الدرج",
      "ضبط إعدادات الطباعة",
      "بدء الطباعة ومراقبة الجودة",
      "نقل المطبوعات إلى مخزن 1 - ستاند 7 - رف 4",
    ],
  },
  "B2": {
    stepId: "B2",
    stepName: "تجهيز الكرتون المضلع",
    machineName: "ماكينة القص والتجليد",
    machineNumber: "CT-004",
    description: "قص وتشكيل الكرتون المضلع حسب المقاسات",
    duration: "20-25 دقيقة",
    requirements: ["كرتون مضلع", "سكين قص", "مسطرة قياس"],
    finalLocation: "مخزن رقم 1 - ستاند 7 - رف رقم 4",
    finalLocationId: "م1-س7-ر4",
    instructions: [
      "قياس المقاسات المطلوبة",
      "ضبط ماكينة القص",
      "قص الكرتون بدقة",
      "فحص جودة القص",
      "نقل القطع إلى مخزن 1 - ستاند 7 - رف 4",
    ],
  },
  "B4": {
    stepId: "B4",
    stepName: "التجميع النهائي والتعبئة",
    machineName: "طاولة التجميع اليدوية",
    machineNumber: "AS-001",
    description: "تجميع جميع القطع وتعبئتها للتسليم",
    duration: "25-35 دقيقة",
    requirements: ["جميع القطع المجمعة", "مواد التعبئة", "شريط لاصق"],
    finalLocation: "مخزن رقم 1 - ستاند 7 - رف رقم 4",
    finalLocationId: "م1-س7-ر4",
    instructions: [
      "فحص جميع القطع المجمعة",
      "ترتيب القطع حسب التسلسل",
      "تغليف المنتج النهائي",
      "لصق ملصق التسليم",
      "نقل الطلب إلى مخزن رقم 1 - ستاند 7 - رف رقم 4",
    ],
  },
}

// Inventory locations simulation data
const inventoryLocations = [
  { id: "A1", type: "slovan", row: 1, col: 1, status: "available", item: "سلوفان لامع" },
  { id: "A2", type: "slovan", row: 1, col: 2, status: "available", item: "سلوفان مط" },
  { id: "A3", type: "material", row: 1, col: 3, status: "available", item: "ورق 80 جرام" },
  { id: "A4", type: "material", row: 1, col: 4, status: "available", item: "ورق 120 جرام" },
  { id: "B1", type: "slovan", row: 2, col: 1, status: "available", item: "سلوفان حراري" },
  { id: "B2", type: "material", row: 2, col: 2, status: "available", item: "كرتون مضلع" },
  { id: "B3", type: "material", row: 2, col: 3, status: "available", item: "ورق مصقول" },
  { id: "B4", type: "reserved", row: 2, col: 4, status: "reserved", item: "موقع التجميع" },
  { id: "C1", type: "material", row: 3, col: 1, status: "available", item: "حبر أسود" },
  { id: "C2", type: "material", row: 3, col: 2, status: "available", item: "حبر أزرق" },
  { id: "C3", type: "slovan", row: 3, col: 3, status: "available", item: "سلوفان UV" },
  { id: "C4", type: "material", row: 3, col: 4, status: "available", item: "ورق فاخر" },
]

export default function WorkOrderStepsPage() {
  const router = useRouter()
  const [currentSimulationStep, setCurrentSimulationStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [selectedLocations, setSelectedLocations] = useState<string[]>([])
  const [collectedItems, setCollectedItems] = useState<string[]>([])
  const [employeeView, setEmployeeView] = useState<"slovan" | "material" | "all">("all")
  const [selectedLocationDetail, setSelectedLocationDetail] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<string[]>([])
  /** Step indices (0-based) that user has completed by clicking; only the next index is clickable */
  const [completedStepIndices, setCompletedStepIndices] = useState<Set<number>>(new Set())

  // Simulation steps
  const simulationSteps = [
    {
      id: 0,
      title: "بدء الطلب - حجز الموقع النهائي",
      description: "النظام يحجز تلقائياً الموقع B4 للتجميع النهائي",
      highlightLocations: ["B4"],
      employeeView: "all" as const,
    },
    {
      id: 1,
      title: "شاشة موظف السلوفان",
      description: "الموظف يرى المواقع: A1 (سلوفان لامع) و C3 (سلوفان UV)",
      highlightLocations: ["A1", "C3"],
      employeeView: "slovan" as const,
    },
    {
      id: 2,
      title: "تجميع السلوفان",
      description: "الموظف يجمع القطع من المواقع المحددة",
      highlightLocations: ["A1", "C3"],
      employeeView: "slovan" as const,
      collect: ["A1", "C3"],
    },
    {
      id: 3,
      title: "شاشة موظف الخامة",
      description: "الموظف يرى المواقع: A3 (ورق 80 جرام) و B2 (كرتون مضلع)",
      highlightLocations: ["A3", "B2"],
      employeeView: "material" as const,
    },
    {
      id: 4,
      title: "تجميع الخامات",
      description: "الموظف يجمع الخامات من المواقع المحددة",
      highlightLocations: ["A3", "B2"],
      employeeView: "material" as const,
      collect: ["A3", "B2"],
    },
    {
      id: 5,
      title: "موقع التجميع النهائي",
      description: "جميع القطع تتجمع في الموقع B4 للمعالجة",
      highlightLocations: ["B4"],
      employeeView: "all" as const,
    },
  ]

  // Auto-play simulation
  useEffect(() => {
    if (!isPlaying) return
    
    const timer = setInterval(() => {
      setCurrentSimulationStep((prev) => {
        if (prev >= simulationSteps.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 3000)

    return () => clearInterval(timer)
  }, [isPlaying])

  // Update visualization based on current step
  useEffect(() => {
    const step = simulationSteps[currentSimulationStep]
    if (step) {
      setSelectedLocations(step.highlightLocations)
      setEmployeeView(step.employeeView)
      
      // Collect items if specified
      if (step.collect) {
        setTimeout(() => {
          setCollectedItems((prev) => [...prev, ...step.collect!])
        }, 1500)
      }
    }
  }, [currentSimulationStep])

  const handleReset = () => {
    setCurrentSimulationStep(0)
    setIsPlaying(false)
    setSelectedLocations([])
    setCollectedItems([])
    setEmployeeView("all")
    setCompletedSteps([])
    setCompletedStepIndices(new Set())
    setSelectedLocationDetail(null)
  }

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying)
  }

  const handleLocationClick = (_locationId: string) => {
    // Do not open modal; steps are advanced only via step number pills
  }

  const handleCompleteStep = (stepId: string) => {
    if (!completedSteps.includes(stepId)) {
      setCompletedSteps([...completedSteps, stepId])
      // Show success message
      if ((window as any).showToast) {
        (window as any).showToast(`تم إتمام الخطوة ${stepDetails[stepId].stepName} بنجاح`, "success")
      }
    }
    setSelectedLocationDetail(null)
  }

  const handleCloseDetail = () => {
    setSelectedLocationDetail(null)
  }

  const getLocationStyle = (location: typeof inventoryLocations[0]) => {
    const isHighlighted = selectedLocations.includes(location.id)
    const isCollected = collectedItems.includes(location.id)
    const isReserved = location.status === "reserved"
    const isCompleted = completedSteps.includes(location.id)
    const hasDetails = stepDetails[location.id] !== undefined
    
    // Filter based on employee view
    const shouldShow =
      employeeView === "all" ||
      (employeeView === "slovan" && location.type === "slovan") ||
      (employeeView === "material" && location.type === "material") ||
      location.status === "reserved"

    if (!shouldShow) {
      return "opacity-20 bg-gray-100 cursor-not-allowed"
    }

    if (isCompleted) {
      return "bg-gradient-to-br from-green-500 to-green-700 text-white border-4 border-green-300 shadow-2xl cursor-pointer hover:scale-105 transition-all"
    }

    if (isCollected) {
      return "bg-gradient-to-br from-green-400 to-green-600 text-white border-4 border-green-300 shadow-2xl scale-95 cursor-pointer hover:scale-100 transition-all"
    }

    if (isHighlighted) {
      const baseClass = hasDetails ? "cursor-pointer hover:scale-105" : ""
      if (location.type === "slovan") {
        return `bg-gradient-to-br from-blue-500 to-blue-700 text-white border-4 border-blue-300 shadow-2xl animate-pulse scale-110 ${baseClass} transition-all`
      }
      if (location.type === "material") {
        return `bg-gradient-to-br from-orange-500 to-orange-700 text-white border-4 border-orange-300 shadow-2xl animate-pulse scale-110 ${baseClass} transition-all`
      }
      if (isReserved) {
        return `bg-gradient-to-br from-orange-500 to-orange-700 text-white border-4 border-orange-300 shadow-2xl animate-pulse scale-110 ${baseClass} transition-all`
      }
    }

    if (isReserved) {
      const cursorClass = hasDetails ? "cursor-pointer hover:scale-105" : "cursor-default"
      return `bg-gradient-to-br from-orange-400 to-orange-600 text-white border-2 border-orange-300 shadow-lg ${cursorClass} transition-all`
    }

    if (location.type === "slovan") {
      const cursorClass = hasDetails ? "cursor-pointer hover:scale-105 hover:shadow-2xl" : "cursor-default hover:shadow-xl"
      return `bg-gradient-to-br from-blue-100 to-blue-200 border-2 border-blue-300 ${cursorClass} transition-all`
    }

    if (location.type === "material") {
      const cursorClass = hasDetails ? "cursor-pointer hover:scale-105 hover:shadow-2xl" : "cursor-default hover:shadow-xl"
      return `bg-gradient-to-br from-orange-100 to-orange-200 border-2 border-orange-300 ${cursorClass} transition-all`
    }

    return "bg-gray-100 border-2 border-gray-300 cursor-default"
  }

  const currentStep = simulationSteps[currentSimulationStep]

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800 shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                className="gap-2 bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm"
              >
                <ArrowRight className="h-4 w-4" />
                رجوع
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                  <Monitor className="h-8 w-8" />
                  محاكاة الخطوات التفصيلية
                </h1>
                <p className="text-white/90 text-sm font-medium">
                  مشاهدة حية لسير العمل على الطلبات
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Control Panel */}
        <Card className="border-0 bg-gradient-to-r from-slate-800 to-slate-700 shadow-2xl rounded-2xl overflow-hidden">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <Button
                  onClick={handlePlayPause}
                  className={`gap-2 text-lg px-6 py-6 rounded-xl shadow-xl transition-all ${
                    isPlaying
                      ? "bg-gradient-to-r from-orange-500 to-orange-700 hover:from-orange-600 hover:to-orange-800"
                      : "bg-gradient-to-r from-green-500 to-green-700 hover:from-green-600 hover:to-green-800"
                  }`}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-6 w-6" />
                      إيقاف
                    </>
                  ) : (
                    <>
                      <Play className="h-6 w-6" />
                      تشغيل
                    </>
                  )}
                </Button>
                <Button
                  onClick={handleReset}
                  variant="outline"
                  className="gap-2 text-lg px-6 py-6 rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-6 w-6" />
                  إعادة
                </Button>
              </div>
              
              <div className="text-center flex-1">
                <div className="text-white/60 text-sm mb-1">الخطوة الحالية</div>
                <div className="text-2xl font-bold text-white">
                  {currentSimulationStep + 1} / {simulationSteps.length}
                </div>
              </div>

              <div className="flex gap-2 items-center flex-wrap justify-center">
                {simulationSteps.map((_, idx) => {
                  const isCompleted = completedStepIndices.has(idx)
                  const isClickable = completedStepIndices.size === idx
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (!isClickable) return
                        setCompletedStepIndices((prev) => new Set(prev).add(idx))
                        setCurrentSimulationStep(idx)
                        setSelectedLocations(simulationSteps[idx].highlightLocations)
                        setEmployeeView(simulationSteps[idx].employeeView)
                        if (simulationSteps[idx].collect) {
                          setCollectedItems((prev) => [...prev, ...simulationSteps[idx].collect!])
                        }
                      }}
                      disabled={!isClickable}
                      className={`flex items-center justify-center gap-1 h-10 min-w-[2.5rem] px-3 rounded-xl font-bold text-sm transition-all ${
                        isCompleted
                          ? "bg-gradient-to-r from-green-500 to-green-700 text-white shadow-lg cursor-default"
                          : isClickable
                          ? "bg-gradient-to-r from-blue-400 to-blue-600 text-white shadow-lg hover:scale-105 cursor-pointer"
                          : "bg-white/20 text-white/50 cursor-not-allowed"
                      }`}
                    >
                      {idx + 1}
                      {isCompleted && <CheckCircle2 className="h-4 w-4" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Current Step Information */}
        <Card className="border-0 bg-gradient-to-r from-slate-700 to-slate-600 shadow-2xl rounded-2xl overflow-hidden">
          <CardContent className="p-6">
            <div className="text-center space-y-3">
              <div className="inline-flex p-4 bg-white/20 rounded-2xl backdrop-blur-sm">
                <Eye className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-white">{currentStep.title}</h2>
              <p className="text-white/90 text-lg max-w-3xl mx-auto">{currentStep.description}</p>
              
              {/* Employee View Indicator */}
              <div className="flex items-center justify-center gap-3 pt-4">
                <Monitor className="h-5 w-5 text-white/80" />
                <span className="text-white/80 font-medium">
                  {employeeView === "slovan" && "شاشة موظف السلوفان"}
                  {employeeView === "material" && "شاشة موظف الخامة"}
                  {employeeView === "all" && "عرض شامل للمخزن"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Warehouse Simulation Grid */}
        <Card className="border-0 bg-white shadow-2xl rounded-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-slate-700 to-slate-600 p-6 border-b-4 border-slate-500">
            <div className="flex items-center justify-center gap-3">
              <Warehouse className="h-6 w-6 text-white" />
              <h3 className="text-2xl font-bold text-white">خريطة المخزن التفاعلية</h3>
            </div>
          </div>
          
          <CardContent className="p-8 bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="grid grid-cols-4 gap-6 max-w-4xl mx-auto">
              {inventoryLocations.map((location) => {
                const isHighlighted = selectedLocations.includes(location.id)
                const isCollected = collectedItems.includes(location.id)
                const isCompleted = completedSteps.includes(location.id)
                const hasDetails = stepDetails[location.id] !== undefined
                
                return (
                  <div
                    key={location.id}
                    onClick={() => handleLocationClick(location.id)}
                    className={`relative aspect-square rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-all duration-500 ${getLocationStyle(
                      location
                    )}`}
                  >
                    {/* Location ID Badge */}
                    <div className="absolute top-2 right-2 px-2 py-1 bg-black/20 backdrop-blur-sm rounded-lg text-xs font-bold">
                      {location.id}
                    </div>

                    {/* Clickable Indicator for items with details */}
                    {hasDetails && !isCompleted && (
                      <div className="absolute top-2 left-2 px-2 py-1 bg-blue-500 backdrop-blur-sm rounded-lg animate-pulse">
                        <Info className="h-4 w-4 text-white" />
                      </div>
                    )}

                    {/* Item Icon */}
                    <div className="mb-2">
                      {location.type === "slovan" && <Layers className="h-10 w-10 mx-auto" />}
                      {location.type === "material" && <Package className="h-10 w-10 mx-auto" />}
                      {location.status === "reserved" && <MapPin className="h-10 w-10 mx-auto" />}
                    </div>

                    {/* Item Name */}
                    <div className="text-sm font-bold leading-tight">
                      {location.item}
                    </div>

                    {/* Status Indicators */}
                    {isHighlighted && !isCollected && !isCompleted && (
                      <div className="absolute -top-2 -right-2 animate-ping">
                        <MousePointer className="h-6 w-6 text-orange-400" />
                      </div>
                    )}

                    {isCompleted && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm rounded-2xl">
                        <CheckCircle2 className="h-16 w-16 text-white drop-shadow-lg" />
                      </div>
                    )}

                    {isCollected && !isCompleted && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm rounded-2xl">
                        <CheckCircle2 className="h-12 w-12 text-white" />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Legend */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700"></div>
                <span className="text-sm font-medium text-slate-700">سلوفان</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-orange-500 to-orange-700"></div>
                <span className="text-sm font-medium text-slate-700">خامات</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-orange-500 to-orange-700"></div>
                <span className="text-sm font-medium text-slate-700">موقع التجميع</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-white" />
                </div>
                <span className="text-sm font-medium text-slate-700">مكتمل</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-blue-500 flex items-center justify-center animate-pulse">
                  <Info className="h-4 w-4 text-white" />
                </div>
                <span className="text-sm font-medium text-slate-700">اضغط للتفاصيل</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Collection Status */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="border-0 bg-gradient-to-br from-blue-500 to-blue-700 shadow-xl rounded-2xl overflow-hidden">
            <CardContent className="p-6 text-center">
              <Layers className="h-12 w-12 text-white mx-auto mb-3" />
              <h3 className="text-2xl font-bold text-white mb-2">السلوفان</h3>
              <div className="text-4xl font-bold text-white">
                {collectedItems.filter((id) => {
                  const loc = inventoryLocations.find((l) => l.id === id)
                  return loc?.type === "slovan"
                }).length}
                /2
              </div>
              <p className="text-blue-100 mt-2">قطعة مجمعة</p>
            </CardContent>
          </Card>

          <Card className="border-0 bg-gradient-to-br from-orange-500 to-orange-700 shadow-xl rounded-2xl overflow-hidden">
            <CardContent className="p-6 text-center">
              <Package className="h-12 w-12 text-white mx-auto mb-3" />
              <h3 className="text-2xl font-bold text-white mb-2">الخامات</h3>
              <div className="text-4xl font-bold text-white">
                {collectedItems.filter((id) => {
                  const loc = inventoryLocations.find((l) => l.id === id)
                  return loc?.type === "material"
                }).length}
                /2
              </div>
              <p className="text-orange-100 mt-2">قطعة مجمعة</p>
            </CardContent>
          </Card>

          <Card className="border-0 bg-gradient-to-br from-orange-500 to-orange-700 shadow-xl rounded-2xl overflow-hidden">
            <CardContent className="p-6 text-center">
              <ClipboardCheck className="h-12 w-12 text-white mx-auto mb-3" />
              <h3 className="text-2xl font-bold text-white mb-2">الخطوات المكتملة</h3>
              <div className="text-4xl font-bold text-white">
                {completedSteps.length}/5
              </div>
              <p className="text-orange-100 mt-2">
                {completedSteps.length === 5 ? "✨ جميع الخطوات مكتملة!" : "قيد التنفيذ"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 bg-gradient-to-br from-green-500 to-green-700 shadow-xl rounded-2xl overflow-hidden">
            <CardContent className="p-6 text-center">
              <CheckCircle2 className="h-12 w-12 text-white mx-auto mb-3" />
              <h3 className="text-2xl font-bold text-white mb-2">الإجمالي</h3>
              <div className="text-4xl font-bold text-white">
                {collectedItems.length}/4
              </div>
              <p className="text-green-100 mt-2">
                {collectedItems.length === 4 ? "✨ مكتمل!" : "قيد التجميع"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Step Detail Modal */}
        {selectedLocationDetail && stepDetails[selectedLocationDetail] && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto border-0 shadow-2xl rounded-3xl animate-in zoom-in-95 duration-300">
              {/* Modal Header */}
              <div className="sticky top-0 z-10 bg-gradient-to-r from-slate-800 via-slate-700 to-slate-600 p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h2 className="text-3xl font-bold text-white mb-2">
                      {stepDetails[selectedLocationDetail].stepName}
                    </h2>
                    <p className="text-white/90 text-lg">
                      {stepDetails[selectedLocationDetail].description}
                    </p>
                  </div>
                  <Button
                    onClick={handleCloseDetail}
                    variant="ghost"
                    size="icon"
                    className="text-white hover:bg-white/20 rounded-full"
                  >
                    <X className="h-6 w-6" />
                  </Button>
                </div>
              </div>

              <CardContent className="p-8 space-y-6">
                {/* Machine Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-blue-100 shadow-lg rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-blue-600 rounded-xl">
                          <Cpu className="h-6 w-6 text-white" />
                        </div>
                        <div>
                          <div className="text-sm text-blue-600 font-semibold">الماكينة المستخدمة</div>
                          <div className="text-2xl font-bold text-slate-900">
                            {stepDetails[selectedLocationDetail].machineName}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-blue-300">
                        <span className="text-slate-600 font-medium">رقم الماكينة:</span>
                        <span className="text-xl font-bold text-blue-600">
                          {stepDetails[selectedLocationDetail].machineNumber}
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-orange-100 shadow-lg rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-orange-600 rounded-xl">
                          <Clock className="h-6 w-6 text-white" />
                        </div>
                        <div>
                          <div className="text-sm text-orange-600 font-semibold">المدة المتوقعة</div>
                          <div className="text-2xl font-bold text-slate-900">
                            {stepDetails[selectedLocationDetail].duration}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-orange-300">
                        <AlertCircle className="h-5 w-5 text-orange-600" />
                        <span className="text-slate-600 font-medium">انتبه للوقت</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Requirements Section */}
                <Card className="border-2 border-blue-200 bg-gradient-to-br from-slate-50 to-blue-50 shadow-lg rounded-2xl overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-3 bg-blue-600 rounded-xl">
                        <Package className="h-6 w-6 text-white" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900">المتطلبات الأساسية</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {stepDetails[selectedLocationDetail].requirements.map((req, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 px-4 py-3 bg-white rounded-xl border-2 border-blue-300 shadow-sm hover:shadow-md transition-shadow"
                        >
                          <CheckCircle2 className="h-5 w-5 text-blue-600 flex-shrink-0" />
                          <span className="text-slate-800 font-medium">{req}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Instructions Section */}
                <Card className="border-2 border-green-200 bg-gradient-to-br from-green-50 to-green-100 shadow-lg rounded-2xl overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-3 bg-green-600 rounded-xl">
                        <FileText className="h-6 w-6 text-white" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900">خطوات التنفيذ</h3>
                    </div>
                    <div className="space-y-3">
                      {stepDetails[selectedLocationDetail].instructions.map((instruction, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-4 px-4 py-4 bg-white rounded-xl border-2 border-green-300 shadow-sm hover:shadow-md transition-all hover:scale-[1.02]"
                        >
                          <div className="flex-shrink-0 w-8 h-8 bg-green-600 rounded-full flex items-center justify-center text-white font-bold">
                            {idx + 1}
                          </div>
                          <p className="text-slate-800 font-medium leading-relaxed pt-1">{instruction}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Final Location Section */}
                <Card className="border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-orange-100 shadow-lg rounded-2xl overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-3 bg-orange-600 rounded-xl">
                        <Target className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900">الموقع النهائي للناتج</h3>
                        <p className="text-slate-600">ضع الناتج في الموقع التالي</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 px-6 py-4 bg-white rounded-xl border-2 border-orange-300 shadow-md">
                      <MapPin className="h-8 w-8 text-orange-600" />
                      <div className="flex-1">
                        <div className="text-sm text-slate-600 font-medium">الموقع</div>
                        <div className="text-2xl font-bold text-slate-900">
                          {stepDetails[selectedLocationDetail].finalLocation}
                        </div>
                      </div>
                      <div className="px-4 py-2 bg-orange-600 text-white rounded-lg font-bold text-lg">
                        {stepDetails[selectedLocationDetail].finalLocationId}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 pt-4">
                  <Button
                    onClick={() => handleCompleteStep(selectedLocationDetail)}
                    disabled={completedSteps.includes(selectedLocationDetail)}
                    className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-bold text-lg py-6 rounded-xl shadow-xl hover:shadow-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {completedSteps.includes(selectedLocationDetail) ? (
                      <>
                        <CheckCircle2 className="h-6 w-6 ml-2" />
                        تم إتمام الخطوة
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-6 w-6 ml-2" />
                        إتمام الخطوة
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={handleCloseDetail}
                    variant="outline"
                    className="flex-1 sm:flex-initial border-2 border-slate-300 hover:bg-slate-100 font-bold text-lg py-6 rounded-xl"
                  >
                    إغلاق
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Completed Steps Summary */}
        {completedSteps.length > 0 && (
          <Card className="border-0 bg-gradient-to-r from-green-600 to-green-700 shadow-2xl rounded-2xl overflow-hidden">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-4 text-white">
                <CheckCircle2 className="h-8 w-8" />
                <h3 className="text-2xl font-bold">الخطوات المكتملة ({completedSteps.length})</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {completedSteps.map((stepId) => {
                  const detail = stepDetails[stepId]
                  if (!detail) return null
                  return (
                    <div
                      key={stepId}
                      className="p-4 bg-white/20 backdrop-blur-sm rounded-xl border-2 border-white/30 hover:bg-white/30 transition-all cursor-pointer"
                      onClick={() => setSelectedLocationDetail(stepId)}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <div className="px-2 py-1 bg-white/30 rounded-lg text-sm font-bold text-white">
                          {stepId}
                        </div>
                        <CheckCircle2 className="h-5 w-5 text-white" />
                      </div>
                      <div className="text-white font-bold mb-1">{detail.stepName}</div>
                      <div className="text-white/80 text-sm">{detail.machineName}</div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Info Panel */}
        <Card className="border-0 bg-white shadow-2xl rounded-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-slate-700 to-slate-600 p-6">
            <div className="flex items-center gap-3 text-white">
              <Sparkles className="h-6 w-6" />
              <h3 className="text-xl font-bold">كيف يعمل النظام</h3>
            </div>
          </div>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg mt-1">
                    <Layers className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-1">موظف السلوفان</h4>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      يرى فقط مواقع السلوفان المطلوبة (المربعات الزرقاء) ويتجاهل باقي المواقع
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg mt-1">
                    <Package className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-1">موظف الخامة</h4>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      يرى فقط مواقع الخامات المطلوبة (المربعات البرتقالية) ويتجاهل باقي المواقع
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg mt-1">
                    <Info className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-1">اضغط على البطاقات</h4>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      اضغط على أي بطاقة بها أيقونة <Info className="h-4 w-4 inline" /> لمشاهدة التفاصيل الكاملة
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-orange-100 rounded-lg mt-1">
                    <MapPin className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-1">الموقع المحجوز</h4>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      يتم حجز موقع تلقائياً (B4) لتجميع جميع القطع النهائية
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 bg-green-100 rounded-lg mt-1">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-1">التأكيد والإتمام</h4>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      بعد الانتهاء من الخطوة، اضغط زر "إتمام الخطوة" لتسجيل الإنجاز
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 bg-orange-100 rounded-lg mt-1">
                    <Cpu className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-1">معلومات الماكينة</h4>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      كل خطوة تحتوي على اسم ورقم الماكينة المطلوبة والمتطلبات
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
