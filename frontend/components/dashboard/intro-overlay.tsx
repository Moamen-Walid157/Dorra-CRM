"use client"

import { useEffect, useState } from "react"
import { BRAND_LOGO_PATH, BRAND_NAME, BRAND_NAME_AR } from "@/lib/brand"

type BrandLoadingScreenProps = {
  message?: string
  /** When false, stays visible (auth/permissions gate). Default true for intro. */
  autoHide?: boolean
  durationMs?: number
}

/** Full-screen brand splash — used for intro and auth loading. */
export function BrandLoadingScreen({
  message = "جاري تحميل لوحة التحكم",
  autoHide = false,
  durationMs = 1400,
}: BrandLoadingScreenProps) {
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    if (!autoHide) return
    const timer = setTimeout(() => setIsVisible(false), durationMs)
    return () => clearTimeout(timer)
  }, [autoHide, durationMs])

  if (autoHide && !isVisible) return null

  return (
    <div
      className={`fixed inset-0 z-[9998] flex items-center justify-center overflow-hidden ${
        autoHide
          ? `transition-opacity duration-700 ${isVisible ? "opacity-100" : "opacity-0 pointer-events-none"}`
          : ""
      }`}
      style={{
        background:
          "linear-gradient(145deg, #f6f2fb 0%, #eef8f5 42%, #f4f0fa 72%, #e8eef8 100%)",
      }}
    >
      {/* Soft brand atmosphere */}
      <div
        className="pointer-events-none absolute -top-24 -right-16 h-[28rem] w-[28rem] rounded-full opacity-50 blur-[100px]"
        style={{ background: "radial-gradient(circle, #7d4db5 0%, transparent 68%)" }}
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-20 h-[30rem] w-[30rem] rounded-full opacity-45 blur-[110px]"
        style={{ background: "radial-gradient(circle, #24b094 0%, transparent 68%)" }}
      />
      <div
        className="pointer-events-none absolute top-1/3 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full opacity-30 blur-[80px]"
        style={{ background: "radial-gradient(circle, #4e2775 0%, transparent 70%)" }}
      />

      {/* Frosted glass field */}
      <div
        className="pointer-events-none absolute inset-0 bg-white/30"
        style={{
          backdropFilter: "blur(28px) saturate(1.25)",
          WebkitBackdropFilter: "blur(28px) saturate(1.25)",
        }}
      />

      {/* Fine grain */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-7 px-6">
        <div className="animate-float">
          <div className="relative flex h-48 w-48 items-center justify-center">
            {/* Soft aura */}
            <div
              className="absolute h-56 w-56 rounded-full opacity-60 blur-2xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(125,77,181,0.35) 0%, rgba(36,176,148,0.22) 45%, transparent 70%)",
              }}
            />

            {/* Rotating premium ring */}
            <div
              className="brand-loader-spin absolute inset-0 rounded-[2rem] p-[2px] opacity-80"
              style={{
                background:
                  "conic-gradient(from 210deg, transparent 0%, #7d4db5 28%, #24b094 52%, transparent 78%)",
                WebkitMask:
                  "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                WebkitMaskComposite: "xor",
                maskComposite: "exclude",
              }}
            />

            {/* Glass logo plate */}
            <div
              className="relative overflow-hidden rounded-[1.65rem] p-[1px]"
              style={{
                background:
                  "linear-gradient(145deg, rgba(255,255,255,0.95), rgba(255,255,255,0.35))",
                boxShadow:
                  "0 24px 60px rgba(78,39,117,0.18), 0 8px 24px rgba(36,176,148,0.12), inset 0 1px 0 rgba(255,255,255,0.85)",
              }}
            >
              <div className="overflow-hidden rounded-[1.55rem] bg-white/55 backdrop-blur-md">
                <img
                  src={BRAND_LOGO_PATH}
                  alt={BRAND_NAME}
                  width={160}
                  height={160}
                  className="h-40 w-40 object-cover"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 text-center">
          <p className="gradient-text text-[15px] font-semibold tracking-wide">
            {BRAND_NAME_AR}
          </p>
          <p className="text-sm font-medium text-[#5c4f6e]">{message}</p>

          {/* Slim progress shimmer */}
          <div className="mt-1 h-[3px] w-36 overflow-hidden rounded-full bg-[rgba(78,39,117,0.12)]">
            <div
              className="brand-loader-shimmer h-full w-1/2 rounded-full"
              style={{
                background: "linear-gradient(90deg, #4e2775, #24b094, #7d4db5)",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function IntroOverlay() {
  return <BrandLoadingScreen autoHide message="جاري تحميل لوحة التحكم" />
}
