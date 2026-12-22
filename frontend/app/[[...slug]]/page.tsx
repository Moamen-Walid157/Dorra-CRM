import { notFound } from "next/navigation"
import DashboardApp from "@/components/dashboard/dashboard-app"
import { isDashboardPath } from "@/lib/dashboard-route"

export default async function DashboardRoute({
  params,
}: {
  params: Promise<{ slug?: string[] }>
}) {
  const { slug = [] } = await params
  if (!isDashboardPath(slug)) notFound()
  return <DashboardApp />
}
