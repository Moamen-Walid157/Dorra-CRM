import { NextResponse } from "next/server"
import { verifyLaravelBearer } from "@/lib/qz-server-verify"

export async function GET(request: Request) {
  if (!(await verifyLaravelBearer(request))) {
    return new NextResponse("Unauthorized", { status: 401 })
  }

  const cert = process.env.QZ_DIGITAL_CERTIFICATE?.trim()
  if (!cert) {
    return new NextResponse("QZ signing not configured", { status: 503 })
  }

  return new NextResponse(cert, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
