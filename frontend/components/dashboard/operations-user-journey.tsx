"use client"

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"
import { createPortal } from "react-dom"
import {
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Route,
  Sparkles,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  resolveOperationsJourney,
  type UserJourney,
} from "@/lib/operations-user-journeys"

type Props = {
  subtab: string
  nestedSubtab?: string
  className?: string
}

const SEEN_PREFIX = "dorra-ops-journey-seen:"
const PAD = 10
const POPUP_GAP = 14
const POPUP_W = 380

type SpotlightRect = {
  top: number
  left: number
  width: number
  height: number
}

type TourSlide = {
  title: string
  body: string
  tip?: string
  highlight?: string
}

function buildSlides(journey: UserJourney): TourSlide[] {
  const slides: TourSlide[] = [
    {
      title: "مرحباً — دليل سريع لهذه الشاشة",
      body: journey.summary,
      tip: "الجولة قصيرة ويمكن تخطيها أو إعادة تشغيلها من زر «رحلة الموظف» في أي وقت.",
      highlight: journey.highlight,
    },
    ...journey.steps.map((s) => ({
      title: s.title,
      body: s.detail,
      highlight: s.highlight,
    })),
  ]
  if (journey.tip) {
    slides.push({
      title: "ملاحظة مهمة",
      body: journey.tip,
      tip: "يمكنك إعادة هذه الجولة من زر المساعدة أعلى الصفحة.",
    })
  }
  return slides
}

function resolveHighlight(selector?: string): Element | null {
  if (!selector || typeof document === "undefined") return null
  try {
    const nodes = document.querySelectorAll(selector)
    for (const el of Array.from(nodes)) {
      const r = el.getBoundingClientRect()
      if (r.width > 2 && r.height > 2) return el
    }
  } catch {
    /* invalid selector */
  }
  return null
}

function measureSpotlight(el: Element): SpotlightRect {
  const r = el.getBoundingClientRect()
  const left = Math.max(0, r.left - PAD)
  const top = Math.max(0, r.top - PAD)
  return {
    top,
    left,
    width: Math.min(window.innerWidth - left, r.width + PAD * 2),
    height: Math.min(window.innerHeight - top, r.height + PAD * 2),
  }
}

function popupPlacement(spot: SpotlightRect | null): CSSProperties {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200
  const vh = typeof window !== "undefined" ? window.innerHeight : 800

  if (!spot) {
    return {
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      width: `min(${POPUP_W}px, calc(100vw - 2rem))`,
      zIndex: 10050,
    }
  }

  const spaceBelow = vh - (spot.top + spot.height)
  const spaceAbove = spot.top
  const preferBelow = spaceBelow >= 240 || spaceBelow >= spaceAbove

  let top = preferBelow
    ? spot.top + spot.height + POPUP_GAP
    : Math.max(16, spot.top - POPUP_GAP - 220)

  let left = spot.left + spot.width - POPUP_W
  if (spot.width < POPUP_W) {
    left = spot.left + spot.width / 2 - POPUP_W / 2
  }
  left = Math.max(16, Math.min(left, vw - POPUP_W - 16))

  if (top + 260 > vh) top = Math.max(16, vh - 280)
  if (top < 16) top = 16

  return {
    position: "fixed",
    top,
    left,
    width: `min(${POPUP_W}px, calc(100vw - 2rem))`,
    zIndex: 10050,
  }
}

export function OperationsUserJourney({ subtab, nestedSubtab = "", className }: Props) {
  const journey = resolveOperationsJourney(subtab, nestedSubtab)
  if (!journey) return null
  return <JourneyTour journey={journey} className={className} />
}

function JourneyTour({ journey, className }: { journey: UserJourney; className?: string }) {
  const slides = useMemo(() => buildSlides(journey), [journey])
  const seenKey = SEEN_PREFIX + journey.id
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [mounted, setMounted] = useState(false)
  const [spot, setSpot] = useState<SpotlightRect | null>(null)

  const total = slides.length
  const isLast = step >= total - 1
  const isFirst = step <= 0
  const current = slides[step] ?? slides[0]

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    setStep(0)
    try {
      setOpen(localStorage.getItem(seenKey) !== "1")
    } catch {
      setOpen(true)
    }
  }, [seenKey])

  const close = useCallback(
    (markSeen: boolean) => {
      setOpen(false)
      setSpot(null)
      if (markSeen) {
        try {
          localStorage.setItem(seenKey, "1")
        } catch {
          /* ignore */
        }
      }
    },
    [seenKey],
  )

  const next = useCallback(() => {
    if (isLast) {
      close(true)
      return
    }
    setStep((s) => Math.min(s + 1, total - 1))
  }, [close, isLast, total])

  const prev = useCallback(() => {
    setStep((s) => Math.max(s - 1, 0))
  }, [])

  const openTour = () => {
    setStep(0)
    setOpen(true)
  }

  const updateSpotlight = useCallback(() => {
    const el = resolveHighlight(current?.highlight)
    if (!el) {
      setSpot(null)
      return
    }
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" })
    requestAnimationFrame(() => {
      setSpot(measureSpotlight(el))
    })
  }, [current?.highlight])

  useLayoutEffect(() => {
    if (!open) {
      setSpot(null)
      return
    }
    updateSpotlight()
    const t = window.setTimeout(updateSpotlight, 380)
    window.addEventListener("resize", updateSpotlight)
    window.addEventListener("scroll", updateSpotlight, true)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener("resize", updateSpotlight)
      window.removeEventListener("scroll", updateSpotlight, true)
    }
  }, [open, step, updateSpotlight])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        close(true)
      } else if (e.key === "Enter" || e.key === "ArrowLeft") {
        e.preventDefault()
        next()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        prev()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, next, prev, close])

  const vw = typeof window !== "undefined" ? window.innerWidth : 0
  const vh = typeof window !== "undefined" ? window.innerHeight : 0
  const blurPane = "fixed z-[10040] bg-slate-900/50 backdrop-blur-[3px] pointer-events-auto"

  const overlay =
    open && mounted
      ? createPortal(
          <div dir="rtl" role="dialog" aria-modal="true" aria-labelledby="ops-tour-title">
            {!spot && (
              <button
                type="button"
                className="fixed inset-0 z-[10040] bg-slate-900/50 backdrop-blur-[3px]"
                aria-label="إغلاق"
                onClick={() => close(true)}
              />
            )}

            {spot && (
              <>
                <div
                  className={blurPane}
                  style={{ top: 0, left: 0, width: "100%", height: Math.max(0, spot.top) }}
                  onClick={() => close(true)}
                  aria-hidden
                />
                <div
                  className={blurPane}
                  style={{
                    top: spot.top + spot.height,
                    left: 0,
                    width: "100%",
                    height: Math.max(0, vh - spot.top - spot.height),
                  }}
                  onClick={() => close(true)}
                  aria-hidden
                />
                <div
                  className={blurPane}
                  style={{
                    top: spot.top,
                    left: 0,
                    width: Math.max(0, spot.left),
                    height: spot.height,
                  }}
                  onClick={() => close(true)}
                  aria-hidden
                />
                <div
                  className={blurPane}
                  style={{
                    top: spot.top,
                    left: spot.left + spot.width,
                    width: Math.max(0, vw - spot.left - spot.width),
                    height: spot.height,
                  }}
                  onClick={() => close(true)}
                  aria-hidden
                />
                <div
                  className="fixed z-[10045] pointer-events-none rounded-2xl ring-2 ring-[#7d4db5] ring-offset-2 ring-offset-transparent shadow-[0_0_0_6px_rgba(78,39,117,0.22)] transition-all duration-300"
                  style={{
                    top: spot.top,
                    left: spot.left,
                    width: spot.width,
                    height: spot.height,
                  }}
                  aria-hidden
                />
              </>
            )}

            <div
              className="overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200"
              style={popupPlacement(spot)}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pt-5 pb-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4e2775] text-white shadow-md shadow-[#4e2775]/25">
                    {step === 0 ? <Sparkles className="h-5 w-5" /> : <Route className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 text-right">
                    <p className="text-[11px] font-bold tracking-wide text-[#4e2775]">
                      التشغيل · جولة إرشادية
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      الخطوة {step + 1} من {total}
                    </p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {journey.title.replace(/^رحلة الموظف —\s*/, "")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => close(true)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="إغلاق الجولة"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="px-5 py-5 space-y-4 text-right">
                <h2 id="ops-tour-title" className="text-xl font-bold text-slate-900 leading-snug">
                  {current.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{current.body}</p>
                {current.tip && (
                  <div className="flex gap-2 rounded-xl bg-[#f5f0fa] border border-[#e8dff5] px-3 py-2.5 text-[#351a52]">
                    <Lightbulb className="h-4 w-4 shrink-0 mt-0.5 text-[#4e2775]" />
                    <p className="text-xs leading-relaxed">{current.tip}</p>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 px-5 py-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5" aria-hidden>
                    {slides.map((_, i) => (
                      <span
                        key={i}
                        className={cn(
                          "h-2 rounded-full transition-all",
                          i === step
                            ? "w-6 bg-[#4e2775]"
                            : i < step
                              ? "w-2 bg-[#24b094]"
                              : "w-2 bg-slate-200",
                        )}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {!isFirst && (
                      <Button type="button" variant="outline" size="sm" onClick={prev} className="gap-1">
                        <ChevronRight className="h-4 w-4" />
                        السابق
                      </Button>
                    )}
                    {isFirst && (
                      <Button type="button" variant="outline" size="sm" onClick={() => close(true)}>
                        تخطي
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      onClick={next}
                      className="gap-1 bg-[#4e2775] hover:bg-[#3a1d58] text-white"
                    >
                      {isLast ? "ابدأ العمل" : "التالي"}
                      {!isLast && <ChevronLeft className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] text-center text-slate-400">
                  لوحة المفاتيح: Enter أو ← التالي · → السابق · Esc إغلاق
                </p>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <div dir="rtl" className={cn("mb-3", className)}>
      <button
        type="button"
        onClick={openTour}
        className="inline-flex items-center gap-2 rounded-full border border-[#e8dff5] bg-gradient-to-l from-[#f8f5fc] to-[#f0faf7] px-3 py-1.5 text-sm font-semibold text-[#4e2775] shadow-sm transition hover:border-[#4e2775]/40 hover:shadow-md"
      >
        <HelpCircle className="h-4 w-4" />
        رحلة الموظف — جولة سريعة
      </button>
      {overlay}
    </div>
  )
}
