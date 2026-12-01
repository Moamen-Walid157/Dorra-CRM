"use client"

import { useState, useEffect, useRef } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { User, Mail, Phone, Save, Upload, Lock, Key } from "lucide-react"
import { authApi, resolveBackendAssetUrl, type User as AuthUser } from "@/lib/api"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export type ProfileModalTab = "profile" | "password"

export interface ProfileUser {
  id?: number
  name?: string
  email?: string
  phone?: string
  avatar?: string
  role?: string
  position?: string
}

interface UserProfileModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user?: ProfileUser
  initialTab?: ProfileModalTab
  onUserUpdated?: (user: ProfileUser) => void
}

function formatApiError(
  response: { message?: string; errors?: Record<string, string[]> },
  fallback: string
): string {
  if (response.errors) {
    const first = Object.values(response.errors).flat()[0]
    if (first) return first
  }
  return response.message || fallback
}

function persistUserToStorage(user: ProfileUser) {
  if (typeof window === "undefined") return
  const raw = localStorage.getItem("user")
  const parsed = raw ? JSON.parse(raw) : {}
  localStorage.setItem("user", JSON.stringify({ ...parsed, ...user }))
}

function applyUserToForm(user: ProfileUser) {
  return {
    name: user.name || "",
    email: user.email || "",
    phone: user.phone || "",
    avatar: user.avatar || "",
  }
}

export function UserProfileModal({
  open,
  onOpenChange,
  user,
  initialTab = "profile",
  onUserUpdated,
}: UserProfileModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [activeTab, setActiveTab] = useState<ProfileModalTab>(initialTab)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    avatar: user?.avatar || "",
  })
  const [passwordData, setPasswordData] = useState({
    current_password: "",
    new_password: "",
    new_password_confirmation: "",
  })

  const syncUser = (next: ProfileUser) => {
    setFormData(applyUserToForm(next))
    persistUserToStorage(next)
    onUserUpdated?.(next)
  }

  useEffect(() => {
    if (!open) return
    setActiveTab(initialTab)
    setError(null)

    const load = async () => {
      const response = await authApi.getUser()
      if (response.success && response.data?.user) {
        syncUser(response.data.user as AuthUser)
        return
      }

      if (user) {
        syncUser(user)
        return
      }

      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("user")
        if (stored) {
          syncUser(JSON.parse(stored))
        }
      }
    }

    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh profile from API when dialog opens
  }, [open, initialTab])

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const response = await authApi.updateProfile({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || undefined,
      })

      if (response.success) {
        const updated = (response.data as { user?: ProfileUser })?.user
        if (updated) {
          syncUser(updated)
        }

        if ((window as Window & { showToast?: (msg: string, type: string) => void }).showToast) {
          ;(window as Window & { showToast?: (msg: string, type: string) => void }).showToast!(
            response.message || "تم تحديث الملف الشخصي بنجاح",
            "success"
          )
        }
        onOpenChange(false)
      } else {
        setError(formatApiError(response, "فشل تحديث الملف الشخصي"))
      }
    } catch {
      setError("حدث خطأ في الاتصال بالخادم")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      setError("يرجى اختيار ملف صورة")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("حجم الصورة يجب ألا يتجاوز 2 ميجابايت")
      return
    }

    setError(null)
    setIsUploadingAvatar(true)

    try {
      const response = await authApi.uploadProfileAvatar(file)
      if (response.success) {
        const updated = (response.data as { user?: ProfileUser })?.user
        if (updated) {
          syncUser(updated)
        }
        if ((window as Window & { showToast?: (msg: string, type: string) => void }).showToast) {
          ;(window as Window & { showToast?: (msg: string, type: string) => void }).showToast!(
            response.message || "تم تحديث الصورة بنجاح",
            "success"
          )
        }
      } else {
        setError(formatApiError(response, "فشل رفع الصورة"))
      }
    } catch {
      setError("حدث خطأ أثناء رفع الصورة")
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (passwordData.new_password !== passwordData.new_password_confirmation) {
      setError("كلمات المرور غير متطابقة")
      return
    }

    if (passwordData.new_password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل")
      return
    }

    setIsSubmitting(true)

    try {
      const response = await authApi.changePassword({
        current_password: passwordData.current_password,
        new_password: passwordData.new_password,
        new_password_confirmation: passwordData.new_password_confirmation,
      })

      if (response.success) {
        if ((window as Window & { showToast?: (msg: string, type: string) => void }).showToast) {
          ;(window as Window & { showToast?: (msg: string, type: string) => void }).showToast!(
            response.message || "تم تغيير كلمة المرور بنجاح",
            "success"
          )
        }
        setPasswordData({
          current_password: "",
          new_password: "",
          new_password_confirmation: "",
        })
        setActiveTab("profile")
      } else {
        setError(formatApiError(response, "فشل تغيير كلمة المرور"))
      }
    } catch {
      setError("حدث خطأ في الاتصال بالخادم")
    } finally {
      setIsSubmitting(false)
    }
  }

  const avatarSrc = resolveBackendAssetUrl(formData.avatar)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-slate-900">
            تعديل الملف الشخصي
          </DialogTitle>
          <DialogDescription>
            قم بتحديث معلوماتك الشخصية وكلمة المرور
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v as ProfileModalTab)
            setError(null)
          }}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile">الملف الشخصي</TabsTrigger>
            <TabsTrigger value="password">كلمة المرور</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6 mt-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-6">
              <div className="flex flex-col items-center gap-4 py-4">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={avatarSrc} alt={formData.name} />
                  <AvatarFallback className="bg-gradient-to-br from-slate-700 to-slate-900 text-white text-2xl">
                    {formData.name ? formData.name.charAt(0).toUpperCase() : <User className="h-12 w-12" />}
                  </AvatarFallback>
                </Avatar>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={isUploadingAvatar || isSubmitting}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  {isUploadingAvatar ? "جاري الرفع..." : "تغيير الصورة"}
                </Button>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-slate-900">المعلومات الشخصية</h3>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="flex items-center gap-2">
                      <User className="h-4 w-4 text-slate-500" />
                      الاسم الكامل
                    </Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                      placeholder="أدخل الاسم الكامل"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-slate-500" />
                      البريد الإلكتروني
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                      placeholder="أدخل البريد الإلكتروني"
                      required
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="phone" className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-slate-500" />
                      رقم الهاتف
                    </Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="أدخل رقم الهاتف"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || isUploadingAvatar}
                  className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg"
                >
                  <Save className="mr-2 h-4 w-4" />
                  {isSubmitting ? "جاري الحفظ..." : "حفظ التغييرات"}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          <TabsContent value="password" className="space-y-6 mt-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Lock className="h-5 w-5" />
                  تغيير كلمة المرور
                </h3>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="current_password" className="flex items-center gap-2">
                      <Key className="h-4 w-4 text-slate-500" />
                      كلمة المرور الحالية
                    </Label>
                    <Input
                      id="current_password"
                      type="password"
                      value={passwordData.current_password}
                      onChange={(e) =>
                        setPasswordData((p) => ({ ...p, current_password: e.target.value }))
                      }
                      placeholder="أدخل كلمة المرور الحالية"
                      required
                      autoComplete="current-password"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="new_password">كلمة المرور الجديدة</Label>
                    <Input
                      id="new_password"
                      type="password"
                      value={passwordData.new_password}
                      onChange={(e) =>
                        setPasswordData((p) => ({ ...p, new_password: e.target.value }))
                      }
                      placeholder="أدخل كلمة المرور الجديدة (8 أحرف على الأقل)"
                      required
                      minLength={8}
                      autoComplete="new-password"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="new_password_confirmation">تأكيد كلمة المرور الجديدة</Label>
                    <Input
                      id="new_password_confirmation"
                      type="password"
                      value={passwordData.new_password_confirmation}
                      onChange={(e) =>
                        setPasswordData((p) => ({
                          ...p,
                          new_password_confirmation: e.target.value,
                        }))
                      }
                      placeholder="أعد إدخال كلمة المرور الجديدة"
                      required
                      minLength={8}
                      autoComplete="new-password"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setActiveTab("profile")
                    setPasswordData({
                      current_password: "",
                      new_password: "",
                      new_password_confirmation: "",
                    })
                    setError(null)
                  }}
                  disabled={isSubmitting}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg"
                >
                  <Lock className="mr-2 h-4 w-4" />
                  {isSubmitting ? "جاري التغيير..." : "تغيير كلمة المرور"}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
