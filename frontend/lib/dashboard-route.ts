export type DashboardLocation = {
  mainTab: string
  subtab: string
  nested: string
}

const DASHBOARD_MAIN_TABS = new Set([
  "home",
  "employees",
  "operations",
  "clients",
  "tax",
  "marketing",
  "accounts",
  "finance",
  "suppliers",
  "stores",
  "machines",
  "machine-screens",
  "pending-work-orders",
  "reports",
  "company-info",
  "public-forms",
])

/** First path segments that already belong to real Next.js pages. */
export const RESERVED_APP_SEGMENTS = new Set([
  "work-order",
  "machine-screens",
  "machine-screen",
  "machines",
  "discover",
  "operations-monitoring",
  "main-inventory",
  "products",
  "backend",
])

const MAIN_TAB_TO_PATH: Record<string, string> = {
  machines: "machines-board",
  "machine-screens": "machine-screens-board",
}

const PATH_TO_MAIN_TAB: Record<string, string> = {
  "machines-board": "machines",
  "machine-screens-board": "machine-screens",
}

export function isDashboardPath(slug: string[] | undefined): boolean {
  if (!slug || slug.length === 0) return true
  if (slug.length > 3) return false
  const head = decodeURIComponent(slug[0] || "")
  if (RESERVED_APP_SEGMENTS.has(head)) return false
  const mainTab = PATH_TO_MAIN_TAB[head] || head
  return DASHBOARD_MAIN_TABS.has(mainTab)
}

export function isDashboardPathname(pathname: string): boolean {
  const slug = pathname.split("/").filter(Boolean)
  return isDashboardPath(slug)
}

export function parseDashboardPath(pathname: string): DashboardLocation | null {
  const slug = pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part))
  if (!isDashboardPath(slug)) return null
  if (slug.length === 0) return { mainTab: "home", subtab: "", nested: "" }
  const mainTab = PATH_TO_MAIN_TAB[slug[0]] || slug[0]
  return {
    mainTab,
    subtab: slug[1] || "",
    nested: slug[2] || "",
  }
}

export function buildDashboardPath(location: DashboardLocation): string {
  if (!location.mainTab || location.mainTab === "home") return "/"
  const head = MAIN_TAB_TO_PATH[location.mainTab] || location.mainTab
  const parts = [head]
  if (location.subtab) parts.push(location.subtab)
  if (location.subtab && location.nested) parts.push(location.nested)
  return `/${parts.map((part) => encodeURIComponent(part)).join("/")}`
}
