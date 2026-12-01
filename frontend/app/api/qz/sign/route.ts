import { createSign } from "crypto"
import { NextResponse } from "next/server"
import { verifyLaravelBearer } from "@/lib/qz-server-verify"

function getPrivateKeyPem(): string | null {
  const raw = process.env.QZ_PRIVATE_KEY?.trim()
  if (raw) return raw.replace(/\\n/g, "\n")

  return null
}

export async function POST(request: Request) {
  if (!(await verifyLaravelBearer(request))) {
    return new NextResponse("Unauthorized", { status: 401 })
  }

  const keyPem = getPrivateKeyPem()
  if (!keyPem) {
    return new NextResponse("QZ private key not configured", { status: 503 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return new NextResponse("Invalid JSON", { status: 400 })
  }

  const toSign =
    typeof body === "object" &&
    body !== null &&
    "request" in body &&
    typeof (body as { request: unknown }).request === "string"
      ? (body as { request: string }).request
      : null

  if (toSign === null) {
    return new NextResponse("Missing request string", { status: 400 })
  }

  try {
    const sign = createSign("RSA-SHA512")
    sign.update(toSign)
    sign.end()
    const signature = sign.sign(keyPem, "base64")
    return new NextResponse(signature, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return new NextResponse("Signing failed", { status: 500 })
  }
}
