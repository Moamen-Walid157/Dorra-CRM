"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { announcementsApi, PublicAnnouncement, publicFormSubmissionApi, PublicFormSubmission, regulationApi, authApi } from "@/lib/api"
import { FileText, MessageSquare, FileCheck, Clock, Building2, Home, Send, Calendar, User } from "lucide-react"
import { UserProfileModal } from "@/components/dashboard/user-profile-modal"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"

interface EmployeeDashboardProps {
  onLogout: () => void
}

export function EmployeeDashboard({ onLogout }: EmployeeDashboardProps) {
  const [activeTab, setActiveTab] = useState("home")
  const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([])
  const [myRequests, setMyRequests] = useState<PublicFormSubmission[]>([])
  const [regulations, setRegulations] = useState<any[]>([])
  const [selectedRequest, setSelectedRequest] = useState<PublicFormSubmission | null>(null)
  const [selectedRegulation, setSelectedRegulation] = useState<any | null>(null)
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false)
  const [isRegulationModalOpen, setIsRegulationModalOpen] = useState(false)
  const [isNewRequestModalOpen, setIsNewRequestModalOpen] = useState(false)
  const [userData, setUserData] = useState<any>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  
  // New request form state
  const [requestType, setRequestType] = useState("")
  const [requestTitle, setRequestTitle] = useState("")
  const [requestDescription, setRequestDescription] = useState("")
  const [requestStartDate, setRequestStartDate] = useState("")
  const [requestEndDate, setRequestEndDate] = useState("")

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    // Load user data
    const userResponse = await authApi.getUser()
    if (userResponse.success && userResponse.data) {
      setUserData(userResponse.data.user)
    }

    // Load announcements
    const announcementsResponse = await announcementsApi.getAll()
    if (announcementsResponse.success && announcementsResponse.data) {
      setAnnouncements(announcementsResponse.data)
    }

    // Load my requests
    const requestsResponse = await publicFormSubmissionApi.getAll({})
    if (requestsResponse.success && requestsResponse.data) {
      setMyRequests(requestsResponse.data)
    }

    // Load regulations
    const regulationsResponse = await regulationApi.getAll()
    if (regulationsResponse.success && regulationsResponse.data) {
      setRegulations(regulationsResponse.data)
    }
  }

  const handleViewRequest = (request: PublicFormSubmission) => {
    setSelectedRequest(request)
    setIsRequestModalOpen(true)
  }

  const handleViewRegulation = (regulation: any) => {
    setSelectedRegulation(regulation)
    setIsRegulationModalOpen(true)
  }

  const handleSubmitNewRequest = async () => {
    const formData = {
      type: requestType,
      title: requestTitle,
      description: requestDescription,
      start_date: requestStartDate,
      end_date: requestEndDate,
    }

    const response = await publicFormSubmissionApi.create({
      form_type: requestType || 'general', // Add form_type
      form_title: requestTitle,
      form_data: formData,
    })

    if (response.success) {
      setIsNewRequestModalOpen(false)
      // Reset form
      setRequestType("")
      setRequestTitle("")
      setRequestDescription("")
      setRequestStartDate("")
      setRequestEndDate("")
      // Reload data
      loadData()
    }
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'pending': return 'warning'
      case 'approved': return 'success'
      case 'rejected': return 'danger'
      default: return 'default'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending': return 'قيد المراجعة'
      case 'approved': return 'مقبول'
      case 'rejected': return 'مرفوض'
      default: return status
    }
  }

  // Get first letter of name for avatar
  const getInitial = (name: string) => {
    return name ? name.charAt(0).toUpperCase() : 'M'
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-slate-900">لوحة التحكم</h1>
                <p className="text-xs text-slate-500">نظام إدارة متكامل</p>
              </div>
            </div>

            {/* User Info */}
            <div className="flex items-center gap-3">
              {userData && (
                <>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white text-sm font-semibold">
                    {getInitial(userData.name)}
                  </div>
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-medium text-slate-900">{userData.name}</p>
                    <p className="text-xs text-slate-500">{userData.position || 'موظف'}</p>
                  </div>
                </>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setProfileOpen(true)}
                className="border-slate-200 text-slate-700 hover:bg-slate-100 gap-1"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">الملف الشخصي</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onLogout}
                className="border-slate-200 text-slate-700 hover:bg-slate-100"
              >
                تسجيل الخروج
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content with Tabs */}
      <div className="container mx-auto px-4 sm:px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6 bg-white border">
            <TabsTrigger value="home" className="flex items-center gap-2 data-[state=active]:bg-slate-900 data-[state=active]:text-white">
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">الرئيسية</span>
            </TabsTrigger>
            <TabsTrigger value="requests" className="flex items-center gap-2 data-[state=active]:bg-slate-900 data-[state=active]:text-white">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">الطلبات</span>
            </TabsTrigger>
            <TabsTrigger value="policies" className="flex items-center gap-2 data-[state=active]:bg-slate-900 data-[state=active]:text-white">
              <FileCheck className="h-4 w-4" />
              <span className="hidden sm:inline">السياسات</span>
            </TabsTrigger>
          </TabsList>

          {/* Home Tab */}
          <TabsContent value="home" className="space-y-4">
            {/* Welcome Section */}
            <Card className="bg-slate-900 text-white border-0">
              <CardContent className="pt-6 pb-6">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 backdrop-blur-sm text-3xl font-bold">
                    {userData && getInitial(userData.name)}
                  </div>
                  <div className="text-center sm:text-right">
                    <h2 className="text-2xl sm:text-3xl font-bold mb-1">مرحباً {userData?.name}</h2>
                    <p className="text-lg text-slate-300">{userData?.position || 'موظف'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card className="bg-white border">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-100">
                      <FileText className="h-5 w-5 text-slate-900" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{myRequests.length}</p>
                      <p className="text-sm text-slate-500">طلباتي</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-white border">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-100">
                      <MessageSquare className="h-5 w-5 text-slate-900" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{announcements.length}</p>
                      <p className="text-sm text-slate-500">الإعلانات</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-white border">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-100">
                      <FileCheck className="h-5 w-5 text-slate-900" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{regulations.length}</p>
                      <p className="text-sm text-slate-500">السياسات</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Announcements */}
            <Card className="bg-white border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-slate-900" />
                    <h3 className="text-lg font-semibold text-slate-900">آخر الإعلانات</h3>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setActiveTab("requests")}
                    className="text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                  >
                    عرض الكل
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {announcements.length === 0 ? (
                  <p className="text-center text-slate-500 py-8">لا توجد إعلانات</p>
                ) : (
                  <div className="space-y-3">
                    {announcements.slice(0, 3).map((announcement) => (
                      <div
                        key={announcement.id}
                        className="p-4 bg-slate-50 border rounded-lg hover:bg-slate-100 transition-colors"
                      >
                        <h4 className="font-medium text-slate-900 mb-1">{announcement.title}</h4>
                        <p className="text-sm text-slate-600 line-clamp-2">{announcement.content}</p>
                        <p className="text-xs text-slate-400 mt-2">
                          {new Date(announcement.created_at).toLocaleDateString('ar-SA')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Requests Tab */}
          <TabsContent value="requests" className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-900">طلباتي</h2>
              <Button 
                onClick={() => setIsNewRequestModalOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white"
              >
                <Send className="h-4 w-4 mr-2" />
                طلب جديد
              </Button>
            </div>

            <Card className="bg-white border">
              <CardContent className="pt-6">
                {myRequests.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="h-16 w-16 text-slate-300 mx-auto mb-4" />
                    <p className="text-slate-500 mb-4">لا توجد طلبات حتى الآن</p>
                    <Button 
                      onClick={() => setIsNewRequestModalOpen(true)}
                      className="bg-slate-900 hover:bg-slate-800 text-white"
                    >
                      إنشاء طلب جديد
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myRequests.map((request) => (
                      <div
                        key={request.id}
                        className="flex items-center justify-between p-4 bg-slate-50 border rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                        onClick={() => handleViewRequest(request)}
                      >
                        <div className="flex-1">
                          <h4 className="font-medium text-slate-900">{request.form_title}</h4>
                          <p className="text-sm text-slate-600 mt-1">
                            <Clock className="inline h-3 w-3 mr-1" />
                            {new Date(request.created_at).toLocaleDateString('ar-SA')}
                          </p>
                        </div>
                        <Badge variant={getStatusBadgeVariant(request.status)} className="bg-slate-100 text-slate-900 hover:bg-slate-200">
                          {getStatusLabel(request.status)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* All Announcements */}
            <Card className="bg-white border">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-slate-900" />
                  <h3 className="text-lg font-semibold text-slate-900">الإعلانات</h3>
                </div>
              </CardHeader>
              <CardContent>
                {announcements.length === 0 ? (
                  <p className="text-center text-slate-500 py-8">لا توجد إعلانات</p>
                ) : (
                  <div className="space-y-3">
                    {announcements.map((announcement) => (
                      <div
                        key={announcement.id}
                        className="p-4 bg-slate-50 border rounded-lg hover:bg-slate-100 transition-colors"
                      >
                        <h4 className="font-medium text-slate-900 mb-1">{announcement.title}</h4>
                        <p className="text-sm text-slate-600">{announcement.content}</p>
                        <p className="text-xs text-slate-400 mt-2">
                          {new Date(announcement.created_at).toLocaleDateString('ar-SA')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Policies Tab */}
          <TabsContent value="policies" className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 mb-4">السياسات واللوائح</h2>
            
            {regulations.length === 0 ? (
              <Card className="bg-white border">
                <CardContent className="text-center py-12">
                  <FileCheck className="h-16 w-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">لا توجد سياسات متاحة</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {regulations.map((regulation) => (
                  <Card
                    key={regulation.id}
                    className="bg-white border hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => handleViewRegulation(regulation)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                          <FileCheck className="h-5 w-5 text-slate-900" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-slate-900 text-sm">{regulation.title}</h3>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-slate-600 line-clamp-3">{regulation.description}</p>
                      <Button
                        variant="link"
                        className="mt-3 p-0 h-auto text-slate-900 hover:text-slate-700 font-medium"
                      >
                        اقرأ المزيد ←
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* New Request Modal */}
      <Dialog open={isNewRequestModalOpen} onOpenChange={setIsNewRequestModalOpen}>
        <DialogContent className="max-w-2xl bg-white">
          <DialogHeader>
            <DialogTitle className="text-slate-900">إنشاء طلب جديد</DialogTitle>
            <DialogDescription className="text-slate-600">
              املأ النموذج أدناه لإنشاء طلب جديد
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="request-type" className="text-slate-700">نوع الطلب</Label>
              <select
                id="request-type"
                className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-white text-slate-900 focus:border-slate-900 focus:ring-slate-900"
                value={requestType}
                onChange={(e) => setRequestType(e.target.value)}
              >
                <option value="">اختر نوع الطلب</option>
                <option value="day_off">إجازة</option>
                <option value="leave">إذن</option>
                <option value="sick_leave">إجازة مرضية</option>
                <option value="other">أخرى</option>
              </select>
            </div>
            <div>
              <Label htmlFor="request-title" className="text-slate-700">عنوان الطلب</Label>
              <Input
                id="request-title"
                value={requestTitle}
                onChange={(e) => setRequestTitle(e.target.value)}
                placeholder="أدخل عنوان الطلب"
                className="border-slate-200 focus:border-slate-900 focus:ring-slate-900"
              />
            </div>
            <div>
              <Label htmlFor="request-description" className="text-slate-700">الوصف</Label>
              <Textarea
                id="request-description"
                value={requestDescription}
                onChange={(e) => setRequestDescription(e.target.value)}
                placeholder="أدخل تفاصيل الطلب"
                rows={4}
                className="border-slate-200 focus:border-slate-900 focus:ring-slate-900"
              />
            </div>
            {(requestType === 'day_off' || requestType === 'sick_leave') && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="start-date" className="text-slate-700">تاريخ البداية</Label>
                  <Input
                    id="start-date"
                    type="date"
                    value={requestStartDate}
                    onChange={(e) => setRequestStartDate(e.target.value)}
                    className="border-slate-200 focus:border-slate-900 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <Label htmlFor="end-date" className="text-slate-700">تاريخ النهاية</Label>
                  <Input
                    id="end-date"
                    type="date"
                    value={requestEndDate}
                    onChange={(e) => setRequestEndDate(e.target.value)}
                    className="border-slate-200 focus:border-slate-900 focus:ring-slate-900"
                  />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsNewRequestModalOpen(false)}
              className="border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              إلغاء
            </Button>
            <Button 
              onClick={handleSubmitNewRequest} 
              disabled={!requestType || !requestTitle}
              className="bg-slate-900 hover:bg-slate-800 text-white disabled:bg-slate-300"
            >
              إرسال الطلب
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Details Modal */}
      <Dialog open={isRequestModalOpen} onOpenChange={setIsRequestModalOpen}>
        <DialogContent className="max-w-2xl bg-white">
          <DialogHeader>
            <DialogTitle className="text-slate-900">{selectedRequest?.form_title}</DialogTitle>
            <DialogDescription className="text-slate-600">
              تم الإرسال في {selectedRequest ? new Date(selectedRequest.created_at).toLocaleDateString('ar-SA') : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold text-slate-900 mb-2">الحالة:</h4>
                <Badge variant={getStatusBadgeVariant(selectedRequest.status)} className="bg-slate-100 text-slate-900">
                  {getStatusLabel(selectedRequest.status)}
                </Badge>
              </div>
              {selectedRequest.form_data && (
                <div>
                  <h4 className="font-semibold text-slate-900 mb-2">التفاصيل:</h4>
                  <div className="bg-slate-50 border p-4 rounded-lg">
                    <pre className="text-sm whitespace-pre-wrap text-slate-700">{JSON.stringify(selectedRequest.form_data, null, 2)}</pre>
                  </div>
                </div>
              )}
              {selectedRequest.admin_notes && (
                <div>
                  <h4 className="font-semibold text-slate-900 mb-2">ملاحظات الإدارة:</h4>
                  <p className="text-slate-700 bg-slate-50 border p-3 rounded-lg">{selectedRequest.admin_notes}</p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button 
              onClick={() => setIsRequestModalOpen(false)}
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Regulation Details Modal */}
      <Dialog open={isRegulationModalOpen} onOpenChange={setIsRegulationModalOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle className="text-slate-900">{selectedRegulation?.title}</DialogTitle>
          </DialogHeader>
          {selectedRegulation && (
            <div className="space-y-4">
              <div className="prose prose-slate max-w-none">
                <div className="bg-slate-50 border p-6 rounded-lg text-slate-700">
                  <div dangerouslySetInnerHTML={{ __html: selectedRegulation.description || selectedRegulation.content }} />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button 
              onClick={() => setIsRegulationModalOpen(false)}
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

