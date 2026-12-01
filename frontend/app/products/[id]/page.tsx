import type { Metadata } from "next"
import { ProductPublicView, type PublicProduct } from "./product-public-view"

function getApiBase(): string {
  const backend = process.env.BACKEND_URL
  if (backend && backend.startsWith("http")) {
    return `${backend.replace(/\/$/, "")}/api`
  }
  const pub = process.env.NEXT_PUBLIC_API_URL
  if (pub && pub.startsWith("http")) {
    return pub.replace(/\/$/, "")
  }
  return "http://127.0.0.1:8000/api"
}

async function getProduct(id: string): Promise<PublicProduct | null> {
  const base = getApiBase()
  const res = await fetch(`${base}/public/products/${id}`, {
    next: { revalidate: 60 },
  })
  if (!res.ok) return null
  const data = (await res.json()) as PublicProduct
  return data
}

function ProductNotFound() {
  return (
    <div style={{ textAlign: "center", padding: "4rem 1rem", fontFamily: "Arial, sans-serif" }} dir="rtl">
      <p style={{ fontSize: "48px", marginBottom: "1rem" }}>404</p>
      <h1 style={{ fontSize: "20px", color: "#444", marginBottom: "0.5rem" }}>المنتج غير موجود</h1>
      <p style={{ color: "#888", fontSize: "14px" }}>هذا الباركود لا يتوافق مع أي منتج في النظام.</p>
    </div>
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const product = await getProduct(id)
  return {
    title: product ? `${product.name} — Dorra CRM` : "منتج غير موجود",
    description:
      product && typeof product.notes === "string" && product.notes.trim()
        ? product.notes
        : "تفاصيل المنتج",
  }
}

export default async function ProductPublicPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const product = await getProduct(id)
  if (!product) {
    return <ProductNotFound />
  }
  return <ProductPublicView product={product} />
}
