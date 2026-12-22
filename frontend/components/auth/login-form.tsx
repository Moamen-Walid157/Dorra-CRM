"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authApi } from "@/lib/api"
import { isDashboardPathname } from "@/lib/dashboard-route"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Lock, Mail, Eye, EyeOff } from "lucide-react"

export function LoginForm() {
  const [formData, setFormData] = useState({ email: "", password: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      const response = await authApi.login(formData)
      if (response.success) {
        await new Promise(resolve => setTimeout(resolve, 100))
        const nextPath = window.location.pathname
        window.location.href = isDashboardPathname(nextPath) ? nextPath : "/"
      } else {
        const firstError = response.errors
          ? Object.values(response.errors).flat()[0]
          : undefined
        setError(firstError ?? response.message ?? "بيانات الدخول غير صحيحة")
      }
    } catch (err) {
      setError("حدث خطأ في الاتصال بالخادم")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(78,39,117,0.12) 0%, transparent 60%), linear-gradient(160deg, #f8f5ff 0%, #f0eaf8 50%, #e8f8f4 100%)"
      }}
    >
      {/* Decorative blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-20 blur-3xl" style={{ background: "radial-gradient(circle, #7d4db5, transparent)" }} />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full opacity-15 blur-3xl" style={{ background: "radial-gradient(circle, #24b094, transparent)" }} />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo / brand header */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 h-20 w-20 overflow-hidden rounded-2xl shadow-[0_8px_24px_rgba(78,39,117,0.3)]">
            <Image
              src="/logo.png"
              alt="Dorra"
              width={80}
              height={80}
              className="h-20 w-20 object-cover"
              priority
            />
          </div>
          <h1 className="text-2xl font-bold gradient-text">تسجيل الدخول</h1>
          <p className="mt-1 text-sm text-[#7a6a8a]">أدخل بياناتك للوصول إلى لوحة التحكم</p>
        </div>

        {/* Card */}
        <Card className="overflow-hidden border-[#e2d8f0] shadow-[0_8px_40px_rgba(78,39,117,0.14)]">
          {/* Top accent */}
          <div className="h-1 w-full" style={{ backgroundImage: "linear-gradient(to left, #4e2775, #7d4db5 50%, #24b094)" }} />

          <CardContent className="p-7">
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-red-500" />
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-[#1e1a2e] font-semibold text-sm">
                  البريد الإلكتروني
                </Label>
                <div className="relative">
                  <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a6a8a]" />
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="example@company.com"
                    required
                    className="w-full pr-10 rounded-xl border-[#e2d8f0] bg-[#f8f5ff] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[#1e1a2e] font-semibold text-sm">
                  كلمة المرور
                </Label>
                <div className="relative">
                  <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a6a8a]" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="••••••••"
                    required
                    className="w-full pr-10 pl-10 rounded-xl border-[#e2d8f0] bg-[#f8f5ff] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7a6a8a] hover:text-[#4e2775] transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 w-full h-11 rounded-xl text-base font-semibold"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    جاري تسجيل الدخول...
                  </span>
                ) : "تسجيل الدخول"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
