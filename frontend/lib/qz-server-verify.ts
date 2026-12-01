/**
 * Resolves the Laravel session check URL for QZ signing routes.
 * Mirrors frontend `API_BASE_URL` behavior: absolute NEXT_PUBLIC_API_URL,
 * or `/backend/api`-style path via this host, or direct BACKEND_URL/api.
 */
function apiUserUrl(request: Request): string | null {
  const pub = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/$/, "")
  const backend = (process.env.BACKEND_URL || "http://127.0.0.1:8000")
    .trim()
    .replace(/\/$/, "")

  if (pub.startsWith("http://") || pub.startsWith("https://")) {
    return `${pub}/user`
  }

  if (pub.startsWith("/")) {
    try {
      return `${new URL(request.url).origin}${pub}/user`
    } catch {
      return null
    }
  }

  // NEXT_PUBLIC_API_URL unset (common in .env.local): call Laravel directly — no self-fetch/rewrite needed.
  if (backend) {
    return `${backend}/api/user`
  }

  return null
}

/** Returns true if the request carries a Bearer token accepted by the Laravel API. */
export async function verifyLaravelBearer(request: Request): Promise<boolean> {
  const auth = request.headers.get("authorization")
  if (!auth || !auth.startsWith("Bearer ")) return false

  const url = apiUserUrl(request)
  if (!url) return false

  try {
    const r = await fetch(url, {
      method: "GET",
      headers: { Authorization: auth, Accept: "application/json" },
      cache: "no-store",
    })
    return r.ok
  } catch {
    return false
  }
}
