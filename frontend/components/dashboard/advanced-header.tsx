"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Bell, Search, Settings, User, Menu, X, CheckCircle, AlertCircle, AlertTriangle, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { UserProfileModal, type ProfileModalTab } from "./user-profile-modal"
import { authApi, notificationApi, Notification, searchApi, SearchResult } from "@/lib/api"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

interface AdvancedHeaderProps {
  onMenuClick?: () => void
}

export function AdvancedHeader({ onMenuClick }: AdvancedHeaderProps) {
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileModalTab>("profile")
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [user, setUser] = useState<any>(null)
  const router = useRouter()

  useEffect(() => {
    // Load user from localStorage
    if (typeof window !== "undefined") {
      const userData = localStorage.getItem("user")
      if (userData) {
        setUser(JSON.parse(userData))
      }
    }
  }, [])

  useEffect(() => {
    // Load notifications
    const loadNotifications = async () => {
      const response = await notificationApi.getAll()
      if (response.success && response.data) {
        setNotifications(response.data.data || [])
        setUnreadCount(response.data.unread_count || 0)
      }
    }
    loadNotifications()
    
    // Refresh notifications every 30 seconds
    const interval = setInterval(loadNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    // Search with debounce
    if (searchQuery.length >= 2) {
      const timeoutId = setTimeout(async () => {
        const response = await searchApi.search(searchQuery)
        if (response.success && response.data) {
          setSearchResults(response.data)
          // Check if there are any results
          const hasResults = 
            response.data.employees.length > 0 ||
            response.data.clients.length > 0 ||
            response.data.contracts.length > 0 ||
            response.data.operations.length > 0 ||
            response.data.tax_declarations.length > 0
          setSearchOpen(hasResults)
        }
      }, 300)
      return () => clearTimeout(timeoutId)
    } else {
      setSearchResults(null)
      setSearchOpen(false)
    }
  }, [searchQuery])

  const openProfileModal = (tab: ProfileModalTab = "profile") => {
    setProfileInitialTab(tab)
    setProfileOpen(true)
  }

  const handleSettingsClick = () => {
    if (typeof window === "undefined") return

    let role = ""
    let permissions: string[] = []
    try {
      const stored = localStorage.getItem("user")
      if (stored) role = JSON.parse(stored).role || ""
      const permsRaw = localStorage.getItem("userPermissions")
      if (permsRaw) permissions = JSON.parse(permsRaw)
    } catch {
      /* ignore */
    }

    const canOpenCompanySettings =
      role === "admin" || permissions.includes("operations.generalSettings.edit")

    if (canOpenCompanySettings) {
      window.dispatchEvent(
        new CustomEvent("app:navigate", { detail: { mainTab: "company-info" } })
      )
      return
    }

    openProfileModal("password")
  }

  const handleLogout = async () => {
    try {
      await authApi.logout()
      // Clear all auth data
      localStorage.removeItem('auth_token')
      localStorage.removeItem('user')
      localStorage.removeItem('userPermissions')
      // Redirect to login page
      window.location.href = '/'
    } catch (error) {
      console.error('Logout error:', error)
      // Even if API call fails, clear local storage and redirect
      localStorage.removeItem('auth_token')
      localStorage.removeItem('user')
      localStorage.removeItem('userPermissions')
      window.location.href = '/'
    }
  }
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#e2d8f0] bg-white/92 backdrop-blur-xl shadow-[0_2px_16px_rgba(78,39,117,0.09)]">
      {/* Accent top stripe */}
      <div className="h-0.5 w-full" style={{ backgroundImage: "linear-gradient(to left, #4e2775, #7d4db5 40%, #24b094)" }} />
      <div className="flex h-15 items-center justify-between px-4 sm:px-6 py-2.5">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 overflow-hidden rounded-xl shadow-[0_4px_14px_rgba(78,39,117,0.28)]">
              <Image
                src="/logo.png"
                alt="Dorra Logo"
                width={40}
                height={40}
                className="h-10 w-10 object-cover"
                priority
              />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-base font-bold gradient-text leading-tight">لوحة التحكم</h1>
              <p className="text-[11px] text-[#7a6a8a]">نظام إدارة متكامل</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Popover open={searchOpen && searchQuery.length >= 2} onOpenChange={setSearchOpen}>
            <div className="relative hidden md:block">
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="بحث..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.length >= 2 && searchResults) {
                    const hasResults = 
                      searchResults.employees.length > 0 ||
                      searchResults.clients.length > 0 ||
                      searchResults.contracts.length > 0 ||
                      searchResults.operations.length > 0 ||
                      searchResults.tax_declarations.length > 0
                    setSearchOpen(hasResults)
                  }
                }}
                className="w-48 lg:w-64 rounded-xl border-[#e2d8f0] bg-[#f0eaf8] pr-10 focus:bg-white"
              />
            </div>
            {searchResults && searchQuery.length >= 2 && (
              <PopoverContent className="w-96 max-h-96 overflow-y-auto" align="end">
                <div className="space-y-4">
                  {searchResults.employees.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">الموظفين</h4>
                      {searchResults.employees.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 hover:bg-[#f5f0fa] transition-colors duration-200 rounded cursor-pointer"
                          onClick={() => {
                            router.push(item.link)
                            setSearchOpen(false)
                            setSearchQuery("")
                          }}
                        >
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.clients.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">العملاء</h4>
                      {searchResults.clients.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 hover:bg-[#f5f0fa] transition-colors duration-200 rounded cursor-pointer"
                          onClick={() => {
                            router.push(item.link)
                            setSearchOpen(false)
                            setSearchQuery("")
                          }}
                        >
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.contracts.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">العقود</h4>
                      {searchResults.contracts.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 hover:bg-[#f5f0fa] transition-colors duration-200 rounded cursor-pointer"
                          onClick={() => {
                            router.push(item.link)
                            setSearchOpen(false)
                            setSearchQuery("")
                          }}
                        >
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.operations.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">المهام</h4>
                      {searchResults.operations.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 hover:bg-[#f5f0fa] transition-colors duration-200 rounded cursor-pointer"
                          onClick={() => {
                            router.push(item.link)
                            setSearchOpen(false)
                            setSearchQuery("")
                          }}
                        >
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.tax_declarations.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">الإقرارات الضريبية</h4>
                      {searchResults.tax_declarations.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 hover:bg-[#f5f0fa] transition-colors duration-200 rounded cursor-pointer"
                          onClick={() => {
                            router.push(item.link)
                            setSearchOpen(false)
                            setSearchQuery("")
                          }}
                        >
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.employees.length === 0 && 
                   searchResults.clients.length === 0 && 
                   searchResults.contracts.length === 0 && 
                   searchResults.operations.length === 0 && 
                   searchResults.tax_declarations.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">لا توجد نتائج</p>
                  )}
                </div>
              </PopoverContent>
            )}
          </Popover>

          <DropdownMenu open={notificationsOpen} onOpenChange={setNotificationsOpen}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative hidden sm:flex">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />
                )}
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-h-96 overflow-y-auto">
              <div className="flex items-center justify-between p-2">
                <DropdownMenuLabel>الإشعارات</DropdownMenuLabel>
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs"
                    onClick={async () => {
                      await notificationApi.markAllAsRead()
                      const response = await notificationApi.getAll()
                      if (response.success && response.data) {
                        setNotifications(response.data.data || [])
                        setUnreadCount(0)
                      }
                    }}
                  >
                    تحديد الكل كمقروء
                  </Button>
                )}
              </div>
              <DropdownMenuSeparator />
              {notifications.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  لا توجد إشعارات
                </div>
              ) : (
                notifications.map((notification) => {
                  const getIcon = () => {
                    switch (notification.type) {
                      case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />
                      case 'warning': return <AlertTriangle className="h-4 w-4 text-amber-500" />
                      case 'error': return <AlertCircle className="h-4 w-4 text-red-500" />
                      case 'important': return <AlertCircle className="h-4 w-4 text-red-600" />
                      default: return <Info className="h-4 w-4 text-blue-500" />
                    }
                  }
                  
                  return (
                    <DropdownMenuItem
                      key={notification.id}
                      className={`p-3 cursor-default ${!notification.is_read ? 'bg-blue-50' : ''}`}
                      onClick={async (e) => {
                        e.preventDefault()
                        if (!notification.is_read) {
                          await notificationApi.markAsRead(notification.id)
                          const response = await notificationApi.getAll()
                          if (response.success && response.data) {
                            setNotifications(response.data.data || [])
                            setUnreadCount(response.data.unread_count || 0)
                          }
                        }
                      }}
                      onSelect={(e) => e.preventDefault()}
                    >
                      <div className="flex items-start gap-3 w-full">
                        {getIcon()}
                        <div className="flex-1">
                          <p className="text-sm font-medium">{notification.title}</p>
                          <p className="text-xs text-muted-foreground mt-1">{notification.message}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(notification.created_at).toLocaleDateString('ar-SA')}
                          </p>
                        </div>
                        {!notification.is_read && (
                          <div className="h-2 w-2 rounded-full bg-blue-500 mt-1" />
                        )}
                      </div>
                    </DropdownMenuItem>
                  )
                })
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="text-white" style={{ backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" }}>
                    <User className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>حسابي</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => openProfileModal("profile")}>
                <User className="mr-2 h-4 w-4" />
                الملف الشخصي
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleSettingsClick}>
                <Settings className="mr-2 h-4 w-4" />
                الإعدادات
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-600" onClick={handleLogout}>
                تسجيل الخروج
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <UserProfileModal
        open={profileOpen}
        onOpenChange={setProfileOpen}
        user={user}
        initialTab={profileInitialTab}
        onUserUpdated={setUser}
      />
    </header>
  )
}
