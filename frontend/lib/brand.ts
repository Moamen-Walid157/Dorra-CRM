/** Local brand mark — `frontend/public/logo.png`. */
export const BRAND_LOGO_PATH = "/logo.png"
export const BRAND_NAME = "Dorra"
export const BRAND_NAME_AR = "دراء للطباعة"

/** Absolute URL for print iframes and PDF (same origin). */
export function brandLogoAbsoluteUrl(): string {
  if (typeof window === "undefined") return BRAND_LOGO_PATH
  return `${window.location.origin}${BRAND_LOGO_PATH}`
}
