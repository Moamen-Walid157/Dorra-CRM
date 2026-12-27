"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  buildDashboardPath,
  parseDashboardPath,
} from "@/lib/dashboard-route"
import { AdvancedHeader } from "@/components/dashboard/advanced-header"
import { AdvancedMainTabs } from "@/components/dashboard/advanced-main-tabs"
import { AdvancedSidebar } from "@/components/dashboard/advanced-sidebar"
import { AdvancedFormSection } from "@/components/dashboard/advanced-form-section"
import { AdvancedDataTable } from "@/components/dashboard/advanced-data-table"
import { AddEmployeeForm } from "@/components/dashboard/add-employee-form"
import { EditEmployeeDialog } from "@/components/dashboard/edit-employee-dialog"
import { EditDialog } from "@/components/dashboard/edit-dialog"
import { DeleteDialog } from "@/components/dashboard/delete-dialog"
import { AdvancedPageNestedTabs } from "@/components/dashboard/advanced-page-nested-tabs"
import { EmployeeStats } from "@/components/dashboard/employee-stats"
import { OperationsStats } from "@/components/dashboard/operations-stats"
import { ClientsStats } from "@/components/dashboard/clients-stats"
import { TaxStats } from "@/components/dashboard/tax-stats"
import { MarketingStats } from "@/components/dashboard/marketing-stats"
import { AccountsStats } from "@/components/dashboard/accounts-stats"
import { SuppliersStats } from "@/components/dashboard/suppliers-stats"
import { StoresStats } from "@/components/dashboard/stores-stats"
import { MachinesStats } from "@/components/dashboard/machines-stats"
import MachineScreensTab from "@/components/dashboard/machine-screens/MachineScreensTab"
import PendingWorkOrdersTab from "@/components/dashboard/pending-work-orders/PendingWorkOrdersTab"
import { ReportsStats } from "@/components/dashboard/reports-stats"
import { 
  PremiumSalesRevenueChart,
  PremiumRevenueTrendChart,
  PremiumExpensesProfitChart,
  PremiumOrdersTrendChart,
  PremiumEmployeesDistributionChart,
  PremiumMachinesStatusChart
} from "@/components/dashboard/premium-charts"
import { BrandLoadingScreen } from "@/components/dashboard/intro-overlay"
import { SectionLoader } from "@/components/ui/section-loader"
import { PermissionProvider, usePermissions } from "@/hooks/use-permissions"
import { LoginForm } from "@/components/auth/login-form"
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard"
import { AddProductForm } from "@/components/dashboard/add-product-form"
import { ProductsHistory } from "@/components/dashboard/products-history"
import { ProductDetailModal } from "@/components/dashboard/product-detail-modal"
import { ProductItemsManager } from "@/components/dashboard/product-items-manager"
import { PrinterGroupsManager } from "@/components/dashboard/printer-groups-manager"
import { MachinesManager } from "@/components/dashboard/machines-manager"
import { PrintingMaterialsManager } from "@/components/dashboard/printing-materials-manager"
import { MaterialPricingManager } from "@/components/dashboard/material-pricing-manager"
import { MaterialSizesManager } from "@/components/dashboard/material-sizes-manager"
import { SizeCheckboxesManager } from "@/components/dashboard/size-checkboxes-manager"
import { BindingPricingTab } from "@/components/dashboard/binding-pricing-tab"
import { CoverSizePricingTab } from "@/components/dashboard/cover-size-pricing-tab"
import { SlovanTypesManager } from "@/components/dashboard/slovan-types-manager"
import { SlovanPricingTab } from "@/components/dashboard/slovan-pricing-tab"
import { RigTypesManager } from "@/components/dashboard/rig-types-manager"
import { RigPricingTab } from "@/components/dashboard/rig-pricing-tab"
import { CustomerSegmentsManager } from "@/components/dashboard/customer-segments-manager"
import { CustomerPurchasingPowerManager } from "@/components/dashboard/customer-purchasing-power-manager"
import { StudentFacultiesManager } from "@/components/dashboard/student-faculties-manager"
import { HowKnowUsManager } from "@/components/dashboard/how-know-us-manager"
import { ClientDataManager } from "@/components/dashboard/client-data-manager"
import { TreasuryWorkspace } from "@/components/dashboard/finance/treasury-workspace"
import { InvoicePaymentPanel, SupplierFinancePanel } from "@/components/dashboard/finance/finance-panels"
import { AddWorkOrderPanel } from "@/components/dashboard/add-work-order-panel"
import { WorkOrderInvoiceHistory } from "@/components/dashboard/work-order-invoice-history"
import DeliveryStoreTab from "@/components/dashboard/DeliveryStoreTab"
import { BehaviorGeneralRegulationForm } from "@/components/dashboard/behavior-general-regulation-form"
import { MaterialInventory } from "@/components/dashboard/material-inventory"
import { InventoryDangerCards } from "@/components/dashboard/inventory-danger-cards"
import { ServiceSettingsManager } from "@/components/dashboard/service-settings-manager"
import { OperationsPriceListsManager } from "@/components/dashboard/operations-price-lists-manager"
import { TelegramSettingsPanel } from "@/components/dashboard/telegram-settings-panel"
import { CashierPrintersPanel } from "@/components/dashboard/cashier-printers-panel"
import { OperationsUserJourney } from "@/components/dashboard/operations-user-journey"
import { cn } from "@/lib/utils"
import { printHtmlAuto } from "@/lib/qz-tray-print"
import { authApi, operationApi, employeeApi, Employee, employeeStatsApi, attendanceApi, employeeRequestApi, regulationApi, rewardApi, sanctionApi, wasteRecordApi, attendanceSettingApi, announcementsApi, PublicAnnouncement, clientApi, Client, contractApi, Contract, taxApi, TaxDeclaration, Operation, paymentApi, Payment, departmentApi, Department, employeeReportApi, EmployeeReport, operationReportApi, OperationReport, publicFormSubmissionApi, PublicFormSubmission, financeCustomerApi, FinanceCustomer, financeVendorApi, FinanceVendor, financeBankAccountApi, FinanceBankAccount, financeCashTransactionApi, FinanceCashTransaction, financeChartOfAccountApi, FinanceChartOfAccount, financeVatTaxRecordApi, FinanceVatTaxRecord, financeInvoiceApi, FinanceInvoice, taxRateApi, TaxRate, companySettingApi, CompanySetting, productApi, Product, CreateProductData, UpdateProductData, ProductItem, productSpecificationApi, productMaterialApi, productSizeApi, productCoverApi, productBindingApi, printerGroupApi, PrinterGroup, slovanPricingApi, rigPricingApi, bindingPricingApi, coverSizePricingApi, type SlovanPricingItem, type RigPricingItem, type BindingPricingItem, type CoverSizePricingItem, dashboardApi, type AllDashboardStats, workOrderApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DualListBox } from "@/components/dashboard/dual-list-box"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { 
  Users, 
  Briefcase, 
  UserCheck, 
  Receipt,
  Printer,
  FileDown, 
  Building2, 
  FileText, 
  ClipboardList, 
  FileCheck,
  Clock,
  UserPlus,
  Database,
  MessageSquare,
  FileQuestion,
  Wallet,
  Settings,
  BarChart3,
  Award,
  Search,
  Pencil,
  Trash2,
  Save,
  Eye,
  X,
  Package,
  CreditCard,
  Check,
  Ruler,
  BookOpen,
  BookMarked,
  Layers,
  FoldVertical,
  ArrowRight,
  ListChecks,
  Calendar,
  ChevronLeft,
  Bot,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"

const mainTabs = [
  { id: "home", label: "الرئيسية" },
  { id: "employees", label: "الموظفين" },
  { id: "operations", label: "التشغيل" },
  { id: "clients", label: "العملاء" },
  { id: "tax", label: "منصة الضرائب" },
  { id: "marketing", label: "التسويق و المبيعات" },
  { id: "accounts", label: "الحسابات" },
  { id: "finance", label: "المالية" },
  { id: "suppliers", label: "الموردين" },
  { id: "stores", label: "المخازن" },
  { id: "machines", label: "الماكينات" },
  { id: "machine-screens", label: "شاشات الماكينات" },
  { id: "pending-work-orders", label: "أوامر الشغل المعلقة" },
  { id: "reports", label: "التقارير" },
  { id: "company-info", label: "معلومات الشركة" },
]

// Tab IDs to hide in admin dashboard (tabs remain in code, just not shown)
const HIDDEN_MAIN_TAB_IDS = new Set([
  "tax",        // منصة الضرائب
  "marketing",  // التسويق و المبيعات
  "accounts",   // الحسابات
  "suppliers",  // الموردين
  "stores",     // المخازن
  "machines",   // الماكينات
  "reports",    // التقارير
])

// Permission mapping for sidebar items (can return one permission or array — any of array grants access)
const getRequiredPermission = (mainTab: string, subtabId: string): string | string[] | null => {
  const permissionMap: Record<string, Record<string, string | string[]>> = {
    employees: {
      overview: "employees.overview",
      attendance: "employees.attendance",
      "add-employee": "employees.create",
      "employee-data": "employees.view",
      "employee-tasks": "employees.tasks",
      communication: "employees.communication",
      "employee-requests": "employees.requests",
      "employee-dues": "employees.dues",
      "regulations-settings": "employees.regulations",
      // FIX 8: These 3 tabs are shared content for ALL employees — no permission required
      // "employee-reports": "employees.reports",
      // "performance-charter": "employees.performance",
      // "public-forms": null,  (already no requirement)
    },
    operations: {
      overview: ["operations.workOrders.add", "operations.workOrders.edit", "operations.generalSettings.add", "operations.preProduction.add", "operations.products.addProduct.add"],
      "work-orders": ["operations.workOrders.add", "operations.workOrders.edit", "operations.workOrders.delete"],
      "add-work-order": ["operations.workOrders.add", "operations.workOrders.edit", "operations.workOrders.delete"],
      "invoice-history": ["operations.workOrders.add", "operations.workOrders.edit", "operations.workOrders.delete"],
      "general-settings": ["operations.generalSettings.add", "operations.generalSettings.edit", "operations.generalSettings.delete"],
      "telegram-settings": ["operations.generalSettings.add", "operations.generalSettings.edit", "operations.generalSettings.delete"],
      "cashier-printers": ["operations.generalSettings.add", "operations.generalSettings.edit", "operations.generalSettings.delete"],
      "emp-points": ["operations.generalSettings.add", "operations.generalSettings.edit", "operations.generalSettings.delete"],
      "pre-production": ["operations.preProduction.add", "operations.preProduction.edit", "operations.preProduction.delete"],
      production: ["operations.preProduction.add", "operations.preProduction.edit", "operations.preProduction.delete"],
      "post-production": ["operations.preProduction.add", "operations.preProduction.edit", "operations.preProduction.delete"],
      "quality-control": ["operations.preProduction.add", "operations.preProduction.edit", "operations.preProduction.delete"],
      "packaging-shipping": ["operations.preProduction.add", "operations.preProduction.edit", "operations.preProduction.delete"],
      "add-product": ["operations.products.addProduct.add", "operations.products.addProduct.edit", "operations.products.addProduct.delete"],
      "products-history": ["operations.products.history.add", "operations.products.history.edit", "operations.products.history.delete"],
      "manage-specifications": ["operations.products.specifications.add", "operations.products.specifications.edit", "operations.products.specifications.delete"],
      "manage-materials": ["operations.products.materials.add", "operations.products.materials.edit", "operations.products.materials.delete"],
      "manage-sizes": ["operations.products.sizes.add", "operations.products.sizes.edit", "operations.products.sizes.delete"],
      "manage-covers": ["operations.products.covers.add", "operations.products.covers.edit", "operations.products.covers.delete"],
      "manage-binding": ["operations.products.binding.add", "operations.products.binding.edit", "operations.products.binding.delete"],
      "manage-printer-groups": ["operations.products.printerGroups.add", "operations.products.printerGroups.edit", "operations.products.printerGroups.delete"],
      "products": [
        "operations.products.addProduct.add", "operations.products.history.add", "operations.products.specifications.add",
        "operations.products.materials.add", "operations.products.sizes.add", "operations.products.covers.add",
        "operations.products.binding.add", "operations.products.printerGroups.add",
      ],
      "price-lists": ["operations.preProduction.add", "operations.preProduction.edit", "operations.products.addProduct.add", "operations.products.history.add"],
      "inventory": ["operations.inventory.view", "operations.inventory.add", "operations.inventory.edit", "operations.inventory.delete"],
    },
    clients: {
      overview: "clients.view",
      "client-data": "clients.view",
      contracts: "contracts.view",
      "client-communication": "clients.view",
    },
    tax: {
      overview: "tax.view",
      declarations: "tax.view",
      payments: "payments.view",
    },
    finance: {
      customers: "finance.customers",
      vendors: "finance.vendors",
      "bank-accounts": "finance.bankAccounts",
      cash: "finance.cash",
      "chart-of-accounts": "finance.chartOfAccounts",
      "vat-tax": "finance.vatTax",
      "treasury-dashboard": "finance.dashboard.view",
      "treasury-safes": "finance.safes.view",
      "treasury-transfers": "finance.safe_transfers.view",
      "treasury-expenses": "finance.expenses.view",
      "treasury-customers": "finance.customer_accounts.view",
      "treasury-suppliers": "finance.supplier_accounts.view",
      "treasury-cheques": "finance.cheques.view",
      "treasury-closing": "finance.safe_closing.view",
      "treasury-reports": "finance.reports.view",
      "treasury-settings": "finance.settings.view",
      "treasury-audit": "finance.audit_log.view",
    },
    reports: {
      overview: "reports.view",
    },
  }
  return permissionMap[mainTab]?.[subtabId] || null
}

// AllRequestsHistoryTable component - Shows all requests regardless of type or status
interface AllRequestsHistoryTableProps {
  hasPermission: (permission: string) => boolean
}

function AllRequestsHistoryTable({ hasPermission }: AllRequestsHistoryTableProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [allSubmissions, setAllSubmissions] = useState<PublicFormSubmission[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<PublicFormSubmission | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>("all") // all, pending, approved, rejected

  // Load all submissions
  useEffect(() => {
    const loadAllSubmissions = async () => {
      setIsLoading(true)
      const response = await publicFormSubmissionApi.getAll({ 
        ...(statusFilter !== "all" ? { status: statusFilter } : {})
      })
      if (response.success && response.data) {
        // Sort by created_at descending (newest first)
        const sorted = [...response.data].sort((a, b) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        setAllSubmissions(sorted)
      }
      setIsLoading(false)
    }
    loadAllSubmissions()
  }, [statusFilter])

  // Filter by search query
  const filteredSubmissions = searchQuery.trim() === "" 
    ? allSubmissions 
    : allSubmissions.filter((sub) => {
        const searchLower = searchQuery.toLowerCase()
        return (
          sub.form_title.toLowerCase().includes(searchLower) ||
          (sub.user_name || '').toLowerCase().includes(searchLower) ||
          sub.form_type.toLowerCase().includes(searchLower) ||
          JSON.stringify(sub.form_data || {}).toLowerCase().includes(searchLower)
        )
      })

  const handleViewRequest = (row: any) => {
    const sub = filteredSubmissions.find(s => s.id === row.id)
    if (sub) {
      setSelectedSubmission(sub)
      setIsModalOpen(true)
    }
  }

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'pending': return 'warning'
      case 'approved': return 'success'
      case 'rejected': return 'danger'
      default: return 'default'
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusLabel = (status: string, statusLabel?: string) => {
    if (statusLabel) return statusLabel
    switch (status) {
      case 'approved': return 'مقبول'
      case 'rejected': return 'مرفوض'
      case 'pending': return 'قيد الانتظار'
      default: return 'قيد الانتظار'
    }
  }

  const tableData = filteredSubmissions.map((sub) => ({
    id: sub.id,
    employee: sub.user_name || 'مستخدم',
    type: sub.form_title,
    form_type: sub.form_type,
    created_at: formatDate(sub.created_at),
    status: { type: "badge", text: getStatusLabel(sub.status, sub.status_label), variant: getStatusVariant(sub.status) },
    _original: sub,
  }))

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
            className={statusFilter === "all" ? "bg-slate-900 text-white" : ""}
          >
            الكل
          </Button>
          <Button
            variant={statusFilter === "pending" ? "default" : "outline"}
            onClick={() => setStatusFilter("pending")}
            className={statusFilter === "pending" ? "bg-slate-900 text-white" : ""}
          >
            قيد الانتظار
          </Button>
          <Button
            variant={statusFilter === "approved" ? "default" : "outline"}
            onClick={() => setStatusFilter("approved")}
            className={statusFilter === "approved" ? "bg-slate-900 text-white" : ""}
          >
            مقبول
          </Button>
          <Button
            variant={statusFilter === "rejected" ? "default" : "outline"}
            onClick={() => setStatusFilter("rejected")}
            className={statusFilter === "rejected" ? "bg-slate-900 text-white" : ""}
          >
            مرفوض
          </Button>
        </div>
        <div className="relative w-full sm:w-auto">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="بحث في الجدول..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-64 pr-10 rounded-lg border-slate-200 bg-white"
          />
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-4">
          <div className="animate-pulse">
            <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex gap-3">
                  {[...Array(5)].map((_, j) => (
                    <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          {tableData.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              لا توجد نتائج
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="all-requests-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الموظف", accessor: "employee" },
                { header: "نوع الطلب", accessor: "type" },
                { header: "تاريخ الإرسال", accessor: "created_at" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={tableData}
              onView={hasPermission("employees.create") ? handleViewRequest : undefined}
            />
          )}
        </div>
      )}

      {/* Request Detail Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
          {selectedSubmission && (
            <>
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <FileQuestion className="h-6 w-6 text-slate-900" />
                  {selectedSubmission.form_title}
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  تفاصيل الطلب
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">
                {/* Request Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="border border-slate-200 bg-slate-50">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">الموظف</p>
                      <p className="text-lg font-bold text-slate-900">{selectedSubmission.user_name || 'مستخدم'}</p>
                    </CardContent>
                  </Card>
                  <Card className="border border-slate-200 bg-slate-50">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">تاريخ الإرسال</p>
                      <p className="text-lg font-bold text-slate-900">{formatDate(selectedSubmission.created_at)}</p>
                    </CardContent>
                  </Card>
                  <Card className="border border-slate-200 bg-white">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">الحالة</p>
                      <Badge 
                        variant="outline" 
                        className={`border font-semibold ${
                          selectedSubmission.status === 'pending' ? 'bg-yellow-50 text-yellow-800 border-yellow-200' :
                          selectedSubmission.status === 'approved' ? 'bg-green-50 text-green-800 border-green-200' :
                          'bg-red-50 text-red-800 border-red-200'
                        }`}
                      >
                        {selectedSubmission.status === 'approved' ? 'مقبول' : selectedSubmission.status === 'rejected' ? 'مرفوض' : selectedSubmission.status_label || 'قيد الانتظار'}
                      </Badge>
                    </CardContent>
                  </Card>
                  <Card className="border border-slate-200 bg-white">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">نوع الطلب</p>
                      <p className="text-lg font-bold text-slate-900">{selectedSubmission.form_title}</p>
                    </CardContent>
                  </Card>
                </div>

                <Separator className="bg-slate-200" />

                {/* Form Data */}
                <Card className="border border-slate-200 bg-white">
                  <CardHeader className="border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-slate-900" />
                      <h3 className="text-lg font-bold text-slate-900">بيانات الطلب</h3>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {Object.entries(selectedSubmission.form_data || {}).map(([key, value]) => (
                        <Card key={key} className="border border-slate-200 bg-slate-50">
                          <CardContent className="p-4">
                            <p className="text-sm font-medium text-slate-600 mb-2">{key}</p>
                            <p className="text-base font-bold text-slate-900">{String(value) || '-'}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Admin Notes if available */}
                {selectedSubmission.admin_notes && (
                  <>
                    <Separator className="bg-slate-200" />
                    <Card className="border border-slate-200 bg-white">
                      <CardHeader className="border-b border-slate-200">
                        <h4 className="text-sm font-bold text-slate-900">ملاحظات الإدارة</h4>
                      </CardHeader>
                      <CardContent className="p-4">
                        <p className="text-sm text-slate-700">{selectedSubmission.admin_notes}</p>
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>

              <DialogFooter className="border-t border-slate-200 pt-4">
                <Button
                  onClick={() => setIsModalOpen(false)}
                  variant="outline"
                  className="border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-semibold"
                >
                  إغلاق
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// CompanyInfoForm component
function CompanyInfoForm() {
  const [companySettingsFormData, setCompanySettingsFormData] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    taxId: "",
  })
  const [isLoadingCompanySettingsForm, setIsLoadingCompanySettingsForm] = useState(false)

  // Load company settings function
  const loadCompanySettings = async () => {
    setIsLoadingCompanySettingsForm(true)
    try {
      const response = await companySettingApi.get()
      if (response.success && response.data) {
        setCompanySettingsFormData({
          name: response.data.name || "",
          address: response.data.address || "",
          phone: response.data.phone || "",
          email: response.data.email || "",
          taxId: response.data.tax_id || "",
        })
      }
    } catch (error) {
      console.error('Error loading company settings:', error)
    }
    setIsLoadingCompanySettingsForm(false)
  }

  // Load company settings on mount
  useEffect(() => {
    loadCompanySettings()
  }, [])

  const handleCompanySettingsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setCompanySettingsFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleCompanySettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoadingCompanySettingsForm(true)
    try {
      const response = await companySettingApi.update({
        name: companySettingsFormData.name,
        address: companySettingsFormData.address,
        phone: companySettingsFormData.phone,
        email: companySettingsFormData.email,
        taxId: companySettingsFormData.taxId,
      })
      
      if (response.success) {
        if ((window as any).showToast) {
          ;(window as any).showToast("تم حفظ معلومات الشركة بنجاح", "success")
        }
      } else {
        if ((window as any).showToast) {
          ;(window as any).showToast(response.message || "فشل حفظ معلومات الشركة", "error")
        }
      }
    } catch (error) {
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء حفظ معلومات الشركة", "error")
      }
    }
    setIsLoadingCompanySettingsForm(false)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">معلومات الشركة</h2>
        <p className="text-slate-600">معلومات الشركة التي تظهر في الفواتير (للإدارة فقط)</p>
      </div>

      <form onSubmit={handleCompanySettingsSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="company-name" className="text-sm font-semibold text-slate-700">
              اسم الشركة <span className="text-red-500">*</span>
            </Label>
            <Input
              id="company-name"
              name="name"
              value={companySettingsFormData.name}
              onChange={handleCompanySettingsChange}
              required
              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company-tax-id" className="text-sm font-semibold text-slate-700">
              الرقم الضريبي
            </Label>
            <Input
              id="company-tax-id"
              name="taxId"
              value={companySettingsFormData.taxId}
              onChange={handleCompanySettingsChange}
              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="company-address" className="text-sm font-semibold text-slate-700">
              العنوان
            </Label>
            <Input
              id="company-address"
              name="address"
              value={companySettingsFormData.address}
              onChange={handleCompanySettingsChange}
              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company-phone" className="text-sm font-semibold text-slate-700">
              الهاتف
            </Label>
            <Input
              id="company-phone"
              name="phone"
              value={companySettingsFormData.phone}
              onChange={handleCompanySettingsChange}
              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company-email" className="text-sm font-semibold text-slate-700">
              البريد الإلكتروني
            </Label>
            <Input
              id="company-email"
              name="email"
              type="email"
              value={companySettingsFormData.email}
              onChange={handleCompanySettingsChange}
              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={isLoadingCompanySettingsForm}
            className="bg-slate-900 text-white hover:bg-slate-800"
          >
            {isLoadingCompanySettingsForm ? 'جاري الحفظ...' : 'حفظ معلومات الشركة'}
          </Button>
        </div>
      </form>
    </div>
  )
}

// OperationsGeneralSettingsForm component
function OperationsGeneralSettingsForm({ 
  onRatesUpdate
}: { 
  onRatesUpdate?: () => void
}) {
  const [formData, setFormData] = useState({
    taxAddedPercentage: "14",
    taxCardNo: "290-700-833",
    commercialRegisterNo: "349308",
    currency: "1",
    fractions: "2",
    pTcash: "0",
    showPriceOnExecute: true,
    mobile1: "",
    mobile2: "",
    mobile3: "",
    logoFile: null as File | null,
    footerFile: null as File | null,
  })

  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [footerPreview, setFooterPreview] = useState<string | null>(null)
  const [vatRates, setVatRates] = useState<TaxRate[]>([])
  const [discountRates, setDiscountRates] = useState<TaxRate[]>([])
  const [isLoadingRates, setIsLoadingRates] = useState(false)
  const [isAddVatRateDialogOpen, setIsAddVatRateDialogOpen] = useState(false)
  const [isAddDiscountRateDialogOpen, setIsAddDiscountRateDialogOpen] = useState(false)
  const [editingRate, setEditingRate] = useState<TaxRate | null>(null)
  const [rateFormData, setRateFormData] = useState({
    type: 'vat' as 'vat' | 'discount',
    rate: "",
    name: "",
    is_active: true,
    sort_order: 0,
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked
      setFormData(prev => ({ ...prev, [name]: checked }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: "logo" | "footer") => {
    const file = e.target.files?.[0]
    if (file) {
      if (type === "logo") {
        setFormData(prev => ({ ...prev, logoFile: file }))
        const reader = new FileReader()
        reader.onloadend = () => {
          setLogoPreview(reader.result as string)
        }
        reader.readAsDataURL(file)
      } else {
        setFormData(prev => ({ ...prev, footerFile: file }))
        const reader = new FileReader()
        reader.onloadend = () => {
          setFooterPreview(reader.result as string)
        }
        reader.readAsDataURL(file)
      }
    }
  }

  // Load tax rates on mount
  useEffect(() => {
    const loadRates = async () => {
      setIsLoadingRates(true)
      try {
        const [vatResponse, discountResponse] = await Promise.all([
          taxRateApi.getAll('vat'),
          taxRateApi.getAll('discount')
        ])
        
        if (vatResponse.success && vatResponse.data) {
          setVatRates(vatResponse.data)
        }
        if (discountResponse.success && discountResponse.data) {
          setDiscountRates(discountResponse.data)
        }
      } catch (error) {
        console.error('Error loading tax rates:', error)
      }
      setIsLoadingRates(false)
    }
    loadRates()
  }, [])

  const handleAddRate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setIsLoadingRates(true)
      const response = await taxRateApi.create({
        type: rateFormData.type,
        rate: parseFloat(rateFormData.rate),
        name: rateFormData.name || undefined,
        is_active: rateFormData.is_active,
        sort_order: rateFormData.sort_order,
      })
      
      if (response.success && response.data) {
        if (rateFormData.type === 'vat') {
          setVatRates([...vatRates, response.data])
        } else {
          setDiscountRates([...discountRates, response.data])
        }
        setRateFormData({ type: 'vat', rate: "", name: "", is_active: true, sort_order: 0 })
        setIsAddVatRateDialogOpen(false)
        setIsAddDiscountRateDialogOpen(false)
        // Notify parent to reload rates
        if (onRatesUpdate) {
          onRatesUpdate()
        }
        if ((window as any).showToast) {
          ;(window as any).showToast("تم إضافة السعر بنجاح", "success")
        }
      }
      setIsLoadingRates(false)
    } catch (error) {
      setIsLoadingRates(false)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء إضافة السعر", "error")
      }
    }
  }

  const handleUpdateRate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRate) return
    
    try {
      setIsLoadingRates(true)
      const response = await taxRateApi.update(editingRate.id, {
        rate: parseFloat(rateFormData.rate),
        name: rateFormData.name || undefined,
        is_active: rateFormData.is_active,
        sort_order: rateFormData.sort_order,
      })
      
      if (response.success && response.data) {
        if (editingRate.type === 'vat') {
          setVatRates(vatRates.map(r => r.id === editingRate.id ? response.data! : r))
        } else {
          setDiscountRates(discountRates.map(r => r.id === editingRate.id ? response.data! : r))
        }
        setEditingRate(null)
        setRateFormData({ type: 'vat', rate: "", name: "", is_active: true, sort_order: 0 })
        // Notify parent to reload rates
        if (onRatesUpdate) {
          onRatesUpdate()
        }
        if ((window as any).showToast) {
          ;(window as any).showToast("تم تحديث السعر بنجاح", "success")
        }
      }
      setIsLoadingRates(false)
    } catch (error) {
      setIsLoadingRates(false)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء تحديث السعر", "error")
      }
    }
  }

  const handleDeleteRate = async (id: number, type: 'vat' | 'discount') => {
    if (!confirm('هل أنت متأكد من حذف هذا السعر؟')) return
    
    try {
      setIsLoadingRates(true)
      const response = await taxRateApi.delete(id)
      
      if (response.success) {
        if (type === 'vat') {
          setVatRates(vatRates.filter(r => r.id !== id))
        } else {
          setDiscountRates(discountRates.filter(r => r.id !== id))
        }
        // Notify parent to reload rates
        if (onRatesUpdate) {
          onRatesUpdate()
        }
        if ((window as any).showToast) {
          ;(window as any).showToast("تم حذف السعر بنجاح", "success")
        }
      }
      setIsLoadingRates(false)
    } catch (error) {
      setIsLoadingRates(false)
      if ((window as any).showToast) {
        ;(window as any).showToast("حدث خطأ أثناء حذف السعر", "error")
      }
    }
  }

  const handleEditRate = (rate: TaxRate) => {
    setEditingRate(rate)
    setRateFormData({
      type: rate.type,
      rate: rate.rate.toString(),
      name: rate.name || "",
      is_active: rate.is_active,
      sort_order: rate.sort_order,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Handle form submission here
    if ((window as any).showToast) {
      ;(window as any).showToast("تم حفظ الإعدادات بنجاح", "success")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">إعدادات التشغيل الأساسية</h2>
        <p className="text-slate-600">إعدادات التشغيل الأساسية للنظام</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* First Row */}
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 sm:col-span-2">
            <Label htmlFor="taxAddedPercentage" className="mb-2 block">
              قيمه ضريبة المبيعات
            </Label>
            <span id="taxAddedPercentage-validator" className="text-red-500 hidden">مطلوب</span>
            <Input
              id="taxAddedPercentage"
              name="taxAddedPercentage"
              type="text"
              value={formData.taxAddedPercentage}
              onChange={handleInputChange}
              maxLength={2}
              className="w-full"
            />
          </div>

          <div className="col-span-12 sm:col-span-3">
            <Label htmlFor="taxCardNo" className="mb-2 block">
              رقم البطاقة الضريبة
            </Label>
            <Input
              id="taxCardNo"
              name="taxCardNo"
              type="text"
              value={formData.taxCardNo}
              onChange={handleInputChange}
              maxLength={30}
              className="w-full"
            />
          </div>

          <div className="col-span-12 sm:col-span-3">
            <Label htmlFor="commercialRegisterNo" className="mb-2 block">
              رقم السجل التجاري
            </Label>
            <Input
              id="commercialRegisterNo"
              name="commercialRegisterNo"
              type="text"
              value={formData.commercialRegisterNo}
              onChange={handleInputChange}
              maxLength={30}
              className="w-full"
            />
          </div>

          <div className="col-span-12 sm:col-span-2">
            <Label htmlFor="currency" className="mb-2 block">
              العملة
            </Label>
            <span id="currency-validator" className="text-red-500 hidden">*</span>
            <select
              id="currency"
              name="currency"
              value={formData.currency}
              onChange={handleInputChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="1">جنيه مصري</option>
              <option value="2">ريال سعودي</option>
              <option value="3">دينار كويتي</option>
              <option value="4">دينار اردني</option>
              <option value="5">ريال يمني</option>
              <option value="6">دولار</option>
            </select>
          </div>

          <div className="col-span-12 sm:col-span-2">
            <Label htmlFor="fractions" className="mb-2 block">
              عدد الكسور
            </Label>
            <span id="fractions-validator" className="text-red-500 hidden">*</span>
            <select
              id="fractions"
              name="fractions"
              value={formData.fractions}
              onChange={handleInputChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="2">2</option>
              <option value="3">3</option>
            </select>
          </div>
        </div>

        {/* Second Row */}
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 sm:col-span-2">
            <Label htmlFor="pTcash" className="mb-2 block">
              مبلغ مرحل
            </Label>
            <span id="pTcash-validator" className="text-red-500 hidden">مطلوب</span>
            <Input
              id="pTcash"
              name="pTcash"
              type="text"
              value={formData.pTcash}
              onChange={handleInputChange}
              maxLength={4}
              className="w-full"
            />
          </div>

          <div className="col-span-12 sm:col-span-4 flex items-end">
            <div className="flex items-center space-x-2 space-x-reverse">
              <Checkbox
                id="showPriceOnExecute"
                name="showPriceOnExecute"
                checked={formData.showPriceOnExecute}
                onCheckedChange={(checked) => {
                  setFormData(prev => ({ ...prev, showPriceOnExecute: checked as boolean }))
                }}
              />
              <Label
                htmlFor="showPriceOnExecute"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                ظهور الاسعار في أمر الشغل في التنفيذ
              </Label>
            </div>
          </div>
        </div>

        {/* Shift End Message Numbers Section */}
        <div className="border border-slate-200 rounded-lg p-4">
          <fieldset>
            <legend className="text-lg font-semibold text-slate-900 mb-4 px-2">
              ارقام تستقبل رسائل انهاء الشيفت
            </legend>
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-12 sm:col-span-3">
                <Label htmlFor="mobile1" className="mb-2 block">
                  الاول
                </Label>
                <Input
                  id="mobile1"
                  name="mobile1"
                  type="text"
                  value={formData.mobile1}
                  onChange={handleInputChange}
                  maxLength={20}
                  className="w-full"
                />
              </div>

              <div className="col-span-12 sm:col-span-3">
                <Label htmlFor="mobile2" className="mb-2 block">
                  الثاني
                </Label>
                <Input
                  id="mobile2"
                  name="mobile2"
                  type="text"
                  value={formData.mobile2}
                  onChange={handleInputChange}
                  maxLength={20}
                  className="w-full"
                />
              </div>

              <div className="col-span-12 sm:col-span-3">
                <Label htmlFor="mobile3" className="mb-2 block">
                  الثالث
                </Label>
                <Input
                  id="mobile3"
                  name="mobile3"
                  type="text"
                  value={formData.mobile3}
                  onChange={handleInputChange}
                  maxLength={20}
                  className="w-full"
                />
              </div>
            </div>
          </fieldset>
        </div>

        <Separator className="bg-slate-200" />

        {/* File Upload Section */}
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 sm:col-span-4">
            <Label htmlFor="logoFile" className="mb-2 block">
              لوجو الفاتورة (width: 600px)
            </Label>
            <div className="border border-slate-200 rounded-md p-2">
              <Input
                id="logoFile"
                name="logoFile"
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e, "logo")}
                className="w-full cursor-pointer"
              />
            </div>
          </div>

          <div className="col-span-12 sm:col-span-2 flex items-end">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Logo Preview"
                className="h-20 w-auto object-contain rounded border border-slate-200"
              />
            ) : (
              <img
                src="/assets/images/inv-header.png"
                alt="Default Logo"
                className="h-20 w-auto object-contain rounded border border-slate-200"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none"
                }}
              />
            )}
          </div>

          <div className="col-span-12 sm:col-span-4">
            <Label htmlFor="footerFile" className="mb-2 block">
              نهاية الفاتورة (width: 600px)
            </Label>
            <div className="border border-slate-200 rounded-md p-2">
              <Input
                id="footerFile"
                name="footerFile"
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e, "footer")}
                className="w-full cursor-pointer"
              />
            </div>
          </div>

          <div className="col-span-12 sm:col-span-2 flex items-end">
            {footerPreview && (
              <img
                src={footerPreview}
                alt="Footer Preview"
                className="h-20 w-auto object-contain rounded border border-slate-200"
              />
            )}
          </div>
        </div>

        <Separator className="bg-slate-200" />

        {/* VAT and Discount Rates Management */}
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">إدارة أسعار الضريبة والخصم</h3>
            <p className="text-slate-600">إدارة أسعار ضريبة القيمة المضافة والخصومات المستخدمة في الفواتير</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* VAT Rates */}
            <div className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-slate-900">أسعار الضريبة (VAT)</h4>
                <Button
                  type="button"
                  onClick={() => {
                    setRateFormData({ type: 'vat', rate: "", name: "", is_active: true, sort_order: 0 })
                    setEditingRate(null)
                    setIsAddVatRateDialogOpen(true)
                  }}
                  size="sm"
                  className="bg-slate-900 text-white hover:bg-slate-800"
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  إضافة
                </Button>
              </div>
              <div className="space-y-2">
                {isLoadingRates ? (
                  <SectionLoader variant="compact" className="py-6" />
                ) : vatRates.length > 0 ? (
                  vatRates.map((rate) => (
                    <div key={rate.id} className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-200">
                      <div>
                        <span className="font-semibold">{rate.name || `${rate.rate}%`}</span>
                        {rate.name && <span className="text-sm text-slate-600 mr-2">({rate.rate}%)</span>}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditRate(rate)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteRate(rate.id, 'vat')}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 text-center py-4">لا توجد أسعار ضريبة</p>
                )}
              </div>
            </div>

            {/* Discount Rates */}
            <div className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-slate-900">أسعار الخصم</h4>
                <Button
                  type="button"
                  onClick={() => {
                    setRateFormData({ type: 'discount', rate: "", name: "", is_active: true, sort_order: 0 })
                    setEditingRate(null)
                    setIsAddDiscountRateDialogOpen(true)
                  }}
                  size="sm"
                  className="bg-slate-900 text-white hover:bg-slate-800"
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  إضافة
                </Button>
              </div>
              <div className="space-y-2">
                {isLoadingRates ? (
                  <SectionLoader variant="compact" className="py-6" />
                ) : discountRates.length > 0 ? (
                  discountRates.map((rate) => (
                    <div key={rate.id} className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-200">
                      <div>
                        <span className="font-semibold">{rate.name || `${rate.rate}%`}</span>
                        {rate.name && <span className="text-sm text-slate-600 mr-2">({rate.rate}%)</span>}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditRate(rate)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteRate(rate.id, 'discount')}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 text-center py-4">لا توجد أسعار خصم</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Add/Edit Rate Dialog */}
        <Dialog open={isAddVatRateDialogOpen || isAddDiscountRateDialogOpen || !!editingRate} onOpenChange={(open) => {
          if (!open) {
            setIsAddVatRateDialogOpen(false)
            setIsAddDiscountRateDialogOpen(false)
            setEditingRate(null)
            setRateFormData({ type: 'vat', rate: "", name: "", is_active: true, sort_order: 0 })
          }
        }}>
          <DialogContent className="max-w-md bg-white border border-slate-200 shadow-lg">
            <DialogHeader className="border-b border-slate-200 pb-4">
              <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                {editingRate ? <Pencil className="h-6 w-6" /> : <UserPlus className="h-6 w-6" />}
                {editingRate ? 'تعديل السعر' : `إضافة سعر ${rateFormData.type === 'vat' ? 'ضريبة' : 'خصم'}`}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={editingRate ? handleUpdateRate : handleAddRate}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="rate-value" className="text-sm font-semibold text-slate-700">
                    السعر (%) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="rate-value"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={rateFormData.rate}
                    onChange={(e) => setRateFormData({ ...rateFormData, rate: e.target.value })}
                    required
                    className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rate-name" className="text-sm font-semibold text-slate-700">
                    الاسم (اختياري)
                  </Label>
                  <Input
                    id="rate-name"
                    value={rateFormData.name}
                    onChange={(e) => setRateFormData({ ...rateFormData, name: e.target.value })}
                    placeholder="مثال: ضريبة قياسية"
                    className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rate-sort-order" className="text-sm font-semibold text-slate-700">
                    ترتيب العرض
                  </Label>
                  <Input
                    id="rate-sort-order"
                    type="number"
                    value={rateFormData.sort_order}
                    onChange={(e) => setRateFormData({ ...rateFormData, sort_order: parseInt(e.target.value) || 0 })}
                    className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                  />
                </div>
                <div className="flex items-center space-x-2 space-x-reverse">
                  <Checkbox
                    id="rate-active"
                    checked={rateFormData.is_active}
                    onCheckedChange={(checked) => setRateFormData({ ...rateFormData, is_active: checked as boolean })}
                  />
                  <Label htmlFor="rate-active" className="text-sm font-medium">
                    نشط
                  </Label>
                </div>
              </div>
              <DialogFooter className="border-t border-slate-200 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsAddVatRateDialogOpen(false)
                    setIsAddDiscountRateDialogOpen(false)
                    setEditingRate(null)
                    setRateFormData({ type: 'vat', rate: "", name: "", is_active: true, sort_order: 0 })
                  }}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  className="bg-slate-900 text-white hover:bg-slate-800"
                >
                  {editingRate ? 'تحديث' : 'إضافة'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Submit Button */}
        <div className="flex justify-end">
          <Button
            type="submit"
            className="bg-slate-900 text-white hover:bg-slate-800"
          >
            حفظ الإعدادات
          </Button>
        </div>
      </form>
    </div>
  )
}

// EmployeeRequestsTable component - converted from function to component to fix hooks violation
interface EmployeeRequestsTableProps {
  title: string
  tableId: string
  requestType: string
  columns: any[]
  hasPermission: (permission: string) => boolean
  setPendingCount: (count: number) => void
  showAll?: boolean // If true, show all requests (history), if false, show only pending
}

function EmployeeRequestsTable({ title, tableId, requestType, columns, hasPermission, setPendingCount, showAll = false }: EmployeeRequestsTableProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [localSubmissions, setLocalSubmissions] = useState<PublicFormSubmission[]>([])
  const [isLoadingLocal, setIsLoadingLocal] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<PublicFormSubmission | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [actionNotes, setActionNotes] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)

  // Load submissions for this request type (all or pending based on showAll prop)
  useEffect(() => {
    const loadSubmissions = async () => {
      setIsLoadingLocal(true)
      const response = await publicFormSubmissionApi.getAll({ 
        ...(showAll ? {} : { status: 'pending' }),
        form_type: requestType 
      })
      if (response.success && response.data) {
        setLocalSubmissions(response.data)
      }
      setIsLoadingLocal(false)
    }
    loadSubmissions()
  }, [requestType, showAll])

  // Filter by search query
  const filteredSubmissions = searchQuery.trim() === "" 
    ? localSubmissions 
    : localSubmissions.filter((sub) => {
        const searchLower = searchQuery.toLowerCase()
        return (
          sub.form_title.toLowerCase().includes(searchLower) ||
          (sub.user_name || '').toLowerCase().includes(searchLower) ||
          JSON.stringify(sub.form_data || {}).toLowerCase().includes(searchLower)
        )
      })

  const handleViewRequest = (row: any) => {
    const sub = filteredSubmissions.find(s => s.id === row.id)
    if (sub) {
      setSelectedSubmission(sub)
      setActionNotes("")
      setIsModalOpen(true)
    }
  }

  const handleRequestAction = async (action: 'approved' | 'rejected') => {
    if (!selectedSubmission) return
    
    if (action === 'rejected' && !actionNotes.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال سبب الرفض", "error")
      }
      return
    }

    setIsProcessing(true)
    const response = await publicFormSubmissionApi.updateStatus(
      selectedSubmission.id, 
      action, 
      actionNotes.trim() || undefined
    )
    
    if (response.success) {
      if ((window as any).showToast) {
        ;(window as any).showToast(`تم ${action === 'approved' ? 'قبول' : 'رفض'} الطلب بنجاح`, "success")
      }
      // Reload submissions
      const reloadResponse = await publicFormSubmissionApi.getAll({ 
        ...(showAll ? {} : { status: 'pending' }),
        form_type: requestType 
      })
      if (reloadResponse.success && reloadResponse.data) {
        setLocalSubmissions(reloadResponse.data)
      }
      // Update pending count
      const countResponse = await publicFormSubmissionApi.getPendingCount()
      if (countResponse.success && countResponse.data) {
        setPendingCount(countResponse.data.count)
      }
      setIsModalOpen(false)
      setSelectedSubmission(null)
      setActionNotes("")
    } else {
      if ((window as any).showToast) {
        ;(window as any).showToast(response.message || "فشل تحديث حالة الطلب", "error")
      }
    }
    setIsProcessing(false)
  }

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'pending': return 'warning'
      case 'approved': return 'success'
      case 'rejected': return 'danger'
      default: return 'default'
    }
  }

  const getFormDataValue = (submission: PublicFormSubmission, key: string) => {
    const data = submission.form_data || {}
    if (key === 'date' && (data.date || data.start_date || data.request_date)) {
      return data.date || data.start_date || data.request_date
    }
    if (key === 'amount' && data.amount) {
      return `${data.amount} جنيه مصري`
    }
    if (key === 'hours' && data.hours) {
      return `${data.hours} ساعة`
    }
    if (key === 'check_in' && data.check_in) {
      return data.check_in
    }
    if (key === 'check_out' && data.check_out) {
      return data.check_out
    }
    if (key === 'subject' && data.subject) {
      return data.subject
    }
    if (key === 'description' && data.description) {
      return data.description
    }
    if (key === 'reason' && data.reason) {
      return data.reason
    }
    return data[key] || '-'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusLabel = (status: string, statusLabel?: string) => {
    if (statusLabel) return statusLabel
    switch (status) {
      case 'approved': return 'مقبول'
      case 'rejected': return 'مرفوض'
      case 'pending': return 'قيد الانتظار'
      default: return 'قيد الانتظار'
    }
  }

  const requestTableData = filteredSubmissions.map((sub) => ({
    id: sub.id,
    employee: sub.user_name || 'مستخدم',
    type: sub.form_title,
    created_at: formatDate(sub.created_at),
    date: getFormDataValue(sub, 'date') || '-',
    amount: getFormDataValue(sub, 'amount'),
    hours: getFormDataValue(sub, 'hours'),
    status: { type: "badge", text: getStatusLabel(sub.status, sub.status_label), variant: getStatusVariant(sub.status) },
    _original: sub,
  }))

  return (
    <div className="space-y-6">
      {/* Header with Title and Export */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
        <Button variant="outline" className="gap-2">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          تصدير
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          type="search"
          placeholder="بحث في الجدول..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pr-10 rounded-lg border-slate-200 bg-white"
        />
      </div>

      {/* Table */}
      {isLoadingLocal ? (
        <div className="space-y-4">
          <div className="animate-pulse">
            <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex gap-3">
                  {[...Array(columns.length)].map((_, j) => (
                    <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          {requestTableData.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              لا توجد نتائج
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId={tableId}
              columns={columns}
              data={requestTableData}
              onView={hasPermission("employees.create") ? handleViewRequest : undefined}
            />
          )}
        </div>
      )}

      {/* Request Detail Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
          {selectedSubmission && (
            <>
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <FileQuestion className="h-6 w-6 text-slate-900" />
                  {selectedSubmission.form_title}
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  تفاصيل الطلب المعلق
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">
                {/* Request Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="border border-slate-200 bg-slate-50">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">الموظف</p>
                      <p className="text-lg font-bold text-slate-900">{selectedSubmission.user_name || 'مستخدم'}</p>
                    </CardContent>
                  </Card>
                  <Card className="border border-slate-200 bg-slate-50">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">تاريخ الإرسال</p>
                      <p className="text-lg font-bold text-slate-900">{formatDate(selectedSubmission.created_at)}</p>
                    </CardContent>
                  </Card>
                  <Card className="border border-slate-200 bg-white">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">الحالة</p>
                      <Badge 
                        variant="outline" 
                        className={`border font-semibold ${
                          selectedSubmission.status === 'pending' ? 'bg-yellow-50 text-yellow-800 border-yellow-200' :
                          selectedSubmission.status === 'approved' ? 'bg-green-50 text-green-800 border-green-200' :
                          'bg-red-50 text-red-800 border-red-200'
                        }`}
                      >
                        {selectedSubmission.status === 'approved' ? 'مقبول' : selectedSubmission.status === 'rejected' ? 'مرفوض' : selectedSubmission.status_label || 'قيد الانتظار'}
                      </Badge>
                    </CardContent>
                  </Card>
                  <Card className="border border-slate-200 bg-white">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-slate-600 mb-2">نوع الطلب</p>
                      <p className="text-lg font-bold text-slate-900">{selectedSubmission.form_title}</p>
                    </CardContent>
                  </Card>
                </div>

                <Separator className="bg-slate-200" />

                {/* Form Data */}
                <Card className="border border-slate-200 bg-white">
                  <CardHeader className="border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-slate-900" />
                      <h3 className="text-lg font-bold text-slate-900">بيانات الطلب</h3>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {Object.entries(selectedSubmission.form_data || {}).map(([key, value]) => (
                        <Card key={key} className="border border-slate-200 bg-slate-50">
                          <CardContent className="p-4">
                            <p className="text-sm font-medium text-slate-600 mb-2">{key}</p>
                            <p className="text-base font-bold text-slate-900">{String(value) || '-'}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Separator className="bg-slate-200" />

                {/* Admin Notes Input - Only show for pending requests */}
                {selectedSubmission.status === 'pending' && !showAll && (
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-900">
                      ملاحظات (اختياري)
                    </label>
                    <Textarea
                      value={actionNotes}
                      onChange={(e) => setActionNotes(e.target.value)}
                      placeholder="أدخل ملاحظات إضافية..."
                      className="min-h-[100px] resize-none border border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                )}

                {/* Show admin notes if request is already processed */}
                {selectedSubmission.status !== 'pending' && selectedSubmission.admin_notes && (
                  <Card className="border border-slate-200 bg-white">
                    <CardHeader className="border-b border-slate-200">
                      <h4 className="text-sm font-bold text-slate-900">ملاحظات الإدارة</h4>
                    </CardHeader>
                    <CardContent className="p-4">
                      <p className="text-sm text-slate-700">{selectedSubmission.admin_notes}</p>
                    </CardContent>
                  </Card>
                )}
              </div>

              <DialogFooter className="flex gap-3 sm:flex-row sm:justify-start border-t border-slate-200 pt-4">
                {selectedSubmission.status === 'pending' && !showAll && (
                  <>
                    <Button
                      onClick={() => handleRequestAction('approved')}
                      disabled={isProcessing}
                      className="bg-slate-900 hover:bg-slate-800 text-white gap-2 font-semibold"
                    >
                      <FileCheck className="h-4 w-4" />
                      قبول الطلب
                    </Button>
                    <Button
                      onClick={() => handleRequestAction('rejected')}
                      disabled={isProcessing || !actionNotes.trim()}
                      className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 gap-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <X className="h-4 w-4" />
                      رفض الطلب
                    </Button>
                  </>
                )}
                <Button
                  onClick={() => setIsModalOpen(false)}
                  variant="outline"
                  disabled={isProcessing}
                  className="border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-semibold"
                >
                  إغلاق
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Print / PDF prep for Employee Reports (QZ Tray when configured)
async function generateEmployeeReportPDF(report: any, employeeId: string, employeesList: Employee[]) {
  const employee = employeesList.find(emp => emp.id === parseInt(employeeId))
  const employeeName = employee?.full_name || 'غير محدد'
  
  const reportTypeLabels: Record<string, string> = {
    'attendance': 'تقرير الحضور',
    'performance': 'تقرير الأداء',
    'tasks': 'تقرير المهام'
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8">
      <title>${report.title || 'تقرير الموظف'}</title>
      <style>
        @page {
          size: A4;
          margin: 20mm;
        }
        body {
          font-family: 'Arial', 'Tahoma', sans-serif;
          direction: rtl;
          text-align: right;
          color: #1e293b;
          line-height: 1.6;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 3px solid #1e293b;
        }
        .logo {
          max-width: 150px;
          height: auto;
        }
        .header-text {
          flex: 1;
          text-align: right;
          margin-right: 20px;
        }
        .header h1 {
          margin: 0;
          font-size: 24px;
          color: #1e293b;
        }
        .header p {
          margin: 5px 0;
          color: #64748b;
        }
        .report-info {
          background: #f8fafc;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 30px;
          border: 1px solid #e2e8f0;
        }
        .report-info h2 {
          margin-top: 0;
          color: #1e293b;
          font-size: 20px;
        }
        .info-row {
          display: flex;
          justify-content: space-between;
          padding: 10px 0;
          border-bottom: 1px solid #e2e8f0;
        }
        .info-row:last-child {
          border-bottom: none;
        }
        .info-label {
          font-weight: bold;
          color: #475569;
        }
        .info-value {
          color: #1e293b;
        }
        .content {
          margin-top: 30px;
          padding: 20px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
        }
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 2px solid #e2e8f0;
          text-align: center;
          color: #64748b;
          font-size: 12px;
        }
        @media print {
          body {
            margin: 0;
          }
          .no-print {
            display: none;
          }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-text">
          <h1>${report.title || 'تقرير الموظف'}</h1>
          <p>دورا برنت - نظام إدارة الموظفين</p>
        </div>
        <img src="/logo.png" alt="Dorra Logo" class="logo" onerror="this.style.display='none'">
      </div>
      
      <div class="report-info">
        <h2>معلومات التقرير</h2>
        <div class="info-row">
          <span class="info-label">رقم التقرير:</span>
          <span class="info-value">${report.report_number || 'غير محدد'}</span>
        </div>
        <div class="info-row">
          <span class="info-label">الموظف:</span>
          <span class="info-value">${employeeName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">نوع التقرير:</span>
          <span class="info-value">${reportTypeLabels[report.report_type] || report.report_type}</span>
        </div>
        <div class="info-row">
          <span class="info-label">تاريخ التقرير:</span>
          <span class="info-value">${new Date(report.report_date).toLocaleDateString('ar-SA')}</span>
        </div>
        <div class="info-row">
          <span class="info-label">الحالة:</span>
          <span class="info-value">${report.status_label || report.status}</span>
        </div>
      </div>
      
      ${report.description ? `
      <div class="content">
        <h2>وصف التقرير</h2>
        <p>${report.description}</p>
      </div>
      ` : ''}
      
      <div class="footer">
        <p>تم إنشاء هذا التقرير تلقائياً من نظام إدارة دورا برنت</p>
        <p>تاريخ الإنشاء: ${new Date().toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
      </div>
    </body>
    </html>
  `

  await printHtmlAuto(htmlContent, { jobName: report.title || "تقرير الموظف" })
}

// Product Edit Dialog Component
const specificationsOptions = [
  { id: "solvan", label: "سلوفان" },
  { id: "folding", label: "ريجه" },
  { id: "customSize", label: "بالمتر(Custom Size)" },
  { id: "copyCount", label: "عدد النسخ" },
  { id: "printAndCut", label: "برنت اند كت" },
  { id: "separatingColors", label: "الوان الفواصل" },
  { id: "materialCoverage", label: "تغطية" },
  { id: "scale", label: "مقياس الرسم" },
  { id: "printArea", label: "مساحة الطباعة" },
]

const sourceMaterials = [
  "عبدالرحمن 115",
  "شكسبير كوشية 250 جرام",
  "العيسوي 130جرام",
  "عبد الرحمن 300",
  "عبد الرحمن 250",
  "عبد الرحمن 200",
  "عبد الرحمن 130",
  "برستول كوشيه",
  "استيكر بلاستيك شفاف",
  "استيكر بلاستك أبيض",
  "ستيكر ورق",
  "ورق برستول 150 جرام",
  "ورق برستول 120 جرام",
  "ورق طبع 100 جرام",
  "ورق طبع 80 جرام",
  "ورق طبع 70 جرام",
  "كوشية 300 جرام",
  "كوشية 350 جرام",
  "كوشية 250 جرام",
  "كوشية 200 جرام",
  "كوشية 150 جرام",
  "كوشية 130 جرام",
  "كوشية 115 جرام",
  "كوشية 90 جرام",
  "عبدالرحمن 350",
  "عبدالرحمن 1/3",
  "عبد الرحمن 80",
]

const sourceSizes = [
  "ربع فرخ 48x33",
  "44×33",
  "B4",
  "1/3",
  "b5 صغير",
  "a5 صغير",
  "a6",
]

const sourceCovers = [
  "العيسوي 130جرام",
  "العيسوي 200 جرام",
  "برستول كوشيه",
  "شكسبير كوشية 250 جرام",
  "عبد الرحمن 130",
  "عبد الرحمن 200",
  "عبد الرحمن 250",
  "عبد الرحمن 300",
  "عبد الرحمن 80",
  "عبدالرحمن 1/3",
  "عبدالرحمن 350",
  "كوشية 130 جرام",
  "كوشية 150 جرام",
  "كوشية 200 جرام",
  "كوشية 250 جرام",
  "كوشية 300 جرام",
  "كوشية 350 جرام",
  "ورق برستول 150 جرام",
  "ورق طبع 100 جرام",
]

const sourceBinding = [
  "تكعيب",
  "سوفت كافر",
  "هارد كافر",
]

const printerGroups = [
  { value: "3", label: "blake and white" },
  { value: "1", label: "hp" },
  { value: "8", label: "inkjet" },
]

const productUnits = [
  { value: "1", label: "صفحة" },
  { value: "2", label: "كمية" },
  { value: "3", label: "جرام" },
  { value: "4", label: "سنتيمتر" },
  { value: "5", label: "علبة" },
  { value: "6", label: "دقيقة" },
  { value: "7", label: "ساعة" },
]

interface ProductEditDialogProps {
  product: Product
  onClose: () => void
  onSave: (data: any) => Promise<void>
}

function ProductEditDialog({ product, onClose, onSave }: ProductEditDialogProps) {
  const [activeStep, setActiveStep] = useState(0)
  const [productName, setProductName] = useState(product.name)
  const [specifications, setSpecifications] = useState<Record<string, boolean>>(() => {
    const specs: Record<string, boolean> = {}
    if (product.specifications) {
      product.specifications.forEach((spec) => {
        const option = specificationsOptions.find((opt) => opt.label === spec)
        if (option) {
          specs[option.id] = true
        }
      })
    }
    return specs
  })
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>(product.materials || [])
  const [selectedSizes, setSelectedSizes] = useState<string[]>(product.sizes || [])
  const [selectedCovers, setSelectedCovers] = useState<string[]>(product.covers || [])
  const [selectedBinding, setSelectedBinding] = useState<string[]>(product.binding || [])
  const [printerGroups, setPrinterGroups] = useState<PrinterGroup[]>([])
  const [printerGroup, setPrinterGroup] = useState(product.printer_group || "")
  const [minQuantity, setMinQuantity] = useState(product.min_quantity?.toString() || "0")
  const [productUnit, setProductUnit] = useState(() => {
    const unit = productUnits.find((u) => u.label === product.product_unit)
    return unit ? unit.value : ""
  })
  const [canEditPrice, setCanEditPrice] = useState(product.can_edit_price || false)
  const [status, setStatus] = useState(product.status || "active")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Load printer groups
  useEffect(() => {
    const loadPrinterGroups = async () => {
      try {
        const response = await printerGroupApi.getAll()
        if (response.success && response.data) {
          setPrinterGroups(response.data)
        }
      } catch (error) {
        console.error("Error loading printer groups:", error)
      }
    }
    loadPrinterGroups()
  }, [])

  const steps = [
    { id: "specifications", label: "المواصفات", icon: CreditCard },
    { id: "materials-sizes", label: "الخامات والمقاسات", icon: Check },
    { id: "binding-cover", label: "التجليد والغلاف", icon: Package },
    { id: "product-operation", label: "تشغيل المنتج", icon: Settings },
  ]

  const handleSubmit = async () => {
    if (!productName.trim()) {
      if ((window as any).showToast) {
        ;(window as any).showToast("يرجى إدخال اسم المنتج", "error")
      }
      return
    }

    setIsSubmitting(true)
    try {
      const specificationsArray = Object.keys(specifications).filter(
        (key) => specifications[key]
      ).map((key) => {
        const option = specificationsOptions.find((opt) => opt.id === key)
        return option ? option.label : key
      })

      const updateData = {
        name: productName.trim(),
        specifications: specificationsArray,
        materials: selectedMaterials,
        sizes: selectedSizes,
        covers: selectedCovers,
        binding: selectedBinding,
        printerGroup: printerGroup,
        minQuantity: parseInt(minQuantity) || 0,
        productUnit: productUnits.find((u) => u.value === productUnit)?.label || productUnit,
        status: status,
        canEditPrice: canEditPrice,
      }

      await onSave(updateData)
    } finally {
      setIsSubmitting(false)
    }
  }

  const canProceedToNext = () => {
    switch (activeStep) {
      case 0:
        return true
      case 1:
        return selectedMaterials.length > 0 && selectedSizes.length > 0
      case 2:
        return true
      case 3:
        return printerGroup !== "" && productUnit !== ""
      default:
        return false
    }
  }

  return (
    <Dialog open={true} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto bg-[#f8f5ff] border border-[#e2d8f0] shadow-2xl">
        <DialogHeader className="border-b border-[#e2d8f0] pb-6 rounded-t-lg -m-6 mb-4 p-6 text-white" style={{ backgroundImage: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)" }}>
          <DialogTitle className="text-3xl font-bold flex items-center gap-3">
            <div className="p-3 bg-primary-foreground/10 rounded-lg backdrop-blur-sm">
              <Pencil className="h-8 w-8" />
            </div>
            تعديل المنتج
          </DialogTitle>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex items-center justify-between border-b border-border pb-4 mb-6">
          {steps.map((step, index) => {
            const Icon = step.icon
            const isActive = activeStep === index

            return (
              <div key={step.id} className="flex items-center flex-1">
                <button
                  type="button"
                  onClick={() => setActiveStep(index)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg transition-all",
                    isActive
                    ? "bg-primary text-primary-foreground shadow-lg"
                    : "bg-muted text-foreground hover:bg-muted/80"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-sm font-medium">{step.label}</span>
                </button>
                {index < steps.length - 1 && (
                  <div className="flex-1 h-0.5 mx-2 bg-slate-200" />
                )}
              </div>
            )
          })}
        </div>

        <form>
          {/* Step 0: Product Name */}
          {activeStep === 0 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="edit-product-name" className="text-sm font-semibold text-foreground">
                  اسم المنتج <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="edit-product-name"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  required
                  className="rounded-lg"
                />
              </div>

              <Card className="border-2 border-border shadow-lg">
                <CardHeader className="bg-muted border-b border-border">
                  <CardTitle className="text-xl font-bold text-foreground flex items-center gap-3">
                    <CreditCard className="h-6 w-6 text-primary" />
                    المواصفات
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {specificationsOptions.map((option) => (
                      <div key={option.id} className="flex items-center space-x-2 space-x-reverse">
                        <Checkbox
                          id={`edit-spec-${option.id}`}
                          checked={specifications[option.id] || false}
                          onCheckedChange={(checked) =>
                            setSpecifications({ ...specifications, [option.id]: checked as boolean })
                          }
                        />
                        <Label htmlFor={`edit-spec-${option.id}`} className="text-sm font-normal cursor-pointer">
                          {option.label}
                        </Label>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 1: Materials and Sizes */}
          {activeStep === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="border-2 border-border shadow-lg">
                <CardHeader className="bg-muted border-b border-border">
                  <CardTitle className="text-lg font-bold text-foreground">الخامات</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <DualListBox
                    sourceItems={sourceMaterials}
                    selectedItems={selectedMaterials}
                    onSelectionChange={setSelectedMaterials}
                  />
                </CardContent>
              </Card>
              <Card className="border-2 border-border shadow-lg">
                <CardHeader className="bg-muted border-b border-border">
                  <CardTitle className="text-lg font-bold text-foreground">المقاسات</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <DualListBox
                    sourceItems={sourceSizes}
                    selectedItems={selectedSizes}
                    onSelectionChange={setSelectedSizes}
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 2: Binding and Cover */}
          {activeStep === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="border-2 border-border shadow-lg">
                <CardHeader className="bg-muted border-b border-border">
                  <CardTitle className="text-lg font-bold text-foreground">الأغلفة</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <DualListBox
                    sourceItems={sourceCovers}
                    selectedItems={selectedCovers}
                    onSelectionChange={setSelectedCovers}
                  />
                </CardContent>
              </Card>
              <Card className="border-2 border-border shadow-lg">
                <CardHeader className="bg-muted border-b border-border">
                  <CardTitle className="text-lg font-bold text-foreground">التجليد</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <DualListBox
                    sourceItems={sourceBinding}
                    selectedItems={selectedBinding}
                    onSelectionChange={setSelectedBinding}
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 3: Product Operation */}
          {activeStep === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-printer-group" className="text-sm font-semibold text-foreground">
                    مجموعة الطابعات <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id="edit-printer-group"
                    value={printerGroup}
                    onChange={(e) => setPrinterGroup(e.target.value)}
                    className="rounded-lg"
                  >
                    <option value="">اختر مجموعة الطابعات</option>
                    {printerGroups.map((group) => (
                      <option key={group.id} value={group.name}>
                        {group.name}
                      </option>
                    ))}
                    {printerGroups.length === 0 && (
                      <option value="" disabled>لا توجد مجموعات متاحة</option>
                    )}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-min-quantity" className="text-sm font-semibold text-foreground">
                    أقل كمية <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="edit-min-quantity"
                    type="number"
                    value={minQuantity}
                    onChange={(e) => setMinQuantity(e.target.value)}
                    required
                    className="rounded-lg"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-product-unit" className="text-sm font-semibold text-foreground">
                    وحدة المنتج <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id="edit-product-unit"
                    value={productUnit}
                    onChange={(e) => setProductUnit(e.target.value)}
                    className="rounded-lg"
                  >
                    <option value="">اختر وحدة المنتج</option>
                    {productUnits.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unit.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-status" className="text-sm font-semibold text-foreground">
                    الحالة
                  </Label>
                  <Select
                    id="edit-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="rounded-lg"
                  >
                    <option value="active">نشط</option>
                    <option value="inactive">غير نشط</option>
                  </Select>
                </div>
              </div>

              {/* Can Edit Price Checkbox */}
              <div className="flex items-center space-x-2 space-x-reverse pt-4 border-t">
                <Checkbox
                  id="edit-can-edit-price"
                  checked={canEditPrice}
                  onCheckedChange={(checked) => setCanEditPrice(checked as boolean)}
                />
                <Label htmlFor="edit-can-edit-price" className="text-sm font-normal cursor-pointer">
                  إمكانية تعديل السعر
                </Label>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-border pt-4 mt-6">
            <div className="flex justify-between w-full">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveStep(Math.max(0, activeStep - 1))}
                disabled={activeStep === 0}
              >
                السابق
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  إلغاء
                </Button>
                {activeStep < steps.length - 1 ? (
                  <Button
                    type="button"
                    onClick={() => setActiveStep(activeStep + 1)}
                    disabled={!canProceedToNext()}
                  >
                    التالي
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!canProceedToNext() || isSubmitting || !productName.trim()}
                  >
                    {isSubmitting ? "جاري الحفظ..." : "حفظ التغييرات"}
                  </Button>
                )}
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const NEW_INVOICE_CLIENT_STORAGE_KEY = "newInvoiceClient"

function DashboardContent() {
  const router = useRouter()
  const { hasPermission, hasAnyPermission, refreshPermissions, isAdmin: isAdminFromCtx } = usePermissions()
  const [activeMainTab, setActiveMainTab] = useState("home")
  const [activeSubtab, setActiveSubtab] = useState("")
  const [activeNestedSubtab, setActiveNestedSubtab] = useState("")
  const [urlReady, setUrlReady] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [editingItem, setEditingItem] = useState<{ type: string; data: any; fields?: any[]; onSave?: (data: any) => Promise<void> } | null>(null)
  const [deletingItem, setDeletingItem] = useState<{ type: string; data: any; onConfirm?: () => Promise<void> } | null>(null)
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([])
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false)
  const [operations, setOperations] = useState<any[]>([])
  const [isLoadingOperations, setIsLoadingOperations] = useState(false)
  const [employeeRequests, setEmployeeRequests] = useState<any[]>([])
  const [isLoadingEmployeeRequests, setIsLoadingEmployeeRequests] = useState(false)
  const [rewards, setRewards] = useState<any[]>([])
  const [isLoadingRewards, setIsLoadingRewards] = useState(false)
  const [sanctions, setSanctions] = useState<any[]>([])
  const [isLoadingSanctions, setIsLoadingSanctions] = useState(false)
  const [wasteRecords, setWasteRecords] = useState<any[]>([])
  const [isLoadingWasteRecords, setIsLoadingWasteRecords] = useState(false)
  const [regulations, setRegulations] = useState<any[]>([])
  const [isLoadingRegulations, setIsLoadingRegulations] = useState(false)
  const [allAttendances, setAllAttendances] = useState<any[]>([])
  const [isLoadingAllAttendances, setIsLoadingAllAttendances] = useState(false)
  const [allAttendanceSettings, setAllAttendanceSettings] = useState<any[]>([])
  const [isLoadingAllAttendanceSettings, setIsLoadingAllAttendanceSettings] = useState(false)
  const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([])
  const [isLoadingAnnouncements, setIsLoadingAnnouncements] = useState(false)
  const [recentEmployees, setRecentEmployees] = useState<Employee[]>([])
  const [isLoadingRecentEmployees, setIsLoadingRecentEmployees] = useState(false)
  const [todayAttendance, setTodayAttendance] = useState<any[]>([])
  const [isLoadingTodayAttendance, setIsLoadingTodayAttendance] = useState(false)
  const [chartSalesRevenue, setChartSalesRevenue] = useState<{ name: string; مبيعات: number; إيرادات: number }[]>([])
  const [chartRevenueTrend, setChartRevenueTrend] = useState<{ name: string; قيمة: number }[]>([])
  const [chartExpensesProfit, setChartExpensesProfit] = useState<{ name: string; مصروفات: number; ربح: number }[]>([])
  const [chartOrdersTrend, setChartOrdersTrend] = useState<{ name: string; طلبات: number }[]>([])
  const [chartEmployeesDist, setChartEmployeesDist] = useState<{ name: string; value: number; percentage?: number; fill: string }[]>([])
  const [chartMachinesStatus, setChartMachinesStatus] = useState<{ name: string; value: number; percentage?: number; fill: string }[]>([])
  const [chartLoading, setChartLoading] = useState<Record<string, boolean>>({})
  const [chartErrors, setChartErrors] = useState<Record<string, string | null>>({})
  const [allDashboardStats, setAllDashboardStats] = useState<AllDashboardStats | null>(null)
  const [myFormSubmissions, setMyFormSubmissions] = useState<PublicFormSubmission[]>([])
  const [isLoadingFormSubmissions, setIsLoadingFormSubmissions] = useState(false)
  const [selectedMySubmission, setSelectedMySubmission] = useState<PublicFormSubmission | null>(null)
  const [isMySubmissionModalOpen, setIsMySubmissionModalOpen] = useState(false)
  const [isRewardsDetailModalOpen, setIsRewardsDetailModalOpen] = useState(false)
  const [isSanctionsDetailModalOpen, setIsSanctionsDetailModalOpen] = useState(false)
  const [isLeavesDetailModalOpen, setIsLeavesDetailModalOpen] = useState(false)
  const [selectedRegulation, setSelectedRegulation] = useState<any | null>(null)
  const [isRegulationModalOpen, setIsRegulationModalOpen] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [pendingWorkOrdersCount, setPendingWorkOrdersCount] = useState(0)
  const [clients, setClients] = useState<Client[]>([])
  const [isLoadingClients, setIsLoadingClients] = useState(false)
  const [financeCustomers, setFinanceCustomers] = useState<FinanceCustomer[]>([])
  const [isLoadingFinanceCustomers, setIsLoadingFinanceCustomers] = useState(false)
  const [isAddCustomerDialogOpen, setIsAddCustomerDialogOpen] = useState(false)
  const [isCustomerProfileDialogOpen, setIsCustomerProfileDialogOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<FinanceCustomer | null>(null)
  const [customerFormData, setCustomerFormData] = useState({
    name: "",
    company: "",
    taxId: "",
    email: "",
    phone: "",
  })
  const [financeVendors, setFinanceVendors] = useState<FinanceVendor[]>([])
  const [isLoadingFinanceVendors, setIsLoadingFinanceVendors] = useState(false)
  const [isAddVendorDialogOpen, setIsAddVendorDialogOpen] = useState(false)
  const [isVendorProfileDialogOpen, setIsVendorProfileDialogOpen] = useState(false)
  const [selectedVendor, setSelectedVendor] = useState<FinanceVendor | null>(null)
  const [vendorFormData, setVendorFormData] = useState({
    name: "",
    company: "",
    taxId: "",
    email: "",
    phone: "",
  })
  const [financeTaxRecords, setFinanceTaxRecords] = useState<FinanceVatTaxRecord[]>([])
  const [isLoadingFinanceTaxRecords, setIsLoadingFinanceTaxRecords] = useState(false)
  const [isAddTaxDialogOpen, setIsAddTaxDialogOpen] = useState(false)
  const [taxFormData, setTaxFormData] = useState({
    type: "",
    amount: "",
    date: "",
    description: "",
  })
  const [cashTransactions, setCashTransactions] = useState<FinanceCashTransaction[]>([])
  const [isLoadingCashTransactions, setIsLoadingCashTransactions] = useState(false)
  const [isAddCashDialogOpen, setIsAddCashDialogOpen] = useState(false)
  const [cashFormData, setCashFormData] = useState({
    type: "in",
    amount: "",
    date: "",
    description: "",
    category: "",
  })
  const [cashCategories, setCashCategories] = useState<string[]>([
    "مبيعات",
    "مصروفات",
    "رواتب",
    "أخرى",
  ])
  const [bankAccounts, setBankAccounts] = useState<FinanceBankAccount[]>([])
  const [isLoadingBankAccounts, setIsLoadingBankAccounts] = useState(false)
  const [isAddBankAccountDialogOpen, setIsAddBankAccountDialogOpen] = useState(false)
  const [bankAccountFormData, setBankAccountFormData] = useState({
    bankName: "",
    accountNumber: "",
    accountType: "",
    balance: "",
    currency: "EGP",
    date: "",
    description: "",
  })
  const [chartOfAccounts, setChartOfAccounts] = useState<FinanceChartOfAccount[]>([])
  const [isLoadingChartOfAccounts, setIsLoadingChartOfAccounts] = useState(false)
  const [isAddChartAccountDialogOpen, setIsAddChartAccountDialogOpen] = useState(false)
  const [chartAccountFormData, setChartAccountFormData] = useState({
    accountCode: "",
    accountName: "",
    accountType: "",
    parentAccount: "",
    balance: "",
    date: "",
    description: "",
  })
  const [newCashCategory, setNewCashCategory] = useState("")
  // VAT and Discount rates - loaded from database
  const [vatRates, setVatRates] = useState<TaxRate[]>([])
  const [discountRates, setDiscountRates] = useState<TaxRate[]>([])
  const [isLoadingTaxRates, setIsLoadingTaxRates] = useState(false)
  const [invoices, setInvoices] = useState<FinanceInvoice[]>([])
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(false)
  const [isAddInvoiceDialogOpen, setIsAddInvoiceDialogOpen] = useState(false)
  const [isViewInvoiceDialogOpen, setIsViewInvoiceDialogOpen] = useState(false)
  const [isEditInvoiceDialogOpen, setIsEditInvoiceDialogOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [invoiceFormData, setInvoiceFormData] = useState({
    invoiceNumber: "",
    fromName: "",
    fromAddress: "",
    fromPhone: "",
    fromEmail: "",
    fromTaxId: "",
    toName: "",
    toAddress: "",
    toPhone: "",
    toEmail: "",
    toTaxId: "",
    date: "",
    dueDate: "",
    currency: "EGP",
    items: [{ description: "", quantity: "1", unitPrice: "0", total: "0" }],
    subtotal: "0",
    tax: "0",
    discount: "0",
    total: "0",
    status: "draft",
    notes: "",
    legalPoints: "",
  })
  const [companySettings, setCompanySettings] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    taxId: "",
  })
  const [isLoadingCompanySettings, setIsLoadingCompanySettings] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [isLoadingProducts, setIsLoadingProducts] = useState(false)
  const productsHistoryTableRows = useMemo(
    () =>
      products.map((p) => ({
        id: p.id,
        name: p.name,
        barcodeValue: p.barcode_value ?? null,
        createdAt: p.created_at ? new Date(p.created_at).toLocaleDateString("ar-SA") : "",
        status: p.status === "active" ? "نشط" : "غير نشط",
        production_steps_order: p.production_steps_order ?? null,
        partsCount: Array.isArray(p.parts) ? p.parts.length : 0,
      })),
    [products]
  )
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null)
  const [contracts, setContracts] = useState<Contract[]>([])
  const [isLoadingContracts, setIsLoadingContracts] = useState(false)
  const [taxDeclarations, setTaxDeclarations] = useState<TaxDeclaration[]>([])
  const [isLoadingTaxDeclarations, setIsLoadingTaxDeclarations] = useState(false)
  const [payments, setPayments] = useState<Payment[]>([])
  const [isLoadingPayments, setIsLoadingPayments] = useState(false)
  const [departments, setDepartments] = useState<Department[]>([])
  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false)
  const [employeeReports, setEmployeeReports] = useState<EmployeeReport[]>([])
  const [isLoadingEmployeeReports, setIsLoadingEmployeeReports] = useState(false)
  const [employeeReportDuration, setEmployeeReportDuration] = useState<string>("7days")
  const [employeeReportEmployeeId, setEmployeeReportEmployeeId] = useState<string>("")
  const [employeeActionsInPeriod, setEmployeeActionsInPeriod] = useState<{ id: string; employeeName: string; actionType: string; actionTypeLabel: string; date: string; details: string }[]>([])
  const [isLoadingEmployeeActions, setIsLoadingEmployeeActions] = useState(false)
  const [operationReports, setOperationReports] = useState<OperationReport[]>([])
  const [isLoadingOperationReports, setIsLoadingOperationReports] = useState(false)
  const [userPermissions, setUserPermissions] = useState<string[]>([])
  const [isLoadingPermissions, setIsLoadingPermissions] = useState(true)
  const [userRole, setUserRole] = useState<string>("")

  // Validate token on load: call /api/user; if 401 or failure, clear token and show login
  useEffect(() => {
    if (typeof window === "undefined") return
    const token = localStorage.getItem("auth_token")
    if (!token) {
      setIsAuthenticated(false)
      return
    }
    authApi.getUser()
      .then((res) => {
        if (res.success) {
          setIsAuthenticated(true)
        } else {
          localStorage.removeItem("auth_token")
          localStorage.removeItem("user")
          localStorage.removeItem("userPermissions")
          setIsAuthenticated(false)
        }
      })
      .catch(() => {
        localStorage.removeItem("auth_token")
        localStorage.removeItem("user")
        localStorage.removeItem("userPermissions")
        setIsAuthenticated(false)
      })
  }, [])

  // Load employees and operations once when authenticated
  useEffect(() => {
    if (!isAuthenticated) return
    setIsLoadingEmployees(true)
    employeeApi.getAll().then((res) => {
      if (res.success && res.data) setEmployees(res.data)
      setIsLoadingEmployees(false)
    }).catch(() => setIsLoadingEmployees(false))
    setIsLoadingOperations(true)
    operationApi.getAll().then((res) => {
      if (res.success && res.data) setOperations(res.data)
      setIsLoadingOperations(false)
    }).catch(() => setIsLoadingOperations(false))
  }, [isAuthenticated])

  // When any API returns 401 (e.g. token expired), clear auth and show login
  useEffect(() => {
    const onUnauthorized = () => {
      if (typeof window !== "undefined") {
        localStorage.removeItem("auth_token")
        localStorage.removeItem("user")
        localStorage.removeItem("userPermissions")
        localStorage.removeItem("lastActiveMainTab")
        localStorage.removeItem("lastActiveSubtab")
        localStorage.removeItem("lastActiveNestedSubtab")
      }
      setIsAuthenticated(false)
    }
    window.addEventListener("auth:unauthorized", onUnauthorized)
    return () => window.removeEventListener("auth:unauthorized", onUnauthorized)
  }, [])

  useEffect(() => {
    const parsed = parseDashboardPath(window.location.pathname)
    if (parsed) {
      setActiveMainTab(parsed.mainTab)
      setActiveSubtab(parsed.subtab)
      setActiveNestedSubtab(parsed.nested)
    }
    setUrlReady(true)

    const onPopState = () => {
      const next = parseDashboardPath(window.location.pathname)
      if (!next) return
      setActiveMainTab(next.mainTab)
      setActiveSubtab(next.subtab)
      setActiveNestedSubtab(next.nested)
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [])

  useEffect(() => {
    if (!urlReady || isAuthenticated !== true) return
    const canonical = buildDashboardPath({
      mainTab: activeMainTab,
      subtab: activeSubtab,
      nested: activeNestedSubtab,
    })
    const current = window.location.pathname.replace(/\/$/, "") || "/"
    if (current === canonical) return
    const nextUrl = `${canonical}${window.location.search}`
    const currentParts = current === "/" ? [] : current.split("/").filter(Boolean)
    const canonicalParts = canonical === "/" ? [] : canonical.split("/").filter(Boolean)
    // Only the missing default subtab is a fill, such as /employees -> /employees/overview.
    // Opening a nested screen must stay in history so Back returns to the parent path.
    const fillsMissingSubtab =
      currentParts.length === 1 &&
      canonicalParts.length >= 2 &&
      canonicalParts[0] === currentParts[0]
    if (fillsMissingSubtab) window.history.replaceState(window.history.state, "", nextUrl)
    else window.history.pushState(window.history.state, "", nextUrl)
  }, [urlReady, isAuthenticated, activeMainTab, activeSubtab, activeNestedSubtab])

  // Save current tab state to localStorage when it changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lastActiveMainTab", activeMainTab)
    }
  }, [activeMainTab])

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lastActiveSubtab", activeSubtab)
    }
  }, [activeSubtab])

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lastActiveNestedSubtab", activeNestedSubtab)
    }
  }, [activeNestedSubtab])

  // Load products function
  const loadProducts = async () => {
    setIsLoadingProducts(true)
    try {
      const response = await productApi.getAll()
      if (response.success && response.data) {
        setProducts(response.data)
      }
    } catch (error) {
      console.error("Error loading products:", error)
    } finally {
      setIsLoadingProducts(false)
    }
  }

  // Load products when operations tab is active and products subtab is selected
  useEffect(() => {
    if (activeMainTab === "operations" && activeSubtab === "products") {
      loadProducts()
    }
  }, [activeMainTab, activeSubtab])

  // Load announcements on mount (for all users)
  useEffect(() => {
    const loadAnnouncements = async () => {
      setIsLoadingAnnouncements(true)
      const response = await announcementsApi.getActive()
      if (response.success && response.data) {
        setAnnouncements(response.data)
      }
      setIsLoadingAnnouncements(false)
    }
    loadAnnouncements()
  }, [])

  // Load pending count for admins
  useEffect(() => {
    const loadPendingWorkOrdersCount = async () => {
      try {
        const res = await workOrderApi.getPending({ stale_days: 2 })
        if (res.success && Array.isArray(res.data)) {
          setPendingWorkOrdersCount(res.data.length)
        }
      } catch {
        /* ignore badge poll errors */
      }
    }
    loadPendingWorkOrdersCount()
    const woInterval = setInterval(loadPendingWorkOrdersCount, 30000)
    return () => clearInterval(woInterval)
  }, [])

  useEffect(() => {
    if (hasPermission("employees.create")) {
      const loadPendingCount = async () => {
        const response = await publicFormSubmissionApi.getPendingCount()
        if (response.success && response.data) {
          setPendingCount(response.data.count)
        }
      }
      loadPendingCount()
      // Refresh every 30 seconds
      const interval = setInterval(loadPendingCount, 30000)
      return () => clearInterval(interval)
    }
  }, [hasPermission])

  // Load data for home page
  useEffect(() => {
    if (activeMainTab === "home") {
      const loadHomeData = async () => {
        // Load recent employees
        setIsLoadingRecentEmployees(true)
        const employeesResponse = await employeeApi.getAll()
        if (employeesResponse.success && employeesResponse.data) {
          // Sort by created_at descending and take the 5 most recent
          const sorted = [...employeesResponse.data].sort((a, b) => {
            const dateA = new Date(a.created_at || a.start_date || 0).getTime()
            const dateB = new Date(b.created_at || b.start_date || 0).getTime()
            return dateB - dateA
          })
          setRecentEmployees(sorted.slice(0, 5))
        }
        setIsLoadingRecentEmployees(false)
        
        // Load today's attendance
        setIsLoadingTodayAttendance(true)
        const todayAttendanceResponse = await employeeStatsApi.getAttendanceToday()
        if (todayAttendanceResponse.success && todayAttendanceResponse.data) {
          setTodayAttendance(todayAttendanceResponse.data)
        }
        setIsLoadingTodayAttendance(false)
      }
      loadHomeData()
    }
  }, [activeMainTab])

  // Load dashboard stats + chart data when on home (admin) — 2 requests instead of 15
  useEffect(() => {
    if (activeMainTab !== "home" || !hasPermission("employees.create")) return
    const keys = ["salesRevenue", "revenueTrend", "expensesProfit", "ordersTrend", "employeesDist", "machinesStatus"] as const
    keys.forEach((k) => {
      setChartLoading((prev) => ({ ...prev, [k]: true }))
      setChartErrors((prev) => ({ ...prev, [k]: null }))
    })
    // Fire both aggregate requests in parallel
    Promise.all([
      dashboardApi.getAllCharts(6),
      dashboardApi.getAllStats(),
    ]).then(([chartsRes, statsRes]) => {
      // Charts
      if (chartsRes.success && chartsRes.data) {
        const d = chartsRes.data
        setChartSalesRevenue(Array.isArray(d.salesRevenue)   ? d.salesRevenue   : [])
        setChartRevenueTrend(Array.isArray(d.revenueTrend)   ? d.revenueTrend   : [])
        setChartExpensesProfit(Array.isArray(d.expensesProfit) ? d.expensesProfit : [])
        setChartOrdersTrend(Array.isArray(d.ordersTrend)     ? d.ordersTrend    : [])
        setChartEmployeesDist(Array.isArray(d.employeesDist) ? d.employeesDist  : [])
        setChartMachinesStatus(Array.isArray(d.machinesStatus) ? d.machinesStatus : [])
      } else {
        keys.forEach((k) => setChartErrors((prev) => ({ ...prev, [k]: chartsRes.message ?? "فشل التحميل" })))
      }
      // Stats — pass to stat components via preloadedData
      if (statsRes.success && statsRes.data) {
        setAllDashboardStats(statsRes.data)
      }
    }).finally(() => {
      keys.forEach((k) => setChartLoading((prev) => ({ ...prev, [k]: false })))
    })
  }, [activeMainTab, hasPermission])

  // Load attendance records when on attendance page
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (panelId === "employees-attendance") {
      const loadAttendance = async () => {
        setIsLoadingAttendance(true)
        setIsLoadingAllAttendances(true)
        const response = await employeeStatsApi.getRecentAttendance(20)
        if (response.success && response.data) {
          setAttendanceRecords(response.data)
        }
        setIsLoadingAttendance(false)
        
        // Load all attendances for history table
        const allAttendancesResponse = await attendanceApi.getAll()
        if (allAttendancesResponse.success && allAttendancesResponse.data) {
          setAllAttendances(allAttendancesResponse.data)
        }
        setIsLoadingAllAttendances(false)
      }
      loadAttendance()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load employee requests when on employee requests pages
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    const requestTypeMap: Record<string, string> = {
      'employees-employee-requests-hr-vacation-requests': 'leave',
      'employees-employee-requests-hr-overtime-requests': 'overtime',
      'employees-employee-requests-hr-early-requests': 'early_leave',
      'employees-employee-requests-hr-delay-requests': 'late_arrival',
      'employees-employee-requests-hr-advance-requests': 'advance',
      'employees-employee-requests-hr-attendance-correction-requests': 'attendance_correction',
      'employees-employee-requests-hr-suggestion-requests': 'suggestion',
    }
    
    if (requestTypeMap[panelId]) {
      // Data will be loaded by EmployeeRequestsTable component
      // This useEffect is kept for compatibility but data loading is now in the component
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load my form submissions when on public forms page or home overview (for اجازاتي card)
  // Include userRole in deps so after refresh, when role is set from localStorage to "employee", we load data
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    const isEmployee = (userRole || "").toLowerCase() === "employee"
    if (panelId === "employees-public-forms" || (activeMainTab === "home" && isEmployee) || activeMainTab === "public-forms") {
      const loadMySubmissions = async () => {
        setIsLoadingFormSubmissions(true)
        const response = await publicFormSubmissionApi.getMySubmissions()
        if (response.success && response.data) {
          setMyFormSubmissions(response.data)
        }
        setIsLoadingFormSubmissions(false)
      }
      loadMySubmissions()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab, userRole])


  // Load operations when on operations tab
  useEffect(() => {
    if (activeMainTab === "operations") {
      const loadOperations = async () => {
        setIsLoadingOperations(true)
        const response = await operationApi.getAll()
        if (response.success && response.data) {
          setOperations(response.data)
        }
        setIsLoadingOperations(false)
      }
      loadOperations()
    }
  }, [activeMainTab])

  // Function to load tax rates
  const loadTaxRates = async () => {
    setIsLoadingTaxRates(true)
    try {
      const [vatResponse, discountResponse] = await Promise.all([
        taxRateApi.getAll('vat'),
        taxRateApi.getAll('discount')
      ])
      
      if (vatResponse.success && vatResponse.data) {
        setVatRates(vatResponse.data)
      }
      if (discountResponse.success && discountResponse.data) {
        setDiscountRates(discountResponse.data)
      }
    } catch (error) {
      console.error('Error loading tax rates:', error)
      // Set default rates if API fails
      setVatRates([
        { id: 1, type: 'vat', rate: 0, is_active: true, sort_order: 0 },
        { id: 2, type: 'vat', rate: 5, is_active: true, sort_order: 1 },
        { id: 3, type: 'vat', rate: 10, is_active: true, sort_order: 2 },
        { id: 4, type: 'vat', rate: 14, is_active: true, sort_order: 3 },
        { id: 5, type: 'vat', rate: 15, is_active: true, sort_order: 4 },
        { id: 6, type: 'vat', rate: 20, is_active: true, sort_order: 5 },
      ])
      setDiscountRates([
        { id: 7, type: 'discount', rate: 0, is_active: true, sort_order: 0 },
        { id: 8, type: 'discount', rate: 5, is_active: true, sort_order: 1 },
        { id: 9, type: 'discount', rate: 10, is_active: true, sort_order: 2 },
        { id: 10, type: 'discount', rate: 15, is_active: true, sort_order: 3 },
        { id: 11, type: 'discount', rate: 20, is_active: true, sort_order: 4 },
        { id: 12, type: 'discount', rate: 25, is_active: true, sort_order: 5 },
        { id: 13, type: 'discount', rate: 30, is_active: true, sort_order: 6 },
      ])
    }
    setIsLoadingTaxRates(false)
  }

  // Load Tax Rates (VAT and Discount) - load once on mount
  useEffect(() => {
    loadTaxRates()
  }, [])

  // Load Company Settings
  const loadCompanySettings = async () => {
    setIsLoadingCompanySettings(true)
    try {
      const response = await companySettingApi.get()
      if (response.success && response.data) {
        setCompanySettings({
          name: response.data.name || "",
          address: response.data.address || "",
          phone: response.data.phone || "",
          email: response.data.email || "",
          taxId: response.data.tax_id || "",
        })
      }
    } catch (error) {
      console.error('Error loading company settings:', error)
    }
    setIsLoadingCompanySettings(false)
  }

  useEffect(() => {
    loadCompanySettings()
  }, [])

  // Load Finance data when on finance tab
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (activeMainTab === "finance") {
      // Load customers
      if (panelId === "finance-customers") {
        const loadCustomers = async () => {
          setIsLoadingFinanceCustomers(true)
          const response = await financeCustomerApi.getAll()
          if (response.success && response.data) {
            setFinanceCustomers(response.data)
          }
          setIsLoadingFinanceCustomers(false)
        }
        loadCustomers()
        
        // Also load invoices for filtering
        const loadInvoices = async () => {
          const response = await financeInvoiceApi.getAll()
          if (response.success && response.data) {
            setInvoices(response.data)
          }
        }
        loadInvoices()
      }

      // Load vendors
      if (panelId === "finance-vendors") {
        const loadVendors = async () => {
          setIsLoadingFinanceVendors(true)
          const response = await financeVendorApi.getAll()
          if (response.success && response.data) {
            setFinanceVendors(response.data)
          }
          setIsLoadingFinanceVendors(false)
        }
        loadVendors()
        
        // Also load invoices for filtering
        const loadInvoices = async () => {
          const response = await financeInvoiceApi.getAll()
          if (response.success && response.data) {
            setInvoices(response.data)
          }
        }
        loadInvoices()
      }

      // Load bank accounts
      if (panelId === "finance-bank-accounts") {
        const loadBankAccounts = async () => {
          setIsLoadingBankAccounts(true)
          const response = await financeBankAccountApi.getAll()
          if (response.success && response.data) {
            setBankAccounts(response.data)
          }
          setIsLoadingBankAccounts(false)
        }
        loadBankAccounts()
      }

      // Load cash transactions
      if (panelId === "finance-cash") {
        const loadCashTransactions = async () => {
          setIsLoadingCashTransactions(true)
          const response = await financeCashTransactionApi.getAll()
          if (response.success && response.data) {
            setCashTransactions(response.data)
          }
          setIsLoadingCashTransactions(false)
        }
        loadCashTransactions()
      }

      // Load chart of accounts
      if (panelId === "finance-chart-of-accounts") {
        const loadChartOfAccounts = async () => {
          setIsLoadingChartOfAccounts(true)
          const response = await financeChartOfAccountApi.getAll()
          if (response.success && response.data) {
            setChartOfAccounts(response.data)
          }
          setIsLoadingChartOfAccounts(false)
        }
        loadChartOfAccounts()
      }

      // Load VAT tax records
      if (panelId === "finance-vat-tax") {
        const loadTaxRecords = async () => {
          setIsLoadingFinanceTaxRecords(true)
          const response = await financeVatTaxRecordApi.getAll()
          if (response.success && response.data) {
            setFinanceTaxRecords(response.data)
          }
          setIsLoadingFinanceTaxRecords(false)
        }
        loadTaxRecords()
      }

      // Load invoices for finance panel only (work order panel loads client work orders itself)
      if (panelId === "finance-invoices") {
        const loadInvoices = async () => {
          setIsLoadingInvoices(true)
          const response = await financeInvoiceApi.getAll()
          if (response.success && response.data) {
            setInvoices(response.data)
          }
          setIsLoadingInvoices(false)
        }
        loadInvoices()
      }
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load clients when on clients tab
  useEffect(() => {
    if (activeMainTab === "clients") {
      const loadClients = async () => {
        setIsLoadingClients(true)
        const response = await clientApi.getAll()
        if (response.success && response.data) {
          setClients(response.data)
        }
        setIsLoadingClients(false)
      }
      loadClients()
    }
  }, [activeMainTab])

  // Load contracts when on contracts page
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (panelId === "clients-contracts-contract-table" || panelId === "clients-contracts-contract-form") {
      const loadContracts = async () => {
        setIsLoadingContracts(true)
        const response = await contractApi.getAll()
        if (response.success && response.data) {
          setContracts(response.data)
        }
        setIsLoadingContracts(false)
      }
      loadContracts()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load tax declarations when on tax tab
  useEffect(() => {
    if (activeMainTab === "tax") {
      const loadTaxDeclarations = async () => {
        setIsLoadingTaxDeclarations(true)
        const response = await taxApi.getAll()
        if (response.success && response.data) {
          setTaxDeclarations(response.data)
        }
        setIsLoadingTaxDeclarations(false)
      }
      loadTaxDeclarations()
    }
  }, [activeMainTab])

  // Load payments when on tax payments page
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (panelId === "tax-payments") {
      const loadPayments = async () => {
        setIsLoadingPayments(true)
        const response = await paymentApi.getAll()
        if (response.success && response.data) {
          setPayments(response.data)
        }
        setIsLoadingPayments(false)
      }
      loadPayments()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load departments when on departments page
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (panelId === "employees-departments-department-form" || panelId === "employees-departments-department-table") {
      const loadDepartments = async () => {
        setIsLoadingDepartments(true)
        const response = await departmentApi.getAll()
        if (response.success && response.data) {
          setDepartments(response.data)
        }
        setIsLoadingDepartments(false)
      }
      loadDepartments()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load employee reports when on employee reports page
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (panelId === "employees-employee-reports") {
      const loadEmployeeReports = async () => {
        setIsLoadingEmployeeReports(true)
        const response = await employeeReportApi.getAll()
        if (response.success && response.data) {
          setEmployeeReports(response.data)
        }
        setIsLoadingEmployeeReports(false)
      }
      loadEmployeeReports()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load all employee actions in selected duration (+ optional employee filter) for إنشاء تقرير للموظفين
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    if (panelId !== "employees-employee-reports" || !employeeReportDuration) return

    const days = employeeReportDuration === "7days" ? 7 : employeeReportDuration === "30days" ? 30 : 90
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - days)
    const startStr = start.toISOString().split("T")[0]
    const endStr = end.toISOString().split("T")[0]
    const selectedEmployeeId = employeeReportEmployeeId ? parseInt(employeeReportEmployeeId, 10) : null

    const isInRange = (dateStr: string) => {
      if (!dateStr) return false
      const d = dateStr.split("T")[0] || dateStr
      return d >= startStr && d <= endStr
    }

    const loadActions = async () => {
      setIsLoadingEmployeeActions(true)
      try {
        const [rewardsRes, sanctionsRes, submissionsRes] = await Promise.all([
          rewardApi.getAll(),
          sanctionApi.getAll(),
          publicFormSubmissionApi.getAll(),
        ])
        const actions: { id: string; employeeName: string; actionType: string; actionTypeLabel: string; date: string; details: string }[] = []

        if (rewardsRes.success && rewardsRes.data) {
          rewardsRes.data
            .filter((r) => isInRange(r.date) && (selectedEmployeeId == null || r.employee_id === selectedEmployeeId))
            .forEach((r) => {
              actions.push({
                id: `reward-${r.id}`,
                employeeName: r.employee_name || "-",
                actionType: "reward",
                actionTypeLabel: "مكافأة",
                date: r.date,
                details: r.reason || "-",
              })
            })
        }
        if (sanctionsRes.success && sanctionsRes.data) {
          sanctionsRes.data
            .filter((s) => isInRange(s.date) && (selectedEmployeeId == null || s.employee_id === selectedEmployeeId))
            .forEach((s) => {
              actions.push({
                id: `sanction-${s.id}`,
                employeeName: s.employee_name || "-",
                actionType: "sanction",
                actionTypeLabel: "جزاء",
                date: s.date,
                details: s.reason || "-",
              })
            })
        }
        if (submissionsRes.success && submissionsRes.data) {
          submissionsRes.data
            .filter((s) => isInRange(s.created_at) && (selectedEmployeeId == null || s.user_id === selectedEmployeeId))
            .forEach((s) => {
              actions.push({
                id: `submission-${s.id}`,
                employeeName: s.user_name || "-",
                actionType: "submission",
                actionTypeLabel: s.form_title || s.form_type || "طلب",
                date: s.created_at,
                details: s.status_label || s.status || "-",
              })
            })
        }
        actions.sort((a, b) => (b.date < a.date ? -1 : 1))
        setEmployeeActionsInPeriod(actions)
      } catch {
        setEmployeeActionsInPeriod([])
      } finally {
        setIsLoadingEmployeeActions(false)
      }
    }
    loadActions()
  }, [activeMainTab, activeSubtab, activeNestedSubtab, employeeReportDuration, employeeReportEmployeeId])

  // Load operation reports when on operations reports page
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    if (panelId === "operations-reports") {
      const loadOperationReports = async () => {
        setIsLoadingOperationReports(true)
        const response = await operationReportApi.getAll()
        if (response.success && response.data) {
          setOperationReports(response.data)
        }
        setIsLoadingOperationReports(false)
      }
      loadOperationReports()
    }
  }, [activeMainTab, activeSubtab, activeNestedSubtab])

  // Load rewards, sanctions, regulations, and waste records when on regulations pages
  useEffect(() => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`
    
    const loadRegulationsData = async () => {
      // Get current employee ID if user is not admin
      const isAdmin = hasPermission("employees.create")
      const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
      const currentEmployee = employees.find(emp => emp.email === user.email)
      const currentEmployeeId = currentEmployee?.id
      
      // Load regulations (admin: when on regulations-settings; employee: when on home overview so إعدادت اللوائح values appear)
      if ((panelId.includes('regulations') && !panelId.includes('hr-')) || (activeMainTab === "home" && !isAdmin)) {
        setIsLoadingRegulations(true)
        const regResponse = await regulationApi.getAll()
        if (regResponse.success && regResponse.data) {
          setRegulations(regResponse.data)
        }
        setIsLoadingRegulations(false)
      }
      
      // Load rewards
      if (panelId === "employees-regulations-settings-hr-rewards" || 
          panelId === "employees-regulations-settings-hr-rewards-history" ||
          (activeMainTab === "home" && !isAdmin)) {
        setIsLoadingRewards(true)
        const params = !isAdmin && currentEmployeeId ? { employee_id: currentEmployeeId } : undefined
        const rewardsResponse = await rewardApi.getAll(params)
        if (rewardsResponse.success && rewardsResponse.data) {
          setRewards(rewardsResponse.data)
        }
        setIsLoadingRewards(false)
      }
      
      // Load sanctions
      if (panelId === "employees-regulations-settings-hr-sanctions" || 
          panelId === "employees-regulations-settings-hr-sanctions-history" ||
          (activeMainTab === "home" && !isAdmin)) {
        setIsLoadingSanctions(true)
        const params = !isAdmin && currentEmployeeId ? { employee_id: currentEmployeeId } : undefined
        const sanctionsResponse = await sanctionApi.getAll(params)
        if (sanctionsResponse.success && sanctionsResponse.data) {
          setSanctions(sanctionsResponse.data)
        }
        setIsLoadingSanctions(false)
      }
      
      // Load waste records
      if (panelId === "employees-regulations-settings-hr-waste" || 
          panelId === "employees-regulations-settings-hr-waste-history" ||
          (activeMainTab === "home" && !isAdmin)) {
        setIsLoadingWasteRecords(true)
        const params = !isAdmin && currentEmployeeId ? { employee_id: currentEmployeeId } : undefined
        const wasteResponse = await wasteRecordApi.getAll(params)
        if (wasteResponse.success && wasteResponse.data) {
          setWasteRecords(wasteResponse.data)
        }
        setIsLoadingWasteRecords(false)
      }
    }
    
    loadRegulationsData()
  }, [activeMainTab, activeSubtab, activeNestedSubtab, employees, hasPermission])

  useEffect(() => {
    const checkPermissions = async () => {
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("userPermissions")
        const storedUser = localStorage.getItem("user")
        
        console.log("Stored permissions:", stored)
        console.log("Stored user:", storedUser)
        
        try {
          const perms = stored ? JSON.parse(stored) : []
          setUserPermissions(perms)
          
          // Get user role from localStorage
          if (storedUser) {
            const user = JSON.parse(storedUser)
            setUserRole(user.role || "")
            console.log("User role from localStorage:", user.role)
          }
          
          console.log("Parsed permissions:", perms)
        } catch (e) {
          console.error("Error parsing permissions:", e)
          setUserPermissions([])
          setUserRole("")
        }
      }
      setIsLoadingPermissions(false)
    }
    checkPermissions()
  }, [isAuthenticated])

  const loadInvoicesForWorkOrder = useCallback(async () => {
    setIsLoadingInvoices(true)
    const response = await financeInvoiceApi.getAll()
    if (response.success && response.data) {
      setInvoices(response.data)
    }
    setIsLoadingInvoices(false)
  }, [])

  // Must run on every render — do not place after conditional returns (Rules of Hooks).
  useEffect(() => {
    const onNavigate = (event: Event) => {
      const detail = (event as CustomEvent<{ mainTab?: string }>).detail
      if (!detail?.mainTab) return
      setActiveMainTab(detail.mainTab)
      if (typeof window !== "undefined") {
        localStorage.setItem("lastActiveMainTab", detail.mainTab)
      }
      setActiveSubtab("")
      setActiveNestedSubtab("")
    }
    window.addEventListener("app:navigate", onNavigate)
    return () => window.removeEventListener("app:navigate", onNavigate)
  }, [])

  if (isAuthenticated === null || isLoadingPermissions || !urlReady) {
    return <BrandLoadingScreen message="جاري التحميل..." />
  }

  if (!isAuthenticated) {
    return <LoginForm />
  }

  // Check if user is admin based on role (not permissions)
  // Use both sources to avoid case-sensitivity or timing issues
  const isAdmin = userRole === "admin" || userRole.toLowerCase() === "admin" || isAdminFromCtx
  const isEmployee = (userRole || "").toLowerCase() === "employee"

  console.log("===========================================")
  console.log("DASHBOARD TYPE CHECK:")
  console.log("User Role:", userRole)
  console.log("Is Admin:", isAdmin)
  console.log("User Permissions:", userPermissions)
  console.log("Permissions Count:", userPermissions.length)
  console.log("===========================================")
  
  // Employees see the same main dashboard but with only tabs/subtabs they have permission for.
  // Only show the limited EmployeeDashboard when user is employee AND has no permissions at all.
  const hasAnyDashboardPermission = userPermissions.length > 0
  if (isEmployee && !hasAnyDashboardPermission) {
    const handleLogout = () => {
      if (typeof window !== "undefined") {
        localStorage.removeItem("auth_token")
        localStorage.removeItem("user")
        localStorage.removeItem("userPermissions")
        localStorage.removeItem("lastActiveMainTab")
        localStorage.removeItem("lastActiveSubtab")
        localStorage.removeItem("lastActiveNestedSubtab")
        window.location.href = "/"
      }
    }
    return <EmployeeDashboard onLogout={handleLogout} />
  }

  const getSidebarData = (tabId?: string) => {
    const currentTab = tabId || activeMainTab
    const filterSubtabsByPermission = (subtabs: any[]) => {
      // Super admin sees all sidebar items (no permission filter)
      if (isAdmin) return subtabs
      return subtabs.filter((subtab) => {
        const requiredPerm = getRequiredPermission(currentTab, subtab.id)
        if (!requiredPerm) return true // No permission required
        if (Array.isArray(requiredPerm)) return hasAnyPermission(requiredPerm)
        return hasPermission(requiredPerm)
      })
    }

    switch (currentTab) {
      case "home":
        return {
          title: "الرئيسية",
          subtabs: [],
        }
      case "company-info":
        return {
          title: "معلومات الشركة",
          subtabs: [],
        }
      case "employees":
        const employeeSubtabs = [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "attendance",
              label: "الحضور والانصراف",
              icon: <Clock className="h-4 w-4" />,
            },
            {
              id: "add-employee",
              label: "إضافة موظف جديد",
              icon: <UserPlus className="h-4 w-4" />,
            },
            {
              id: "employee-data",
              label: "بيانات الموظفين",
              icon: <Database className="h-4 w-4" />,
            },
            {
              id: "employee-tasks",
              label: "مهام الموظفين",
              icon: <ClipboardList className="h-4 w-4" />,
            },
            {
              id: "communication",
              label: "تواصل",
              icon: <MessageSquare className="h-4 w-4" />,
              nested: [
                { id: "hr-complaints", label: "الشكاوي" },
                { id: "hr-suggestions", label: "الإقتراحات" },
                { id: "hr-notifications", label: "التنويهات والقرارت" },
              ],
            },
            {
              id: "employee-requests",
              label: "طلبات الموظفين",
              icon: <FileQuestion className="h-4 w-4" />,
              nested: [
                { id: "hr-vacation-requests", label: "طلب أجازة" },
                { id: "hr-overtime-requests", label: "أذن عمل إضافي" },
                { id: "hr-early-requests", label: "أذن انصراف مبكر" },
                { id: "hr-delay-requests", label: "أذن تأخير" },
                { id: "hr-advance-requests", label: "طلب سلفة" },
                { id: "hr-attendance-correction-requests", label: "تصحيح حضور" },
                { id: "hr-suggestion-requests", label: "اقتراح" },
                { id: "hr-all-requests-history", label: "سجل جميع الطلبات" },
              ],
            },
            {
              id: "employee-dues",
              label: "مستحقات العاملين",
              icon: <Wallet className="h-4 w-4" />,
              nested: [
                { id: "hr-emp-points", label: "نقاط العاملين" },
                { id: "hr-sales-salary", label: "الرواتب بالتفصيل" },
                { id: "hr-salary-list", label: "كشف الرواتب" },
              ],
            },
            {
              id: "regulations-settings",
              label: "إعدادت اللوائح",
              icon: <Settings className="h-4 w-4" />,
              nested: [
                // Behavior Regulations
                { id: "hr-behavior-general-reg", label: "السلوك العام" },
                { id: "hr-internal-regulations", label: "مكافأت وجزاءات السلوك" },
                { id: "hr-rewards", label: "تسجيل المكافأت (السلوك)" },
                { id: "hr-rewards-history", label: "سجل المكافأت (السلوك)" },
                { id: "hr-sanctions", label: "تسجيل الجزاءات (السلوك)" },
                { id: "hr-sanctions-history", label: "سجل الجزاءات (السلوك)" },
                { id: "hr-waste", label: "تسجيل الهدر" },
                { id: "hr-waste-history", label: "سجل الهدر" },
                // Attendance Regulations
                { id: "hr-attendence-general-reg", label: "اللائحة الأساسية" },
                { id: "hr-attendence-rewards-penalty-reg", label: "مكافأت وجزاءات الحضور والانصراف" },
                { id: "hr-attendence-rewards", label: "تسجيل المكافأت (الحضور)" },
                { id: "hr-attendence-rewards-history", label: "سجل مكافأت الحضور" },
                { id: "hr-attendence-sanctions", label: "تسجيل الجزاءات (الحضور)" },
                { id: "hr-attendence-sanctions-history", label: "سجل جزاءات الحضور" },
                // Attendance Settings
                { id: "setting-attendance-shifts", label: "إعدادات شيفتات الحضور" },
                { id: "setting-attendance-departure", label: "إعدادات الحضور والانصراف" },
                { id: "setting-official-vacation-types", label: "اسماء ايام الأجازات" },
                { id: "setting-official-vacations", label: "الأجازات الرسمية السنوية" },
                // Reports
                { id: "hr-confirm-regulations", label: "تقرير الموافقة علي اللوائح" },
              ],
            },
            {
              id: "employee-reports",
              label: "عرض التقارير للموظفين",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "performance-charter",
              label: "ميثاق الآداء المهني",
              icon: <Award className="h-4 w-4" />,
            },
          ]
        return {
          title: "الموظفين",
          subtabs: filterSubtabsByPermission(employeeSubtabs),
        }
      case "public-forms":
        return {
          title: "النماذج العامة",
          subtabs: [],
        }
      case "operations":
        const operationsSubtabs = [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "work-orders",
              label: "اوامر الشغل",
              icon: <ClipboardList className="h-4 w-4" />,
              nested: [
                { id: "add-work-order", label: "اضافة امر شغل" },
                { id: "invoice-history", label: "سجل اوامر الشغل" },
              ],
            },
            {
              id: "general-settings",
              label: "إعدادات التشغيل الأساسيه",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "telegram-settings",
              label: "بوت Telegram",
              icon: <Bot className="h-4 w-4" />,
            },
            {
              id: "cashier-printers",
              label: "طابعات الكاشير",
              icon: <Printer className="h-4 w-4" />,
            },
            {
              id: "emp-points",
              label: "إعدادت نقاط التشغيل",
              icon: <Award className="h-4 w-4" />,
            },
            {
              id: "pre-production",
              label: "إعدادات ما قبل الانتاج",
              icon: <Settings className="h-4 w-4" />,
              nested: [],
            },
            {
              id: "production-settings",
              label: "إعدادات الانتاج",
              icon: <Settings className="h-4 w-4" />,
              nested: [
                // إعدادات المنتجات
                { id: "product-groups", label: "مجموعات المنتجات" },
                { id: "add-edit-product", label: "تكوين المنتجات" },
                { id: "products-view", label: "المنتجات" },
                // إعدادات الخدمات
                { id: "grouping-service", label: "مجموعات الخدمات" },
                { id: "services", label: "الخدمات" },
                { id: "services-pricing", label: "تسعير الخدمات" },
              ],
            },
            {
              id: "products",
              label: "المنتجات",
              icon: <Package className="h-4 w-4" />,
              nested: [
                { id: "add-product", label: "إضافة منتج" },
                { id: "products-history", label: "سجل المنتجات" },
              ],
            },
            // Hidden per business requirement - قوائم الاسعار
            // {
            //   id: "price-lists",
            //   label: "قوائم الاسعار",
            //   icon: <ListChecks className="h-4 w-4" />,
            // },
            {
              id: "inventory",
              label: "المخزون",
              icon: <Database className="h-4 w-4" />,
              nested: [
                { id: "sheet-conversion", label: "مخزون الخامات" },
                { id: "client-materials", label: "مخزون العملاء" },
              ],
            },
            {
              id: "delivery-store",
              label: "مخزن التسليم",
              icon: <Package className="h-4 w-4" />,
            },
          ]
        const filteredOperations = operationsSubtabs.filter(
          (s) => s.id !== "emp-points" && s.id !== "production-settings"
        )
        return {
          title: "التشغيل",
          subtabs: filterSubtabsByPermission(filteredOperations),
        }
      case "clients":
        const clientsSubtabs = [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "customers",
              label: "بيانات العملاء",
              icon: <UserCheck className="h-4 w-4" />,
            },
            {
              id: "contracts-customers",
              label: "عملاء التعاقدات",
              icon: <FileCheck className="h-4 w-4" />,
            },
            {
              id: "contracts-copy",
              label: "نسخ تعاقد",
              icon: <FileText className="h-4 w-4" />,
            },
            {
              id: "member-to-delegator",
              label: "تحويل عميل لمندوب",
              icon: <Users className="h-4 w-4" />,
            },
            {
              id: "client-settings",
              label: "إعدادات العملاء",
              icon: <Settings className="h-4 w-4" />,
              nested: [
                { id: "customer-catagories", label: "شرائح العملاء" },
                { id: "customers-classes", label: "القوة الشرائية للعملاء" },
                { id: "setting-student-faculties", label: "إعدادت الكليات" },
                { id: "setting-know-us", label: "كيف تعرفت علينا" },
              ],
            },
          ]
        return {
          title: "العملاء",
          subtabs: filterSubtabsByPermission(
            clientsSubtabs.filter(
              (s) =>
                s.id !== "contracts-customers" &&
                s.id !== "contracts-copy" &&
                s.id !== "member-to-delegator"
            )
          ),
        }
      case "tax":
        const taxSubtabs = [
            {
              id: "upload-einvoices",
              label: "رفع الفواتير علي المنصة",
              icon: <Receipt className="h-4 w-4" />,
            },
            {
              id: "accepted-invoices",
              label: "الفواتير المرفوعة علي المنصة",
              icon: <FileCheck className="h-4 w-4" />,
            },
            {
              id: "rejected-invoices",
              label: "الفواتير المرفوضة علي المنصة",
              icon: <FileText className="h-4 w-4" />,
            },
            {
              id: "suppliers-einvoices",
              label: "فواتير الموردين علي المنصة",
              icon: <Receipt className="h-4 w-4" />,
            },
          ]
        return {
          title: "منصة الضرائب",
          subtabs: filterSubtabsByPermission(taxSubtabs),
        }
      case "marketing":
        return {
          title: "التسويق و المبيعات",
          subtabs: [
            {
              id: "setting-smart-disscount",
              label: "إعدادات الخصم الذكي",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "printing-offers",
              label: "عروض الطباعه",
              icon: <FileText className="h-4 w-4" />,
            },
            {
              id: "separator-1",
              label: "",
              separator: true,
            },
            {
              id: "setting-sales-target-revenue",
              label: "العام للإيرادات",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-customer-catagory-target",
              label: "شرائح العملاء",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-printer-groups-target",
              label: "مجموعة الماكينات (مالي)",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-printer-groups-production-target",
              label: "مجموعة الماكينات (انتاج)",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-printers-target",
              label: "الماكينات (مالي)",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-printers-production-target",
              label: "الماكينات انتاج",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-service-printer-groups-target",
              label: "مجموعة ماكينات الخدمات (مالي)",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-service-printers-target",
              label: "ماكينات الخدمات (مالي)",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-services-target",
              label: "الخدمات",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-user-target",
              label: "الموظفين",
              icon: <BarChart3 className="h-4 w-4" />,
            },
          ],
        }
      case "accounts":
        return {
          title: "الحسابات",
          subtabs: [
            {
              id: "edit-accountants-permissions",
              label: "صلاحيات المحاسبين",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "setting-cashier-percentage",
              label: "نسب الخصم للمحاسبين",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "main-treasury-info",
              label: "الخزينة الرئيسية",
              icon: <Wallet className="h-4 w-4" />,
            },
            {
              id: "bank-account-info",
              label: "حساب البنك",
              icon: <Wallet className="h-4 w-4" />,
            },
            {
              id: "maintenance-accounts",
              label: "حسابات الصيانة",
              icon: <Wallet className="h-4 w-4" />,
              nested: [
                { id: "maintenance-contract-all-account", label: "العقود الشاملة" },
                { id: "maintenance-visit-contract-account", label: "عقود الزيارة" },
              ],
            },
            {
              id: "accounts-settings",
              label: "إعدادات الحسابات",
              icon: <Settings className="h-4 w-4" />,
              nested: [
                { id: "transactions-items", label: "أنواع المصروفات" },
                { id: "setting-order-expense-items", label: "بنود مصروفات العهده" },
                { id: "all-vodafone-numbers", label: "أرقام المحفظه الالكترونيه" },
                { id: "invoice-delete-reasons", label: "أسباب حذف الفواتير" },
                { id: "invoice-refund-reasons", label: "أسباب الاسترداد" },
                { id: "setting-debt-resons", label: "أسباب تسوية المديونية" },
                { id: "setting-pay-methods", label: "تفعيل طرق الدفع" },
                { id: "all-banks", label: "اسماء البنوك" },
              ],
            },
          ],
        }
      case "finance":
        return {
          title: "المالية",
          subtabs: [
            { id: "treasury-dashboard", label: "لوحة الخزينة", icon: <BarChart3 className="h-4 w-4" /> },
            { id: "treasury-safes", label: "الخزائن", icon: <Wallet className="h-4 w-4" /> },
            { id: "treasury-transfers", label: "التحويلات", icon: <Wallet className="h-4 w-4" /> },
            { id: "treasury-expenses", label: "المصروفات", icon: <FileText className="h-4 w-4" /> },
            { id: "treasury-customers", label: "حسابات العملاء", icon: <UserCheck className="h-4 w-4" /> },
            { id: "treasury-suppliers", label: "حسابات الموردين", icon: <UserCheck className="h-4 w-4" /> },
            { id: "treasury-cheques", label: "الشيكات", icon: <FileText className="h-4 w-4" /> },
            { id: "treasury-closing", label: "الإقفال", icon: <Wallet className="h-4 w-4" /> },
            { id: "treasury-reports", label: "تقارير الخزينة", icon: <BarChart3 className="h-4 w-4" /> },
            { id: "treasury-settings", label: "إعدادات الخزينة", icon: <Settings className="h-4 w-4" /> },
            { id: "treasury-audit", label: "سجل التدقيق", icon: <Database className="h-4 w-4" /> },
            { id: "treasury-separator", label: "", separator: true },
            {
              id: "customers",
              label: "العملاء",
              icon: <UserCheck className="h-4 w-4" />,
            },
            {
              id: "vendors",
              label: "الموردين",
              icon: <UserCheck className="h-4 w-4" />,
            },
            {
              id: "bank-accounts",
              label: "حسابات البنوك",
              icon: <Wallet className="h-4 w-4" />,
            },
            {
              id: "cash",
              label: "النقد",
              icon: <Wallet className="h-4 w-4" />,
            },
            {
              id: "chart-of-accounts",
              label: "دليل الحسابات",
              icon: <FileText className="h-4 w-4" />,
            },
            {
              id: "vat-tax",
              label: "ضريبة القيمة المضافة",
              icon: <Receipt className="h-4 w-4" />,
            },
            {
              id: "invoices",
              label: "الفواتير",
              icon: <Receipt className="h-4 w-4" />,
            },
          ],
        }
      case "suppliers":
        return {
          title: "الموردين",
          subtabs: [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "new-supplier",
              label: "إضافة مورد جديد",
              icon: <UserPlus className="h-4 w-4" />,
            },
            {
              id: "all-suppliers",
              label: "بيانات الموردين",
              icon: <Database className="h-4 w-4" />,
            },
            {
              id: "suppliers-contracts",
              label: "تعاقدات الموردين",
              icon: <FileCheck className="h-4 w-4" />,
            },
            {
              id: "suppliers-contract-copy",
              label: "نسخ تعاقد مورد",
              icon: <FileText className="h-4 w-4" />,
            },
          ],
        }
      case "stores":
        return {
          title: "المخازن",
          subtabs: [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "all-stores",
              label: "المخازن",
              icon: <Building2 className="h-4 w-4" />,
            },
            {
              id: "digital-store",
              label: "مخزن الديجيتال",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-digital-default", label: "بيانات مخزن الديجيتال" },
                { id: "inv-digital-open-balance", label: "رصيد اول المدة" },
                { id: "inv-digital-add-materials", label: "أذون اضافة الخامات" },
                { id: "inv-digital-take-materials", label: "أذون صرف الخامات" },
                { id: "inv-digital-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "rolls-store",
              label: "مخزن الرولات",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-rolls-default", label: "بيانات مخزن الرولات" },
                { id: "inv-rolls-open-balance", label: "رصيد اول المدة" },
                { id: "inv-rolls-add-materials", label: "أذون اضافة الخامات" },
                { id: "inv-rolls-take-materials", label: "أذون صرف الخامات" },
                { id: "inv-rolls-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "slovan-store",
              label: "مخزن السلوفان",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-slovans-default", label: "بيانات مخزن السلوفان" },
                { id: "inv-slovans-open-balance", label: "رصيد اول المدة" },
                { id: "inv-slovan-add-materials", label: "أذون اضافة الخامات" },
                { id: "inv-slovans-take-materials", label: "أذون صرف الخامات" },
                { id: "inv-slovans-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "offset-store",
              label: "مخزن الاوفست",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-offset-default", label: "بيانات مخزن الاوفست" },
                { id: "inv-offset-open-balance", label: "رصيد اول المدة" },
                { id: "inv-offset-add-materials", label: "أذون اضافة الخامات" },
                { id: "inv-offset-take-materials", label: "أذون صرف الخامات" },
                { id: "inv-offset-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "zinks-store",
              label: "مخزن الزنكات",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-zinks-default", label: "بيانات مخزن الزنكات" },
                { id: "inv-zinks-open-balance", label: "رصيد اول المدة" },
                { id: "inv-zinks-add-materials", label: "أذن اضافة الخامات" },
                { id: "inv-zinks-take-materials", label: "أذون صرف الخامات" },
                { id: "inv-zinks-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "binding-store",
              label: "مخزن الكعوب",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-binding-default", label: "بيانات المخزن" },
                { id: "inv-binding-open-balance", label: "رصيد اول المدة" },
                { id: "inv-binding-add-items", label: "أذون اضافة الكعوب" },
                { id: "inv-binding-take-items", label: "أذون صرف الكعوب" },
                { id: "inv-binding-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "cadeaux-store",
              label: "مخزن الهدايا",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-cadeaux-default", label: "بيانات المخزن" },
                { id: "inv-cadeaux-open-balance", label: "رصيد اول المدة" },
                { id: "inv-cadeaux-add-items", label: "اذون اضافة هدايا" },
                { id: "inv-cadeaux-take-items", label: "اذون صرف هدايا" },
                { id: "inv-cadeaux-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "stands-store",
              label: "مخزن الاستاندات",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-stands-default", label: "بيانات المخزن" },
                { id: "inv-stands-open-balance", label: "رصيد اول المدة" },
                { id: "inv-stands-add-items", label: "أذون اضافة الاستاندات" },
                { id: "inv-stands-take-items", label: "أذون صرف الاستاندات" },
                { id: "inv-stands-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "component-store",
              label: "مخزن قطع الغيار",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-component-default", label: "بيانات المخزن" },
                { id: "inv-components-open-balance", label: "رصيد اول المدة" },
                { id: "inv-components-add-items", label: "أذون اضافة قطع الغيار" },
                { id: "inv-components-take-items", label: "أذون صرف قطع الغيار" },
                { id: "inv-components-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "ink-store",
              label: "مخزن الأحبار",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "inv-ink-default", label: "بيانات المخزن" },
                { id: "inv-ink-open-balance", label: "رصيد اول المدة" },
                { id: "inv-ink-add-items", label: "أذون اضافة الأحبار" },
                { id: "inv-inks-take-items", label: "أذون صرف الأحبار" },
                { id: "inv-ink-store-settlement", label: "تسوية الجرد" },
              ],
            },
            {
              id: "stores-settings",
              label: "إعدادات المخازن",
              icon: <Settings className="h-4 w-4" />,
              nested: [
                { id: "inventory-setting-show", label: "تشغيل المخازن" },
                { id: "inventory-setting-materials", label: "الخامات و حد الطلب للمخازن" },
                { id: "inventory-setting-digital-cuts", label: "إعدادات القص لمخزن الديجيتال" },
                { id: "inventory-setting-offset-cuts", label: "إعدادات القص لمخزن الاوفست" },
                { id: "inventory-setting-component-group", label: "إعدادات المجموعات لقطع الغيار" },
                { id: "inventory-setting-component", label: "إعدادات قطع الغيار" },
                { id: "inventory-setting-cadeaux-group", label: "إعدادات المجموعات لمخزن الهدايا" },
                { id: "inventory-setting-cadeaux", label: "إعدادات الهدايا" },
                { id: "inventory-setting-stands-group", label: "إعدادات المجموعات لمخزن الاستاندات" },
                { id: "inventory-setting-stands", label: "إعدادات الاستاندات" },
                { id: "inventory-setting-rolls", label: "إعدادات الرولات" },
                { id: "inventory-setting-slovan-rolls", label: "إعدادات رولات السلوفان" },
              ],
            },
          ],
        }
      case "machines":
        return {
          title: "الماكينات",
          subtabs: [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "printers-groups",
              label: "مجموعات الماكينات",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "printers",
              label: "ماكينات الطباعه",
              icon: <Briefcase className="h-4 w-4" />,
            },
            {
              id: "service-device-groups",
              label: "مجموعات ماكينات الخدمات",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "service-devices",
              label: "ماكينات الخدمات",
              icon: <Briefcase className="h-4 w-4" />,
            },
            {
              id: "printers-states",
              label: "حالة الماكينات",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "setting-printers-inks",
              label: "إعدادات الأحبار",
              icon: <Settings className="h-4 w-4" />,
            },
            {
              id: "all-ink-requests",
              label: "طلبات الأحبار",
              icon: <FileQuestion className="h-4 w-4" />,
            },
            {
              id: "printers-ink-replace-reports",
              label: "تقارير تغيير الأحبار",
              icon: <BarChart3 className="h-4 w-4" />,
            },
          ],
        }
      case "machine-screens":
        return {
          title: "شاشات الماكينات",
          subtabs: [],
        }
      case "reports":
        return {
          title: "التقارير",
          subtabs: [
            {
              id: "overview",
              label: "نظرة عامة",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "employees-reports",
              label: "الموظفين",
              icon: <Users className="h-4 w-4" />,
              nested: [
                { id: "report-recepion", label: "الاستقبال" },
                { id: "report-reception-details", label: "تقارير الاستقبال تفصيلي" },
                { id: "report-waste", label: "الهدر" },
                { id: "report-sales-percentage", label: "نسب موظفين المبيعات" },
                { id: "report-designers-percentage", label: "نسب المصممين" },
                { id: "report-design-orders", label: "طلبات التصميم" },
                { id: "report-by-employee", label: "حساب الموظف" },
              ],
            },
            {
              id: "operations-reports",
              label: "التشغيل",
              icon: <Briefcase className="h-4 w-4" />,
              nested: [
                { id: "report-operation-general", label: "تقرير بالتنفيذ عام" },
                { id: "report-operation-by-employee", label: "التنفيذ بالموظف" },
                { id: "report-excuting-services-by-employee", label: "تنفيذ الخدمات بالموظف" },
              ],
            },
            {
              id: "marketing-reports",
              label: "التسويق",
              icon: <BarChart3 className="h-4 w-4" />,
              nested: [
                { id: "report-products-groups", label: "مجموعات المنتجات" },
                { id: "report-ready-made-products-groups", label: "مجموعات المنتجات الجاهزة" },
                { id: "report-services-groups", label: "مجموعات الخدمات" },
                { id: "report-top-20-universities", label: "اكثر 20 جامعة" },
                { id: "report-top-20-students", label: "اكثر 20 طالب" },
              ],
            },
            {
              id: "sales-reports",
              label: "المبيعات",
              icon: <BarChart3 className="h-4 w-4" />,
              nested: [
                { id: "report-sales-general", label: "المبيعات العام" },
                { id: "report-sales-compare", label: "مقارنة المبيعات" },
                { id: "report-sales-by-employee", label: "المبيعات بالموظف" },
                { id: "report-customer-catagory-target", label: "تارجت شرائح العملاء" },
                { id: "report-printer-groups-target", label: "تارجت مجموعة الماكينات (مالي)" },
                { id: "report-printer-groups-production-target", label: "تارجت مجموعة الماكينات انتاج" },
                { id: "report-printers-target", label: "تارجت الماكينات (مالي)" },
                { id: "report-printers-production-target", label: "تارجت الماكينات انتاج" },
                { id: "report-service-printer-groups-target", label: "تارجت مجموعة ماكينات الخدمات (مالي)" },
                { id: "report-service-printers-target", label: "تارجت ماكينات الخدمات (مالي)" },
                { id: "report-services-target", label: "تارجت الخدمات" },
                { id: "report-average-print", label: "متوسط سعر الطابعة في فترة" },
                { id: "report-material-sales-by-period", label: "مبيعات خامه في فترة" },
                { id: "report-order-price-details", label: "مبيعات الطباعة تفصيلي" },
                { id: "report-service-price-details", label: "مبيعات الخدمات تفصيلي" },
              ],
            },
            {
              id: "clients-reports",
              label: "العملاء",
              icon: <UserCheck className="h-4 w-4" />,
              nested: [
                { id: "report-new-customers", label: "عدد العملاء الجدد" },
                { id: "report-new-customers-by-epmloyees", label: "عدد العملاء بالموظفين" },
                { id: "customers-by-classes", label: "درجات العملاء" },
                { id: "customers-by-sector", label: "حسب الشرائح" },
                { id: "customers-parito-effect", label: "العملاء طبقاً لباريتو" },
                { id: "customers-opinion-report", label: "إرضاء العملاء" },
                { id: "customers-mobiles", label: "موبايلات العملاء" },
                { id: "report-debtor-charts", label: "مديونية العملاء" },
                { id: "report-debtor-details", label: "مديونية العملاء تفصيلي" },
              ],
            },
            {
              id: "accounts-reports",
              label: "الحسابات",
              icon: <Wallet className="h-4 w-4" />,
              nested: [
                { id: "income-charts", label: "الإيرادات" },
                { id: "shift-reports", label: "الشيفت" },
                { id: "tax-orders", label: "الفواتير الضريبية" },
                { id: "discount-notice-orders", label: "فواتير اشعارات الخصم" },
                { id: "deleted-orders", label: "الفواتير المحذوفة" },
                { id: "debt-settlements-reports", label: "تسوية المديونية في فترة" },
                { id: "customer-offers", label: "عروض الأسعار في فترة" },
                { id: "report-income-visa", label: "إيرادات الفيزا" },
                { id: "report-income-vodafone-cash", label: "إيرادات فودافون كاش" },
                { id: "report-income-cheques", label: "إيرادات الشيكات" },
                { id: "report-income-fawry", label: "إيرادات فوري" },
                { id: "report-income-details-by-day", label: "الإيرادات اليومي" },
                { id: "transactions-reports", label: "حركة الخزينة في فترة" },
                { id: "spent-charts", label: "المصروفات" },
                { id: "spent-grid", label: "المصروفات تفصيلي" },
                { id: "report-order-discounts", label: "الخصومات في فترة" },
                { id: "debtor-customers", label: "العملاء المدينين" },
              ],
            },
            {
              id: "suppliers-reports",
              label: "الموردين",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "supplier-charts", label: "المديونية العامة للموردين" },
                { id: "supplier-statement", label: "كشف حساب مورد" },
              ],
            },
            {
              id: "machines-reports",
              label: "الماكينات",
              icon: <Briefcase className="h-4 w-4" />,
              nested: [
                { id: "printers-charts", label: "ماكينات الطباعه" },
                { id: "report-services-machines", label: "ماكينات الخدمات" },
                { id: "printers-counters", label: "تقارير عدادات الماكينات" },
              ],
            },
            {
              id: "stores-reports",
              label: "المخازن",
              icon: <Building2 className="h-4 w-4" />,
              nested: [
                { id: "report-digital-invetory", label: "مخزن الديجيتال" },
                { id: "report-rolls-invetory", label: "مخزن الرولات" },
                { id: "report-offset-invetory", label: "مخزن الاوفست" },
                { id: "report-zinks-invetory", label: "مخزن الزنكات" },
                { id: "report-component-invetory", label: "مخزن قطع الغيار" },
                { id: "report-cadeaux-invetory", label: "مخزن الهدايا" },
                { id: "report-stands-invetory", label: "مخزن الاستاندات" },
                { id: "report-inks-invetory", label: "مخزن الأحبار" },
                { id: "report-slovans-invetory", label: "مخزن السلوفان" },
                { id: "report-bindings-invetory", label: "مخزن التكعيب" },
              ],
            },
            {
              id: "materials-reports",
              label: "الخامات",
              icon: <FileText className="h-4 w-4" />,
              nested: [
                { id: "report-material-by-year", label: "الخامات بالسنة" },
                { id: "report-material-by-period", label: "الخامات في فترة" },
              ],
            },
            {
              id: "maintenance-reports",
              label: "الصيانة",
              icon: <Settings className="h-4 w-4" />,
              nested: [
                { id: "printer-maintenance-resports", label: "تقارير الصيانة" },
              ],
            },
            {
              id: "shipping-reports",
              label: "التوصيل",
              icon: <FileText className="h-4 w-4" />,
              nested: [
                { id: "report-shipping-not-received-requests", label: "طلبات لم تسلم" },
                { id: "report-shipping-received-requests", label: "طلبات تم تسليمها" },
              ],
            },
          ],
        }
      default:
        return { title: "", subtabs: [] }
    }
  }

  const handleMainTabChange = (tabId: string) => {
    setActiveMainTab(tabId)
    // Always set to "overview" if it exists, otherwise use first non-separator subtab
    const sidebarData = getSidebarData(tabId)
    const nonSeparatorSubtabs = sidebarData.subtabs.filter((s) => !s.separator)
    if (nonSeparatorSubtabs.length > 0) {
      const overviewTab = nonSeparatorSubtabs.find((s) => s.id === "overview")
      const targetSubtab = overviewTab ? "overview" : nonSeparatorSubtabs[0].id
      setActiveSubtab(targetSubtab)
      const selectedSubtab = overviewTab || nonSeparatorSubtabs[0]
      if (selectedSubtab?.nested && selectedSubtab.nested.length > 0) {
        setActiveNestedSubtab(selectedSubtab.nested[0].id)
      } else {
        setActiveNestedSubtab("")
      }
    } else {
      setActiveSubtab("")
      setActiveNestedSubtab("")
    }
  }

  const handleSubtabChange = (subtabId: string) => {
    setActiveSubtab(subtabId)
    const sidebarData = getSidebarData()
    const subtab = sidebarData.subtabs.find((s) => s.id === subtabId)
    if (subtab?.nested && subtab.nested.length > 0) {
      const first = subtab.nested[0] as { id: string; nested?: { id: string }[] }
      setActiveNestedSubtab(first.nested?.[0]?.id ?? first.id)
    } else {
      setActiveNestedSubtab("")
    }
  }

  const sidebarData = getSidebarData()
  const currentSubtab = sidebarData.subtabs.find((s) => s.id === activeSubtab)
  const hasNestedTabs = currentSubtab?.nested && currentSubtab.nested.length > 0
  const firstNestedItem = currentSubtab?.nested?.[0] as { nested?: unknown[] } | undefined
  const hasTwoLevelNested =
    hasNestedTabs && !!(firstNestedItem?.nested?.length)
  const topLevelTabs = hasTwoLevelNested && currentSubtab?.nested
    ? (currentSubtab.nested as { id: string; label: string; nested?: { id: string; label: string }[] }[])
    : []
  type NestedItem = { id: string; label: string; disabled?: boolean; nested?: { id: string; label: string }[] }
  const selectedGroup = topLevelTabs.find((g) =>
    g.nested?.some((n) => n.id === activeNestedSubtab || (n as NestedItem).nested?.some((sub) => sub.id === activeNestedSubtab))
  )
  const leafTabs = (selectedGroup ?? topLevelTabs[0])?.nested ?? []
  const selectedLeafTab = leafTabs.find((l) => l.id === activeNestedSubtab || (l as NestedItem).nested?.some((n) => n.id === activeNestedSubtab)) as NestedItem | undefined
  const hasThreeLevelNested = !!(selectedLeafTab?.nested?.length)
  const thirdLevelTabs = selectedLeafTab?.nested ?? []
  const activeLeafTabId = selectedLeafTab?.id ?? activeNestedSubtab
  const activeGroupId = selectedGroup?.id ?? topLevelTabs[0]?.id ?? ""

  // Open Edit Invoice dialog (used from work order panel): set form from invoice, navigate to finance/invoices, open dialog
  const openEditInvoiceDialog = (invoice: any) => {
    const inv = invoice._original || invoice
    setSelectedInvoice(inv)
    const subtotal = inv.subtotal || 0
    const discountAmount = inv.discount || 0
    const subtotalAfterDiscount = subtotal - discountAmount
    const taxAmount = inv.tax || 0
    const taxPercent = subtotalAfterDiscount > 0 ? ((taxAmount / subtotalAfterDiscount) * 100).toFixed(2) : "0"
    const discountPercent = subtotal > 0 ? ((discountAmount / subtotal) * 100).toFixed(2) : "0"
    setInvoiceFormData({
      invoiceNumber: inv.invoice_number || inv.invoiceNumber || "",
      fromName: inv.from_name || inv.fromName || "",
      fromAddress: inv.from_address || inv.fromAddress || "",
      fromPhone: inv.from_phone || inv.fromPhone || "",
      fromEmail: inv.from_email || inv.fromEmail || "",
      fromTaxId: inv.from_tax_id || inv.fromTaxId || "",
      toName: inv.to_name || inv.toName || "",
      toAddress: inv.to_address || inv.toAddress || "",
      toPhone: inv.to_phone || inv.toPhone || "",
      toEmail: inv.to_email || inv.toEmail || "",
      toTaxId: inv.to_tax_id || inv.toTaxId || "",
      date: inv.date || "",
      dueDate: inv.due_date || inv.dueDate || "",
      currency: inv.currency || "EGP",
      items: (inv.items || []).map((item: any) => ({
        description: item.description || "",
        quantity: (item.quantity || 0).toString(),
        unitPrice: (item.unit_price ?? item.unitPrice ?? 0).toString(),
        total: (item.total || 0).toString(),
      })),
      subtotal: subtotal.toFixed(2),
      tax: taxPercent,
      discount: discountPercent,
      total: (inv.total || 0).toFixed(2),
      status: inv.status || "draft",
      notes: inv.notes || "",
      legalPoints: inv.legalPoints || "",
    })
    setActiveMainTab("finance")
    setActiveSubtab("invoices")
    setTimeout(() => setIsEditInvoiceDialogOpen(true), 100)
  }

  // Open View Invoice dialog from work order panel: navigate to finance/invoices then open view dialog
  const openViewInvoiceDialogForWorkOrder = (invoice: any) => {
    setSelectedInvoice(invoice._original || invoice)
    setActiveMainTab("finance")
    setActiveSubtab("invoices")
    setTimeout(() => setIsViewInvoiceDialogOpen(true), 100)
  }

  // Generic handlers for edit/delete dialogs
  const createEditHandler = (type: string, fields: any[], onSave: (data: any) => Promise<void>) => {
    return (row: any) => {
      setEditingItem({
        type,
        data: row,
        fields,
        onSave,
      })
    }
  }

  const createDeleteHandler = (type: string, onConfirm: () => Promise<void>) => {
    return (row: any) => {
      setDeletingItem({
        type,
        data: row,
        onConfirm,
      })
    }
  }

  const renderContent = () => {
    const panelId = `${activeMainTab}-${activeSubtab}${
      activeNestedSubtab ? `-${activeNestedSubtab}` : ""
    }`

    if (activeMainTab === "finance" && activeSubtab.startsWith("treasury-")) {
      return <TreasuryWorkspace section={activeSubtab.replace("treasury-", "")} />
    }

    // Home
    if (activeMainTab === "home") {
      // Check if user is admin (has employees.create permission, which indicates admin)
      const isAdmin = hasPermission("employees.create")
      
      // For limited users (non-admin), show simple welcome screen with announcements
      if (!isAdmin) {
        const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
        const currentEmployee = employees.find(emp => emp.email === user.email)
        const currentEmployeeId = currentEmployee?.id
        
        const getAnnouncementStyle = (type: string) => {
          switch (type) {
            case 'important':
              return {
                bg: 'bg-gradient-to-r from-red-50 to-red-100',
                border: 'border-red-200',
                icon: 'bg-red-500',
                iconText: '!',
                title: 'text-red-900',
                content: 'text-red-800'
              }
            case 'warning':
              return {
                bg: 'bg-gradient-to-r from-amber-50 to-amber-100',
                border: 'border-amber-200',
                icon: 'bg-amber-500',
                iconText: '⚠',
                title: 'text-amber-900',
                content: 'text-amber-800'
              }
            case 'success':
              return {
                bg: 'bg-gradient-to-r from-green-50 to-green-100',
                border: 'border-green-200',
                icon: 'bg-green-500',
                iconText: '✓',
                title: 'text-green-900',
                content: 'text-green-800'
              }
            default:
              return {
                bg: 'bg-gradient-to-r from-blue-50 to-blue-100',
                border: 'border-blue-200',
                icon: 'bg-blue-500',
                iconText: 'ℹ',
                title: 'text-blue-900',
                content: 'text-blue-800'
              }
          }
        }
        
        return (
          <div className="max-w-6xl mx-auto py-8 px-4 space-y-12">
            {/* Welcome Section */}
            <div className="flex items-center justify-center">
              <div className="text-center space-y-8">
                {/* Logo */}
                <div className="flex justify-center">
                  <div className="relative h-32 w-32 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-300 to-slate-500 p-1 shadow-2xl">
                    <div className="flex h-full w-full items-center justify-center rounded-xl bg-white">
                      <img
                        src="/logo.png"
                        alt="Dorra Logo"
                        className="h-24 w-auto"
                      />
                    </div>
                  </div>
                </div>
                
                {/* User Info */}
                <div className="space-y-4">
                  <div className="flex justify-center">
                    <div className="h-20 w-20 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                      {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold text-slate-900 mb-2">
                      مرحباً، {user.name || "المستخدم"}
                    </h2>
                    <p className="text-slate-600 text-lg">{user.email || ""}</p>
                  </div>
                </div>
                
                {/* Welcome Message */}
                <div className="max-w-md mx-auto">
                  <p className="text-slate-500">
                    مرحباً بك في نظام إدارة دورا برنت. يمكنك الوصول إلى الأقسام المصرح لك بها من القائمة أعلاه.
                  </p>
                </div>
              </div>
            </div>

            {/* Announcements Section */}
            {announcements.length > 0 && (
              <div className="space-y-6">
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-slate-900 mb-2">📢 الإعلانات والتنبيهات</h3>
                  <p className="text-slate-600">آخر التحديثات والمعلومات المهمة</p>
                </div>
                
                <div className="grid gap-6 md:grid-cols-2">
                  {announcements.map((announcement) => {
                    const style = getAnnouncementStyle(announcement.type)
                    return (
                      <div
                        key={announcement.id}
                        className={`${style.bg} ${style.border} border-2 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1`}
                      >
                        <div className="flex items-start gap-4">
                          <div className={`${style.icon} w-12 h-12 rounded-full flex items-center justify-center text-white text-xl font-bold flex-shrink-0 shadow-md`}>
                            {style.iconText}
                          </div>
                          <div className="flex-1 space-y-2">
                            <h4 className={`text-xl font-bold ${style.title}`}>
                              {announcement.title}
                            </h4>
                            <p className={`${style.content} leading-relaxed`}>
                              {announcement.content}
                            </p>
                            <p className="text-xs text-slate-500 mt-3">
                              {new Date(announcement.created_at).toLocaleDateString('ar-EG', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Regulations Section */}
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-2xl font-bold text-slate-900 mb-2">📜 اللوائح</h3>
                <p className="text-slate-600">عرض جميع اللوائح والقوانين المعمول بها</p>
              </div>
              
              {isLoadingRegulations ? (
                <div className="space-y-4">
                  <div className="animate-pulse">
                    <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                    <div className="space-y-3">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="h-24 bg-slate-200 rounded"></div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {regulations.filter(r => r.is_active).map((regulation) => (
                    <div key={regulation.id} className="bg-white border-2 border-slate-200 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                          <FileText className="w-6 h-6 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-lg font-bold text-slate-900">{regulation.title}</h4>
                          <p className="text-sm text-slate-600">{regulation.type}</p>
                        </div>
                      </div>
                      <p className="text-slate-700 mb-4 line-clamp-3">
                        {regulation.content.length > 150 ? regulation.content.substring(0, 150) + '...' : regulation.content}
                      </p>
                      <Button 
                        variant="outline"
                        className="w-full border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900"
                        onClick={() => {
                          setSelectedRegulation(regulation)
                          setIsRegulationModalOpen(true)
                        }}
                      >
                        عرض التفاصيل
                      </Button>
                    </div>
                  ))}
                  {regulations.filter(r => r.is_active).length === 0 && (
                    <div className="col-span-full text-center py-12">
                      <p className="text-slate-500">لا توجد لوائح نشطة حالياً</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* My Regulations Records Section */}
            {currentEmployeeId && (
              <div className="space-y-6">
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-slate-900 mb-2">📋 سجلاتي في اللوائح</h3>
                  <p className="text-slate-600">عرض جميع سجلاتي من المكافأت والجزاءات والهدر</p>
                </div>
                
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {/* My Rewards Card */}
                  <div className="bg-white border-2 border-slate-200 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                        <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-lg font-bold text-slate-900">مكافآتي</h4>
                        <p className="text-sm text-slate-600">سجل المكافآت</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">المجموع:</span>
                        <span className="font-bold text-slate-900">
                          {rewards.filter(r => r.employee_id === currentEmployeeId).length}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">المقبولة:</span>
                        <span className="font-bold text-green-600">
                          {rewards.filter(r => r.employee_id === currentEmployeeId && r.status === 'approved').length}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">قيد الانتظار:</span>
                        <span className="font-bold text-yellow-600">
                          {rewards.filter(r => r.employee_id === currentEmployeeId && r.status === 'pending').length}
                        </span>
                      </div>
                    </div>
                    <Button 
                      className="w-full mt-4 bg-slate-900 hover:bg-slate-800 text-white"
                      onClick={() => setIsRewardsDetailModalOpen(true)}
                    >
                      عرض التفاصيل
                    </Button>
                  </div>

                  {/* My Sanctions Card */}
                  <div className="bg-white border-2 border-slate-200 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                        <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-lg font-bold text-slate-900">جزاءاتي</h4>
                        <p className="text-sm text-slate-600">سجل الجزاءات</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">المجموع:</span>
                        <span className="font-bold text-slate-900">
                          {sanctions.filter(s => s.employee_id === currentEmployeeId).length}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">المقبولة:</span>
                        <span className="font-bold text-green-600">
                          {sanctions.filter(s => s.employee_id === currentEmployeeId && s.status === 'approved').length}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">قيد الانتظار:</span>
                        <span className="font-bold text-yellow-600">
                          {sanctions.filter(s => s.employee_id === currentEmployeeId && s.status === 'pending').length}
                        </span>
                      </div>
                    </div>
                    <Button 
                      className="w-full mt-4 bg-slate-900 hover:bg-slate-800 text-white"
                      onClick={() => setIsSanctionsDetailModalOpen(true)}
                    >
                      عرض التفاصيل
                    </Button>
                  </div>

                  {/* My Leaves Card - اجازاتي */}
                  <div className="bg-white border-2 border-slate-200 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                        <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-lg font-bold text-slate-900">اجازاتي</h4>
                        <p className="text-sm text-slate-600">سجل الإجازات والطلبات</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">المجموع:</span>
                        <span className="font-bold text-slate-900">
                          {myFormSubmissions.filter(s => s.form_type === 'leave' || s.form_type === 'day_off' || s.form_type === 'sick_leave').length}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">المقبولة:</span>
                        <span className="font-bold text-green-600">
                          {myFormSubmissions.filter(s => (s.form_type === 'leave' || s.form_type === 'day_off' || s.form_type === 'sick_leave') && s.status === 'approved').length}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">قيد الانتظار:</span>
                        <span className="font-bold text-yellow-600">
                          {myFormSubmissions.filter(s => (s.form_type === 'leave' || s.form_type === 'day_off' || s.form_type === 'sick_leave') && s.status === 'pending').length}
                        </span>
                      </div>
                    </div>
                    <Button 
                      className="w-full mt-4 bg-slate-900 hover:bg-slate-800 text-white"
                      onClick={() => setIsLeavesDetailModalOpen(true)}
                    >
                      عرض التفاصيل
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* النماذج العامة - show in employee dashboard overview */}
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-2xl font-bold text-slate-900 mb-2">📋 النماذج العامة</h3>
                <p className="text-slate-600">يمكنك إرسال أي من النماذج التالية وسيتم مراجعتها من قبل الإدارة</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { type: "leave", title: "طلب إجازة" },
                  { type: "overtime", title: "طلب عمل إضافي" },
                  { type: "advance", title: "طلب سلفة" },
                  { type: "complaint", title: "شكوى" },
                  { type: "suggestion", title: "اقتراح" },
                  { type: "attendance_correction", title: "تصحيح حضور" },
                ].map((ft) => (
                  <div key={ft.type} className="bg-white border-2 border-slate-200 rounded-xl p-5 shadow-lg hover:shadow-xl transition-all">
                    <h4 className="text-lg font-bold text-slate-900 mb-2">{ft.title}</h4>
                    <Button
                      variant="outline"
                      className="w-full border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900"
                      onClick={() => {
                        setActiveMainTab("public-forms")
                        setActiveSubtab("")
                        setActiveNestedSubtab("")
                      }}
                    >
                      تقديم طلب
                    </Button>
                  </div>
                ))}
              </div>
              <div className="bg-white border-2 border-slate-200 rounded-xl p-6 shadow-sm">
                <h4 className="text-lg font-bold text-slate-900 mb-4">طلباتي</h4>
                {isLoadingFormSubmissions ? (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse h-16 bg-slate-200 rounded" />
                    ))}
                  </div>
                ) : myFormSubmissions.length === 0 ? (
                  <p className="text-slate-500 text-center py-6">لا توجد طلبات حتى الآن</p>
                ) : (
                  <div className="space-y-3">
                    {myFormSubmissions.slice(0, 5).map((submission) => (
                      <div
                        key={submission.id}
                        className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 cursor-pointer"
                        onClick={() => {
                          setSelectedMySubmission(submission)
                          setIsMySubmissionModalOpen(true)
                        }}
                      >
                        <div>
                          <p className="font-medium text-slate-900">{submission.form_title}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(submission.created_at).toLocaleDateString("ar-SA", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            submission.status === "approved"
                              ? "bg-green-100 text-green-800"
                              : submission.status === "rejected"
                              ? "bg-red-100 text-red-800"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {submission.status_label ||
                            (submission.status === "approved" ? "مقبول" : submission.status === "rejected" ? "مرفوض" : "قيد الانتظار")}
                        </span>
                      </div>
                    ))}
                    {myFormSubmissions.length > 5 && (
                      <Button
                        variant="ghost"
                        className="w-full text-slate-600"
                        onClick={() => {
                          setActiveMainTab("public-forms")
                          setActiveSubtab("")
                          setActiveNestedSubtab("")
                        }}
                      >
                        عرض الكل ({myFormSubmissions.length})
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      }
      
      // For admin users, show full dashboard with stats
      return (
        <div className="space-y-8 w-full overflow-x-hidden">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-slate-900 mb-2">لوحة التحكم الرئيسية</h2>
            <p className="text-slate-600">نظرة شاملة على جميع أقسام النظام</p>
          </div>

          {/* Low stock danger cards */}
          <InventoryDangerCards
            onGoToInventory={() => {
              setActiveMainTab("operations")
              setActiveSubtab("inventory")
              setActiveNestedSubtab("sheet-conversion")
            }}
          />

          {/* Premium Charts Section - First */}
          <div className="space-y-6 w-full">
            
            {/* Large Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
              <div className="w-full min-w-0">
                <PremiumSalesRevenueChart
                  data={chartSalesRevenue}
                  loading={chartLoading.salesRevenue}
                  error={chartErrors.salesRevenue ?? undefined}
                />
              </div>
              <div className="w-full min-w-0">
                <PremiumRevenueTrendChart
                  data={chartRevenueTrend}
                  loading={chartLoading.revenueTrend}
                  error={chartErrors.revenueTrend ?? undefined}
                />
              </div>
            </div>

            {/* Medium Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
              <div className="w-full min-w-0">
                <PremiumExpensesProfitChart
                  data={chartExpensesProfit}
                  loading={chartLoading.expensesProfit}
                  error={chartErrors.expensesProfit ?? undefined}
                />
              </div>
              <div className="w-full min-w-0">
                <PremiumOrdersTrendChart
                  data={chartOrdersTrend}
                  loading={chartLoading.ordersTrend}
                  error={chartErrors.ordersTrend ?? undefined}
                />
              </div>
            </div>

            {/* Distribution Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
              <div className="w-full min-w-0">
                <PremiumEmployeesDistributionChart
                  data={chartEmployeesDist}
                  loading={chartLoading.employeesDist}
                  error={chartErrors.employeesDist ?? undefined}
                />
              </div>
              <div className="w-full min-w-0">
                <PremiumMachinesStatusChart
                  data={chartMachinesStatus}
                  loading={chartLoading.machinesStatus}
                  error={chartErrors.machinesStatus ?? undefined}
                />
              </div>
            </div>
          </div>

          {/* All Stats Overview - After Charts */}
          <div className="space-y-8 mt-12 pt-8 border-t border-slate-200">
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-slate-900 mb-2">الإحصائيات</h3>
              <p className="text-slate-600">ملخص شامل لجميع الأقسام</p>
            </div>

            <div className="space-y-8">
              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات الموظفين</h4>
                <EmployeeStats />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات التشغيل</h4>
                <OperationsStats preloadedData={allDashboardStats?.operations} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات العملاء</h4>
                <ClientsStats preloadedData={allDashboardStats?.clients} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات منصة الضرائب</h4>
                <TaxStats preloadedData={allDashboardStats?.tax} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات التسويق و المبيعات</h4>
                <MarketingStats preloadedData={allDashboardStats?.marketing} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات الحسابات</h4>
                <AccountsStats preloadedData={allDashboardStats?.accounts} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات الموردين</h4>
                <SuppliersStats preloadedData={allDashboardStats?.suppliers} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات المخازن</h4>
                <StoresStats preloadedData={allDashboardStats?.stores} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات الماكينات</h4>
                <MachinesStats preloadedData={allDashboardStats?.machines} />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">إحصائيات التقارير</h4>
                <ReportsStats preloadedData={allDashboardStats?.reports} />
              </div>
            </div>
          </div>
        </div>
      )
    }

    // Employees - Overview (Statistics Dashboard)
    if (panelId === "employees-overview") {
      if (!hasPermission("employees.overview")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لعرض بيانات الموظفين</p>
            </div>
          </div>
        )
      }
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على الموظفين</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن الموظفين</p>
          </div>
          <EmployeeStats />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <AdvancedDataTable
              title="آخر الموظفين المضافة"
              tableId="recent-employees-table"
              columns={[
                { header: "الاسم", accessor: "name" },
                { header: "القسم", accessor: "department" },
                { header: "المنصب", accessor: "position" },
                { header: "تاريخ التعيين", accessor: "hireDate" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={isLoadingRecentEmployees ? [] : recentEmployees.map((emp) => ({
                name: emp.full_name,
                department: emp.department,
                position: emp.position,
                hireDate: emp.start_date || (emp.created_at ? new Date(emp.created_at).toLocaleDateString('ar-SA') : '-'),
                  status: { type: "badge", text: "نشط", variant: "success" },
                  _original: emp,
              }))}
              onEdit={(row) => {
                const emp = row._original || recentEmployees.find(e => e.full_name === row.name)
                if (emp) setEditingEmployee(emp)
              }}
              onDelete={(row) => {
                const emp = row._original || recentEmployees.find(e => e.full_name === row.name)
                if (emp) {
                  setDeletingItem({
                    type: 'موظف',
                    data: emp,
                    onConfirm: async () => {
                      setIsLoadingRecentEmployees(true)
                      const response = await employeeApi.delete(emp.id)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم حذف الموظف بنجاح", "success")
                        }
                        const recentResponse = await employeeApi.getAll()
                        if (recentResponse.success && recentResponse.data) {
                          setRecentEmployees(recentResponse.data.slice(0, 5))
                        }
                      } else {
                        throw new Error(response.message || "فشل حذف الموظف")
                      }
                      setIsLoadingRecentEmployees(false)
                    }
                  })
                }
              }}
            />
            <AdvancedDataTable
              title="الحضور اليومي"
              tableId="today-attendance-table"
              columns={[
                { header: "الموظف", accessor: "employee" },
                { header: "وقت الحضور", accessor: "checkIn" },
                { header: "وقت الانصراف", accessor: "checkOut" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={isLoadingTodayAttendance ? [] : todayAttendance.map((att) => {
                const getStatusVariant = (status: string) => {
                  switch (status) {
                    case "حاضر": return "success"
                    case "في العمل": return "success"
                    case "غائب": return "danger"
                    case "إجازة": return "warning"
                    case "تأخير": return "warning"
                    case "انصراف مبكر": return "warning"
                    default: return "default"
                  }
                }
                
                // Determine status text based on check_in and check_out
                let statusText = att.status || "غائب"
                if (att.check_in && !att.check_out) {
                  statusText = "في العمل"
                } else if (att.check_in && att.check_out) {
                  statusText = "حاضر"
                } else if (!att.check_in) {
                  statusText = "غائب"
                }
                
                return {
                  employee: att.employee_name || att.employee?.name || "-",
                  checkIn: att.check_in || "-",
                  checkOut: att.check_out || "-",
                  status: { type: "badge", text: statusText, variant: getStatusVariant(statusText) },
                  _original: att,
                }
              })}
              onEdit={(row) => {
                const att = row._original || row
                setEditingItem({
                  type: 'حضور',
                  data: { employee: att.employee, checkIn: att.checkIn, checkOut: att.checkOut },
                  fields: [
                    { key: 'checkIn', label: 'وقت الحضور', type: 'text' },
                    { key: 'checkOut', label: 'وقت الانصراف', type: 'text' },
                  ],
                  onSave: async (data) => {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم تحديث الحضور بنجاح", "success")
                    }
                  }
                })
              }}
              onDelete={(row) => {
                setDeletingItem({
                  type: 'حضور',
                  data: row,
                  onConfirm: async () => {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم حذف الحضور بنجاح", "success")
                    }
                  }
                })
              }}
            />
          </div>
        </div>
      )
    }

    // Employees - Attendance
    if (panelId === "employees-attendance") {
      if (!hasPermission("employees.attendance")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لعرض بيانات الحضور والانصراف</p>
            </div>
          </div>
        )
      }

      const getStatusVariant = (status: string) => {
        switch (status) {
          case "حاضر": return "success"
          case "غائب": return "danger"
          case "إجازة": return "warning"
          case "تأخير": return "warning"
          case "انصراف مبكر": return "warning"
          default: return "default"
        }
      }

      const attendanceTableData = attendanceRecords.map((record) => ({
        id: record.id,
        employee: record.employee_name,
        date: record.date,
        checkIn: record.check_in || "-",
        checkOut: record.check_out || "-",
        hours: record.hours_worked,
        status: { type: "badge", text: record.status, variant: getStatusVariant(record.status) },
      }))

      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="تسجيل الحضور والانصراف"
            description="قم بتسجيل حضور أو انصراف الموظف"
            fields={[
              {
                name: "employee",
                label: "الموظف",
                type: "select",
                required: true,
                options: employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })),
              },
              {
                name: "date",
                label: "التاريخ",
                type: "date",
                required: true,
              },
              {
                name: "checkIn",
                label: "وقت الحضور",
                type: "time",
                required: true,
              },
              {
                name: "checkOut",
                label: "وقت الانصراف",
                type: "time",
              },
            ]}
            onSubmit={async (data) => {
              try {
                const response = await attendanceApi.create({
                  employee_id: parseInt(data.employee),
                  date: data.date,
                  checkIn: data.checkIn,
                  checkOut: data.checkOut || undefined,
                  status: 'حاضر',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تسجيل الحضور بنجاح", "success")
                  }
                  // Reload attendance records
                  const attendanceResponse = await employeeStatsApi.getRecentAttendance(20)
                  if (attendanceResponse.success && attendanceResponse.data) {
                    setAttendanceRecords(attendanceResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تسجيل الحضور", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء تسجيل الحضور", "error")
                }
              }
            }}
            submitLabel="حفظ"
          />
          <div className="mt-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل الحضور والانصراف</h3>
            {isLoadingAllAttendances ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(7)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
                title=""
                tableId="attendance-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الموظف", accessor: "employee" },
                { header: "التاريخ", accessor: "date" },
                { header: "وقت الحضور", accessor: "checkIn" },
                { header: "وقت الانصراف", accessor: "checkOut" },
                { header: "ساعات العمل", accessor: "hours" },
                { header: "الحالة", accessor: "status" },
              ]}
                data={allAttendances.map((att) => {
                  const getStatusVariant = (status: string) => {
                    switch (status) {
                      case "حاضر": return "success"
                      case "غائب": return "danger"
                      case "إجازة": return "warning"
                      case "تأخير": return "warning"
                      case "انصراف مبكر": return "warning"
                      default: return "default"
                    }
                  }
                  return {
                    id: att.id,
                    employee: att.employee_name,
                    date: att.date,
                    checkIn: att.check_in || "-",
                    checkOut: att.check_out || "-",
                    hours: att.hours_worked,
                    status: { type: "badge", text: att.status, variant: getStatusVariant(att.status) },
                    _original: att,
                  }
                })}
                onEdit={(row) => {
                  const att = row._original || allAttendances.find(a => a.id === row.id)
                  if (att) {
                    setEditingItem({
                      type: 'حضور',
                      data: { id: att.id, employee: att.employee_name, date: att.date, checkIn: att.check_in, checkOut: att.check_out },
                      fields: [
                        { key: 'date', label: 'التاريخ', type: 'date', required: true },
                        { key: 'checkIn', label: 'وقت الحضور', type: 'text' },
                        { key: 'checkOut', label: 'وقت الانصراف', type: 'text' },
                      ],
                      onSave: async (data) => {
                        const response = await attendanceApi.update(att.id, data)
                        if (response.success) {
                          if ((window as any).showToast) {
                            ;(window as any).showToast("تم تحديث الحضور بنجاح", "success")
                          }
                          const attResponse = await attendanceApi.getAll()
                          if (attResponse.success && attResponse.data) {
                            setAttendanceRecords(attResponse.data)
                            setAllAttendances(attResponse.data)
                          }
                        } else {
                          throw new Error(response.message || "فشل تحديث الحضور")
                        }
                      }
                    })
                  }
                }}
                onDelete={(row) => {
                  const att = row._original || allAttendances.find(a => a.id === row.id)
                  if (att) {
                    setDeletingItem({
                      type: 'حضور',
                      data: att,
                      onConfirm: async () => {
                        const response = await attendanceApi.delete(att.id)
                        if (response.success) {
                          if ((window as any).showToast) {
                            ;(window as any).showToast("تم حذف الحضور بنجاح", "success")
                          }
                          const attResponse = await attendanceApi.getAll()
                          if (attResponse.success && attResponse.data) {
                            setAttendanceRecords(attResponse.data)
                            setAllAttendances(attResponse.data)
                          }
                        } else {
                          throw new Error(response.message || "فشل حذف الحضور")
                        }
                      }
                    })
                  }
                }}
              />
            )}
          </div>
        </div>
      )
    }

    // Employees - Add Employee
    if (panelId === "employees-add-employee") {
      if (!hasPermission("employees.create")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لإضافة موظفين</p>
            </div>
          </div>
        )
      }
      return (
        <AddEmployeeForm
          onSubmit={async (data) => {
            console.log("Employee added:", data)
            // Reload employees list
            setIsLoadingEmployees(true)
            const response = await employeeApi.getAll()
            if (response.success && response.data) {
              setEmployees(response.data)
            }
            setIsLoadingEmployees(false)
          }}
        />
      )
    }

    // Employees - Employee Data
    if (panelId === "employees-employee-data") {
      if (!hasPermission("employees.view")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لعرض بيانات الموظفين</p>
            </div>
          </div>
        )
      }

      const handleDeleteEmployee = async (id: number) => {
        setIsLoadingEmployees(true)
        const response = await employeeApi.delete(id)
        if (response.success) {
          if ((window as any).showToast) {
            ;(window as any).showToast("تم حذف الموظف بنجاح", "success")
          }
          // Reload employees
          const empResponse = await employeeApi.getAll()
          if (empResponse.success && empResponse.data) {
            setEmployees(empResponse.data)
          }
        } else {
          if ((window as any).showToast) {
            ;(window as any).showToast(response.message || "فشل حذف الموظف", "error")
          }
          throw new Error(response.message || "فشل حذف الموظف")
        }
        setIsLoadingEmployees(false)
      }

      const handleEditEmployee = (row: any) => {
        const emp = employees.find(e => e.id === row.id)
        if (emp) {
          setEditingEmployee(emp)
        }
      }

      const handleDeleteEmployeeRow = (row: any) => {
        const emp = employees.find(e => e.id === row.id)
        if (emp) {
          setDeletingItem({
            type: 'employee',
            data: emp,
            onConfirm: async () => {
              await handleDeleteEmployee(emp.id)
            }
          })
        }
      }

      const reloadEmployees = async () => {
        setIsLoadingEmployees(true)
        const response = await employeeApi.getAll()
        if (response.success && response.data) {
          setEmployees(response.data)
        }
        setIsLoadingEmployees(false)
      }

      // Transform API employee data to table format
      const employeeTableData = employees.map(emp => ({
        id: emp.id,
        name: emp.full_name,
        email: emp.email,
        phone: emp.phone || "-",
        department: emp.department,
        position: emp.position,
        hireDate: emp.start_date || "-",
        status: { type: "badge", text: "نشط", variant: "success" },
      }))

      return (
        <>
          <div className="space-y-6">
            {isLoadingEmployees ? (
              <div className="space-y-4">
                <div className="animate-pulse">
                  <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                  <div className="space-y-3">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="flex gap-3">
                        {[...Array(9)].map((_, j) => (
                          <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <AdvancedDataTable
                title="بيانات الموظفين"
                tableId="employee-data-table"
                columns={[
                  { header: "الرقم", accessor: "id" },
                  { header: "الاسم", accessor: "name" },
                  { header: "البريد الإلكتروني", accessor: "email" },
                  { header: "رقم الهاتف", accessor: "phone" },
                  { header: "القسم", accessor: "department" },
                  { header: "المنصب", accessor: "position" },
                  { header: "تاريخ التعيين", accessor: "hireDate" },
                  { header: "الحالة", accessor: "status" },
                ]}
                data={employeeTableData}
                onEdit={hasPermission("employees.edit") ? handleEditEmployee : undefined}
                onDelete={hasPermission("employees.delete") ? handleDeleteEmployeeRow : undefined}
              />
            )}
          </div>

          {editingEmployee && (
            <EditEmployeeDialog
              employee={editingEmployee}
              onClose={() => setEditingEmployee(null)}
              onSuccess={reloadEmployees}
            />
          )}
          {deletingItem && deletingItem.type === 'employee' && (
            <DeleteDialog
              isOpen={true}
              onClose={() => setDeletingItem(null)}
              onConfirm={deletingItem.onConfirm!}
              title="حذف موظف"
              itemName={deletingItem.data.full_name}
            />
          )}
        </>
      )
    }

    // Employees - Employee Tasks
    if (panelId === "employees-employee-tasks") {
      if (!hasPermission("employees.tasks")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لعرض مهام الموظفين</p>
            </div>
          </div>
        )
      }

      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="تعيين مهمة لموظف"
            description="قم بإنشاء مهمة جديدة وتعيينها لموظف"
            fields={[
              {
                name: "employee",
                label: "الموظف",
                type: "select",
                required: true,
                options: employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })),
              },
              {
                name: "taskTitle",
                label: "عنوان المهمة",
                type: "text",
                placeholder: "أدخل عنوان المهمة",
                required: true,
              },
              {
                name: "description",
                label: "الوصف",
                type: "textarea",
                placeholder: "أدخل وصف المهمة",
              },
              {
                name: "dueDate",
                label: "تاريخ الاستحقاق",
                type: "date",
                required: true,
              },
              {
                name: "priority",
                label: "الأولوية",
                type: "select",
                required: true,
                options: [
                  { value: "منخفضة", label: "منخفضة" },
                  { value: "متوسطة", label: "متوسطة" },
                  { value: "عالية", label: "عالية" },
                ],
              },
            ]}
            onSubmit={async (data) => {
              try {
                const response = await operationApi.create({
                  title: data.taskTitle,
                  description: data.description,
                  responsible: parseInt(data.employee),
                  dueDate: data.dueDate,
                  priority: data.priority as 'منخفضة' | 'متوسطة' | 'عالية',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تعيين المهمة بنجاح", "success")
                  }
                  // Reload operations
                  const opsResponse = await operationApi.getAll()
                  if (opsResponse.success && opsResponse.data) {
                    setOperations(opsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تعيين المهمة", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء تعيين المهمة", "error")
                }
              }
            }}
            submitLabel="تعيين المهمة"
          />
          <div className="mt-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل المهام</h3>
            {isLoadingOperations ? (
              <div className="space-y-4">
                <div className="animate-pulse">
                  <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                  <div className="space-y-3">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="flex gap-3">
                        {[...Array(6)].map((_, j) => (
                          <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
          <AdvancedDataTable
                title=""
                tableId="employee-tasks-history-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "الموظف", accessor: "employee" },
              { header: "عنوان المهمة", accessor: "title" },
              { header: "تاريخ الاستحقاق", accessor: "dueDate" },
              { header: "الأولوية", accessor: "priority" },
              { header: "الحالة", accessor: "status" },
            ]}
                data={operations.map((op) => {
                  const priorityMap: Record<string, { text: string; variant: string }> = {
                    'low': { text: 'منخفضة', variant: 'default' },
                    'medium': { text: 'متوسطة', variant: 'warning' },
                    'high': { text: 'عالية', variant: 'danger' },
                  }
                  const statusMap: Record<string, { text: string; variant: string }> = {
                    'pending': { text: 'معلق', variant: 'default' },
                    'in_progress': { text: 'قيد التنفيذ', variant: 'success' },
                    'completed': { text: 'مكتمل', variant: 'success' },
                    'cancelled': { text: 'ملغي', variant: 'danger' },
                  }
                  return {
                    id: op.id,
                    employee: op.responsible?.name || '-',
                    title: op.title,
                    dueDate: op.due_date || '-',
                    priority: { type: "badge", ...priorityMap[op.priority] },
                    status: { type: "badge", ...statusMap[op.status] },
                    _original: op,
                  }
                })}
                onEdit={(row) => {
                  const op = row._original || row
                  setEditingItem({
                    type: 'مهمة',
                    data: { id: op.id, title: op.title, dueDate: op.due_date, priority: op.priority, status: op.status },
                    fields: [
                      { key: 'title', label: 'عنوان المهمة', type: 'text', required: true },
                      { key: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date' },
                      { key: 'priority', label: 'الأولوية', type: 'select', options: [
                        { value: 'low', label: 'منخفضة' },
                        { value: 'medium', label: 'متوسطة' },
                        { value: 'high', label: 'عالية' },
                      ]},
                      { key: 'status', label: 'الحالة', type: 'select', options: [
                        { value: 'pending', label: 'معلق' },
                        { value: 'in_progress', label: 'قيد التنفيذ' },
                        { value: 'completed', label: 'مكتمل' },
                        { value: 'cancelled', label: 'ملغي' },
                      ]},
                    ],
                    onSave: async (data) => {
                      const response = await operationApi.update(op.id, data)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم تحديث المهمة بنجاح", "success")
                        }
                        const opsResponse = await operationApi.getAll()
                        if (opsResponse.success && opsResponse.data) {
                          setOperations(opsResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل تحديث المهمة")
                      }
                    }
                  })
                }}
                onDelete={(row) => {
                  const op = row._original || row
                  setDeletingItem({
                    type: 'مهمة',
                    data: op,
                    onConfirm: async () => {
                      const response = await operationApi.delete(op.id)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم حذف المهمة بنجاح", "success")
                        }
                        const opsResponse = await operationApi.getAll()
                        if (opsResponse.success && opsResponse.data) {
                          setOperations(opsResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل حذف المهمة")
                      }
                    }
                  })
                }}
              />
            )}
          </div>
        </div>
      )
    }

    // Employees - Communication nested tabs
    if (panelId === "employees-communication-hr-complaints") {
      if (!hasPermission("employees.communication")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <AdvancedDataTable
          title="الشكاوي"
          tableId="hr-complaints-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "المرسل", accessor: "sender" },
            { header: "الموضوع", accessor: "subject" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={[
            {
              id: 1,
              sender: "أحمد محمد",
              subject: "شكوى بخصوص ساعات العمل",
              date: "2024-01-15",
              status: { type: "badge", text: "قيد المراجعة", variant: "warning" },
            },
          ]}
          onEdit={(row) => {
            setEditingItem({
              type: 'شكوى',
              data: row,
              fields: [
                { key: 'sender', label: 'المرسل', type: 'text', required: true },
                { key: 'subject', label: 'الموضوع', type: 'text', required: true },
                { key: 'date', label: 'التاريخ', type: 'date', required: true },
              ],
              onSave: async (data) => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تحديث الشكوى بنجاح", "success")
                }
              }
            })
          }}
          onDelete={(row) => {
            setDeletingItem({
              type: 'شكوى',
              data: row,
              onConfirm: async () => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حذف الشكوى بنجاح", "success")
                }
              }
            })
          }}
        />
      )
    }

    if (panelId === "employees-communication-hr-suggestions") {
      if (!hasPermission("employees.communication")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <AdvancedDataTable
          title="الإقتراحات"
          tableId="hr-suggestions-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "المرسل", accessor: "sender" },
            { header: "الموضوع", accessor: "subject" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={[
            {
              id: 1,
              sender: "فاطمة علي",
              subject: "اقتراح تحسين بيئة العمل",
              date: "2024-01-14",
              status: { type: "badge", text: "قيد المراجعة", variant: "warning" },
            },
          ]}
          onEdit={(row) => {
            setEditingItem({
              type: 'اقتراح',
              data: row,
              fields: [
                { key: 'sender', label: 'المرسل', type: 'text', required: true },
                { key: 'subject', label: 'الموضوع', type: 'text', required: true },
                { key: 'date', label: 'التاريخ', type: 'date', required: true },
              ],
              onSave: async (data) => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تحديث الاقتراح بنجاح", "success")
                }
              }
            })
          }}
          onDelete={(row) => {
            setDeletingItem({
              type: 'اقتراح',
              data: row,
              onConfirm: async () => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حذف الاقتراح بنجاح", "success")
                }
              }
            })
          }}
        />
      )
    }

    if (panelId === "employees-communication-hr-notifications") {
      if (!hasPermission("employees.communication")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى التواصل</p>
            </div>
          </div>
        )
      }

      return (
        <AdvancedDataTable
          title="التنويهات والقرارت"
          tableId="hr-notifications-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "العنوان", accessor: "title" },
            { header: "المحتوى", accessor: "content" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={[
            {
              id: 1,
              title: "قرار إداري جديد",
              content: "سيتم تطبيق قرار إداري جديد بدءاً من الشهر القادم",
              date: "2024-01-15",
              status: { type: "badge", text: "نشط", variant: "success" },
            },
          ]}
          onEdit={(row) => {
            setEditingItem({
              type: 'تنبيه',
              data: row,
              fields: [
                { key: 'title', label: 'العنوان', type: 'text', required: true },
                { key: 'content', label: 'المحتوى', type: 'textarea', required: true },
                { key: 'date', label: 'التاريخ', type: 'date', required: true },
              ],
              onSave: async (data) => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تحديث التنبيه بنجاح", "success")
                }
              }
            })
          }}
          onDelete={(row) => {
            setDeletingItem({
              type: 'تنبيه',
              data: row,
              onConfirm: async () => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حذف التنبيه بنجاح", "success")
                }
              }
            })
          }}
        />
      )
    }

    // Employees - Employee Requests nested tabs
    if (panelId === "employees-employee-requests-hr-vacation-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="طلب أجازة"
          tableId="hr-vacation-requests-table"
          requestType="leave"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الطلب", accessor: "type" },
            { header: "تاريخ الإرسال", accessor: "created_at" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    if (panelId === "employees-employee-requests-hr-overtime-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="أذن عمل إضافي"
          tableId="hr-overtime-requests-table"
          requestType="overtime"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الطلب", accessor: "type" },
            { header: "تاريخ الإرسال", accessor: "created_at" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    if (panelId === "employees-employee-requests-hr-early-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="أذن انصراف مبكر"
          tableId="hr-early-requests-table"
          requestType="early_leave"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الطلب", accessor: "type" },
            { header: "تاريخ الإرسال", accessor: "created_at" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    if (panelId === "employees-employee-requests-hr-delay-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="أذن تأخير"
          tableId="hr-delay-requests-table"
          requestType="late_arrival"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الطلب", accessor: "type" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    if (panelId === "employees-employee-requests-hr-advance-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="طلب سلفة"
          tableId="hr-advance-requests-table"
          requestType="advance"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "المبلغ", accessor: "amount" },
            { header: "تاريخ الإرسال", accessor: "created_at" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    if (panelId === "employees-employee-requests-hr-attendance-correction-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="تصحيح حضور"
          tableId="hr-attendance-correction-requests-table"
          requestType="attendance_correction"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الطلب", accessor: "type" },
            { header: "تاريخ الإرسال", accessor: "created_at" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    if (panelId === "employees-employee-requests-hr-suggestion-requests") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <EmployeeRequestsTable
          title="اقتراح"
          tableId="hr-suggestion-requests-table"
          requestType="suggestion"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الطلب", accessor: "type" },
            { header: "تاريخ الإرسال", accessor: "created_at" },
            { header: "الحالة", accessor: "status" },
          ]}
          hasPermission={hasPermission}
          setPendingCount={setPendingCount}
        />
      )
    }

    // All Requests History - Shows all requests regardless of type or status
    if (panelId === "employees-employee-requests-hr-all-requests-history") {
      if (!hasPermission("employees.requests")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">سجل جميع الطلبات</h2>
              <p className="text-slate-600 mt-1">عرض جميع الطلبات بجميع أنواعها وحالاتها</p>
            </div>
            <Button variant="outline" className="gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              تصدير
            </Button>
          </div>
          <AllRequestsHistoryTable hasPermission={hasPermission} />
        </div>
      )
    }

    // Employees - Employee Dues nested tabs
    if (panelId === "employees-employee-dues-hr-emp-points") {
      if (!hasPermission("employees.dues")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <AdvancedDataTable
          title="نقاط العاملين"
          tableId="hr-emp-points-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "النقاط", accessor: "points" },
            { header: "الشهر", accessor: "month" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={[
            {
              id: "PTS-001",
              employee: "أحمد محمد",
              points: "450",
              month: "يناير 2024",
              status: { type: "badge", text: "نشط", variant: "success" },
            },
          ]}
          onEdit={(row) => {
            setEditingItem({
              type: 'نقاط',
              data: row,
              fields: [
                { key: 'employee', label: 'الموظف', type: 'text', required: true },
                { key: 'points', label: 'النقاط', type: 'number', required: true },
                { key: 'month', label: 'الشهر', type: 'text', required: true },
              ],
              onSave: async (data) => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تحديث النقاط بنجاح", "success")
                }
              }
            })
          }}
          onDelete={(row) => {
            setDeletingItem({
              type: 'نقاط',
              data: row,
              onConfirm: async () => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حذف النقاط بنجاح", "success")
                }
              }
            })
          }}
        />
      )
    }

    if (panelId === "employees-employee-dues-hr-sales-salary") {
      if (!hasPermission("employees.dues")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <AdvancedDataTable
          title="الرواتب بالتفصيل"
          tableId="hr-sales-salary-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "الراتب الأساسي", accessor: "baseSalary" },
            { header: "المكافآت", accessor: "bonuses" },
            { header: "الخصومات", accessor: "deductions" },
            { header: "الصافي", accessor: "net" },
            { header: "الشهر", accessor: "month" },
          ]}
          data={[
            {
              id: "SAL-001",
              employee: "أحمد محمد",
              baseSalary: "15,000 جنيه مصري",
              bonuses: "2,000 جنيه مصري",
              deductions: "500 جنيه مصري",
              net: "16,500 جنيه مصري",
              month: "يناير 2024",
            },
          ]}
          onEdit={(row) => {
            setEditingItem({
              type: 'راتب',
              data: row,
              fields: [
                { key: 'employee', label: 'الموظف', type: 'text', required: true },
                { key: 'baseSalary', label: 'الراتب الأساسي', type: 'text', required: true },
                { key: 'bonuses', label: 'المكافآت', type: 'text' },
                { key: 'deductions', label: 'الخصومات', type: 'text' },
                { key: 'month', label: 'الشهر', type: 'text', required: true },
              ],
              onSave: async (data) => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تحديث الراتب بنجاح", "success")
                }
              }
            })
          }}
          onDelete={(row) => {
            setDeletingItem({
              type: 'راتب',
              data: row,
              onConfirm: async () => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حذف الراتب بنجاح", "success")
                }
              }
            })
          }}
        />
      )
    }

    if (panelId === "employees-employee-dues-hr-salary-list") {
      if (!hasPermission("employees.dues")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      return (
        <AdvancedDataTable
          title="كشف الرواتب"
          tableId="hr-salary-list-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "الراتب", accessor: "salary" },
            { header: "الشهر", accessor: "month" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={[
            {
              id: "SAL-002",
              employee: "فاطمة علي",
              salary: "12,000 جنيه مصري",
              month: "يناير 2024",
              status: { type: "badge", text: "مدفوع", variant: "success" },
            },
          ]}
          onEdit={(row) => {
            setEditingItem({
              type: 'كشف راتب',
              data: row,
              fields: [
                { key: 'employee', label: 'الموظف', type: 'text', required: true },
                { key: 'salary', label: 'الراتب', type: 'text', required: true },
                { key: 'month', label: 'الشهر', type: 'text', required: true },
              ],
              onSave: async (data) => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تحديث كشف الراتب بنجاح", "success")
                }
              }
            })
          }}
          onDelete={(row) => {
            setDeletingItem({
              type: 'كشف راتب',
              data: row,
              onConfirm: async () => {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حذف كشف الراتب بنجاح", "success")
                }
              }
            })
          }}
        />
      )
    }

    // Employees - Regulations Settings - السلوك العام (rich text + edit/delete)
    if (panelId === "employees-regulations-settings-hr-behavior-general-reg") {
      if (!hasPermission("employees.regulations")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لتعديل إعدادات اللوائح</p>
            </div>
          </div>
        )
      }

      const existingRegulation = regulations.find(r => r.type === 'behavior_general')
      const handleSave = async (data: { regulationTitle: string; regulationContent: string }) => {
        try {
          if (existingRegulation) {
            const response = await regulationApi.update(existingRegulation.id, {
              type: "behavior_general",
              title: data.regulationTitle,
              content: data.regulationContent,
            })
            if (response.success) {
              if ((window as any).showToast) (window as any).showToast("تم تحديث اللائحة بنجاح", "success")
              const regResponse = await regulationApi.getAll({ type: "behavior_general" })
              if (regResponse.success && regResponse.data) setRegulations(regResponse.data)
            } else {
              if ((window as any).showToast) (window as any).showToast(response.message || "فشل تحديث اللائحة", "error")
            }
          } else {
            const response = await regulationApi.create({
              type: "behavior_general",
              title: data.regulationTitle,
              content: data.regulationContent,
            })
            if (response.success) {
              if ((window as any).showToast) (window as any).showToast("تم إضافة اللائحة بنجاح", "success")
              const regResponse = await regulationApi.getAll({ type: "behavior_general" })
              if (regResponse.success && regResponse.data) setRegulations(regResponse.data)
            } else {
              if ((window as any).showToast) (window as any).showToast(response.message || "فشل إضافة اللائحة", "error")
            }
          }
        } catch (error) {
          if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء حفظ اللائحة", "error")
        }
      }
      const handleDelete = async () => {
        if (!existingRegulation?.id) return
        if (typeof window !== "undefined" && !window.confirm("هل أنت متأكد من حذف لائحة السلوك العام؟")) return
        try {
          const response = await regulationApi.delete(existingRegulation.id)
          if (response.success) {
            if ((window as any).showToast) (window as any).showToast("تم حذف اللائحة", "success")
            const regResponse = await regulationApi.getAll({ type: "behavior_general" })
            if (regResponse.success && regResponse.data) setRegulations(regResponse.data)
          } else {
            if ((window as any).showToast) (window as any).showToast("فشل حذف اللائحة", "error")
          }
        } catch (error) {
          if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء حذف اللائحة", "error")
        }
      }

      return (
        <BehaviorGeneralRegulationForm
          existingRegulation={existingRegulation}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )
    }

    if (panelId === "employees-regulations-settings-hr-internal-regulations") {
      const existingRegulation = regulations.find(r => r.type === 'behavior_rewards_penalties')
      
      return (
        <>
        <AdvancedFormSection
          title="مكافأت وجزاءات السلوك"
          description="قم بتحديث مكافأت وجزاءات السلوك"
          fields={[
            {
              name: "regulationTitle",
              label: "عنوان اللائحة",
              type: "text",
              placeholder: "أدخل عنوان اللائحة",
              required: true,
            },
            {
              name: "regulationContent",
              label: "محتوى اللائحة",
              type: "textarea",
              placeholder: "أدخل محتوى اللائحة",
              required: true,
            },
          ]}
          onSubmit={async (data) => {
            try {
              if (existingRegulation) {
                const response = await regulationApi.update(existingRegulation.id, {
                  type: 'behavior_rewards_penalties',
                  title: data.regulationTitle,
                  content: data.regulationContent,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث اللائحة بنجاح", "success")
                  }
                  const regResponse = await regulationApi.getAll({ type: 'behavior_rewards_penalties' })
                  if (regResponse.success && regResponse.data) {
                    setRegulations(regResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تحديث اللائحة", "error")
                  }
                }
              } else {
                const response = await regulationApi.create({
                  type: 'behavior_rewards_penalties',
                  title: data.regulationTitle,
                  content: data.regulationContent,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة اللائحة بنجاح", "success")
                  }
                  const regResponse = await regulationApi.getAll({ type: 'behavior_rewards_penalties' })
                  if (regResponse.success && regResponse.data) {
                    setRegulations(regResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إضافة اللائحة", "error")
                  }
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء حفظ اللائحة", "error")
              }
            }
          }}
          submitLabel="حفظ التغييرات"
        />
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل اللوائح</h3>
          {isLoadingRegulations ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="behavior-rewards-penalties-regulations-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "النوع", accessor: "type" },
                { header: "العنوان", accessor: "title" },
                { header: "المحتوى", accessor: "content" },
                { header: "الحالة", accessor: "status" },
                { header: "تاريخ الإنشاء", accessor: "created_at" },
              ]}
              data={regulations.filter(r => r.type === 'behavior_rewards_penalties').map((reg) => ({
                id: reg.id,
                type: "مكافأت وجزاءات السلوك",
                title: reg.title,
                content: reg.content.length > 50 ? reg.content.substring(0, 50) + '...' : reg.content,
                status: { type: "badge", text: reg.is_active ? "نشط" : "غير نشط", variant: reg.is_active ? "success" : "default" },
                created_at: new Date(reg.created_at).toLocaleDateString('ar-SA'),
              }))}
            />
          )}
        </div>
        </>
      )
    }

    if (panelId === "employees-regulations-settings-hr-rewards") {
      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'paid': return 'success'
          default: return 'default'
        }
      }

      const rewardsTableData = rewards.map((reward) => ({
        id: reward.id,
        employee: reward.employee_name,
        rewardType: reward.reward_type,
        amount: reward.amount ? `${reward.amount} جنيه مصري` : '-',
        date: reward.date,
        status: { type: "badge", text: reward.status_label, variant: getStatusVariant(reward.status) },
        _original: reward,
      }))

      return (
        <>
          {isLoadingRewards ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
        <AdvancedDataTable
          title="تسجيل المكافأت"
          tableId="hr-rewards-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع المكافأة", accessor: "rewardType" },
            { header: "المبلغ", accessor: "amount" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
              data={rewardsTableData}
              onEdit={(row) => {
                const reward = row._original || rewards.find(r => r.id === row.id)
                if (reward) {
                  setEditingItem({
                    type: 'مكافأة',
                    data: { id: reward.id, employee: reward.employee_name, rewardType: reward.reward_type, amount: reward.amount, date: reward.date },
                    fields: [
                      { key: 'employee', label: 'الموظف', type: 'text', required: true },
                      { key: 'rewardType', label: 'نوع المكافأة', type: 'text', required: true },
                      { key: 'amount', label: 'المبلغ', type: 'number' },
                      { key: 'date', label: 'التاريخ', type: 'date', required: true },
                    ],
                    onSave: async (data) => {
                      const response = await rewardApi.update(reward.id, data)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم تحديث المكافأة بنجاح", "success")
                        }
                        const rewardsResponse = await rewardApi.getAll()
                        if (rewardsResponse.success && rewardsResponse.data) {
                          setRewards(rewardsResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل تحديث المكافأة")
                      }
                    }
                  })
                }
              }}
              onDelete={(row) => {
                const reward = row._original || rewards.find(r => r.id === row.id)
                if (reward) {
                  setDeletingItem({
                    type: 'مكافأة',
                    data: reward,
                    onConfirm: async () => {
                      const response = await rewardApi.delete(reward.id)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم حذف المكافأة بنجاح", "success")
                        }
                        const rewardsResponse = await rewardApi.getAll()
                        if (rewardsResponse.success && rewardsResponse.data) {
                          setRewards(rewardsResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل حذف المكافأة")
                      }
                    }
                  })
                }
              }}
            />
          )}
        </>
      )
    }

    // Rewards History
    if (panelId === "employees-regulations-settings-hr-rewards-history") {
      const isAdmin = hasPermission("employees.create")
      const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
      const currentEmployee = employees.find(emp => emp.email === user.email)
      const currentEmployeeId = currentEmployee?.id
      
      // Allow access if admin or if employee viewing their own records
      if (!isAdmin && !currentEmployeeId) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'paid': return 'success'
          default: return 'default'
        }
      }

      const getStatusLabel = (status: string, statusLabel?: string) => {
        if (statusLabel) return statusLabel
        switch (status) {
          case 'approved': return 'مقبول'
          case 'paid': return 'مدفوع'
          case 'pending': return 'قيد الانتظار'
          default: return 'قيد الانتظار'
        }
      }

      const rewardsTableData = rewards.map((reward) => ({
        id: reward.id,
        employee: reward.employee_name,
        rewardType: reward.reward_type,
        amount: reward.amount ? `${reward.amount} جنيه مصري` : '-',
        date: reward.date,
        status: { type: "badge", text: getStatusLabel(reward.status, reward.status_label), variant: getStatusVariant(reward.status) },
        _original: reward,
      }))

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">سجل المكافأت</h2>
              <p className="text-slate-600 mt-1">عرض جميع المكافأت المسجلة</p>
            </div>
            <Button variant="outline" className="gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              تصدير
            </Button>
          </div>
          {isLoadingRewards ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="hr-rewards-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الموظف", accessor: "employee" },
                { header: "نوع المكافأة", accessor: "rewardType" },
                { header: "المبلغ", accessor: "amount" },
                { header: "التاريخ", accessor: "date" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={rewardsTableData}
            />
          )}
        </div>
      )
    }

    if (panelId === "employees-regulations-settings-hr-sanctions") {
      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'applied': return 'warning'
          default: return 'default'
        }
      }

      const sanctionsTableData = sanctions.map((sanction) => ({
        id: sanction.id,
        employee: sanction.employee_name,
        sanctionType: sanction.sanction_type,
        reason: sanction.reason,
        date: sanction.date,
        status: { type: "badge", text: sanction.status_label, variant: getStatusVariant(sanction.status) },
        _original: sanction,
      }))

      return (
        <div className="space-y-6">
          {/* Add Sanction Form */}
          <AdvancedFormSection
            title="تسجيل جزاء جديد"
            description="قم بتسجيل جزاء جديد لموظف"
            fields={[
              {
                name: "employee_id",
                label: "الموظف",
                type: "select",
                required: true,
                options: employees.length > 0 ? employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })) : [{ value: "", label: "لا يوجد موظفين" }],
              },
              {
                name: "type",
                label: "نوع الجزاء",
                type: "select",
                required: true,
                options: [
                  { value: "behavior", label: "جزاء سلوك" },
                  { value: "attendance", label: "جزاء حضور" },
                  { value: "performance", label: "جزاء أداء" },
                ],
              },
              {
                name: "sanction_type",
                label: "نوع الجزاء التفصيلي",
                type: "text",
                placeholder: "أدخل نوع الجزاء",
                required: true,
              },
              {
                name: "amount",
                label: "المبلغ (اختياري)",
                type: "number",
                placeholder: "أدخل المبلغ",
              },
              {
                name: "reason",
                label: "السبب",
                type: "textarea",
                placeholder: "أدخل سبب الجزاء",
                required: true,
              },
              {
                name: "date",
                label: "التاريخ",
                type: "date",
                required: true,
              },
            ]}
            onSubmit={async (data) => {
              try {
                setIsLoadingSanctions(true)
                const response = await sanctionApi.create({
                  employee_id: parseInt(data.employee_id),
                  type: data.type,
                  sanction_type: data.sanction_type,
                  amount: data.amount ? parseFloat(data.amount) : undefined,
                  reason: data.reason,
                  date: data.date,
                  status: 'pending',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تسجيل الجزاء بنجاح", "success")
                  }
                  // Reload sanctions list
                  const sanctionsResponse = await sanctionApi.getAll()
                  if (sanctionsResponse.success && sanctionsResponse.data) {
                    setSanctions(sanctionsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تسجيل الجزاء", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
                }
              } finally {
                setIsLoadingSanctions(false)
              }
            }}
            submitLabel="تسجيل جزاء"
          />
          
          {/* Sanctions Table */}
          {isLoadingSanctions ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
        <AdvancedDataTable
          title="قائمة الجزاءات"
          tableId="hr-sanctions-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الجزاء", accessor: "sanctionType" },
            { header: "السبب", accessor: "reason" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
              data={sanctionsTableData}
              onEdit={(row) => {
                const sanction = row._original || sanctions.find(s => s.id === row.id)
                if (sanction) {
                  setEditingItem({
                    type: 'جزاء',
                    data: { id: sanction.id, employee: sanction.employee_name, sanctionType: sanction.sanction_type, reason: sanction.reason, date: sanction.date },
                    fields: [
                      { key: 'employee', label: 'الموظف', type: 'text', required: true },
                      { key: 'sanctionType', label: 'نوع الجزاء', type: 'text', required: true },
                      { key: 'reason', label: 'السبب', type: 'textarea', required: true },
                      { key: 'date', label: 'التاريخ', type: 'date', required: true },
                    ],
                    onSave: async (data) => {
                      const response = await sanctionApi.update(sanction.id, data)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم تحديث الجزاء بنجاح", "success")
                        }
                        const sanctionsResponse = await sanctionApi.getAll()
                        if (sanctionsResponse.success && sanctionsResponse.data) {
                          setSanctions(sanctionsResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل تحديث الجزاء")
                      }
                    }
                  })
                }
              }}
              onDelete={(row) => {
                const sanction = row._original || sanctions.find(s => s.id === row.id)
                if (sanction) {
                  setDeletingItem({
                    type: 'جزاء',
                    data: sanction,
                    onConfirm: async () => {
                      const response = await sanctionApi.delete(sanction.id)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم حذف الجزاء بنجاح", "success")
                        }
                        const sanctionsResponse = await sanctionApi.getAll()
                        if (sanctionsResponse.success && sanctionsResponse.data) {
                          setSanctions(sanctionsResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل حذف الجزاء")
                      }
                    }
                  })
                }
              }}
            />
          )}
        </div>
      )
    }

    if (panelId === "employees-regulations-settings-hr-waste") {
      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'recorded': return 'warning'
          default: return 'default'
        }
      }

      const wasteTableData = wasteRecords.map((record) => ({
        id: record.id,
        employee: record.employee_name,
        wasteType: record.waste_type,
        value: record.amount ? `${record.amount} جنيه مصري` : '-',
        date: record.date,
        status: { type: "badge", text: record.status_label, variant: getStatusVariant(record.status) },
        _original: record,
      }))

      return (
        <div className="space-y-6">
          {/* Add Waste Record Form */}
          <AdvancedFormSection
            title="تسجيل هدر جديد"
            description="قم بتسجيل هدر جديد لموظف"
            fields={[
              {
                name: "employee_id",
                label: "الموظف",
                type: "select",
                required: true,
                options: employees.length > 0 ? employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })) : [{ value: "", label: "لا يوجد موظفين" }],
              },
              {
                name: "waste_type",
                label: "نوع الهدر",
                type: "text",
                placeholder: "أدخل نوع الهدر",
                required: true,
              },
              {
                name: "description",
                label: "الوصف",
                type: "textarea",
                placeholder: "أدخل وصف الهدر",
                required: true,
              },
              {
                name: "amount",
                label: "القيمة (اختياري)",
                type: "number",
                placeholder: "أدخل القيمة",
              },
              {
                name: "date",
                label: "التاريخ",
                type: "date",
                required: true,
              },
            ]}
            onSubmit={async (data) => {
              try {
                setIsLoadingWasteRecords(true)
                const response = await wasteRecordApi.create({
                  employee_id: parseInt(data.employee_id),
                  waste_type: data.waste_type,
                  description: data.description,
                  amount: data.amount ? parseFloat(data.amount) : undefined,
                  date: data.date,
                  status: 'pending',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تسجيل الهدر بنجاح", "success")
                  }
                  // Reload waste records list
                  const wasteResponse = await wasteRecordApi.getAll()
                  if (wasteResponse.success && wasteResponse.data) {
                    setWasteRecords(wasteResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تسجيل الهدر", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
                }
              } finally {
                setIsLoadingWasteRecords(false)
              }
            }}
            submitLabel="تسجيل هدر"
          />
          
          {/* Waste Records Table */}
          {isLoadingWasteRecords ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
        <AdvancedDataTable
          title="قائمة الهدر"
          tableId="hr-waste-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "الموظف", accessor: "employee" },
            { header: "نوع الهدر", accessor: "wasteType" },
            { header: "القيمة", accessor: "value" },
            { header: "التاريخ", accessor: "date" },
            { header: "الحالة", accessor: "status" },
          ]}
              data={wasteTableData}
              onEdit={(row) => {
                const record = row._original || wasteRecords.find(w => w.id === row.id)
                if (record) {
                  setEditingItem({
                    type: 'هدر',
                    data: { id: record.id, employee: record.employee_name, wasteType: record.waste_type, amount: record.amount, date: record.date },
                    fields: [
                      { key: 'employee', label: 'الموظف', type: 'text', required: true },
                      { key: 'wasteType', label: 'نوع الهدر', type: 'text', required: true },
                      { key: 'amount', label: 'القيمة', type: 'number', required: true },
                      { key: 'date', label: 'التاريخ', type: 'date', required: true },
                    ],
                    onSave: async (data) => {
                      const response = await wasteRecordApi.update(record.id, data)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم تحديث الهدر بنجاح", "success")
                        }
                        const wasteResponse = await wasteRecordApi.getAll()
                        if (wasteResponse.success && wasteResponse.data) {
                          setWasteRecords(wasteResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل تحديث الهدر")
                      }
                    }
                  })
                }
              }}
              onDelete={(row) => {
                const record = row._original || wasteRecords.find(w => w.id === row.id)
                if (record) {
                  setDeletingItem({
                    type: 'هدر',
                    data: record,
                    onConfirm: async () => {
                      const response = await wasteRecordApi.delete(record.id)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم حذف الهدر بنجاح", "success")
                        }
                        const wasteResponse = await wasteRecordApi.getAll()
                        if (wasteResponse.success && wasteResponse.data) {
                          setWasteRecords(wasteResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل حذف الهدر")
                      }
                    }
                  })
                }
              }}
            />
          )}
        </div>
      )
    }

    // Waste History
    if (panelId === "employees-regulations-settings-hr-waste-history") {
      const isAdmin = hasPermission("employees.create")
      const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
      const currentEmployee = employees.find(emp => emp.email === user.email)
      const currentEmployeeId = currentEmployee?.id
      
      // Allow access if admin or if employee viewing their own records
      if (!isAdmin && !currentEmployeeId) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'recorded': return 'warning'
          default: return 'default'
        }
      }

      const getStatusLabel = (status: string, statusLabel?: string) => {
        if (statusLabel) return statusLabel
        switch (status) {
          case 'approved': return 'مقبول'
          case 'recorded': return 'مسجل'
          case 'pending': return 'قيد الانتظار'
          default: return 'قيد الانتظار'
        }
      }

      const wasteTableData = wasteRecords.map((record) => ({
        id: record.id,
        employee: record.employee_name,
        wasteType: record.waste_type,
        description: record.description,
        amount: record.amount ? `${record.amount} جنيه مصري` : '-',
        date: record.date,
        status: { type: "badge", text: getStatusLabel(record.status, record.status_label), variant: getStatusVariant(record.status) },
        _original: record,
      }))

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">سجل الهدر</h2>
              <p className="text-slate-600 mt-1">عرض جميع سجلات الهدر المسجلة</p>
            </div>
            <Button variant="outline" className="gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              تصدير
            </Button>
          </div>
          {isLoadingWasteRecords ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="hr-waste-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الموظف", accessor: "employee" },
                { header: "نوع الهدر", accessor: "wasteType" },
                { header: "الوصف", accessor: "description" },
                { header: "المبلغ", accessor: "amount" },
                { header: "التاريخ", accessor: "date" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={wasteTableData}
            />
          )}
        </div>
      )
    }

    // Attendance General Regulation
    if (panelId === "employees-regulations-settings-hr-attendence-general-reg") {
      const existingRegulation = regulations.find(r => r.type === 'attendance_general')
      
      return (
        <>
        <AdvancedFormSection
          title="اللائحة الأساسية"
          description="قم بتحديث اللائحة الأساسية للحضور والانصراف"
          fields={[
            {
              name: "regulationTitle",
              label: "عنوان اللائحة",
              type: "text",
              placeholder: "أدخل عنوان اللائحة",
              required: true,
            },
            {
              name: "regulationContent",
              label: "محتوى اللائحة",
              type: "textarea",
              placeholder: "أدخل محتوى اللائحة",
              required: true,
            },
          ]}
          onSubmit={async (data) => {
            try {
              if (existingRegulation) {
                const response = await regulationApi.update(existingRegulation.id, {
                  type: 'attendance_general',
                  title: data.regulationTitle,
                  content: data.regulationContent,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث اللائحة بنجاح", "success")
                  }
                  const regResponse = await regulationApi.getAll({ type: 'attendance_general' })
                  if (regResponse.success && regResponse.data) {
                    setRegulations(regResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تحديث اللائحة", "error")
                  }
                }
              } else {
                const response = await regulationApi.create({
                  type: 'attendance_general',
                  title: data.regulationTitle,
                  content: data.regulationContent,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة اللائحة بنجاح", "success")
                  }
                  const regResponse = await regulationApi.getAll({ type: 'attendance_general' })
                  if (regResponse.success && regResponse.data) {
                    setRegulations(regResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إضافة اللائحة", "error")
                  }
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء حفظ اللائحة", "error")
              }
            }
          }}
          submitLabel="حفظ التغييرات"
        />
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل اللوائح</h3>
          {isLoadingRegulations ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="attendance-general-regulations-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "النوع", accessor: "type" },
                { header: "العنوان", accessor: "title" },
                { header: "المحتوى", accessor: "content" },
                { header: "الحالة", accessor: "status" },
                { header: "تاريخ الإنشاء", accessor: "created_at" },
              ]}
              data={regulations.filter(r => r.type === 'attendance_general').map((reg) => ({
                id: reg.id,
                type: "اللائحة الأساسية",
                title: reg.title,
                content: reg.content.length > 50 ? reg.content.substring(0, 50) + '...' : reg.content,
                status: { type: "badge", text: reg.is_active ? "نشط" : "غير نشط", variant: reg.is_active ? "success" : "default" },
                created_at: new Date(reg.created_at).toLocaleDateString('ar-SA'),
                _original: reg,
              }))}
              onEdit={(row) => {
                const reg = row._original || regulations.find(r => r.id === row.id)
                if (reg) {
                  setEditingItem({
                    type: 'لائحة',
                    data: { id: reg.id, title: reg.title, content: reg.content },
                    fields: [
                      { key: 'title', label: 'العنوان', type: 'text', required: true },
                      { key: 'content', label: 'المحتوى', type: 'textarea', required: true },
                    ],
                    onSave: async (data) => {
                      const response = await regulationApi.update(reg.id, { ...data, type: 'attendance_general' })
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم تحديث اللائحة بنجاح", "success")
                        }
                        const regResponse = await regulationApi.getAll({ type: 'attendance_general' })
                        if (regResponse.success && regResponse.data) {
                          setRegulations(regResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل تحديث اللائحة")
                      }
                    }
                  })
                }
              }}
              onDelete={(row) => {
                const reg = row._original || regulations.find(r => r.id === row.id)
                if (reg) {
                  setDeletingItem({
                    type: 'لائحة',
                    data: reg,
                    onConfirm: async () => {
                      const response = await regulationApi.delete(reg.id)
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم حذف اللائحة بنجاح", "success")
                        }
                        const regResponse = await regulationApi.getAll({ type: 'attendance_general' })
                        if (regResponse.success && regResponse.data) {
                          setRegulations(regResponse.data)
                        }
                      } else {
                        throw new Error(response.message || "فشل حذف اللائحة")
                      }
                    }
                  })
                }
              }}
            />
          )}
        </div>
        </>
      )
    }

    // Attendance Rewards and Penalties Regulation
    if (panelId === "employees-regulations-settings-hr-attendence-rewards-penalty-reg") {
      const existingRegulation = regulations.find(r => r.type === 'attendance_rewards_penalties')
      
      return (
        <>
        <AdvancedFormSection
          title="مكافأت وجزاءات الحضور والانصراف"
          description="قم بتحديث مكافأت وجزاءات الحضور والانصراف"
          fields={[
            {
              name: "regulationTitle",
              label: "عنوان اللائحة",
              type: "text",
              placeholder: "أدخل عنوان اللائحة",
              required: true,
            },
            {
              name: "regulationContent",
              label: "محتوى اللائحة",
              type: "textarea",
              placeholder: "أدخل محتوى اللائحة",
              required: true,
            },
          ]}
          onSubmit={async (data) => {
            try {
              if (existingRegulation) {
                const response = await regulationApi.update(existingRegulation.id, {
                  type: 'attendance_rewards_penalties',
                  title: data.regulationTitle,
                  content: data.regulationContent,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث اللائحة بنجاح", "success")
                  }
                  const regResponse = await regulationApi.getAll({ type: 'attendance_rewards_penalties' })
                  if (regResponse.success && regResponse.data) {
                    setRegulations(regResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تحديث اللائحة", "error")
                  }
                }
              } else {
                const response = await regulationApi.create({
                  type: 'attendance_rewards_penalties',
                  title: data.regulationTitle,
                  content: data.regulationContent,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة اللائحة بنجاح", "success")
                  }
                  const regResponse = await regulationApi.getAll({ type: 'attendance_rewards_penalties' })
                  if (regResponse.success && regResponse.data) {
                    setRegulations(regResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إضافة اللائحة", "error")
                  }
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء حفظ اللائحة", "error")
              }
            }
          }}
          submitLabel="حفظ التغييرات"
        />
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل اللوائح</h3>
          {isLoadingRegulations ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="attendance-rewards-penalties-regulations-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "النوع", accessor: "type" },
                { header: "العنوان", accessor: "title" },
                { header: "المحتوى", accessor: "content" },
                { header: "الحالة", accessor: "status" },
                { header: "تاريخ الإنشاء", accessor: "created_at" },
              ]}
              data={regulations.filter(r => r.type === 'attendance_rewards_penalties').map((reg) => ({
                id: reg.id,
                type: "مكافأت وجزاءات الحضور",
                title: reg.title,
                content: reg.content.length > 50 ? reg.content.substring(0, 50) + '...' : reg.content,
                status: { type: "badge", text: reg.is_active ? "نشط" : "غير نشط", variant: reg.is_active ? "success" : "default" },
                created_at: new Date(reg.created_at).toLocaleDateString('ar-SA'),
              }))}
            />
          )}
        </div>
        </>
      )
    }

    // Attendance Rewards (for attendance)
    if (panelId === "employees-regulations-settings-hr-attendence-rewards") {
      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'paid': return 'success'
          default: return 'default'
        }
      }

      const attendanceRewards = rewards.filter(r => r.type === 'attendance_reward')
      const rewardsTableData = attendanceRewards.map((reward) => ({
        id: reward.id,
        employee: reward.employee_name,
        rewardType: reward.reward_type,
        amount: reward.amount ? `${reward.amount} جنيه مصري` : '-',
        date: reward.date,
        status: { type: "badge", text: reward.status_label, variant: getStatusVariant(reward.status) },
      }))

      return (
        <>
          <AdvancedFormSection
            title="إضافة مكافأة حضور"
            description="قم بإضافة مكافأة حضور جديدة"
            fields={[
              {
                name: "employee",
                label: "الموظف",
                type: "select",
                required: true,
                options: employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })),
              },
              {
                name: "rewardType",
                label: "نوع المكافأة",
                type: "text",
                placeholder: "مثال: مكافأة حضور",
                required: true,
              },
              {
                name: "amount",
                label: "المبلغ",
                type: "number",
                placeholder: "أدخل المبلغ",
              },
              {
                name: "reason",
                label: "السبب",
                type: "textarea",
                placeholder: "أدخل سبب المكافأة",
                required: true,
              },
              {
                name: "date",
                label: "التاريخ",
                type: "date",
                required: true,
              },
            ]}
            onSubmit={async (data) => {
              try {
                const response = await rewardApi.create({
                  employee_id: parseInt(data.employee),
                  type: 'attendance_reward',
                  reward_type: data.rewardType,
                  amount: data.amount ? parseFloat(data.amount) : undefined,
                  reason: data.reason,
                  date: data.date,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة المكافأة بنجاح", "success")
                  }
                  const rewardsResponse = await rewardApi.getAll({ type: 'attendance_reward' })
                  if (rewardsResponse.success && rewardsResponse.data) {
                    setRewards(rewardsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إضافة المكافأة", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء إضافة المكافأة", "error")
                }
              }
            }}
            submitLabel="إضافة مكافأة"
          />
          <AdvancedDataTable
            title="مكافأت الحضور والانصراف"
            tableId="hr-attendence-rewards-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "الموظف", accessor: "employee" },
              { header: "نوع المكافأة", accessor: "rewardType" },
              { header: "المبلغ", accessor: "amount" },
              { header: "التاريخ", accessor: "date" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={rewardsTableData}
          />
        </>
      )
    }

    // Attendance Rewards History
    if (panelId === "employees-regulations-settings-hr-attendence-rewards-history") {
      const isAdmin = hasPermission("employees.create")
      const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
      const currentEmployee = employees.find(emp => emp.email === user.email)
      const currentEmployeeId = currentEmployee?.id
      
      // Allow access if admin or if employee viewing their own records
      if (!isAdmin && !currentEmployeeId) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'paid': return 'success'
          default: return 'default'
        }
      }

      const getStatusLabel = (status: string, statusLabel?: string) => {
        if (statusLabel) return statusLabel
        switch (status) {
          case 'approved': return 'مقبول'
          case 'paid': return 'مدفوع'
          case 'pending': return 'قيد الانتظار'
          default: return 'قيد الانتظار'
        }
      }

      const rewardsTableData = rewards.filter(r => r.type === 'attendance').map((reward) => ({
        id: reward.id,
        employee: reward.employee_name,
        rewardType: reward.reward_type,
        amount: reward.amount ? `${reward.amount} جنيه مصري` : '-',
        date: reward.date,
        status: { type: "badge", text: getStatusLabel(reward.status, reward.status_label), variant: getStatusVariant(reward.status) },
        _original: reward,
      }))

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">سجل مكافأت الحضور والانصراف</h2>
              <p className="text-slate-600 mt-1">عرض جميع مكافأت الحضور والانصراف المسجلة</p>
            </div>
            <Button variant="outline" className="gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              تصدير
            </Button>
          </div>
          {isLoadingRewards ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="hr-attendence-rewards-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الموظف", accessor: "employee" },
                { header: "نوع المكافأة", accessor: "rewardType" },
                { header: "المبلغ", accessor: "amount" },
                { header: "التاريخ", accessor: "date" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={rewardsTableData}
            />
          )}
        </div>
      )
    }

    // Attendance Sanctions (for attendance)
    if (panelId === "employees-regulations-settings-hr-attendence-sanctions") {
      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'applied': return 'warning'
          default: return 'default'
        }
      }

      const attendanceSanctions = sanctions.filter(s => s.type === 'attendance_sanction')
      const sanctionsTableData = attendanceSanctions.map((sanction) => ({
        id: sanction.id,
        employee: sanction.employee_name,
        sanctionType: sanction.sanction_type,
        reason: sanction.reason,
        date: sanction.date,
        status: { type: "badge", text: sanction.status_label, variant: getStatusVariant(sanction.status) },
      }))

      return (
        <>
          <AdvancedFormSection
            title="إضافة جزاء حضور"
            description="قم بإضافة جزاء حضور جديد"
            fields={[
              {
                name: "employee",
                label: "الموظف",
                type: "select",
                required: true,
                options: employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })),
              },
              {
                name: "sanctionType",
                label: "نوع الجزاء",
                type: "text",
                placeholder: "مثال: إنذار",
                required: true,
              },
              {
                name: "amount",
                label: "المبلغ (إن وجد)",
                type: "number",
                placeholder: "أدخل المبلغ",
              },
              {
                name: "reason",
                label: "السبب",
                type: "textarea",
                placeholder: "أدخل سبب الجزاء",
                required: true,
              },
              {
                name: "date",
                label: "التاريخ",
                type: "date",
                required: true,
              },
            ]}
            onSubmit={async (data) => {
              try {
                const response = await sanctionApi.create({
                  employee_id: parseInt(data.employee),
                  type: 'attendance_sanction',
                  sanction_type: data.sanctionType,
                  amount: data.amount ? parseFloat(data.amount) : undefined,
                  reason: data.reason,
                  date: data.date,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة الجزاء بنجاح", "success")
                  }
                  const sanctionsResponse = await sanctionApi.getAll({ type: 'attendance_sanction' })
                  if (sanctionsResponse.success && sanctionsResponse.data) {
                    setSanctions(sanctionsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إضافة الجزاء", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء إضافة الجزاء", "error")
                }
              }
            }}
            submitLabel="إضافة جزاء"
          />
          <AdvancedDataTable
            title="جزاءات الحضور والانصراف"
            tableId="hr-attendence-sanctions-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "الموظف", accessor: "employee" },
              { header: "نوع الجزاء", accessor: "sanctionType" },
              { header: "السبب", accessor: "reason" },
              { header: "التاريخ", accessor: "date" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={sanctionsTableData}
          />
        </>
      )
    }

    // Attendance Sanctions History
    if (panelId === "employees-regulations-settings-hr-attendence-sanctions-history") {
      const isAdmin = hasPermission("employees.create")
      const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
      const currentEmployee = employees.find(emp => emp.email === user.email)
      const currentEmployeeId = currentEmployee?.id
      
      // Allow access if admin or if employee viewing their own records
      if (!isAdmin && !currentEmployeeId) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية للوصول إلى هذا القسم</p>
            </div>
          </div>
        )
      }

      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'pending': return 'warning'
          case 'approved': return 'success'
          case 'applied': return 'warning'
          default: return 'default'
        }
      }

      const getStatusLabel = (status: string, statusLabel?: string) => {
        if (statusLabel) return statusLabel
        switch (status) {
          case 'approved': return 'مقبول'
          case 'applied': return 'مطبق'
          case 'pending': return 'قيد الانتظار'
          default: return 'قيد الانتظار'
        }
      }

      const sanctionsTableData = sanctions.filter(s => s.type === 'attendance').map((sanction) => ({
        id: sanction.id,
        employee: sanction.employee_name,
        sanctionType: sanction.sanction_type,
        reason: sanction.reason,
        date: sanction.date,
        status: { type: "badge", text: getStatusLabel(sanction.status, sanction.status_label), variant: getStatusVariant(sanction.status) },
        _original: sanction,
      }))

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">سجل جزاءات الحضور والانصراف</h2>
              <p className="text-slate-600 mt-1">عرض جميع جزاءات الحضور والانصراف المسجلة</p>
            </div>
            <Button variant="outline" className="gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              تصدير
            </Button>
          </div>
          {isLoadingSanctions ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="hr-attendence-sanctions-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الموظف", accessor: "employee" },
                { header: "نوع الجزاء", accessor: "sanctionType" },
                { header: "السبب", accessor: "reason" },
                { header: "التاريخ", accessor: "date" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={sanctionsTableData}
            />
          )}
        </div>
      )
    }

    // Attendance Shifts Settings
    if (panelId === "employees-regulations-settings-setting-attendance-shifts") {
      return (
        <AdvancedFormSection
          title="إعدادات شيفتات الحضور"
          description="قم بإضافة أو تحديث إعدادات شيفتات الحضور"
          fields={[
            {
              name: "name",
              label: "اسم الشيفت",
              type: "text",
              placeholder: "مثال: شيفت الصباح",
              required: true,
            },
            {
              name: "startTime",
              label: "وقت البداية",
              type: "time",
              required: true,
            },
            {
              name: "endTime",
              label: "وقت النهاية",
              type: "time",
              required: true,
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف الشيفت",
            },
          ]}
          onSubmit={async (data) => {
            try {
              const response = await attendanceSettingApi.create({
                setting_type: 'shift',
                name: data.name,
                description: data.description,
                settings: {
                  start_time: data.startTime,
                  end_time: data.endTime,
                },
                is_active: true,
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إضافة الشيفت بنجاح", "success")
                }
                // Reload attendance settings
                const settingsResponse = await attendanceSettingApi.getAll({ setting_type: 'shift' })
                if (settingsResponse.success && settingsResponse.data) {
                  setAllAttendanceSettings(settingsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل إضافة الشيفت", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء إضافة الشيفت", "error")
              }
            }
          }}
          submitLabel="حفظ الشيفت"
        />
      )
    }

    // Attendance Departure Settings
    if (panelId === "employees-regulations-settings-setting-attendance-departure") {
      return (
        <>
        <AdvancedFormSection
          title="إعدادات الحضور والانصراف"
          description="قم بتحديث إعدادات الحضور والانصراف"
          fields={[
            {
              name: "name",
              label: "اسم الإعداد",
              type: "text",
              placeholder: "مثال: إعدادات الحضور الأساسية",
              required: true,
            },
            {
              name: "workStartTime",
              label: "وقت بداية العمل",
              type: "time",
              required: true,
            },
            {
              name: "workEndTime",
              label: "وقت نهاية العمل",
              type: "time",
              required: true,
            },
            {
              name: "lateThreshold",
              label: "حد التأخير (بالدقائق)",
              type: "number",
              placeholder: "مثال: 15",
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف الإعدادات",
            },
          ]}
          onSubmit={async (data) => {
            try {
              const response = await attendanceSettingApi.create({
                setting_type: 'departure',
                name: data.name,
                description: data.description,
                settings: {
                  work_start_time: data.workStartTime,
                  work_end_time: data.workEndTime,
                  late_threshold: data.lateThreshold ? parseInt(data.lateThreshold) : undefined,
                },
                is_active: true,
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حفظ الإعدادات بنجاح", "success")
                }
                // Reload attendance settings
                const settingsResponse = await attendanceSettingApi.getAll({ setting_type: 'departure' })
                if (settingsResponse.success && settingsResponse.data) {
                  setAllAttendanceSettings(settingsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل حفظ الإعدادات", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء حفظ الإعدادات", "error")
              }
            }
          }}
          submitLabel="حفظ الإعدادات"
        />
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل الإعدادات</h3>
          {isLoadingAllAttendanceSettings ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="attendance-departure-settings-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "اسم الإعداد", accessor: "name" },
                { header: "وقت بداية العمل", accessor: "workStartTime" },
                { header: "وقت نهاية العمل", accessor: "workEndTime" },
                { header: "حد التأخير", accessor: "lateThreshold" },
                { header: "الحالة", accessor: "status" },
                { header: "تاريخ الإنشاء", accessor: "created_at" },
              ]}
              data={allAttendanceSettings.filter(s => s.setting_type === 'departure').map((setting) => ({
                id: setting.id,
                name: setting.name,
                workStartTime: setting.settings?.work_start_time || '-',
                workEndTime: setting.settings?.work_end_time || '-',
                lateThreshold: setting.settings?.late_threshold ? `${setting.settings.late_threshold} دقيقة` : '-',
                status: { type: "badge", text: setting.is_active ? "نشط" : "غير نشط", variant: setting.is_active ? "success" : "default" },
                created_at: new Date(setting.created_at).toLocaleDateString('ar-SA'),
              }))}
            />
          )}
        </div>
        </>
      )
    }

    // Official Vacation Types
    if (panelId === "employees-regulations-settings-setting-official-vacation-types") {
      return (
        <>
        <AdvancedFormSection
          title="اسماء ايام الأجازات"
          description="قم بإضافة أو تحديث أسماء أيام الأجازات"
          fields={[
            {
              name: "name",
              label: "اسم يوم الإجازة",
              type: "text",
              placeholder: "مثال: الجمعة",
              required: true,
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف يوم الإجازة",
            },
          ]}
          onSubmit={async (data) => {
            try {
              const response = await attendanceSettingApi.create({
                setting_type: 'official_vacation_type',
                name: data.name,
                description: data.description,
                is_active: true,
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إضافة يوم الإجازة بنجاح", "success")
                }
                // Reload attendance settings
                const settingsResponse = await attendanceSettingApi.getAll({ setting_type: 'official_vacation_type' })
                if (settingsResponse.success && settingsResponse.data) {
                  setAllAttendanceSettings(settingsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل إضافة يوم الإجازة", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء إضافة يوم الإجازة", "error")
              }
            }
          }}
          submitLabel="حفظ يوم الإجازة"
        />
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل أيام الأجازات</h3>
          {isLoadingAllAttendanceSettings ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="official-vacation-types-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "اسم يوم الإجازة", accessor: "name" },
                { header: "الوصف", accessor: "description" },
                { header: "الحالة", accessor: "status" },
                { header: "تاريخ الإنشاء", accessor: "created_at" },
              ]}
              data={allAttendanceSettings.filter(s => s.setting_type === 'official_vacation_type').map((setting) => ({
                id: setting.id,
                name: setting.name,
                description: setting.description || '-',
                status: { type: "badge", text: setting.is_active ? "نشط" : "غير نشط", variant: setting.is_active ? "success" : "default" },
                created_at: new Date(setting.created_at).toLocaleDateString('ar-SA'),
              }))}
            />
          )}
        </div>
        </>
      )
    }

    // Official Vacations
    if (panelId === "employees-regulations-settings-setting-official-vacations") {
      return (
        <>
        <AdvancedFormSection
          title="الأجازات الرسمية السنوية"
          description="قم بإضافة أو تحديث الأجازات الرسمية السنوية"
          fields={[
            {
              name: "name",
              label: "اسم الإجازة",
              type: "text",
              placeholder: "مثال: عيد الفطر",
              required: true,
            },
            {
              name: "startDate",
              label: "تاريخ البداية",
              type: "date",
              required: true,
            },
            {
              name: "endDate",
              label: "تاريخ النهاية",
              type: "date",
              required: true,
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف الإجازة",
            },
          ]}
          onSubmit={async (data) => {
            try {
              const response = await attendanceSettingApi.create({
                setting_type: 'official_vacation',
                name: data.name,
                description: data.description,
                start_date: data.startDate,
                end_date: data.endDate,
                is_active: true,
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إضافة الإجازة بنجاح", "success")
                }
                // Reload attendance settings
                const settingsResponse = await attendanceSettingApi.getAll({ setting_type: 'official_vacation' })
                if (settingsResponse.success && settingsResponse.data) {
                  setAllAttendanceSettings(settingsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل إضافة الإجازة", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ أثناء إضافة الإجازة", "error")
              }
            }
          }}
          submitLabel="حفظ الإجازة"
        />
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل الأجازات الرسمية</h3>
          {isLoadingAllAttendanceSettings ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title=""
              tableId="official-vacations-history-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "اسم الإجازة", accessor: "name" },
                { header: "تاريخ البداية", accessor: "startDate" },
                { header: "تاريخ النهاية", accessor: "endDate" },
                { header: "الوصف", accessor: "description" },
                { header: "الحالة", accessor: "status" },
                { header: "تاريخ الإنشاء", accessor: "created_at" },
              ]}
              data={allAttendanceSettings.filter(s => s.setting_type === 'official_vacation').map((setting) => ({
                id: setting.id,
                name: setting.name,
                startDate: setting.start_date || '-',
                endDate: setting.end_date || '-',
                description: setting.description || '-',
                status: { type: "badge", text: setting.is_active ? "نشط" : "غير نشط", variant: setting.is_active ? "success" : "default" },
                created_at: new Date(setting.created_at).toLocaleDateString('ar-SA'),
              }))}
            />
          )}
        </div>
        </>
      )
    }

    // Regulations Approval Report
    if (panelId === "employees-regulations-settings-hr-confirm-regulations") {
      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="تقرير الموافقة علي اللوائح"
            description="قم بإنشاء تقرير الموافقة على اللوائح"
            fields={[
              {
                name: "reportTitle",
                label: "عنوان التقرير",
                type: "text",
                placeholder: "أدخل عنوان التقرير",
                required: true,
              },
              {
                name: "regulationType",
                label: "نوع اللائحة",
                type: "select",
                required: true,
                options: [
                  { value: "behavior_general", label: "السلوك العام" },
                  { value: "behavior_rewards_penalties", label: "مكافأت وجزاءات السلوك" },
                  { value: "attendance_general", label: "اللائحة الأساسية" },
                  { value: "attendance_rewards_penalties", label: "مكافأت وجزاءات الحضور" },
                ],
              },
              {
                name: "startDate",
                label: "تاريخ البداية",
                type: "date",
                required: true,
              },
              {
                name: "endDate",
                label: "تاريخ النهاية",
                type: "date",
                required: true,
              },
            ]}
            onSubmit={async (data) => {
              try {
                setIsLoadingEmployeeReports(true)
                const reportNumber = `EMP-REP-${Date.now()}`
                const response = await employeeReportApi.create({
                  reportNumber: reportNumber,
                  title: data.title,
                  description: data.description || undefined,
                  employeeId: data.employee ? parseInt(data.employee) : undefined,
                  reportType: data.reportType || 'general',
                  reportDate: data.endDate || new Date().toISOString().split('T')[0],
                  status: 'draft',
                })
                if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إنشاء التقرير بنجاح", "success")
                }
                  // Reload reports list
                  const reportsResponse = await employeeReportApi.getAll()
                  if (reportsResponse.success && reportsResponse.data) {
                    setEmployeeReports(reportsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إنشاء التقرير", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء إنشاء التقرير", "error")
                }
              } finally {
                setIsLoadingEmployeeReports(false)
              }
            }}
            submitLabel="إنشاء التقرير"
          />
          <AdvancedDataTable
            title="قائمة تقارير الموظفين"
            tableId="employee-reports-table"
            columns={[
              { header: "رقم التقرير", accessor: "report_number" },
              { header: "العنوان", accessor: "title" },
              { header: "الموظف", accessor: "employee" },
              { header: "نوع التقرير", accessor: "report_type" },
              { header: "تاريخ التقرير", accessor: "report_date" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={isLoadingEmployeeReports ? [] : employeeReports.map((report) => ({
              report_number: report.report_number,
              title: report.title,
              employee: report.employee?.name || '-',
              report_type: report.report_type,
              report_date: report.report_date,
              status: { 
                type: "badge", 
                text: report.status_label, 
                variant: report.status === 'approved' ? 'success' : report.status === 'rejected' ? 'danger' : 'warning' 
              },
              _original: report,
            }))}
            onEdit={hasPermission("employees.reports") ? (row) => {
              const report = row._original || row
              setEditingItem({
                type: 'تقرير موظف',
                data: report,
                fields: [
                  { key: 'title', label: 'العنوان', type: 'text', required: true },
                  { key: 'description', label: 'الوصف', type: 'textarea' },
                  { key: 'report_type', label: 'نوع التقرير', type: 'text' },
                  { key: 'report_date', label: 'تاريخ التقرير', type: 'date', required: true },
                  { key: 'status', label: 'الحالة', type: 'select', options: [
                    { value: 'draft', label: 'مسودة' },
                    { value: 'submitted', label: 'مقدم' },
                    { value: 'approved', label: 'موافق عليه' },
                    { value: 'rejected', label: 'مرفوض' },
                  ]},
                ],
                onSave: async (data) => {
                  const response = await employeeReportApi.update(report.id, {
                    title: data.title,
                    description: data.description,
                    reportType: data.report_type,
                    reportDate: data.report_date,
                    status: data.status,
                  })
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم تحديث التقرير بنجاح", "success")
                    }
                    const reportsResponse = await employeeReportApi.getAll()
                    if (reportsResponse.success && reportsResponse.data) {
                      setEmployeeReports(reportsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل تحديث التقرير")
                  }
                }
              })
            } : undefined}
            onDelete={hasPermission("employees.reports") ? (row) => {
              const report = row._original || row
              setDeletingItem({
                type: 'تقرير موظف',
                data: report,
                onConfirm: async () => {
                  const response = await employeeReportApi.delete(report.id)
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم حذف التقرير بنجاح", "success")
                    }
                    const reportsResponse = await employeeReportApi.getAll()
                    if (reportsResponse.success && reportsResponse.data) {
                      setEmployeeReports(reportsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل حذف التقرير")
                  }
                }
              })
            } : undefined}
          />
        </div>
      )
    }

    // Employees - Employee Reports (FIX 8: shared content tab — accessible to all employees)
    if (panelId === "employees-employee-reports") {
      // Non-admin employees see a read-only view
      if (!hasPermission("employees.reports") && !hasPermission("employees.create")) {
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">عرض التقارير للموظفين</h2>
              <p className="text-slate-600">التقارير والإحصائيات المتاحة للموظفين</p>
            </div>
            <div className="bg-white rounded-xl border-2 border-slate-200 p-8 text-center shadow-sm">
              <BarChart3 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">لا توجد تقارير متاحة حالياً</h3>
              <p className="text-slate-500">ستظهر هنا التقارير التي تشاركها الإدارة مع الموظفين</p>
            </div>
          </div>
        )
      }

      const periodLabel = employeeReportDuration === "7days" ? "آخر 7 أيام" : employeeReportDuration === "30days" ? "آخر 30 يوم" : "آخر 90 يوم"
      const handleExtractEmployeeActions = () => {
        const headers = ["الموظف", "نوع الإجراء", "التاريخ", "التفاصيل"]
        const rows = employeeActionsInPeriod.map((a) => [a.employeeName, a.actionTypeLabel, a.date.split("T")[0] || a.date, a.details])
        const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\r\n")
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
        const link = document.createElement("a")
        link.href = URL.createObjectURL(blob)
        link.download = `إجراءات_الموظفين_${periodLabel.replace(/\s/g, "_")}_${new Date().toISOString().split("T")[0]}.csv`
        link.click()
        URL.revokeObjectURL(link.href)
        if ((window as any).showToast) (window as any).showToast("تم استخراج الملف", "success")
      }

      return (
        <div className="space-y-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-200 bg-slate-50/50">
              <CardTitle className="text-xl font-bold text-slate-900">إنشاء تقرير للموظفين</CardTitle>
              <CardDescription className="text-slate-600">اختر الفترة لعرض جميع إجراءات الموظفين (مكافآت، جزاءات، طلبات)</CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="space-y-2">
                  <Label htmlFor="employee-report-duration" className="text-sm font-semibold text-slate-700">الفترة الزمنية</Label>
                  <select
                    id="employee-report-duration"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:ring-slate-900 min-w-[180px]"
                    value={employeeReportDuration}
                    onChange={(e) => setEmployeeReportDuration(e.target.value)}
                  >
                    <option value="7days">آخر 7 أيام</option>
                    <option value="30days">آخر 30 يوم</option>
                    <option value="90days">آخر 90 يوم</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="employee-report-employee" className="text-sm font-semibold text-slate-700">الموظف</Label>
                  <select
                    id="employee-report-employee"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:ring-slate-900 min-w-[200px]"
                    value={employeeReportEmployeeId}
                    onChange={(e) => setEmployeeReportEmployeeId(e.target.value)}
                  >
                    <option value="">جميع الموظفين</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id.toString()}>{emp.full_name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="border-slate-300"
                    onClick={handleExtractEmployeeActions}
                    disabled={employeeActionsInPeriod.length === 0}
                  >
                    <FileDown className="h-4 w-4 ml-2" />
                    استخراج
                  </Button>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-slate-200 overflow-hidden">
                {isLoadingEmployeeActions ? (
                  <SectionLoader variant="table" className="py-8" />
                ) : employeeActionsInPeriod.length === 0 ? (
                  <div className="flex items-center justify-center py-12 text-slate-500">لا توجد إجراءات في الفترة المحددة</div>
                ) : (
                  <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-100 sticky top-0">
                        <tr>
                          <th className="px-4 py-3 font-semibold text-slate-700">الموظف</th>
                          <th className="px-4 py-3 font-semibold text-slate-700">نوع الإجراء</th>
                          <th className="px-4 py-3 font-semibold text-slate-700">التاريخ</th>
                          <th className="px-4 py-3 font-semibold text-slate-700">التفاصيل</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {employeeActionsInPeriod.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2 text-slate-800">{row.employeeName}</td>
                            <td className="px-4 py-2 text-slate-800">{row.actionTypeLabel}</td>
                            <td className="px-4 py-2 text-slate-800">{row.date.split("T")[0] || row.date}</td>
                            <td className="px-4 py-2 text-slate-700 max-w-[200px] truncate" title={row.details}>{row.details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
          <AdvancedDataTable
            title="قائمة تقارير الموظفين"
            tableId="employee-reports-table"
            columns={[
              { header: "رقم التقرير", accessor: "report_number" },
              { header: "العنوان", accessor: "title" },
              { header: "الموظف", accessor: "employee" },
              { header: "نوع التقرير", accessor: "report_type" },
              { header: "تاريخ التقرير", accessor: "report_date" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={isLoadingEmployeeReports ? [] : employeeReports.map((report) => ({
              report_number: report.report_number,
              title: report.title,
              employee: report.employee?.name || '-',
              report_type: report.report_type,
              report_date: report.report_date,
              status: { 
                type: "badge", 
                text: report.status_label, 
                variant: report.status === 'approved' ? 'success' : report.status === 'rejected' ? 'danger' : 'warning' 
              },
              _original: report,
            }))}
            onEdit={hasPermission("employees.reports") ? (row) => {
              const report = row._original || row
              setEditingItem({
                type: 'تقرير موظف',
                data: report,
                fields: [
                  { key: 'title', label: 'العنوان', type: 'text', required: true },
                  { key: 'description', label: 'الوصف', type: 'textarea' },
                  { key: 'report_type', label: 'نوع التقرير', type: 'text' },
                  { key: 'report_date', label: 'تاريخ التقرير', type: 'date', required: true },
                  { key: 'status', label: 'الحالة', type: 'select', options: [
                    { value: 'draft', label: 'مسودة' },
                    { value: 'submitted', label: 'مقدم' },
                    { value: 'approved', label: 'موافق عليه' },
                    { value: 'rejected', label: 'مرفوض' },
                  ]},
                ],
                onSave: async (data) => {
                  const response = await employeeReportApi.update(report.id, {
                    title: data.title,
                    description: data.description,
                    reportType: data.report_type,
                    reportDate: data.report_date,
                    status: data.status,
                  })
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم تحديث التقرير بنجاح", "success")
                    }
                    const reportsResponse = await employeeReportApi.getAll()
                    if (reportsResponse.success && reportsResponse.data) {
                      setEmployeeReports(reportsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل تحديث التقرير")
                  }
                }
              })
            } : undefined}
            onDelete={hasPermission("employees.reports") ? (row) => {
              const report = row._original || row
              setDeletingItem({
                type: 'تقرير موظف',
                data: report,
                onConfirm: async () => {
                  const response = await employeeReportApi.delete(report.id)
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم حذف التقرير بنجاح", "success")
                    }
                    const reportsResponse = await employeeReportApi.getAll()
                    if (reportsResponse.success && reportsResponse.data) {
                      setEmployeeReports(reportsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل حذف التقرير")
                  }
                }
              })
            } : undefined}
          />
        </div>
      )
    }

    // Employees - Performance Charter (FIX 8: shared content tab — accessible to all employees)
    if (panelId === "employees-performance-charter") {
      // Non-admin employees see a read-only view
      if (!hasPermission("employees.performance") && !hasPermission("employees.create")) {
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">ميثاق الآداء المهني</h2>
              <p className="text-slate-600">معايير ومبادئ الأداء المهني في الشركة</p>
            </div>
            <div className="bg-white rounded-xl border-2 border-slate-200 p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                  <Award className="w-6 h-6 text-slate-600" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">ميثاق الآداء المهني</h3>
                  <p className="text-sm text-slate-500">وثيقة معتمدة من الإدارة</p>
                </div>
              </div>
              {regulations.filter(r => r.type === 'performance_charter' && r.is_active).length > 0 ? (
                regulations.filter(r => r.type === 'performance_charter' && r.is_active).map((reg) => (
                  <div key={reg.id} className="prose max-w-none text-slate-700 bg-slate-50 rounded-lg p-6">
                    <h4 className="text-lg font-bold text-slate-900 mb-3">{reg.title}</h4>
                    <div dangerouslySetInnerHTML={{ __html: reg.content || reg.description || '' }} />
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <p className="text-slate-500">لم يتم نشر ميثاق الآداء المهني بعد. يرجى مراجعة الإدارة.</p>
                </div>
              )}
            </div>
          </div>
        )
      }

      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="ميثاق الآداء المهني"
            description="قم بتحديث ميثاق الآداء المهني"
            fields={[
              {
                name: "charterTitle",
                label: "عنوان الميثاق",
                type: "text",
                placeholder: "أدخل عنوان الميثاق",
                required: true,
              },
              {
                name: "charterContent",
                label: "محتوى الميثاق",
                type: "textarea",
                placeholder: "أدخل محتوى الميثاق",
                required: true,
              },
            ]}
            onSubmit={(data) => console.log("Charter updated:", data)}
            submitLabel="حفظ الميثاق"
          />
          <AdvancedDataTable
            title="سجل الميثاق"
            tableId="performance-charter-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "العنوان", accessor: "title" },
              { header: "آخر تحديث", accessor: "lastUpdate" },
              { header: "المحدث بواسطة", accessor: "updatedBy" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={[
              {
                id: "CH-001",
                title: "ميثاق الآداء المهني 2024",
                lastUpdate: "2024-01-01",
                updatedBy: "أحمد محمد",
                status: { type: "badge", text: "نشط", variant: "success" },
              },
            ]}
          />
        </div>
      )
    }

    // Employees - Employee List (old, keep for backward compatibility)
    if (panelId === "employees-employee-list") {
      if (!hasPermission("employees.view")) {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-slate-500">ليس لديك صلاحية لعرض بيانات الموظفين</p>
            </div>
          </div>
        )
      }

      const employeeListData = employees.map(emp => ({
        id: emp.id,
        name: emp.full_name,
        email: emp.email,
        department: emp.department,
        position: emp.position,
        status: { type: "badge", text: "نشط", variant: "success" },
      }))

      return (
        <div className="space-y-6">
          {hasPermission("employees.create") && (
          <AddEmployeeForm
            onSubmit={async (data) => {
              console.log("Employee added:", data)
              // Reload employees list
              setIsLoadingEmployees(true)
              const response = await employeeApi.getAll()
              if (response.success && response.data) {
                setEmployees(response.data)
              }
              setIsLoadingEmployees(false)
            }}
          />
          )}
          {isLoadingEmployees ? (
            <div className="space-y-4">
              <div className="animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      {[...Array(6)].map((_, j) => (
                        <div key={j} className="h-12 bg-slate-200 rounded flex-1"></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <AdvancedDataTable
              title="قائمة الموظفين"
              tableId="employees-table"
              columns={[
                { header: "الرقم", accessor: "id" },
                { header: "الاسم", accessor: "name" },
                { header: "البريد الإلكتروني", accessor: "email" },
                { header: "القسم", accessor: "department" },
                { header: "المنصب", accessor: "position" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={employeeListData}
            />
          )}
        </div>
      )
    }

    // Employees - Departments - Form
    if (panelId === "employees-departments-department-form") {
      return (
        <AdvancedFormSection
          title="إنشاء قسم جديد"
          description="قم بإنشاء قسم جديد في المؤسسة"
          fields={[
            {
              name: "name",
              label: "اسم القسم",
              type: "text",
              placeholder: "أدخل اسم القسم",
              required: true,
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف القسم",
            },
              {
                name: "manager",
                label: "المدير",
                type: "select",
                required: true,
                options: employees.map((emp) => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                })),
              },
          ]}
          onSubmit={async (data) => {
            try {
              setIsLoadingDepartments(true)
              const response = await departmentApi.create({
                name: data.name,
                description: data.description || undefined,
                manager_id: data.manager ? parseInt(data.manager) : undefined,
                is_active: true,
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إنشاء القسم بنجاح", "success")
                }
                // Reload departments list
                const departmentsResponse = await departmentApi.getAll()
                if (departmentsResponse.success && departmentsResponse.data) {
                  setDepartments(departmentsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل إنشاء القسم", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
              }
            } finally {
              setIsLoadingDepartments(false)
            }
          }}
          submitLabel="إنشاء قسم"
        />
      )
    }

    // Employees - Departments - Table
    if (panelId === "employees-departments-department-table") {
      const departmentsData = departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
        manager: dept.manager?.name || '-',
        employeeCount: dept.employee_count || 0,
        status: { 
          type: "badge", 
          text: dept.status || (dept.is_active ? 'نشط' : 'غير نشط'), 
          variant: dept.is_active ? 'success' : 'danger' 
        },
        _original: dept,
      }))

      return (
        <AdvancedDataTable
          title="قائمة الأقسام"
          tableId="departments-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "اسم القسم", accessor: "name" },
            { header: "المدير", accessor: "manager" },
            { header: "عدد الموظفين", accessor: "employeeCount" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={isLoadingDepartments ? [] : departmentsData}
          onEdit={hasPermission("employees.edit") ? (row) => {
            const dept = row._original || row
            setEditingItem({
              type: 'قسم',
              data: dept,
              fields: [
                { key: 'name', label: 'اسم القسم', type: 'text', required: true },
                { key: 'description', label: 'الوصف', type: 'textarea' },
                { key: 'manager_id', label: 'المدير', type: 'select', options: employees.map(emp => ({
                  value: emp.id.toString(),
                  label: emp.full_name,
                }))},
                { key: 'is_active', label: 'نشط', type: 'select', options: [
                  { value: 'true', label: 'نعم' },
                  { value: 'false', label: 'لا' },
                ]},
              ],
              onSave: async (data) => {
                const response = await departmentApi.update(dept.id, {
                  name: data.name,
                  description: data.description,
                  manager_id: data.manager_id ? parseInt(data.manager_id) : undefined,
                  is_active: data.is_active === 'true',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث القسم بنجاح", "success")
                  }
                  const departmentsResponse = await departmentApi.getAll()
                  if (departmentsResponse.success && departmentsResponse.data) {
                    setDepartments(departmentsResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل تحديث القسم")
                }
              }
            })
          } : undefined}
          onDelete={hasPermission("employees.delete") ? (row) => {
            const dept = row._original || row
            setDeletingItem({
              type: 'قسم',
              data: dept,
              onConfirm: async () => {
                const response = await departmentApi.delete(dept.id)
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم حذف القسم بنجاح", "success")
                  }
                  const departmentsResponse = await departmentApi.getAll()
                  if (departmentsResponse.success && departmentsResponse.data) {
                    setDepartments(departmentsResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل حذف القسم")
                }
              }
            })
          } : undefined}
        />
      )
    }

    // Operations - Overview
    if (panelId === "operations-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على التشغيل</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن المهام والتقارير</p>
          </div>

          {/* Low stock danger cards */}
          <InventoryDangerCards
            onGoToInventory={() => {
              setActiveMainTab("operations")
              setActiveSubtab("inventory")
              setActiveNestedSubtab("sheet-conversion")
            }}
          />

          <OperationsStats />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <AdvancedDataTable
              title="آخر المهام المضافة"
              tableId="recent-tasks-table"
              columns={[
                { header: "عنوان المهمة", accessor: "title" },
                { header: "المسؤول", accessor: "responsible" },
                { header: "تاريخ الاستحقاق", accessor: "dueDate" },
                { header: "الأولوية", accessor: "priority" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={[
                {
                  title: "مراجعة التقارير الشهرية",
                  responsible: "أحمد محمد",
                  dueDate: "2024-01-20",
                  priority: { type: "badge", text: "متوسطة", variant: "warning" },
                  status: { type: "badge", text: "قيد التنفيذ", variant: "success" },
                },
                {
                  title: "تحديث قاعدة البيانات",
                  responsible: "فاطمة علي",
                  dueDate: "2024-01-18",
                  priority: { type: "badge", text: "عالية", variant: "danger" },
                  status: { type: "badge", text: "قيد المراجعة", variant: "warning" },
                },
                {
                  title: "إعداد العرض التقديمي",
                  responsible: "خالد حسن",
                  dueDate: "2024-01-25",
                  priority: { type: "badge", text: "منخفضة", variant: "success" },
                  status: { type: "badge", text: "مكتملة", variant: "success" },
                },
              ]}
            />
            <AdvancedDataTable
              title="آخر التقارير"
              tableId="recent-reports-table"
              columns={[
                { header: "اسم التقرير", accessor: "name" },
                { header: "النوع", accessor: "type" },
                { header: "أنشأ بواسطة", accessor: "createdBy" },
                { header: "التاريخ", accessor: "date" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={[
                {
                  name: "تقرير المبيعات الشهري",
                  type: "مبيعات",
                  createdBy: "أحمد محمد",
                  date: "2024-01-15",
                  status: { type: "badge", text: "مكتمل", variant: "success" },
                },
                {
                  name: "تقرير الأداء",
                  type: "أداء",
                  createdBy: "فاطمة علي",
                  date: "2024-01-14",
                  status: { type: "badge", text: "قيد المراجعة", variant: "warning" },
                },
              ]}
            />
          </div>
        </div>
      )
    }

    // Operations - المخزون - محتويات المخازن
    if (
      panelId === "operations-inventory-store-content-types" ||
      panelId === "operations-inventory-sheet-conversion" ||
      panelId === "operations-inventory-client-materials"
    ) {
      const clientInventory = panelId === "operations-inventory-client-materials"
      return (
        <MaterialInventory
          key={panelId}
          initialOwner={clientInventory ? "client" : "company"}
          onOpenMaterials={() => {
            setActiveMainTab("operations")
            setActiveSubtab("pre-production")
            setActiveNestedSubtab("product-materials")
          }}
          onOpenSizes={() => {
            setActiveMainTab("operations")
            setActiveSubtab("pre-production")
            setActiveNestedSubtab("materials-size")
          }}
        />
      )
    }

    // Operations - Tasks - Form
    if (panelId === "operations-tasks-task-form") {
      return (
        <AdvancedFormSection
          title="إنشاء مهمة جديدة"
          description="قم بإنشاء مهمة جديدة وتعيينها للموظفين"
          fields={[
            {
              name: "title",
              label: "عنوان المهمة",
              type: "text",
              placeholder: "أدخل عنوان المهمة",
              required: true,
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف المهمة",
            },
            {
              name: "responsible",
              label: "المسؤول",
              type: "select",
              required: true,
              options: employees.map((emp) => ({
                value: emp.id.toString(),
                label: emp.full_name,
              })),
            },
            {
              name: "dueDate",
              label: "تاريخ الاستحقاق",
              type: "date",
              required: true,
            },
            {
              name: "priority",
              label: "الأولوية",
              type: "select",
              required: true,
              options: [
                { value: "low", label: "منخفضة" },
                { value: "medium", label: "متوسطة" },
                { value: "high", label: "عالية" },
              ],
            },
          ]}
          onSubmit={async (data) => {
            try {
              setIsLoadingOperations(true)
              const response = await operationApi.create({
                title: data.title,
                description: data.description || undefined,
                responsible: data.responsible ? parseInt(data.responsible) : undefined,
                dueDate: data.dueDate || undefined,
                priority: data.priority as "منخفضة" | "متوسطة" | "عالية",
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إنشاء المهمة بنجاح", "success")
                }
                // Reload operations list
                const opsResponse = await operationApi.getAll()
                if (opsResponse.success && opsResponse.data) {
                  setOperations(opsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "حدث خطأ", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
              }
            } finally {
              setIsLoadingOperations(false)
            }
          }}
          submitLabel="إنشاء مهمة"
        />
      )
    }

    // Operations - Tasks - Table
    if (panelId === "operations-tasks-task-table") {
      const getPriorityVariant = (priority: string) => {
        if (priority === 'high' || priority === 'عالية') return 'danger'
        if (priority === 'medium' || priority === 'متوسطة') return 'warning'
        return 'success'
      }

      const getStatusVariant = (status: string) => {
        if (status === 'مكتمل' || status === 'مكتملة') return 'success'
        if (status === 'قيد التنفيذ') return 'info'
        if (status === 'ملغي') return 'danger'
        return 'warning'
      }

      const getPriorityText = (priority: string) => {
        const map: Record<string, string> = {
          'low': 'منخفضة',
          'medium': 'متوسطة',
          'high': 'عالية',
        }
        return map[priority] || priority
      }

      const operationsData = operations.map((op) => ({
        id: op.id,
        title: op.title,
        responsible: op.responsible?.name || '-',
        dueDate: op.due_date || '-',
        priority: { 
          type: "badge", 
          text: getPriorityText(op.priority), 
          variant: getPriorityVariant(op.priority) 
        },
        status: { 
          type: "badge", 
          text: op.status || 'معلق', 
          variant: getStatusVariant(op.status || 'معلق') 
        },
        _original: op,
      }))

  return (
        <AdvancedDataTable
          title="قائمة المهام"
          tableId="tasks-table"
          columns={[
            { header: "الرقم", accessor: "id" },
            { header: "عنوان المهمة", accessor: "title" },
            { header: "المسؤول", accessor: "responsible" },
            { header: "تاريخ الاستحقاق", accessor: "dueDate" },
            { header: "الأولوية", accessor: "priority" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={isLoadingOperations ? [] : operationsData}
          onEdit={hasPermission("operations.edit") ? (row) => {
            const op = row._original || row
            setEditingItem({
              type: 'مهمة',
              data: op,
              fields: [
                { key: 'title', label: 'عنوان المهمة', type: 'text', required: true },
                { key: 'description', label: 'الوصف', type: 'textarea' },
                { key: 'due_date', label: 'تاريخ الاستحقاق', type: 'date' },
                { key: 'priority', label: 'الأولوية', type: 'select', options: [
                  { value: 'low', label: 'منخفضة' },
                  { value: 'medium', label: 'متوسطة' },
                  { value: 'high', label: 'عالية' },
                ]},
              ],
              onSave: async (data) => {
                const response = await operationApi.update(op.id, {
                  title: data.title,
                  description: data.description,
                  dueDate: data.due_date,
                  priority: data.priority,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث المهمة بنجاح", "success")
                  }
                  const opsResponse = await operationApi.getAll()
                  if (opsResponse.success && opsResponse.data) {
                    setOperations(opsResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل تحديث المهمة")
                }
              }
            })
          } : undefined}
          onDelete={hasPermission("operations.delete") ? (row) => {
            const op = row._original || row
            setDeletingItem({
              type: 'مهمة',
              data: op,
              onConfirm: async () => {
                const response = await operationApi.delete(op.id)
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم حذف المهمة بنجاح", "success")
                  }
                  const opsResponse = await operationApi.getAll()
                  if (opsResponse.success && opsResponse.data) {
                    setOperations(opsResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل حذف المهمة")
                }
              }
            })
          } : undefined}
        />
      )
    }

    // Operations - Reports
    if (panelId === "operations-reports") {
      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="إنشاء تقرير"
            description="قم بإنشاء تقرير جديد بناءً على المعايير المحددة"
            fields={[
              {
                name: "reportType",
                label: "نوع التقرير",
                type: "select",
                required: true,
                options: [
                  { value: "performance", label: "تقرير الأداء" },
                  { value: "sales", label: "تقرير المبيعات" },
                  { value: "resources", label: "تقرير الموارد" },
                ],
              },
              {
                name: "period",
                label: "الفترة الزمنية",
                type: "select",
                required: true,
                options: [
                  { value: "7days", label: "آخر 7 أيام" },
                  { value: "30days", label: "آخر 30 يوم" },
                  { value: "90days", label: "آخر 90 يوم" },
                ],
              },
            ]}
            onSubmit={async (data) => {
              try {
                setIsLoadingOperationReports(true)
                const reportNumber = `OP-REP-${Date.now()}`
                const response = await operationReportApi.create({
                  reportNumber: reportNumber,
                  title: `تقرير ${data.reportType === 'performance' ? 'الأداء' : data.reportType === 'sales' ? 'المبيعات' : 'الموارد'}`,
                  description: `تقرير ${data.period === '7days' ? 'آخر 7 أيام' : data.period === '30days' ? 'آخر 30 يوم' : 'آخر 90 يوم'}`,
                  reportType: data.reportType,
                  reportDate: new Date().toISOString().split('T')[0],
                  status: 'draft',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إنشاء التقرير بنجاح", "success")
                  }
                  // Reload reports list
                  const reportsResponse = await operationReportApi.getAll()
                  if (reportsResponse.success && reportsResponse.data) {
                    setOperationReports(reportsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إنشاء التقرير", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء إنشاء التقرير", "error")
                }
              } finally {
                setIsLoadingOperationReports(false)
              }
            }}
            submitLabel="إنشاء تقرير"
          />
          <AdvancedDataTable
            title="قائمة تقارير التشغيل"
            tableId="operation-reports-table"
            columns={[
              { header: "رقم التقرير", accessor: "report_number" },
              { header: "العنوان", accessor: "title" },
              { header: "المهمة", accessor: "operation" },
              { header: "نوع التقرير", accessor: "report_type" },
              { header: "تاريخ التقرير", accessor: "report_date" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={isLoadingOperationReports ? [] : operationReports.map((report) => ({
              report_number: report.report_number,
              title: report.title,
              operation: report.operation?.title || '-',
              report_type: report.report_type,
              report_date: report.report_date,
              status: { 
                type: "badge", 
                text: report.status_label, 
                variant: report.status === 'approved' ? 'success' : report.status === 'rejected' ? 'danger' : 'warning' 
              },
              _original: report,
            }))}
            onEdit={hasPermission("reports.create") ? (row) => {
              const report = row._original || row
              setEditingItem({
                type: 'تقرير تشغيل',
                data: report,
                fields: [
                  { key: 'title', label: 'العنوان', type: 'text', required: true },
                  { key: 'description', label: 'الوصف', type: 'textarea' },
                  { key: 'report_type', label: 'نوع التقرير', type: 'text' },
                  { key: 'report_date', label: 'تاريخ التقرير', type: 'date', required: true },
                  { key: 'status', label: 'الحالة', type: 'select', options: [
                    { value: 'draft', label: 'مسودة' },
                    { value: 'submitted', label: 'مقدم' },
                    { value: 'approved', label: 'موافق عليه' },
                    { value: 'rejected', label: 'مرفوض' },
                  ]},
                ],
                onSave: async (data) => {
                  const response = await operationReportApi.update(report.id, {
                    title: data.title,
                    description: data.description,
                    reportType: data.report_type,
                    reportDate: data.report_date,
                    status: data.status,
                  })
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم تحديث التقرير بنجاح", "success")
                    }
                    const reportsResponse = await operationReportApi.getAll()
                    if (reportsResponse.success && reportsResponse.data) {
                      setOperationReports(reportsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل تحديث التقرير")
                  }
                }
              })
            } : undefined}
            onDelete={hasPermission("reports.create") ? (row) => {
              const report = row._original || row
              setDeletingItem({
                type: 'تقرير تشغيل',
                data: report,
                onConfirm: async () => {
                  const response = await operationReportApi.delete(report.id)
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم حذف التقرير بنجاح", "success")
                    }
                    const reportsResponse = await operationReportApi.getAll()
                    if (reportsResponse.success && reportsResponse.data) {
                      setOperationReports(reportsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل حذف التقرير")
                  }
                }
              })
            } : undefined}
          />
        </div>
      )
    }

    // Operations - Work Orders - Add Work Order (اضافة امر شغل)
    if (panelId === "operations-work-orders-add-work-order") {
      return (
        <AddWorkOrderPanel
          setActiveMainTab={setActiveMainTab}
          setActiveSubtab={setActiveSubtab}
          setActiveNestedSubtab={setActiveNestedSubtab}
          hidePrices={isEmployee}
        />
      )
    }

    // Operations - Work Orders - سجل اوامر الشغل
    if (panelId === "operations-work-orders-invoice-history") {
      return (
        <WorkOrderInvoiceHistory
          hidePrices={!isAdmin && !hasPermission("work_orders.pending")}
          hideEdit={isEmployee && !hasPermission("operations.workOrders.edit")}
          hideDelete={isEmployee && !hasPermission("operations.workOrders.delete")}
        />
      )
    }

    // Operations - مخزن التسليم
    if (panelId === "operations-delivery-store") {
      if (!isAdmin && !hasPermission("inventory.delivery_stand")) {
        return (
          <div className="flex flex-col items-center justify-center h-full min-h-[400px] gap-3 text-center p-8">
            <div className="text-muted-foreground/40 text-6xl">🔒</div>
            <h2 className="text-lg font-semibold text-foreground">غير مصرح</h2>
            <p className="text-sm text-muted-foreground max-w-xs">
              ليس لديك صلاحية لعرض مخزن التسليم. تواصل مع المسؤول لمنحك الوصول.
            </p>
          </div>
        )
      }
      return <DeliveryStoreTab />
    }

    // Operations - General Settings
    if (panelId === "operations-general-settings") {
      return <OperationsGeneralSettingsForm onRatesUpdate={loadTaxRates} />
    }

    if (panelId === "operations-telegram-settings") {
      return (
        <div className="max-w-3xl space-y-4">
          <TelegramSettingsPanel />
        </div>
      )
    }

    if (panelId === "operations-cashier-printers") {
      return <CashierPrintersPanel />
    }

    // Operations - قوائم الاسعار
    if (panelId === "operations-price-lists") {
      return <OperationsPriceListsManager products={products} />
    }

    // Operations - Products - Add Product
    if (panelId === "operations-products-add-product") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">إضافة منتج جديد</h2>
            <p className="text-slate-600">قم بإنشاء منتج جديد من خلال إكمال الخطوات التالية</p>
          </div>
          <AddProductForm
            onSubmit={async (data) => {
              setIsLoadingProducts(true)
              try {
                const response = await productApi.create(data as unknown as CreateProductData)
                if (!response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل حفظ المنتج", "error")
                  }
                  throw new Error("PRODUCT_CREATE_FAILED")
                }
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم حفظ المنتج بنجاح", "success")
                }
                await loadProducts()
              } catch (error) {
                if (error instanceof Error && error.message === "PRODUCT_CREATE_FAILED") {
                  /* validation message already shown */
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("حدث خطأ في حفظ المنتج", "error")
                  }
                }
                throw error
              } finally {
                setIsLoadingProducts(false)
              }
            }}
            onAfterSubmit={() => {
              setActiveSubtab("products")
              setActiveNestedSubtab("products-history")
            }}
          />
        </div>
      )
    }

    // Operations - Products - Products History
    if (panelId === "operations-products-products-history") {
      return (
        <ProductsHistory
          products={productsHistoryTableRows}
          onView={async (product) => {
            const id = Number((product as { id?: number }).id)
            if (!id) return
            const response = await productApi.get(id)
            if (response.success && response.data) {
              setViewingProduct(response.data)
            } else if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "فشل تحميل المنتج", "error")
            }
          }}
          onRefresh={loadProducts}
        />
      )
    }

    // Operations - Products - Manage Specifications
    if (panelId === "operations-products-manage-specifications") {
      return <ProductItemsManager type="specifications" title="إدارة المواصفات" />
    }

    // Operations - Products - Manage Materials
    if (panelId === "operations-products-manage-materials") {
      return <ProductItemsManager type="materials" title="إدارة الخامات" />
    }

    // Operations - Products - Manage Sizes
    if (panelId === "operations-products-manage-sizes") {
      return <ProductItemsManager type="sizes" title="إدارة المقاسات" />
    }

    // Operations - Products - Manage Covers
    if (panelId === "operations-products-manage-covers") {
      return <ProductItemsManager type="covers" title="إدارة الأغلفة" />
    }

    // Operations - Products - Manage Binding
    if (panelId === "operations-products-manage-binding") {
      return <ProductItemsManager type="binding" title="إدارة التجليد" />
    }

    // Operations - Pre-production — landing: cards (hide إعدادات الخدمات and إدارة مجموعات الطابعات from employees)
    if (panelId === "operations-pre-production") {
      const preProductionCardsBase = [
        { id: "product-materials", label: "خامات الطباعه", icon: Package, desc: "كتالوج التسعير + المقاسات المسموحة في أمر الشغل" },
        { id: "materials-size", label: "مقاسات الخامات", icon: Ruler, desc: "ربط المقاس بنوع المخزون لخصم الورق عند التأكيد" },
        { id: "setting-binding-sizes", label: "اعدادات التجليد", icon: BookMarked, desc: "تسعير وخطوات إنتاج فقط — بلا خصم مخزون" },
        { id: "setting-cover-sizes", label: "اعدادات الغلاف", icon: BookOpen, desc: "تسعير وخطوات إنتاج فقط — بلا خصم مخزون" },
        { id: "setting-slovan-sizes", label: "السلوفان", icon: Layers, desc: "تسعير وخطوات إنتاج فقط — بلا خصم مخزون" },
        { id: "setting-rig-types", label: "الريجة", icon: FoldVertical, desc: "تسعير وخطوات إنتاج فقط — بلا خصم مخزون" },
        { id: "grouping-service", label: "إعدادات الخدمات", icon: FileText, desc: "مجموعات الخدمات والتسعير — بلا خصم مخزون" },
        { id: "manage-printer-groups", label: "الماكينات", icon: Printer, desc: "توجيه الإنتاج والكلكة — بلا خصم خامات" },
      ]
      const preProductionCards = isEmployee
        ? preProductionCardsBase.filter((c) => c.id !== "grouping-service" && c.id !== "manage-printer-groups")
        : preProductionCardsBase
      // 4-color rotating palette for visual variety
      const cardPalette = [
        {
          bg: "linear-gradient(135deg, #4e2775 0%, #7d4db5 100%)",
          glow: "rgba(78,39,117,0.28)",
          hoverGlow: "rgba(78,39,117,0.45)",
          shine: "rgba(125,77,181,0.25)",
        },
        {
          bg: "linear-gradient(135deg, #1a8a72 0%, #2dcfad 100%)",
          glow: "rgba(36,176,148,0.28)",
          hoverGlow: "rgba(36,176,148,0.45)",
          shine: "rgba(45,207,173,0.25)",
        },
        {
          bg: "linear-gradient(135deg, #351a52 0%, #6a3aa0 100%)",
          glow: "rgba(78,39,117,0.32)",
          hoverGlow: "rgba(78,39,117,0.5)",
          shine: "rgba(106,58,160,0.25)",
        },
        {
          bg: "linear-gradient(135deg, #16705d 0%, #24b094 100%)",
          glow: "rgba(22,112,93,0.28)",
          hoverGlow: "rgba(22,112,93,0.45)",
          shine: "rgba(36,176,148,0.25)",
        },
      ]
      return (
        <div className="space-y-8 p-4 md:p-6">
          {/* Section header */}
          <div className="text-center md:text-right">
            <div className="inline-flex items-center gap-2 mb-2">
              <div className="h-1 w-8 rounded-full" style={{ backgroundImage: "linear-gradient(to left, #4e2775, #24b094)" }} />
              <span className="text-xs font-semibold uppercase tracking-widest text-[#7a6a8a]">الإعدادات</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: "#4e2775" }}>إعدادات ما قبل الانتاج</h1>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl mx-auto md:mx-0">
              خصم المخزون يخص ورق الطباعة فقط: خامات الطباعة تحدد المقاسات المسموحة، ومقاسات الخامات تربط المقاس بنوع المخزون. التجليد والغلاف والسلوفان والريجة والخدمات والماكينات للتسعير وخطوات الإنتاج فقط.
            </p>
            <p className="text-[#7a6a8a] mt-1 text-sm">اختر القسم الذي تريد إعداده</p>
          </div>

          <div
            data-tour="pre-production-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 max-w-5xl mx-auto"
          >
            {preProductionCards.map((card, idx) => {
              const Icon = card.icon
              const palette = cardPalette[idx % cardPalette.length]
              return (
                <div
                  key={card.id}
                  data-tour={card.id}
                  className="relative overflow-hidden rounded-2xl cursor-pointer group transition-all duration-300 hover:-translate-y-1.5"
                  style={{
                    backgroundImage: palette.bg,
                    boxShadow: `0 6px 24px ${palette.glow}`,
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLDivElement).style.boxShadow = `0 14px 40px ${palette.hoverGlow}`
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.boxShadow = `0 6px 24px ${palette.glow}`
                  }}
                  onClick={() => setActiveNestedSubtab(card.id)}
                >
                  {/* Decorative circles */}
                  <div className="pointer-events-none absolute -top-10 -left-10 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} />
                  <div className="pointer-events-none absolute -bottom-6 -right-6 h-28 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
                  {/* Diagonal shine line */}
                  <div className="pointer-events-none absolute top-0 left-0 right-0 h-px" style={{ background: "linear-gradient(to left, transparent, rgba(255,255,255,0.35), transparent)" }} />

                  <div className="relative z-10 p-5">
                    {/* Icon + number row */}
                    <div className="flex items-start justify-between mb-4">
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110"
                        style={{
                          background: "rgba(255,255,255,0.15)",
                          backdropFilter: "blur(8px)",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.2)",
                        }}
                      >
                        <Icon className="h-7 w-7 text-white" />
                      </div>
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white/60"
                        style={{ background: "rgba(255,255,255,0.1)" }}
                      >
                        {idx + 1}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="text-base font-bold text-white mb-1.5 leading-snug">{card.label}</h3>

                    {/* Description */}
                    <p className="text-sm text-white/70 leading-relaxed mb-5">{card.desc}</p>

                    {/* CTA row */}
                    <div className="flex items-center justify-between">
                      <div
                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition-all duration-200 group-hover:gap-2.5"
                        style={{ background: "rgba(255,255,255,0.18)", backdropFilter: "blur(4px)" }}
                      >
                        فتح القسم
                        <ArrowRight className="h-3 w-3 rtl:rotate-180 transition-transform duration-200 group-hover:translate-x-[-3px]" />
                      </div>
                      {/* Subtle arrow */}
                      <div className="opacity-30 group-hover:opacity-60 transition-opacity duration-200">
                        <ChevronLeft className="h-4 w-4 text-white" />
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // Operations - Pre-production - خامات الطباعه (Printing Materials) + تسعير الخامات (Material Pricing) — tabs
    if (panelId === "operations-pre-production-product-materials" || panelId === "operations-pre-production-product-materials-pricing") {
      if (isEmployee && activeNestedSubtab === "product-materials-pricing") {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-muted-foreground">الموظفون لا يمكنهم عرض أو تعديل تسعير الخامات</p>
              <Button variant="outline" className="mt-4" onClick={() => setActiveNestedSubtab("product-materials")}>العودة</Button>
            </div>
          </div>
        )
      }
      const productMaterialsTabs = [
        { id: "product-materials", label: "خامات الطباعه" },
        ...(isEmployee ? [] : [{ id: "product-materials-pricing", label: "تسعير الخامات" }]),
      ]
      return (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
            <div className="flex rounded-lg p-0.5 bg-[#f5f0fa] border border-border">
              {productMaterialsTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveNestedSubtab(t.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm font-medium text-right transition-all duration-200",
                    activeNestedSubtab === t.id
                      ? "bg-primary text-white shadow-sm border-b-2 border-secondary"
                      : "text-muted-foreground hover:bg-[#e8faf6] hover:text-secondary transition-all duration-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveMainTab("operations")
                setActiveSubtab("inventory")
                setActiveNestedSubtab("sheet-conversion")
              }}
            >
              عرض مخزون الخامات
            </Button>
          </div>
          {activeNestedSubtab === "product-materials-pricing" ? (
            <MaterialPricingManager />
          ) : (
            <PrintingMaterialsManager />
          )}
        </>
      )
    }

    // Operations - Pre-production - مقاسات الخامات (Material Sizes)
    if (panelId === "operations-pre-production-materials-size") {
      return (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveMainTab("operations")
                setActiveSubtab("inventory")
                setActiveNestedSubtab("sheet-conversion")
              }}
            >
              عرض مخزون الخامات
            </Button>
          </div>
          <MaterialSizesManager />
        </>
      )
    }

    // Operations - Pre-production - اعدادات التجليد (Binding: مقاسات | تسعير) — employees cannot view تسعير التجليد
    if (panelId === "operations-pre-production-setting-binding-sizes" || panelId === "operations-pre-production-setting-binding-pricing-tab") {
      if (isEmployee && activeNestedSubtab === "setting-binding-pricing-tab") {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-muted-foreground">الموظفون لا يمكنهم عرض أو تعديل تسعير التجليد</p>
              <Button variant="outline" className="mt-4" onClick={() => setActiveNestedSubtab("setting-binding-sizes")}>العودة</Button>
            </div>
          </div>
        )
      }
      const bindingTabs = [
        { id: "setting-binding-sizes", label: "مقاسات التجليد" },
        ...(isEmployee ? [] : [{ id: "setting-binding-pricing-tab", label: "تسعير التجليد" }]),
      ]
      return (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
            <div className="flex rounded-lg p-0.5 bg-[#f5f0fa] border border-border">
              {bindingTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveNestedSubtab(t.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm font-medium text-right transition-all duration-200",
                    activeNestedSubtab === t.id
                      ? "bg-primary text-white shadow-sm border-b-2 border-secondary"
                      : "text-muted-foreground hover:bg-secondary/20 hover:text-secondary transition-all duration-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {activeNestedSubtab === "setting-binding-sizes" ? (
            <SizeCheckboxesManager
              pageTitle="مقاسات التجليد"
              category="binding_sizes"
              defaultCheckedIds={["1", "2", "10", "32", "35", "1033", "1034"]}
            />
          ) : (
            <BindingPricingTab />
          )}
        </>
      )
    }

    // Operations - Pre-production - اعدادات الغلاف (Cover: مقاسات | تسعير) — employees cannot view تسعير الغلاف
    if (panelId === "operations-pre-production-setting-cover-sizes" || panelId === "operations-pre-production-setting-cover-pricing-tab") {
      if (isEmployee && activeNestedSubtab === "setting-cover-pricing-tab") {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-muted-foreground">الموظفون لا يمكنهم عرض أو تعديل تسعير الغلاف</p>
              <Button variant="outline" className="mt-4" onClick={() => setActiveNestedSubtab("setting-cover-sizes")}>العودة</Button>
            </div>
          </div>
        )
      }
      const coverTabs = [
        { id: "setting-cover-sizes", label: "مقاسات الغلاف" },
        ...(isEmployee ? [] : [{ id: "setting-cover-pricing-tab", label: "تسعير الغلاف" }]),
      ]
      return (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
            <div className="flex rounded-lg p-0.5 bg-[#f5f0fa] border border-border">
              {coverTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveNestedSubtab(t.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm font-medium text-right transition-all duration-200",
                    activeNestedSubtab === t.id
                      ? "bg-secondary text-white shadow-sm border-b-2 border-primary hover:bg-[#1d9078]"
                      : "text-muted-foreground hover:bg-[#e8faf6] hover:text-secondary transition-all duration-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {activeNestedSubtab === "setting-cover-sizes" ? (
            <SizeCheckboxesManager
              pageTitle="مقاسات الغلاف"
              category="cover_sizes"
              defaultCheckedIds={["1", "2", "10", "32", "35", "1033", "1034"]}
            />
          ) : (
            <CoverSizePricingTab />
          )}
        </>
      )
    }

    // Operations - Pre-production - الريجة (Rig: نوع الريجة | تسعير الريجة) — employees cannot view تسعير الريجة
    if (panelId === "operations-pre-production-setting-rig-types" || panelId === "operations-pre-production-setting-rig-pricing") {
      if (isEmployee && activeNestedSubtab === "setting-rig-pricing") {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-muted-foreground">الموظفون لا يمكنهم عرض أو تعديل تسعير الريجة</p>
              <Button variant="outline" className="mt-4" onClick={() => setActiveNestedSubtab("setting-rig-types")}>العودة</Button>
            </div>
          </div>
        )
      }
      const rigTabs = [
        { id: "setting-rig-types", label: "نوع الريجة" },
        ...(isEmployee ? [] : [{ id: "setting-rig-pricing", label: "تسعير الريجة" }]),
      ]
      return (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
            <div className="flex rounded-lg p-0.5 bg-[#f5f0fa] border border-border">
              {rigTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveNestedSubtab(t.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm font-medium text-right transition-all duration-200",
                    activeNestedSubtab === t.id
                      ? "bg-secondary text-white shadow-sm border-b-2 border-primary hover:bg-[#1d9078]"
                      : "text-muted-foreground hover:bg-[#e8faf6] hover:text-secondary transition-all duration-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {activeNestedSubtab === "setting-rig-types" ? (
            <RigTypesManager />
          ) : (
            <RigPricingTab />
          )}
        </>
      )
    }

    // Operations - Pre-production - السلوفان (Slovan: مقاسات | أنواع | تسعير) — employees cannot view تسعير السلوفان
    if (panelId === "operations-pre-production-setting-slovan-sizes" || panelId === "operations-pre-production-setting-slovan-types" || panelId === "operations-pre-production-setting-slovan-pricing") {
      if (isEmployee && activeNestedSubtab === "setting-slovan-pricing") {
        return (
          <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground">غير مصرح لك</p>
              <p className="text-sm text-muted-foreground">الموظفون لا يمكنهم عرض أو تعديل تسعير السلوفان</p>
              <Button variant="outline" className="mt-4" onClick={() => setActiveNestedSubtab("setting-slovan-types")}>العودة</Button>
            </div>
          </div>
        )
      }
      const slovanTabs = [
        { id: "setting-slovan-sizes", label: "مقاسات السلوفان" },
        { id: "setting-slovan-types", label: "أنواع السلوفان" },
        ...(isEmployee ? [] : [{ id: "setting-slovan-pricing", label: "تسعير السلوفان" }]),
      ]
      return (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
            <div className="flex rounded-lg p-0.5 bg-[#f5f0fa] border border-border">
              {slovanTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveNestedSubtab(t.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm font-medium text-right transition-all duration-200",
                    activeNestedSubtab === t.id
                      ? "bg-secondary text-white shadow-sm border-b-2 border-primary hover:bg-[#1d9078]"
                      : "text-muted-foreground hover:bg-[#e8faf6] hover:text-secondary transition-all duration-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {activeNestedSubtab === "setting-slovan-sizes" ? (
            <SizeCheckboxesManager
              pageTitle="مقاسات السلوفان"
              category="slovan_sizes"
              defaultCheckedIds={["10"]}
            />
          ) : activeNestedSubtab === "setting-slovan-types" ? (
            <SlovanTypesManager />
          ) : (
            <SlovanPricingTab />
          )}
        </>
      )
    }

    // Operations - Pre-production - إعدادات الخدمات (مجموعات الخدمات والخدمات)
    if (panelId === "operations-pre-production-grouping-service" || panelId === "operations-pre-production-services" || panelId === "operations-pre-production-services-pricing") {
      return (
        <>
          <div className="mb-4">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
          </div>
          <ServiceSettingsManager />
        </>
      )
    }

    // Operations - Pre-production - الماكينات (سابقاً: إدارة مجموعات الطابعات)
    if (panelId === "operations-pre-production-manage-printer-groups") {
      return (
        <>
          <div className="mb-4">
            <Button variant="secondary" size="sm" className="text-right transition-all duration-200 bg-secondary text-white hover:bg-[#1d9078] hover:shadow-[0_4px_15px_rgba(36,176,148,0.35)] shadow-sm" onClick={() => setActiveNestedSubtab("")}>
              ← العودة إلى إعدادات ما قبل الانتاج
            </Button>
          </div>
          <MachinesManager />
        </>
      )
    }

    // Machine Screens tab
    if (activeMainTab === "machine-screens") {
      if (isAdmin) return <MachineScreensTab />

      // Employee: compute which machines they can see
      const hasMachinesTracking = hasPermission("screens.machines_tracking")
      // null = all machines; array of codes = specific machines only
      const allowedCodes: string[] | null = hasMachinesTracking
        ? null
        : userPermissions
            .filter((p) => p.startsWith("screens.machine."))
            .map((p) => p.replace("screens.machine.", ""))

      return (
        <MachineScreensTab
          allowedMachineCodes={allowedCodes}
          showWorkOrders={hasPermission("screens.work_orders_tracking")}
          showMonitoring={hasPermission("screens.operations_monitoring")}
        />
      )
    }

    // Pending work orders for contract/school clients
    if (activeMainTab === "pending-work-orders") {
      return <PendingWorkOrdersTab onCountChange={setPendingWorkOrdersCount} />
    }

    if (activeMainTab === "company-info") {
      return <CompanyInfoForm />
    }

    // Clients - شرائح العملاء (Customer segments)
    if (panelId === "clients-client-settings-customer-catagories") {
      return <CustomerSegmentsManager />
    }

    // Clients - القوة الشرائية للعملاء (Customer purchasing power)
    if (panelId === "clients-client-settings-customers-classes") {
      return <CustomerPurchasingPowerManager />
    }

    // Clients - إعدادت الكليات (Student faculties)
    if (panelId === "clients-client-settings-setting-student-faculties") {
      return <StudentFacultiesManager />
    }

    // Clients - كيف تعرفت علينا (How know us)
    if (panelId === "clients-client-settings-setting-know-us") {
      return <HowKnowUsManager />
    }

    // Clients - بيانات العملاء (Client data)
    if (panelId === "clients-customers") {
      return (
        <ClientDataManager hidePrices={isEmployee} />
      )
    }

    // Clients - Overview
    if (panelId === "clients-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على العملاء</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن العملاء والعقود</p>
          </div>
          <ClientsStats />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <AdvancedDataTable
              title="آخر العملاء المضافة"
              tableId="recent-clients-table"
              columns={[
                { header: "اسم العميل", accessor: "name" },
                { header: "البريد الإلكتروني", accessor: "email" },
                { header: "رقم الهاتف", accessor: "phone" },
                { header: "تاريخ التسجيل", accessor: "registerDate" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={[
                {
                  name: "شركة التقنية المتقدمة",
                  email: "info@tech.com",
                  phone: "0501234567",
                  registerDate: "2024-01-15",
                  status: { type: "badge", text: "نشط", variant: "success" },
                },
                {
                  name: "مؤسسة التجارة الإلكترونية",
                  email: "contact@ecommerce.com",
                  phone: "0507654321",
                  registerDate: "2024-01-10",
                  status: { type: "badge", text: "نشط", variant: "success" },
                },
                {
                  name: "شركة الخدمات المالية",
                  email: "info@finance.com",
                  phone: "0509876543",
                  registerDate: "2024-01-05",
                  status: { type: "badge", text: "قيد المراجعة", variant: "warning" },
                },
              ]}
            />
            <AdvancedDataTable
              title="العقود النشطة"
              tableId="active-contracts-table"
              columns={[
                { header: "رقم العقد", accessor: "id" },
                { header: "العميل", accessor: "client" },
                { header: "القيمة", accessor: "value" },
                { header: "تاريخ البدء", accessor: "startDate" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={[
                {
                  id: "CNT-001",
                  client: "شركة التقنية المتقدمة",
                  value: "150,000 جنيه مصري",
                  startDate: "2024-01-01",
                  status: { type: "badge", text: "نشط", variant: "success" },
                },
                {
                  id: "CNT-002",
                  client: "مؤسسة التجارة الإلكترونية",
                  value: "200,000 جنيه مصري",
                  startDate: "2023-12-15",
                  status: { type: "badge", text: "نشط", variant: "success" },
                },
              ]}
            />
          </div>
        </div>
      )
    }

    // Clients - Client List
    if (panelId === "clients-client-list") {
      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="إضافة عميل جديد"
            description="قم بإضافة عميل جديد إلى قاعدة البيانات"
            fields={[
              {
                name: "name",
                label: "اسم العميل",
                type: "text",
                placeholder: "أدخل اسم العميل",
                required: true,
              },
              {
                name: "email",
                label: "البريد الإلكتروني",
                type: "email",
                placeholder: "أدخل البريد الإلكتروني",
                required: true,
              },
              {
                name: "phone",
                label: "رقم الهاتف",
                type: "tel",
                placeholder: "أدخل رقم الهاتف",
              },
              {
                name: "address",
                label: "العنوان",
                type: "textarea",
                placeholder: "أدخل العنوان",
              },
            ]}
            onSubmit={async (data) => {
              try {
                setIsLoadingClients(true)
                // Generate 1-4 digit reference token for client search
                const referenceToken = String(1 + Math.floor(Math.random() * 9999))
                const response = await clientApi.create({
                  name: data.name,
                  code: referenceToken,
                  email: data.email,
                  phone: data.phone || undefined,
                  address: data.address || undefined,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة العميل بنجاح", "success")
                  }
                  // Reload clients list
                  const clientsResponse = await clientApi.getAll()
                  if (clientsResponse.success && clientsResponse.data) {
                    setClients(clientsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل إضافة العميل", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
                }
              } finally {
                setIsLoadingClients(false)
              }
            }}
            submitLabel="إضافة عميل"
          />
          <AdvancedDataTable
            title="قائمة العملاء"
            tableId="clients-table"
            columns={[
              { header: "الرقم المرجعي", accessor: "code" },
              { header: "الرقم", accessor: "id" },
              { header: "اسم العميل", accessor: "name" },
              { header: "البريد الإلكتروني", accessor: "email" },
              { header: "رقم الهاتف", accessor: "phone" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={isLoadingClients ? [] : clients.map((client) => ({
              code: client.code || '-',
              id: client.id,
              name: client.name,
              email: client.email || '-',
              phone: client.phone || '-',
                status: { type: "badge", text: "نشط", variant: "success" },
              _original: client,
            }))}
            onEdit={hasPermission("clients.edit") ? (row) => {
              const client = row._original || row
              setEditingItem({
                type: 'عميل',
                data: client,
                fields: [
                  { key: 'name', label: 'اسم العميل', type: 'text', required: true },
                  { key: 'email', label: 'البريد الإلكتروني', type: 'email' },
                  { key: 'phone', label: 'رقم الهاتف', type: 'tel' },
                  { key: 'address', label: 'العنوان', type: 'textarea' },
                ],
                onSave: async (data) => {
                  const response = await clientApi.update(client.id, {
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    address: data.address,
                  })
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم تحديث العميل بنجاح", "success")
                    }
                    const clientsResponse = await clientApi.getAll()
                    if (clientsResponse.success && clientsResponse.data) {
                      setClients(clientsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل تحديث العميل")
                  }
                }
              })
            } : undefined}
            onDelete={hasPermission("clients.delete") ? (row) => {
              const client = row._original || row
              setDeletingItem({
                type: 'عميل',
                data: client,
                onConfirm: async () => {
                  const response = await clientApi.delete(client.id)
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم حذف العميل بنجاح", "success")
                    }
                    const clientsResponse = await clientApi.getAll()
                    if (clientsResponse.success && clientsResponse.data) {
                      setClients(clientsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل حذف العميل")
                  }
                }
              })
            } : undefined}
            customRowActions={[{
              label: "اضافة امر شغل",
              onClick: (row) => {
                const client = row._original || row
                try {
                  sessionStorage.setItem(NEW_INVOICE_CLIENT_STORAGE_KEY, JSON.stringify({
                    id: client.id,
                    name: client.name,
                    code: client.code,
                    email: client.email,
                    phone: client.phone,
                    mobile: client.mobile,
                    company: client.company,
                    address: client.address,
                  }))
                  router.push("/work-order/new")
                } catch (e) {
                  if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء فتح الصفحة", "error")
                }
              }
            }]}
          />
        </div>
      )
    }

    // Clients - Contracts - Form
    if (panelId === "clients-contracts-contract-form") {
      return (
        <AdvancedFormSection
          title="إنشاء عقد جديد"
          description="قم بإنشاء عقد جديد مع العميل"
          fields={[
            {
              name: "contractNumber",
              label: "رقم العقد",
              type: "text",
              placeholder: "أدخل رقم العقد",
              required: true,
            },
            {
              name: "title",
              label: "اسم العقد",
              type: "text",
              placeholder: "أدخل اسم العقد",
              required: true,
            },
            {
              name: "clientId",
              label: "العميل",
              type: "select",
              required: true,
              options: clients.length > 0 ? clients.map((client) => ({
                value: client.id.toString(),
                label: client.name,
              })) : [{ value: "", label: "لا يوجد عملاء" }],
            },
            {
              name: "startDate",
              label: "تاريخ البدء",
              type: "date",
              required: true,
            },
            {
              name: "endDate",
              label: "تاريخ الانتهاء",
              type: "date",
            },
            {
              name: "value",
              label: "القيمة",
              type: "number",
              placeholder: "أدخل قيمة العقد",
              required: true,
            },
            {
              name: "description",
              label: "الوصف",
              type: "textarea",
              placeholder: "أدخل وصف العقد",
            },
          ]}
          onSubmit={async (data) => {
            try {
              setIsLoadingContracts(true)
              const response = await contractApi.create({
                contractNumber: data.contractNumber,
                title: data.title,
                clientId: parseInt(data.clientId),
                startDate: data.startDate,
                endDate: data.endDate || undefined,
                value: parseFloat(data.value),
                description: data.description || undefined,
                status: 'مسودة',
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم إنشاء العقد بنجاح", "success")
                }
                // Reload contracts list
                const contractsResponse = await contractApi.getAll()
                if (contractsResponse.success && contractsResponse.data) {
                  setContracts(contractsResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل إنشاء العقد", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
              }
            } finally {
              setIsLoadingContracts(false)
            }
          }}
          submitLabel="إنشاء عقد"
        />
      )
    }

    // Clients - Contracts - Table
    if (panelId === "clients-contracts-contract-table") {
      const getStatusVariant = (status: string) => {
        if (status === 'نشط') return 'success'
        if (status === 'منتهي') return 'danger'
        if (status === 'ملغي') return 'danger'
        return 'warning'
      }

      const contractsData = contracts.map((contract) => ({
        id: contract.contract_number || contract.id,
        name: contract.title,
        client: contract.client?.name || '-',
        startDate: contract.start_date,
        endDate: contract.end_date || '-',
        value: `${contract.value.toLocaleString()} جنيه مصري`,
        status: { 
          type: "badge", 
          text: contract.status || 'مسودة', 
          variant: getStatusVariant(contract.status || 'مسودة') 
        },
        _original: contract,
      }))

      return (
        <AdvancedDataTable
          title="قائمة العقود"
          tableId="contracts-table"
          columns={[
            { header: "رقم العقد", accessor: "id" },
            { header: "اسم العقد", accessor: "name" },
            { header: "العميل", accessor: "client" },
            { header: "تاريخ البدء", accessor: "startDate" },
            { header: "تاريخ الانتهاء", accessor: "endDate" },
            { header: "القيمة", accessor: "value" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={isLoadingContracts ? [] : contractsData}
          onEdit={hasPermission("contracts.create") ? (row) => {
            const contract = row._original || row
            setEditingItem({
              type: 'عقد',
              data: contract,
              fields: [
                { key: 'title', label: 'اسم العقد', type: 'text', required: true },
                { key: 'contract_number', label: 'رقم العقد', type: 'text', required: true },
                { key: 'start_date', label: 'تاريخ البدء', type: 'date', required: true },
                { key: 'end_date', label: 'تاريخ الانتهاء', type: 'date' },
                { key: 'value', label: 'القيمة', type: 'number', required: true },
                { key: 'status', label: 'الحالة', type: 'select', options: [
                  { value: 'مسودة', label: 'مسودة' },
                  { value: 'نشط', label: 'نشط' },
                  { value: 'منتهي', label: 'منتهي' },
                  { value: 'ملغي', label: 'ملغي' },
                ]},
              ],
              onSave: async (data) => {
                const response = await contractApi.update(contract.id, {
                  title: data.title,
                  contractNumber: data.contract_number,
                  startDate: data.start_date,
                  endDate: data.end_date,
                  value: parseFloat(data.value),
                  status: data.status,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث العقد بنجاح", "success")
                  }
                  const contractsResponse = await contractApi.getAll()
                  if (contractsResponse.success && contractsResponse.data) {
                    setContracts(contractsResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل تحديث العقد")
                }
              }
            })
          } : undefined}
          onDelete={hasPermission("contracts.create") ? (row) => {
            const contract = row._original || row
            setDeletingItem({
              type: 'عقد',
              data: contract,
              onConfirm: async () => {
                const response = await contractApi.delete(contract.id)
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم حذف العقد بنجاح", "success")
                  }
                  const contractsResponse = await contractApi.getAll()
                  if (contractsResponse.success && contractsResponse.data) {
                    setContracts(contractsResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل حذف العقد")
                }
              }
            })
          } : undefined}
        />
      )
    }

    // Tax - Overview
    if (panelId === "tax-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على الضرائب</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن الإقرارات والمدفوعات</p>
          </div>
          <TaxStats />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <AdvancedDataTable
              title="آخر الإقرارات المقدمة"
              tableId="recent-declarations-table"
              columns={[
                { header: "رقم الإقرار", accessor: "id" },
                { header: "نوع الإقرار", accessor: "type" },
                { header: "المبلغ", accessor: "amount" },
                { header: "تاريخ التقديم", accessor: "submitDate" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={[
                {
                  id: "DEC-001",
                  type: "ضريبة القيمة المضافة",
                  amount: "45,000 جنيه مصري",
                  submitDate: "2024-01-15",
                  status: { type: "badge", text: "مكتمل", variant: "success" },
                },
                {
                  id: "DEC-002",
                  type: "ضريبة الدخل",
                  amount: "120,000 جنيه مصري",
                  submitDate: "2024-01-10",
                  status: { type: "badge", text: "قيد المراجعة", variant: "warning" },
                },
                {
                  id: "DEC-003",
                  type: "ضريبة القيمة المضافة",
                  amount: "38,000 جنيه مصري",
                  submitDate: "2024-01-05",
                  status: { type: "badge", text: "مكتمل", variant: "success" },
                },
              ]}
            />
            <AdvancedDataTable
              title="آخر المدفوعات"
              tableId="recent-payments-table"
              columns={[
                { header: "رقم الدفعة", accessor: "id" },
                { header: "نوع الدفعة", accessor: "type" },
                { header: "المبلغ", accessor: "amount" },
                { header: "تاريخ الدفع", accessor: "paymentDate" },
                { header: "الحالة", accessor: "status" },
              ]}
              data={[
                {
                  id: "PAY-001",
                  type: "ضريبة القيمة المضافة",
                  amount: "45,000 جنيه مصري",
                  paymentDate: "2024-01-15",
                  status: { type: "badge", text: "مدفوع", variant: "success" },
                },
                {
                  id: "PAY-002",
                  type: "ضريبة الدخل",
                  amount: "120,000 جنيه مصري",
                  paymentDate: "2024-01-10",
                  status: { type: "badge", text: "مدفوع", variant: "success" },
                },
              ]}
            />
          </div>
        </div>
      )
    }

    // Tax - Declarations - Form
    if (panelId === "tax-declarations-declaration-form") {
      return (
        <AdvancedFormSection
          title="تقديم إقرار ضريبي"
          description="قم بتقديم إقرار ضريبي جديد"
          fields={[
            {
              name: "declarationNumber",
              label: "رقم الإقرار",
              type: "text",
              placeholder: "أدخل رقم الإقرار",
              required: true,
            },
            {
              name: "taxType",
              label: "نوع الإقرار",
              type: "select",
              required: true,
              options: [
                { value: "ضريبة القيمة المضافة", label: "ضريبة القيمة المضافة" },
                { value: "ضريبة الدخل", label: "ضريبة الدخل" },
                { value: "ضريبة الاستقطاع", label: "ضريبة الاستقطاع" },
              ],
            },
            {
              name: "filingDate",
              label: "تاريخ التقديم",
              type: "date",
              required: true,
            },
            {
              name: "periodStart",
              label: "بداية الفترة",
              type: "date",
              required: true,
            },
            {
              name: "periodEnd",
              label: "نهاية الفترة",
              type: "date",
              required: true,
            },
            {
              name: "taxableAmount",
              label: "المبلغ الخاضع للضريبة",
              type: "number",
              placeholder: "أدخل المبلغ الخاضع للضريبة",
              required: true,
            },
            {
              name: "taxAmount",
              label: "مبلغ الضريبة",
              type: "number",
              placeholder: "أدخل مبلغ الضريبة",
              required: true,
            },
            {
              name: "notes",
              label: "ملاحظات",
              type: "textarea",
              placeholder: "أدخل أي ملاحظات",
            },
          ]}
          onSubmit={async (data) => {
            try {
              setIsLoadingTaxDeclarations(true)
              const response = await taxApi.create({
                declarationNumber: data.declarationNumber,
                taxType: data.taxType,
                filingDate: data.filingDate,
                periodStart: data.periodStart,
                periodEnd: data.periodEnd,
                taxableAmount: parseFloat(data.taxableAmount),
                taxAmount: parseFloat(data.taxAmount),
                notes: data.notes || undefined,
                status: 'مسودة',
              })
              if (response.success) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("تم تقديم الإقرار بنجاح", "success")
                }
                // Reload tax declarations list
                const taxResponse = await taxApi.getAll()
                if (taxResponse.success && taxResponse.data) {
                  setTaxDeclarations(taxResponse.data)
                }
              } else {
                if ((window as any).showToast) {
                  ;(window as any).showToast(response.message || "فشل تقديم الإقرار", "error")
                }
              }
            } catch (error) {
              if ((window as any).showToast) {
                ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
              }
            } finally {
              setIsLoadingTaxDeclarations(false)
            }
          }}
          submitLabel="تقديم الإقرار"
        />
      )
    }

    // Tax - Declarations - Table
    if (panelId === "tax-declarations-declaration-table") {
      const getStatusVariant = (status: string) => {
        if (status === 'موافق عليه' || status === 'مكتمل') return 'success'
        if (status === 'مرفوض') return 'danger'
        if (status === 'مقدم') return 'info'
        return 'warning'
      }

      const taxData = taxDeclarations.map((declaration) => ({
        id: declaration.declaration_number || declaration.id,
        type: declaration.tax_type,
        period: `${declaration.period_start} - ${declaration.period_end}`,
        dueAmount: `${declaration.tax_amount.toLocaleString()} جنيه مصري`,
        dueDate: declaration.filing_date,
        status: { 
          type: "badge", 
          text: declaration.status || 'مسودة', 
          variant: getStatusVariant(declaration.status || 'مسودة') 
        },
        _original: declaration,
      }))

      return (
        <AdvancedDataTable
          title="قائمة الإقرارات الضريبية"
          tableId="declarations-table"
          columns={[
            { header: "رقم الإقرار", accessor: "id" },
            { header: "نوع الإقرار", accessor: "type" },
            { header: "الفترة", accessor: "period" },
            { header: "المبلغ المستحق", accessor: "dueAmount" },
            { header: "تاريخ الاستحقاق", accessor: "dueDate" },
            { header: "الحالة", accessor: "status" },
          ]}
          data={isLoadingTaxDeclarations ? [] : taxData}
          onEdit={hasPermission("tax.edit") ? (row) => {
            const declaration = row._original || row
            setEditingItem({
              type: 'إقرار ضريبي',
              data: declaration,
              fields: [
                { key: 'declaration_number', label: 'رقم الإقرار', type: 'text', required: true },
                { key: 'tax_type', label: 'نوع الإقرار', type: 'text', required: true },
                { key: 'filing_date', label: 'تاريخ التقديم', type: 'date', required: true },
                { key: 'period_start', label: 'بداية الفترة', type: 'date', required: true },
                { key: 'period_end', label: 'نهاية الفترة', type: 'date', required: true },
                { key: 'taxable_amount', label: 'المبلغ الخاضع للضريبة', type: 'number', required: true },
                { key: 'tax_amount', label: 'مبلغ الضريبة', type: 'number', required: true },
                { key: 'status', label: 'الحالة', type: 'select', options: [
                  { value: 'مسودة', label: 'مسودة' },
                  { value: 'مقدم', label: 'مقدم' },
                  { value: 'موافق عليه', label: 'موافق عليه' },
                  { value: 'مرفوض', label: 'مرفوض' },
                ]},
              ],
              onSave: async (data) => {
                const response = await taxApi.update(declaration.id, {
                  declarationNumber: data.declaration_number,
                  taxType: data.tax_type,
                  filingDate: data.filing_date,
                  periodStart: data.period_start,
                  periodEnd: data.period_end,
                  taxableAmount: parseFloat(data.taxable_amount),
                  taxAmount: parseFloat(data.tax_amount),
                  status: data.status,
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث الإقرار بنجاح", "success")
                  }
                  const taxResponse = await taxApi.getAll()
                  if (taxResponse.success && taxResponse.data) {
                    setTaxDeclarations(taxResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل تحديث الإقرار")
                }
              }
            })
          } : undefined}
          onDelete={hasPermission("tax.edit") ? (row) => {
            const declaration = row._original || row
            setDeletingItem({
              type: 'إقرار ضريبي',
              data: declaration,
              onConfirm: async () => {
                const response = await taxApi.delete(declaration.id)
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم حذف الإقرار بنجاح", "success")
                  }
                  const taxResponse = await taxApi.getAll()
                  if (taxResponse.success && taxResponse.data) {
                    setTaxDeclarations(taxResponse.data)
                  }
                } else {
                  throw new Error(response.message || "فشل حذف الإقرار")
                }
              }
            })
          } : undefined}
        />
      )
    }

    // Tax - Payments
    if (panelId === "tax-payments") {
      const getStatusVariant = (status: string) => {
        if (status === 'مكتمل') return 'success'
        if (status === 'فشل' || status === 'ملغي') return 'danger'
        return 'warning'
      }

      const getPaymentMethodText = (method: string) => {
        const map: Record<string, string> = {
          'نقدي': 'نقدي',
          'تحويل بنكي': 'تحويل بنكي',
          'شيك': 'شيك',
          'بطاقة ائتمان': 'بطاقة ائتمان',
          'أخرى': 'أخرى',
        }
        return map[method] || method
      }

      const paymentsData = payments.map((payment) => ({
        id: payment.payment_number || payment.id,
        declaration: payment.contract?.contract_number || '-',
        amount: `${payment.amount.toLocaleString()} جنيه مصري`,
        date: payment.payment_date,
        method: getPaymentMethodText(payment.payment_method),
        status: { 
          type: "badge", 
          text: payment.status || 'معلق', 
          variant: getStatusVariant(payment.status || 'معلق') 
        },
        _original: payment,
      }))

      return (
        <div className="space-y-6">
          <AdvancedFormSection
            title="تسجيل دفعة ضريبية"
            description="قم بتسجيل دفعة ضريبية جديدة"
            fields={[
              {
                name: "paymentNumber",
                label: "رقم الدفعة",
                type: "text",
                placeholder: "أدخل رقم الدفعة",
                required: true,
              },
              {
                name: "contractId",
                label: "رقم العقد (اختياري)",
                type: "select",
                options: contracts.length > 0 ? contracts.map((contract) => ({
                  value: contract.id.toString(),
                  label: contract.contract_number || contract.title,
                })) : [{ value: "", label: "لا يوجد عقود" }],
              },
              {
                name: "amount",
                label: "مبلغ الدفعة",
                type: "number",
                placeholder: "أدخل مبلغ الدفعة",
                required: true,
              },
              {
                name: "paymentDate",
                label: "تاريخ الدفعة",
                type: "date",
                required: true,
              },
              {
                name: "paymentMethod",
                label: "طريقة الدفع",
                type: "select",
                required: true,
                options: [
                  { value: "نقدي", label: "نقدي" },
                  { value: "تحويل بنكي", label: "تحويل بنكي" },
                  { value: "شيك", label: "شيك" },
                  { value: "بطاقة ائتمان", label: "بطاقة ائتمان" },
                  { value: "أخرى", label: "أخرى" },
                ],
              },
              {
                name: "notes",
                label: "ملاحظات",
                type: "textarea",
                placeholder: "أدخل أي ملاحظات",
              },
            ]}
            onSubmit={async (data) => {
              try {
                setIsLoadingPayments(true)
                const response = await paymentApi.create({
                  paymentNumber: data.paymentNumber,
                  contractId: data.contractId ? parseInt(data.contractId) : undefined,
                  amount: parseFloat(data.amount),
                  paymentDate: data.paymentDate,
                  paymentMethod: data.paymentMethod as 'نقدي' | 'تحويل بنكي' | 'شيك' | 'بطاقة ائتمان' | 'أخرى',
                  notes: data.notes || undefined,
                  status: 'معلق',
                })
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تسجيل الدفعة بنجاح", "success")
                  }
                  // Reload payments list
                  const paymentsResponse = await paymentApi.getAll()
                  if (paymentsResponse.success && paymentsResponse.data) {
                    setPayments(paymentsResponse.data)
                  }
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تسجيل الدفعة", "error")
                  }
                }
              } catch (error) {
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
                }
              } finally {
                setIsLoadingPayments(false)
              }
            }}
            submitLabel="تسجيل الدفعة"
          />
          <AdvancedDataTable
            title="سجل المدفوعات"
            tableId="payments-table"
            columns={[
              { header: "رقم الدفعة", accessor: "id" },
              { header: "رقم العقد", accessor: "declaration" },
              { header: "مبلغ الدفعة", accessor: "amount" },
              { header: "تاريخ الدفعة", accessor: "date" },
              { header: "طريقة الدفع", accessor: "method" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={isLoadingPayments ? [] : paymentsData}
            onEdit={hasPermission("payments.create") ? (row) => {
              const payment = row._original || row
              setEditingItem({
                type: 'دفعة',
                data: payment,
                fields: [
                  { key: 'payment_number', label: 'رقم الدفعة', type: 'text', required: true },
                  { key: 'amount', label: 'مبلغ الدفعة', type: 'number', required: true },
                  { key: 'payment_date', label: 'تاريخ الدفعة', type: 'date', required: true },
                  { key: 'payment_method', label: 'طريقة الدفع', type: 'select', options: [
                    { value: 'نقدي', label: 'نقدي' },
                    { value: 'تحويل بنكي', label: 'تحويل بنكي' },
                    { value: 'شيك', label: 'شيك' },
                    { value: 'بطاقة ائتمان', label: 'بطاقة ائتمان' },
                    { value: 'أخرى', label: 'أخرى' },
                  ]},
                  { key: 'status', label: 'الحالة', type: 'select', options: [
                    { value: 'معلق', label: 'معلق' },
                    { value: 'مكتمل', label: 'مكتمل' },
                    { value: 'فشل', label: 'فشل' },
                    { value: 'ملغي', label: 'ملغي' },
                  ]},
                ],
                onSave: async (data) => {
                  const response = await paymentApi.update(payment.id, {
                    paymentNumber: data.payment_number,
                    amount: parseFloat(data.amount),
                    paymentDate: data.payment_date,
                    paymentMethod: data.payment_method,
                    status: data.status,
                  })
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم تحديث الدفعة بنجاح", "success")
                    }
                    const paymentsResponse = await paymentApi.getAll()
                    if (paymentsResponse.success && paymentsResponse.data) {
                      setPayments(paymentsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل تحديث الدفعة")
                  }
                }
              })
            } : undefined}
            onDelete={hasPermission("payments.create") ? (row) => {
              const payment = row._original || row
              setDeletingItem({
                type: 'دفعة',
                data: payment,
                onConfirm: async () => {
                  const response = await paymentApi.delete(payment.id)
                  if (response.success) {
                    if ((window as any).showToast) {
                      ;(window as any).showToast("تم حذف الدفعة بنجاح", "success")
                    }
                    const paymentsResponse = await paymentApi.getAll()
                    if (paymentsResponse.success && paymentsResponse.data) {
                      setPayments(paymentsResponse.data)
                    }
                  } else {
                    throw new Error(response.message || "فشل حذف الدفعة")
                  }
                }
              })
            } : undefined}
          />
        </div>
      )
    }

    // Marketing - Overview
    if (panelId === "marketing-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على التسويق و المبيعات</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن المبيعات والأهداف</p>
          </div>
          <MarketingStats />
        </div>
      )
    }

    // Accounts - Overview
    if (panelId === "accounts-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على الحسابات</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن الإيرادات والمصروفات</p>
          </div>
          <AccountsStats />
        </div>
      )
    }

    // Finance - Customers
    if (panelId === "finance-customers") {
      const handleAddCustomer = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingFinanceCustomers(true)
          const response = await financeCustomerApi.create({
            name: customerFormData.name,
            company: customerFormData.company || undefined,
            taxId: customerFormData.taxId || undefined,
            email: customerFormData.email || undefined,
            phone: customerFormData.phone || undefined,
          })
          if (response.success && response.data) {
            setFinanceCustomers([...financeCustomers, response.data])
            setCustomerFormData({ name: "", company: "", taxId: "", email: "", phone: "" })
            setIsAddCustomerDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة العميل بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "حدث خطأ أثناء إضافة العميل", "error")
            }
          }
          setIsLoadingFinanceCustomers(false)
        } catch (error) {
          setIsLoadingFinanceCustomers(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة العميل", "error")
          }
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">العملاء</h2>
              <p className="text-slate-600">إدارة عملاء النظام المالي</p>
            </div>
            {/* <Button
              onClick={() => setIsAddCustomerDialogOpen(true)}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة عميل جديد
            </Button> */}
          </div>

          <AdvancedDataTable
            title="قائمة العملاء"
            tableId="finance-customers-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "الاسم", accessor: "name" },
              { header: "الشركة", accessor: "company" },
              { header: "الرقم الضريبي", accessor: "taxId" },
              { header: "البريد الإلكتروني", accessor: "email" },
              { header: "رقم الهاتف", accessor: "phone" },
            ]}
            data={financeCustomers.length > 0 ? financeCustomers.map((customer) => ({
              id: customer.id,
              name: customer.name,
              company: customer.company || '-',
              taxId: customer.tax_id || '-',
              email: customer.email || '-',
              phone: customer.phone || '-',
              _original: customer,
            })) : []}
            onView={(row) => {
              const customer = row._original as FinanceCustomer
              setSelectedCustomer(customer)
              setIsCustomerProfileDialogOpen(true)
            }}
          />

          {/* Add Customer Dialog */}
          <Dialog open={isAddCustomerDialogOpen} onOpenChange={setIsAddCustomerDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="h-6 w-6 text-slate-900" />
                  إضافة عميل جديد
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة عميل جديد إلى النظام المالي
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddCustomer}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="customer-name" className="text-sm font-semibold text-slate-700">
                      الاسم <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="customer-name"
                      value={customerFormData.name}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, name: e.target.value })}
                      placeholder="أدخل اسم العميل"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="customer-company" className="text-sm font-semibold text-slate-700">
                      الشركة
                    </Label>
                    <Input
                      id="customer-company"
                      value={customerFormData.company}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, company: e.target.value })}
                      placeholder="أدخل اسم الشركة"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="customer-taxId" className="text-sm font-semibold text-slate-700">
                      الرقم الضريبي
                    </Label>
                    <Input
                      id="customer-taxId"
                      value={customerFormData.taxId}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, taxId: e.target.value })}
                      placeholder="أدخل الرقم الضريبي"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="customer-email" className="text-sm font-semibold text-slate-700">
                      البريد الإلكتروني
                    </Label>
                    <Input
                      id="customer-email"
                      type="email"
                      value={customerFormData.email}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, email: e.target.value })}
                      placeholder="أدخل البريد الإلكتروني"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="customer-phone" className="text-sm font-semibold text-slate-700">
                      رقم الهاتف
                    </Label>
                    <Input
                      id="customer-phone"
                      type="tel"
                      value={customerFormData.phone}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, phone: e.target.value })}
                      placeholder="أدخل رقم الهاتف"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsAddCustomerDialogOpen(false)
                      setCustomerFormData({ name: "", company: "", taxId: "", email: "", phone: "" })
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <UserPlus className="mr-2 h-4 w-4" />
                    إضافة عميل
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Customer Profile Dialog */}
          <Dialog open={isCustomerProfileDialogOpen} onOpenChange={setIsCustomerProfileDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="h-6 w-6 text-slate-900" />
                  معلومات العميل
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  عرض معلومات العميل والفواتير المرتبطة به
                </DialogDescription>
              </DialogHeader>
              {selectedCustomer && (
                <div className="space-y-6 py-4">
                  {/* Customer Information */}
                  <div className="bg-slate-50 p-6 rounded-lg border border-slate-200">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">معلومات العميل</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">الاسم</Label>
                        <p className="text-slate-900 mt-1">{selectedCustomer.name}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">الشركة</Label>
                        <p className="text-slate-900 mt-1">{selectedCustomer.company || '-'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">الرقم الضريبي</Label>
                        <p className="text-slate-900 mt-1">{selectedCustomer.tax_id || '-'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">البريد الإلكتروني</Label>
                        <p className="text-slate-900 mt-1">{selectedCustomer.email || '-'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">رقم الهاتف</Label>
                        <p className="text-slate-900 mt-1">{selectedCustomer.phone || '-'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => {
                        try {
                          sessionStorage.setItem(NEW_INVOICE_CLIENT_STORAGE_KEY, JSON.stringify({
                            id: selectedCustomer.id,
                            name: selectedCustomer.name,
                            code: selectedCustomer.company || "",
                            company: selectedCustomer.company,
                            email: selectedCustomer.email,
                            phone: selectedCustomer.phone,
                          }))
                          setIsCustomerProfileDialogOpen(false)
                          router.push("/work-order/new")
                        } catch (e) {
                          if ((window as any).showToast) (window as any).showToast("حدث خطأ أثناء فتح الصفحة", "error")
                        }
                      }}
                      className="gap-2"
                    >
                      <ClipboardList className="h-4 w-4" />
                      اضافة امر شغل
                    </Button>
                    <Button
                      onClick={() => {
                        setIsCustomerProfileDialogOpen(false)
                        // Reset form and pre-fill with customer information and default company info
                        setInvoiceFormData({
                          invoiceNumber: "",
                          fromName: "Dorra | Print",
                          fromAddress: "76 Ahmed ELZayat, Dokki, Cairo, Egypt",
                          fromPhone: "+201060538209",
                          fromEmail: "dorraprint@gmail.com",
                          fromTaxId: "",
                          toName: selectedCustomer.name,
                          toAddress: selectedCustomer.company || "",
                          toTaxId: selectedCustomer.tax_id || "",
                          toEmail: selectedCustomer.email || "",
                          toPhone: selectedCustomer.phone || "",
                          date: new Date().toISOString().split('T')[0],
                          dueDate: "",
                          currency: "EGP",
                          items: [{ description: "", quantity: "1", unitPrice: "0", total: "0" }],
                          subtotal: "0",
                          tax: "0",
                          discount: "0",
                          total: "0",
                          status: "draft",
                          notes: "",
                          legalPoints: "",
                        })
                        setIsAddInvoiceDialogOpen(true)
                      }}
                      className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                    >
                      <Receipt className="mr-2 h-4 w-4" />
                      إنشاء فاتورة
                    </Button>
                  </div>

                  {/* Invoice History */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل الفواتير</h3>
                    {invoices.filter(inv => inv.to_name === selectedCustomer.name).length > 0 ? (
                      <div className="space-y-2">
                        {invoices
                          .filter(inv => inv.to_name === selectedCustomer.name)
                          .map((invoice) => (
                            <div
                              key={invoice.id}
                              className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors"
                            >
                              <div className="flex-1">
                                <div className="flex items-center gap-3">
                                  <span className="font-semibold text-slate-900">
                                    {invoice.invoice_number}
                                  </span>
                                  <Badge
                                    variant={
                                      invoice.status === 'paid'
                                        ? 'default'
                                        : invoice.status === 'sent'
                                        ? 'secondary'
                                        : invoice.status === 'overdue'
                                        ? 'destructive'
                                        : 'outline'
                                    }
                                  >
                                    {invoice.status === 'paid'
                                      ? 'مدفوعة'
                                      : invoice.status === 'sent'
                                      ? 'مرسلة'
                                      : invoice.status === 'overdue'
                                      ? 'متأخرة'
                                      : invoice.status === 'cancelled'
                                      ? 'ملغاة'
                                      : 'مسودة'}
                                  </Badge>
                                </div>
                                <p className="text-sm text-slate-600 mt-1">
                                  التاريخ: {invoice.date} | المبلغ: {invoice.total.toLocaleString()} جنيه مصري
                                </p>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedInvoice(invoice)
                                  setIsViewInvoiceDialogOpen(true)
                                  setIsCustomerProfileDialogOpen(false)
                                }}
                                className="ml-4"
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                عرض الفاتورة
                              </Button>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-center py-8">لا توجد فواتير مرتبطة بهذا العميل</p>
                    )}
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Finance - Vendors
    if (panelId === "finance-vendors") {
      const handleAddVendor = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingFinanceVendors(true)
          const response = await financeVendorApi.create({
            name: vendorFormData.name,
            company: vendorFormData.company || undefined,
            taxId: vendorFormData.taxId || undefined,
            email: vendorFormData.email || undefined,
            phone: vendorFormData.phone || undefined,
          })
          if (response.success && response.data) {
            setFinanceVendors([...financeVendors, response.data])
            setVendorFormData({ name: "", company: "", taxId: "", email: "", phone: "" })
            setIsAddVendorDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة المورد بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "حدث خطأ أثناء إضافة المورد", "error")
            }
          }
          setIsLoadingFinanceVendors(false)
        } catch (error) {
          setIsLoadingFinanceVendors(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة المورد", "error")
          }
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">الموردين</h2>
              <p className="text-slate-600">إدارة موردي النظام المالي</p>
            </div>
            <Button
              onClick={() => setIsAddVendorDialogOpen(true)}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة مورد جديد
            </Button>
          </div>

          <AdvancedDataTable
            title="قائمة الموردين"
            tableId="finance-vendors-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "الاسم", accessor: "name" },
              { header: "الشركة", accessor: "company" },
              { header: "الرقم الضريبي", accessor: "taxId" },
              { header: "البريد الإلكتروني", accessor: "email" },
              { header: "رقم الهاتف", accessor: "phone" },
            ]}
            data={financeVendors.length > 0 ? financeVendors.map((vendor) => ({
              id: vendor.id,
              name: vendor.name,
              company: vendor.company || '-',
              taxId: vendor.tax_id || '-',
              email: vendor.email || '-',
              phone: vendor.phone || '-',
              _original: vendor,
            })) : []}
            onView={(row) => {
              const vendor = row._original as FinanceVendor
              setSelectedVendor(vendor)
              setIsVendorProfileDialogOpen(true)
            }}
          />

          {/* Add Vendor Dialog */}
          <Dialog open={isAddVendorDialogOpen} onOpenChange={setIsAddVendorDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="h-6 w-6 text-slate-900" />
                  إضافة مورد جديد
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة مورد جديد إلى النظام المالي
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddVendor}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="vendor-name" className="text-sm font-semibold text-slate-700">
                      الاسم <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="vendor-name"
                      value={vendorFormData.name}
                      onChange={(e) => setVendorFormData({ ...vendorFormData, name: e.target.value })}
                      placeholder="أدخل اسم المورد"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="vendor-company" className="text-sm font-semibold text-slate-700">
                      الشركة
                    </Label>
                    <Input
                      id="vendor-company"
                      value={vendorFormData.company}
                      onChange={(e) => setVendorFormData({ ...vendorFormData, company: e.target.value })}
                      placeholder="أدخل اسم الشركة"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="vendor-taxId" className="text-sm font-semibold text-slate-700">
                      الرقم الضريبي
                    </Label>
                    <Input
                      id="vendor-taxId"
                      value={vendorFormData.taxId}
                      onChange={(e) => setVendorFormData({ ...vendorFormData, taxId: e.target.value })}
                      placeholder="أدخل الرقم الضريبي"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="vendor-email" className="text-sm font-semibold text-slate-700">
                      البريد الإلكتروني
                    </Label>
                    <Input
                      id="vendor-email"
                      type="email"
                      value={vendorFormData.email}
                      onChange={(e) => setVendorFormData({ ...vendorFormData, email: e.target.value })}
                      placeholder="أدخل البريد الإلكتروني"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="vendor-phone" className="text-sm font-semibold text-slate-700">
                      رقم الهاتف
                    </Label>
                    <Input
                      id="vendor-phone"
                      type="tel"
                      value={vendorFormData.phone}
                      onChange={(e) => setVendorFormData({ ...vendorFormData, phone: e.target.value })}
                      placeholder="أدخل رقم الهاتف"
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsAddVendorDialogOpen(false)
                      setVendorFormData({ name: "", company: "", taxId: "", email: "", phone: "" })
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <UserPlus className="mr-2 h-4 w-4" />
                    إضافة مورد
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Vendor Profile Dialog */}
          <Dialog open={isVendorProfileDialogOpen} onOpenChange={setIsVendorProfileDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="h-6 w-6 text-slate-900" />
                  معلومات المورد
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  عرض معلومات المورد والفواتير المرتبطة به
                </DialogDescription>
              </DialogHeader>
              {selectedVendor && (
                <div className="space-y-6 py-4">
                  {/* Vendor Information */}
                  <div className="bg-slate-50 p-6 rounded-lg border border-slate-200">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">معلومات المورد</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">الاسم</Label>
                        <p className="text-slate-900 mt-1">{selectedVendor.name}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">الشركة</Label>
                        <p className="text-slate-900 mt-1">{selectedVendor.company || '-'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">الرقم الضريبي</Label>
                        <p className="text-slate-900 mt-1">{selectedVendor.tax_id || '-'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">البريد الإلكتروني</Label>
                        <p className="text-slate-900 mt-1">{selectedVendor.email || '-'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-slate-700">رقم الهاتف</Label>
                        <p className="text-slate-900 mt-1">{selectedVendor.phone || '-'}</p>
                      </div>
                    </div>
                  </div>
                  <SupplierFinancePanel vendorId={selectedVendor.id} />

                  {/* Actions */}
                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        setIsVendorProfileDialogOpen(false)
                        // Reset form and pre-fill with vendor information and company info
                        setInvoiceFormData({
                          invoiceNumber: "",
                          fromName: companySettings.name,
                          fromAddress: companySettings.address,
                          fromPhone: companySettings.phone,
                          fromEmail: companySettings.email,
                          fromTaxId: companySettings.taxId,
                          toName: selectedVendor.name,
                          toAddress: selectedVendor.company || "",
                          toTaxId: selectedVendor.tax_id || "",
                          toEmail: selectedVendor.email || "",
                          toPhone: selectedVendor.phone || "",
                          date: new Date().toISOString().split('T')[0],
                          dueDate: "",
                          currency: "EGP",
                          items: [{ description: "", quantity: "1", unitPrice: "0", total: "0" }],
                          subtotal: "0",
                          tax: "0",
                          discount: "0",
                          total: "0",
                          status: "draft",
                          notes: "",
                          legalPoints: "",
                        })
                        setIsAddInvoiceDialogOpen(true)
                      }}
                      className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                    >
                      <Receipt className="mr-2 h-4 w-4" />
                      إنشاء فاتورة
                    </Button>
                  </div>

                  {/* Invoice History */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">سجل الفواتير</h3>
                    {invoices.filter(inv => inv.from_name === selectedVendor.name).length > 0 ? (
                      <div className="space-y-2">
                        {invoices
                          .filter(inv => inv.from_name === selectedVendor.name)
                          .map((invoice) => (
                            <div
                              key={invoice.id}
                              className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors"
                            >
                              <div className="flex-1">
                                <div className="flex items-center gap-3">
                                  <span className="font-semibold text-slate-900">
                                    {invoice.invoice_number}
                                  </span>
                                  <Badge
                                    variant={
                                      invoice.status === 'paid'
                                        ? 'default'
                                        : invoice.status === 'sent'
                                        ? 'secondary'
                                        : invoice.status === 'overdue'
                                        ? 'destructive'
                                        : 'outline'
                                    }
                                  >
                                    {invoice.status === 'paid'
                                      ? 'مدفوعة'
                                      : invoice.status === 'sent'
                                      ? 'مرسلة'
                                      : invoice.status === 'overdue'
                                      ? 'متأخرة'
                                      : invoice.status === 'cancelled'
                                      ? 'ملغاة'
                                      : 'مسودة'}
                                  </Badge>
                                </div>
                                <p className="text-sm text-slate-600 mt-1">
                                  التاريخ: {invoice.date} | المبلغ: {invoice.total.toLocaleString()} جنيه مصري
                                </p>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedInvoice(invoice)
                                  setIsViewInvoiceDialogOpen(true)
                                  setIsVendorProfileDialogOpen(false)
                                }}
                                className="ml-4"
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                عرض الفاتورة
                              </Button>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-center py-8">لا توجد فواتير مرتبطة بهذا المورد</p>
                    )}
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Finance - VAT TAX
    if (panelId === "finance-vat-tax") {
      const handleAddTax = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingFinanceTaxRecords(true)
          const response = await financeVatTaxRecordApi.create({
            type: taxFormData.type,
            amount: parseFloat(taxFormData.amount),
            date: taxFormData.date,
            description: taxFormData.description || undefined,
          })
          if (response.success && response.data) {
            setFinanceTaxRecords([...financeTaxRecords, response.data])
            setTaxFormData({ type: "", amount: "", date: "", description: "" })
            setIsAddTaxDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة السجل الضريبي بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "حدث خطأ أثناء إضافة السجل الضريبي", "error")
            }
          }
          setIsLoadingFinanceTaxRecords(false)
        } catch (error) {
          setIsLoadingFinanceTaxRecords(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة السجل الضريبي", "error")
          }
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">ضريبة القيمة المضافة</h2>
              <p className="text-slate-600">إدارة السجلات الضريبية</p>
            </div>
            <Button
              onClick={() => setIsAddTaxDialogOpen(true)}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة سجل ضريبي
            </Button>
          </div>

          <AdvancedDataTable
            title="قائمة السجلات الضريبية"
            tableId="finance-tax-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "النوع", accessor: "type" },
              { header: "المبلغ", accessor: "amount" },
              { header: "التاريخ", accessor: "date" },
              { header: "الوصف", accessor: "description" },
            ]}
            data={financeTaxRecords.length > 0 ? financeTaxRecords.map((tax) => ({
              id: tax.id,
              type: tax.type,
              amount: `${tax.amount.toLocaleString()} جنيه مصري`,
              date: tax.date,
              description: tax.description || '-',
              _original: tax,
            })) : []}
          />

          {/* Add Tax Dialog */}
          <Dialog open={isAddTaxDialogOpen} onOpenChange={setIsAddTaxDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="h-6 w-6 text-slate-900" />
                  إضافة سجل ضريبي
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة سجل ضريبي جديد
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddTax}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="tax-type" className="text-sm font-semibold text-slate-700">
                      النوع <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      id="tax-type"
                      value={taxFormData.type}
                      onChange={(e) => setTaxFormData({ ...taxFormData, type: e.target.value })}
                      required
                      className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    >
                      <option value="">اختر النوع</option>
                      <option value="ضريبة مضافة">ضريبة مضافة</option>
                      <option value="ضريبة دخل">ضريبة دخل</option>
                      <option value="ضريبة مبيعات">ضريبة مبيعات</option>
                      <option value="أخرى">أخرى</option>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tax-amount" className="text-sm font-semibold text-slate-700">
                      المبلغ <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="tax-amount"
                      type="number"
                      step="0.01"
                      value={taxFormData.amount}
                      onChange={(e) => setTaxFormData({ ...taxFormData, amount: e.target.value })}
                      placeholder="أدخل المبلغ"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tax-date" className="text-sm font-semibold text-slate-700">
                      التاريخ <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="tax-date"
                      type="date"
                      value={taxFormData.date}
                      onChange={(e) => setTaxFormData({ ...taxFormData, date: e.target.value })}
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tax-description" className="text-sm font-semibold text-slate-700">
                      الوصف
                    </Label>
                    <Textarea
                      id="tax-description"
                      value={taxFormData.description}
                      onChange={(e) => setTaxFormData({ ...taxFormData, description: e.target.value })}
                      placeholder="أدخل وصف السجل الضريبي"
                      className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsAddTaxDialogOpen(false)
                      setTaxFormData({ type: "", amount: "", date: "", description: "" })
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <Receipt className="mr-2 h-4 w-4" />
                    إضافة سجل
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Finance - Cash In/Out
    if (panelId === "finance-cash") {
      const handleAddCash = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingCashTransactions(true)
          const response = await financeCashTransactionApi.create({
            type: cashFormData.type as 'in' | 'out',
            amount: parseFloat(cashFormData.amount),
            date: cashFormData.date,
            description: cashFormData.description || undefined,
            category: cashFormData.category || undefined,
          })
          if (response.success && response.data) {
            // Reload all cash transactions from backend
            const reloadResponse = await financeCashTransactionApi.getAll()
            if (reloadResponse.success && reloadResponse.data) {
              setCashTransactions(reloadResponse.data)
            }
            setCashFormData({ type: "in", amount: "", date: "", description: "", category: "" })
            setIsAddCashDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة المعاملة النقدية بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "حدث خطأ أثناء إضافة المعاملة النقدية", "error")
            }
          }
          setIsLoadingCashTransactions(false)
        } catch (error) {
          setIsLoadingCashTransactions(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة المعاملة النقدية", "error")
          }
        }
      }

      const handleAddCashCategory = () => {
        const value = newCashCategory.trim()
        if (!value) return

        if (!cashCategories.includes(value)) {
          setCashCategories([...cashCategories, value])
        }

        setCashFormData({ ...cashFormData, category: value })
        setNewCashCategory("")

        if ((window as any).showToast) {
          ;(window as any).showToast("تم إضافة الفئة بنجاح", "success")
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">النقد (داخل/خارج)</h2>
              <p className="text-slate-600">إدارة المعاملات النقدية الداخلة والخارجة</p>
            </div>
            <Button
              onClick={() => setIsAddCashDialogOpen(true)}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة معاملة نقدية
            </Button>
          </div>

          <AdvancedDataTable
            title="قائمة المعاملات النقدية"
            tableId="finance-cash-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "النوع", accessor: "type" },
              { header: "المبلغ", accessor: "amount" },
              { header: "التاريخ", accessor: "date" },
              { header: "الفئة", accessor: "category" },
              { header: "الوصف", accessor: "description" },
            ]}
            data={cashTransactions.length > 0 ? cashTransactions.map((cash) => ({
              id: cash.id,
              type: { type: "badge", text: cash.type === 'in' ? 'داخل' : 'خارج', variant: cash.type === 'in' ? 'success' : 'danger' },
              amount: `${cash.amount.toLocaleString()} جنيه مصري`,
              date: cash.date,
              category: cash.category || '-',
              description: cash.description || '-',
              _original: cash,
            })) : []}
          />

          {/* Add Cash Dialog */}
          <Dialog open={isAddCashDialogOpen} onOpenChange={setIsAddCashDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Wallet className="h-6 w-6 text-slate-900" />
                  إضافة معاملة نقدية
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة معاملة نقدية جديدة (داخل أو خارج)
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddCash}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="cash-type" className="text-sm font-semibold text-slate-700">
                      النوع <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      id="cash-type"
                      value={cashFormData.type}
                      onChange={(e) => setCashFormData({ ...cashFormData, type: e.target.value })}
                      required
                      className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    >
                      <option value="in">داخل</option>
                      <option value="out">خارج</option>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cash-amount" className="text-sm font-semibold text-slate-700">
                      المبلغ <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="cash-amount"
                      type="number"
                      step="0.01"
                      value={cashFormData.amount}
                      onChange={(e) => setCashFormData({ ...cashFormData, amount: e.target.value })}
                      placeholder="أدخل المبلغ"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cash-date" className="text-sm font-semibold text-slate-700">
                      التاريخ <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="cash-date"
                      type="date"
                      value={cashFormData.date}
                      onChange={(e) => setCashFormData({ ...cashFormData, date: e.target.value })}
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cash-category" className="text-sm font-semibold text-slate-700">
                      الفئة
                    </Label>
                    <Select
                      id="cash-category"
                      value={cashFormData.category}
                      onChange={(e) => setCashFormData({ ...cashFormData, category: e.target.value })}
                      className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    >
                      <option value="">اختر الفئة</option>
                      {cashCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </Select>
                    <div className="mt-2 flex flex-col sm:flex-row gap-2">
                      <Input
                        id="cash-new-category"
                        value={newCashCategory}
                        onChange={(e) => setNewCashCategory(e.target.value)}
                        placeholder="إضافة فئة جديدة (مثل: مبيعات، مصروفات، إلخ)"
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="whitespace-nowrap"
                        onClick={handleAddCashCategory}
                      >
                        إضافة فئة
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cash-description" className="text-sm font-semibold text-slate-700">
                      الوصف
                    </Label>
                    <Textarea
                      id="cash-description"
                      value={cashFormData.description}
                      onChange={(e) => setCashFormData({ ...cashFormData, description: e.target.value })}
                      placeholder="أدخل وصف المعاملة"
                      className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsAddCashDialogOpen(false)
                      setCashFormData({ type: "in", amount: "", date: "", description: "", category: "" })
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <Wallet className="mr-2 h-4 w-4" />
                    إضافة معاملة
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Finance - Bank Accounts
    if (panelId === "finance-bank-accounts") {
      const handleAddBankAccount = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingBankAccounts(true)
          const response = await financeBankAccountApi.create({
            bankName: bankAccountFormData.bankName,
            accountNumber: bankAccountFormData.accountNumber,
            accountType: bankAccountFormData.accountType,
            balance: parseFloat(bankAccountFormData.balance),
            currency: bankAccountFormData.currency,
            date: bankAccountFormData.date,
            description: bankAccountFormData.description || undefined,
          })
          if (response.success && response.data) {
            // Reload all bank accounts from backend
            const reloadResponse = await financeBankAccountApi.getAll()
            if (reloadResponse.success && reloadResponse.data) {
              setBankAccounts(reloadResponse.data)
            }
            setBankAccountFormData({ bankName: "", accountNumber: "", accountType: "", balance: "", currency: "SAR", date: "", description: "" })
            setIsAddBankAccountDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة حساب البنك بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "حدث خطأ أثناء إضافة حساب البنك", "error")
            }
          }
          setIsLoadingBankAccounts(false)
        } catch (error) {
          setIsLoadingBankAccounts(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة حساب البنك", "error")
          }
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">حسابات البنوك</h2>
              <p className="text-slate-600">إدارة حسابات البنوك والمعاملات المصرفية</p>
            </div>
            <Button
              onClick={() => setIsAddBankAccountDialogOpen(true)}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة حساب بنكي
            </Button>
          </div>

          <AdvancedDataTable
            title="قائمة حسابات البنوك"
            tableId="finance-bank-accounts-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "اسم البنك", accessor: "bankName" },
              { header: "رقم الحساب", accessor: "accountNumber" },
              { header: "نوع الحساب", accessor: "accountType" },
              { header: "الرصيد", accessor: "balance" },
              { header: "العملة", accessor: "currency" },
              { header: "التاريخ", accessor: "date" },
              { header: "الوصف", accessor: "description" },
            ]}
            data={bankAccounts.length > 0 ? bankAccounts.map((account) => ({
              id: account.id,
              bankName: account.bank_name,
              accountNumber: account.account_number,
              accountType: account.account_type,
              balance: `${account.balance.toLocaleString()} ${account.currency}`,
              currency: account.currency,
              date: account.date,
              description: account.description || '-',
              _original: account,
            })) : []}
          />

          {/* Add Bank Account Dialog */}
          <Dialog open={isAddBankAccountDialogOpen} onOpenChange={setIsAddBankAccountDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Wallet className="h-6 w-6 text-slate-900" />
                  إضافة حساب بنكي
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة حساب بنكي جديد
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddBankAccount}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="bank-name" className="text-sm font-semibold text-slate-700">
                      اسم البنك <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="bank-name"
                      value={bankAccountFormData.bankName}
                      onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, bankName: e.target.value })}
                      placeholder="أدخل اسم البنك"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="account-number" className="text-sm font-semibold text-slate-700">
                      رقم الحساب <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="account-number"
                      value={bankAccountFormData.accountNumber}
                      onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, accountNumber: e.target.value })}
                      placeholder="أدخل رقم الحساب"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="account-type" className="text-sm font-semibold text-slate-700">
                      نوع الحساب <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      id="account-type"
                      value={bankAccountFormData.accountType}
                      onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, accountType: e.target.value })}
                      required
                      className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    >
                      <option value="">اختر نوع الحساب</option>
                      <option value="جاري">جاري</option>
                      <option value="توفير">توفير</option>
                      <option value="استثماري">استثماري</option>
                      <option value="قرض">قرض</option>
                      <option value="أخرى">أخرى</option>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="balance" className="text-sm font-semibold text-slate-700">
                        الرصيد <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="balance"
                        type="number"
                        step="0.01"
                        value={bankAccountFormData.balance}
                        onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, balance: e.target.value })}
                        placeholder="أدخل الرصيد"
                        required
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="currency" className="text-sm font-semibold text-slate-700">
                        العملة <span className="text-red-500">*</span>
                      </Label>
                      <Select
                        id="currency"
                        value={bankAccountFormData.currency}
                        onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, currency: e.target.value })}
                        required
                        className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      >
                        <option value="EGP">جنيه مصري (EGP)</option>
                        <option value="USD">دولار أمريكي (USD)</option>
                        <option value="EUR">يورو (EUR)</option>
                        <option value="SAR">ريال سعودي (SAR)</option>
                        <option value="EGP">جنيه مصري (EGP)</option>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bank-date" className="text-sm font-semibold text-slate-700">
                      التاريخ <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="bank-date"
                      type="date"
                      value={bankAccountFormData.date}
                      onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, date: e.target.value })}
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bank-description" className="text-sm font-semibold text-slate-700">
                      الوصف
                    </Label>
                    <Textarea
                      id="bank-description"
                      value={bankAccountFormData.description}
                      onChange={(e) => setBankAccountFormData({ ...bankAccountFormData, description: e.target.value })}
                      placeholder="أدخل وصف الحساب"
                      className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsAddBankAccountDialogOpen(false)
                      setBankAccountFormData({ bankName: "", accountNumber: "", accountType: "", balance: "", currency: "SAR", date: "", description: "" })
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <Wallet className="mr-2 h-4 w-4" />
                    إضافة حساب
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Finance - Chart of Accounts
    if (panelId === "finance-chart-of-accounts") {
      const handleAddChartAccount = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingChartOfAccounts(true)
          const response = await financeChartOfAccountApi.create({
            accountCode: chartAccountFormData.accountCode,
            accountName: chartAccountFormData.accountName,
            accountType: chartAccountFormData.accountType,
            parentAccount: chartAccountFormData.parentAccount || undefined,
            balance: parseFloat(chartAccountFormData.balance),
            date: chartAccountFormData.date,
            description: chartAccountFormData.description || undefined,
          })
          if (response.success && response.data) {
            // Reload all chart of accounts from backend
            const reloadResponse = await financeChartOfAccountApi.getAll()
            if (reloadResponse.success && reloadResponse.data) {
              setChartOfAccounts(reloadResponse.data)
            }
            setChartAccountFormData({ accountCode: "", accountName: "", accountType: "", parentAccount: "", balance: "", date: "", description: "" })
            setIsAddChartAccountDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة الحساب بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "حدث خطأ أثناء إضافة الحساب", "error")
            }
          }
          setIsLoadingChartOfAccounts(false)
        } catch (error) {
          setIsLoadingChartOfAccounts(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة الحساب", "error")
          }
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">دليل الحسابات</h2>
              <p className="text-slate-600">إدارة دليل الحسابات المحاسبية</p>
            </div>
            <Button
              onClick={() => setIsAddChartAccountDialogOpen(true)}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة حساب جديد
            </Button>
          </div>

          <AdvancedDataTable
            title="قائمة الحسابات"
            tableId="finance-chart-of-accounts-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "رمز الحساب", accessor: "accountCode" },
              { header: "اسم الحساب", accessor: "accountName" },
              { header: "نوع الحساب", accessor: "accountType" },
              { header: "الحساب الأب", accessor: "parentAccount" },
              { header: "الرصيد", accessor: "balance" },
              { header: "التاريخ", accessor: "date" },
              { header: "الوصف", accessor: "description" },
            ]}
            data={chartOfAccounts.length > 0 ? chartOfAccounts.map((account) => ({
              id: account.id,
              accountCode: account.account_code,
              accountName: account.account_name,
              accountType: account.account_type,
              parentAccount: account.parent_account || '-',
              balance: `${account.balance.toLocaleString()} جنيه مصري`,
              date: account.date,
              description: account.description || '-',
              _original: account,
            })) : []}
          />

          {/* Add Chart Account Dialog */}
          <Dialog open={isAddChartAccountDialogOpen} onOpenChange={setIsAddChartAccountDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-6 w-6 text-slate-900" />
                  إضافة حساب جديد
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة حساب جديد إلى دليل الحسابات
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddChartAccount}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="account-code" className="text-sm font-semibold text-slate-700">
                      رمز الحساب <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="account-code"
                      value={chartAccountFormData.accountCode}
                      onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, accountCode: e.target.value })}
                      placeholder="أدخل رمز الحساب (مثل: 1001)"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="account-name" className="text-sm font-semibold text-slate-700">
                      اسم الحساب <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="account-name"
                      value={chartAccountFormData.accountName}
                      onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, accountName: e.target.value })}
                      placeholder="أدخل اسم الحساب"
                      required
                      className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="chart-account-type" className="text-sm font-semibold text-slate-700">
                      نوع الحساب <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      id="chart-account-type"
                      value={chartAccountFormData.accountType}
                      onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, accountType: e.target.value })}
                      required
                      className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    >
                      <option value="">اختر نوع الحساب</option>
                      <option value="أصول">أصول</option>
                      <option value="خصوم">خصوم</option>
                      <option value="حقوق ملكية">حقوق ملكية</option>
                      <option value="إيرادات">إيرادات</option>
                      <option value="مصروفات">مصروفات</option>
                      <option value="تكاليف">تكاليف</option>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="parent-account" className="text-sm font-semibold text-slate-700">
                      الحساب الأب
                    </Label>
                    <Select
                      id="parent-account"
                      value={chartAccountFormData.parentAccount}
                      onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, parentAccount: e.target.value })}
                      className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    >
                      <option value="">لا يوجد (حساب رئيسي)</option>
                      {chartOfAccounts.map((account) => (
                        <option key={account.id} value={account.account_name}>
                          {account.account_code} - {account.account_name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="chart-balance" className="text-sm font-semibold text-slate-700">
                        الرصيد <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="chart-balance"
                        type="number"
                        step="0.01"
                        value={chartAccountFormData.balance}
                        onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, balance: e.target.value })}
                        placeholder="أدخل الرصيد"
                        required
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="chart-date" className="text-sm font-semibold text-slate-700">
                        التاريخ <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="chart-date"
                        type="date"
                        value={chartAccountFormData.date}
                        onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, date: e.target.value })}
                        required
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="chart-description" className="text-sm font-semibold text-slate-700">
                      الوصف
                    </Label>
                    <Textarea
                      id="chart-description"
                      value={chartAccountFormData.description}
                      onChange={(e) => setChartAccountFormData({ ...chartAccountFormData, description: e.target.value })}
                      placeholder="أدخل وصف الحساب"
                      className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsAddChartAccountDialogOpen(false)
                      setChartAccountFormData({ accountCode: "", accountName: "", accountType: "", parentAccount: "", balance: "", date: "", description: "" })
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    إضافة حساب
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Finance - Invoices
    if (panelId === "finance-invoices") {
      const calculateInvoiceTotals = (items: any[], tax: string, discount: string) => {
        const subtotal = items.reduce((sum, item) => {
          const qty = parseFloat(item.quantity) || 0
          const price = parseFloat(item.unitPrice) || 0
          return sum + (qty * price)
        }, 0)
        const taxAmount = (subtotal * (parseFloat(tax) || 0)) / 100
        const discountAmount = (subtotal * (parseFloat(discount) || 0)) / 100
        const total = subtotal + taxAmount - discountAmount
        return { subtotal, taxAmount, discountAmount, total }
      }

      const handleItemChange = (index: number, field: string, value: string) => {
        const newItems = [...invoiceFormData.items]
        newItems[index] = { ...newItems[index], [field]: value }
        const qty = parseFloat(newItems[index].quantity) || 0
        const price = parseFloat(newItems[index].unitPrice) || 0
        newItems[index].total = (qty * price).toFixed(2)
        
        const totals = calculateInvoiceTotals(newItems, invoiceFormData.tax, invoiceFormData.discount)
        setInvoiceFormData({
          ...invoiceFormData,
          items: newItems,
          subtotal: totals.subtotal.toFixed(2),
          total: totals.total.toFixed(2),
        })
      }

      const handleAddItem = () => {
        setInvoiceFormData({
          ...invoiceFormData,
          items: [...invoiceFormData.items, { description: "", quantity: "1", unitPrice: "0", total: "0" }]
        })
      }

      const handleRemoveItem = (index: number) => {
        const newItems = invoiceFormData.items.filter((_, i) => i !== index)
        const totals = calculateInvoiceTotals(newItems, invoiceFormData.tax, invoiceFormData.discount)
        setInvoiceFormData({
          ...invoiceFormData,
          items: newItems,
          subtotal: totals.subtotal.toFixed(2),
          total: totals.total.toFixed(2),
        })
      }

      const handleTaxOrDiscountChange = (field: string, value: string) => {
        const totals = calculateInvoiceTotals(invoiceFormData.items, 
          field === 'tax' ? value : invoiceFormData.tax,
          field === 'discount' ? value : invoiceFormData.discount)
        setInvoiceFormData({
          ...invoiceFormData,
          [field]: value,
          subtotal: totals.subtotal.toFixed(2),
          total: totals.total.toFixed(2),
        })
      }

      const handleAddInvoice = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
          setIsLoadingInvoices(true)
          
          // Filter out items with empty descriptions and validate items
          const validItems = invoiceFormData.items
            .filter(item => item.description && item.description.trim() !== '')
            .map(item => {
              const qty = parseFloat(String(item.quantity)) || 0
              const price = parseFloat(String(item.unitPrice)) || 0
              const itemTotal = parseFloat(String(item.total)) || 0
              return {
                description: item.description.trim(),
                quantity: qty,
                unitPrice: price,
                total: itemTotal,
              }
            })
          
          // Ensure at least one valid item
          if (validItems.length === 0) {
            if ((window as any).showToast) {
              ;(window as any).showToast("يجب إضافة على الأقل بند واحد بوصف صحيح", "error")
            }
            setIsLoadingInvoices(false)
            return
          }
          
          const totals = calculateInvoiceTotals(invoiceFormData.items.filter(item => item.description && item.description.trim() !== ''), invoiceFormData.tax, invoiceFormData.discount)
          
          // Prepare the request data with proper formatting
          const requestData = {
            invoiceNumber: invoiceFormData.invoiceNumber || undefined,
            fromName: invoiceFormData.fromName.trim(),
            fromAddress: invoiceFormData.fromAddress?.trim() || undefined,
            fromPhone: invoiceFormData.fromPhone?.trim() || undefined,
            fromEmail: invoiceFormData.fromEmail?.trim() || undefined,
            fromTaxId: invoiceFormData.fromTaxId?.trim() || undefined,
            toName: invoiceFormData.toName.trim(),
            toAddress: invoiceFormData.toAddress?.trim() || undefined,
            toPhone: invoiceFormData.toPhone?.trim() || undefined,
            toEmail: invoiceFormData.toEmail?.trim() || undefined,
            toTaxId: invoiceFormData.toTaxId?.trim() || undefined,
            date: invoiceFormData.date,
            dueDate: invoiceFormData.dueDate || undefined,
            items: validItems,
            subtotal: Number(totals.subtotal.toFixed(2)),
            tax: Number(totals.taxAmount.toFixed(2)),
            discount: Number(totals.discountAmount.toFixed(2)),
            total: Number(totals.total.toFixed(2)),
            status: invoiceFormData.status as any,
            notes: invoiceFormData.notes?.trim() || undefined,
            legalPoints: invoiceFormData.legalPoints?.trim() || undefined,
          }
          
          console.log('Sending invoice data:', JSON.stringify(requestData, null, 2))
          
          const response = await financeInvoiceApi.create(requestData)
          if (response.success && response.data) {
            setInvoices([...invoices, response.data])
            setInvoiceFormData({
              invoiceNumber: "",
              fromName: "",
              fromAddress: "",
              fromPhone: "",
              fromEmail: "",
              fromTaxId: "",
              toName: "",
              toAddress: "",
              toPhone: "",
              toEmail: "",
              toTaxId: "",
              date: "",
              dueDate: "",
              currency: "EGP",
              items: [{ description: "", quantity: "1", unitPrice: "0", total: "0" }],
              subtotal: "0",
              tax: "0",
              discount: "0",
              total: "0",
              status: "draft",
              notes: "",
              legalPoints: "",
            })
            setIsAddInvoiceDialogOpen(false)
            if ((window as any).showToast) {
              ;(window as any).showToast("تم إضافة الفاتورة بنجاح", "success")
            }
          } else {
            // Show detailed validation errors if available
            let errorMessage = response.message || "حدث خطأ أثناء إضافة الفاتورة"
            if (response.errors) {
              const errorKeys = Object.keys(response.errors)
              if (errorKeys.length > 0) {
                const firstError = response.errors[errorKeys[0]]
                if (Array.isArray(firstError) && firstError.length > 0) {
                  errorMessage = firstError[0]
                } else if (typeof firstError === 'string') {
                  errorMessage = firstError
                }
              }
            }
            if ((window as any).showToast) {
              ;(window as any).showToast(errorMessage, "error")
            }
            console.error("Invoice creation error:", response)
            if (requestData) {
              console.error("Request data that failed:", JSON.stringify(requestData, null, 2))
            }
            console.error("Request data that failed:", requestData)
          }
          setIsLoadingInvoices(false)
        } catch (error) {
          setIsLoadingInvoices(false)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء إضافة الفاتورة", "error")
          }
        }
      }

      const handleEditInvoice = (invoice: any) => {
        setSelectedInvoice(invoice)
        // Calculate tax and discount percentages correctly
        const subtotal = invoice.subtotal || 0
        const discountAmount = invoice.discount || 0
        const subtotalAfterDiscount = subtotal - discountAmount
        const taxAmount = invoice.tax || 0
        const taxPercent = subtotalAfterDiscount > 0 ? ((taxAmount / subtotalAfterDiscount) * 100).toFixed(2) : "0"
        const discountPercent = subtotal > 0 ? ((discountAmount / subtotal) * 100).toFixed(2) : "0"
        
        setInvoiceFormData({
          invoiceNumber: invoice.invoice_number || invoice.invoiceNumber || "",
          fromName: invoice.from_name || invoice.fromName || "",
          fromAddress: invoice.from_address || invoice.fromAddress || "",
          fromPhone: invoice.from_phone || invoice.fromPhone || "",
          fromEmail: invoice.from_email || invoice.fromEmail || "",
          fromTaxId: invoice.from_tax_id || invoice.fromTaxId || "",
          toName: invoice.to_name || invoice.toName || "",
          toAddress: invoice.to_address || invoice.toAddress || "",
          toPhone: invoice.to_phone || invoice.toPhone || "",
          toEmail: invoice.to_email || invoice.toEmail || "",
          toTaxId: invoice.to_tax_id || invoice.toTaxId || "",
          date: invoice.date || "",
          dueDate: invoice.due_date || invoice.dueDate || "",
          currency: invoice.currency || "EGP",
          items: invoice.items.map((item: any) => ({
            description: item.description || "",
            quantity: (item.quantity || 0).toString(),
            unitPrice: (item.unit_price || item.unitPrice || 0).toString(),
            total: (item.total || 0).toString(),
          })),
          subtotal: subtotal.toFixed(2),
          tax: taxPercent,
          discount: discountPercent,
          total: invoice.total.toFixed(2),
          status: invoice.status,
          notes: invoice.notes || "",
          legalPoints: invoice.legalPoints || "",
        })
        setIsEditInvoiceDialogOpen(true)
      }

      const handleUpdateInvoice = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedInvoice) return
        
        try {
          const totals = calculateInvoiceTotals(invoiceFormData.items, invoiceFormData.tax, invoiceFormData.discount)
          const validItems = invoiceFormData.items
            .filter(item => item.description.trim() !== "")
            .map(item => ({
              description: item.description.trim(),
              quantity: parseFloat(item.quantity) || 0,
              unitPrice: parseFloat(item.unitPrice) || 0,
              total: parseFloat(item.total) || 0,
            }))
          
          if (validItems.length === 0) {
            if ((window as any).showToast) {
              ;(window as any).showToast("يجب إضافة بند واحد على الأقل", "error")
            }
            return
          }
          
          const requestData = {
            invoiceNumber: invoiceFormData.invoiceNumber || undefined,
            fromName: invoiceFormData.fromName.trim(),
            fromAddress: invoiceFormData.fromAddress?.trim() || undefined,
            fromPhone: invoiceFormData.fromPhone?.trim() || undefined,
            fromEmail: invoiceFormData.fromEmail?.trim() || undefined,
            fromTaxId: invoiceFormData.fromTaxId?.trim() || undefined,
            toName: invoiceFormData.toName.trim(),
            toAddress: invoiceFormData.toAddress?.trim() || undefined,
            toPhone: invoiceFormData.toPhone?.trim() || undefined,
            toEmail: invoiceFormData.toEmail?.trim() || undefined,
            toTaxId: invoiceFormData.toTaxId?.trim() || undefined,
            date: invoiceFormData.date,
            dueDate: invoiceFormData.dueDate || undefined,
            currency: invoiceFormData.currency || "EGP",
            items: validItems,
            subtotal: Number(totals.subtotal.toFixed(2)),
            tax: Number(totals.taxAmount.toFixed(2)),
            discount: Number(totals.discountAmount.toFixed(2)),
            total: Number(totals.total.toFixed(2)),
            status: invoiceFormData.status as any,
            notes: invoiceFormData.notes?.trim() || undefined,
            legalPoints: invoiceFormData.legalPoints?.trim() || undefined,
          }
          
          const response = await financeInvoiceApi.update(selectedInvoice.id, requestData)
          
          if (response.success && response.data) {
            setInvoices(invoices.map(inv => inv.id === selectedInvoice.id ? response.data! : inv))
          setIsEditInvoiceDialogOpen(false)
          setSelectedInvoice(null)
          if ((window as any).showToast) {
            ;(window as any).showToast("تم تحديث الفاتورة بنجاح", "success")
            }
          } else {
            if ((window as any).showToast) {
              ;(window as any).showToast(response.message || "فشل تحديث الفاتورة", "error")
            }
          }
        } catch (error) {
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء تحديث الفاتورة", "error")
          }
        }
      }

      const handleViewInvoice = (invoice: any) => {
        // Get the original invoice data (from _original if it exists, otherwise use invoice directly)
        const originalInvoice = invoice._original || invoice
        
        // Extract status - handle both string and badge object formats
        // If the passed invoice has a badge object as status, get the real status from _original
        let status = 'draft'
        if (invoice._original) {
          // If _original exists, use its status (which should be a string)
          status = invoice._original.status || 'draft'
        } else if (invoice.status) {
          // If no _original, check if status is a string or badge object
          if (typeof invoice.status === 'string') {
            status = invoice.status
          } else if (typeof invoice.status === 'object' && invoice.status.type === 'badge') {
            // If it's a badge object, we need to find the actual status
            // This shouldn't happen if _original exists, but handle it just in case
            status = 'draft'
          } else {
            status = invoice.status
          }
        }
        
        // Ensure invoice has items array and correct field names with safe defaults
        const invoiceToView = {
          ...originalInvoice,
          invoice_number: originalInvoice.invoice_number || originalInvoice.invoiceNumber,
          from_name: originalInvoice.from_name || originalInvoice.fromName,
          from_address: originalInvoice.from_address || originalInvoice.fromAddress,
          from_phone: originalInvoice.from_phone || originalInvoice.fromPhone,
          from_email: originalInvoice.from_email || originalInvoice.fromEmail,
          from_tax_id: originalInvoice.from_tax_id || originalInvoice.fromTaxId,
          to_name: originalInvoice.to_name || originalInvoice.toName,
          to_address: originalInvoice.to_address || originalInvoice.toAddress,
          to_phone: originalInvoice.to_phone || originalInvoice.toPhone,
          to_email: originalInvoice.to_email || originalInvoice.toEmail,
          to_tax_id: originalInvoice.to_tax_id || originalInvoice.toTaxId,
          due_date: originalInvoice.due_date || originalInvoice.dueDate,
          legal_points: originalInvoice.legal_points || originalInvoice.legalPoints,
          items: originalInvoice.items || [],
          subtotal: originalInvoice.subtotal || 0,
          tax: originalInvoice.tax || 0,
          discount: originalInvoice.discount || 0,
          total: originalInvoice.total || 0,
          status: status, // Use the extracted status string
        }
        setSelectedInvoice(invoiceToView)
        setIsViewInvoiceDialogOpen(true)
      }

      const handlePrintInvoice = () => {
        void (async () => {
        if (!selectedInvoice) return

        const invoice = selectedInvoice
        const logoUrl = '/logo.png'
        
        const printContent = `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>فاتورة - ${invoice.invoice_number || invoice.invoiceNumber || 'فاتورة'}</title>
            <style>
              @page {
                size: A4;
                margin: 20mm;
              }
              * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
              }
              body {
                font-family: 'Arial', 'Helvetica', sans-serif;
                color: #1e293b;
                background: #fff;
                padding: 20px;
                position: relative;
              }
              .watermark {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%) rotate(-45deg);
                font-size: 120px;
                color: rgba(0, 0, 0, 0.03);
                font-weight: bold;
                z-index: 0;
                pointer-events: none;
                white-space: nowrap;
              }
              .content {
                position: relative;
                z-index: 1;
              }
              .header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 30px;
                padding-bottom: 20px;
                border-bottom: 2px solid #e2e8f0;
              }
              .logo {
                height: 80px;
                width: auto;
              }
              .invoice-title {
                text-align: left;
              }
              .invoice-title h1 {
                font-size: 32px;
                font-weight: bold;
                color: #0f172a;
                margin-bottom: 5px;
              }
              .invoice-number {
                font-size: 16px;
                color: #64748b;
              }
              .info-section {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 30px;
              }
              .info-box {
                background: #f8fafc;
                padding: 15px;
                border-radius: 8px;
              }
              .info-box h3 {
                font-size: 14px;
                font-weight: bold;
                color: #0f172a;
                margin-bottom: 10px;
              }
              .info-box p {
                font-size: 14px;
                color: #475569;
                margin: 5px 0;
              }
              .dates {
                display: flex;
                justify-content: space-between;
                margin-bottom: 20px;
                padding: 15px;
                background: #f8fafc;
                border-radius: 8px;
              }
              .table-container {
                margin-bottom: 30px;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 20px;
              }
              thead {
                background: linear-gradient(to right, #f8fafc, #f1f5f9);
              }
              th {
                padding: 12px;
                text-align: right;
                font-size: 14px;
                font-weight: bold;
                color: #0f172a;
                border-bottom: 2px solid #e2e8f0;
              }
              td {
                padding: 12px;
                text-align: right;
                font-size: 14px;
                color: #334155;
                border-bottom: 1px solid #e2e8f0;
              }
              tbody tr:hover {
                background: #f8fafc;
              }
              .totals {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 30px;
              }
              .totals-box {
                background: #f8fafc;
                padding: 20px;
                border-radius: 8px;
              }
              .totals-box h3 {
                font-size: 16px;
                font-weight: bold;
                color: #0f172a;
                margin-bottom: 15px;
              }
              .total-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 10px;
                font-size: 14px;
              }
              .total-row.total-final {
                font-size: 18px;
                font-weight: bold;
                padding-top: 10px;
                border-top: 2px solid #e2e8f0;
                color: #0f172a;
              }
              .legal-points {
                margin-top: 30px;
                padding-top: 20px;
                border-top: 2px solid #e2e8f0;
              }
              .legal-points h3 {
                font-size: 16px;
                font-weight: bold;
                color: #0f172a;
                margin-bottom: 10px;
              }
              .legal-points-content {
                background: #f8fafc;
                padding: 15px;
                border-radius: 8px;
                font-size: 12px;
                line-height: 1.8;
                color: #475569;
                white-space: pre-line;
              }
              .status-badge {
                display: inline-block;
                padding: 6px 12px;
                border-radius: 6px;
                font-size: 14px;
                font-weight: bold;
              }
              .status-draft { background: #f1f5f9; color: #475569; }
              .status-sent { background: #fef3c7; color: #92400e; }
              .status-paid { background: #d1fae5; color: #065f46; }
              .status-overdue { background: #fee2e2; color: #991b1b; }
              .status-cancelled { background: #f3f4f6; color: #6b7280; }
              @media print {
                body {
                  padding: 0;
                }
                .no-print {
                  display: none;
                }
              }
            </style>
          </head>
          <body>
            <div class="watermark">DORRA PRINT</div>
            <div class="content">
              <div class="header">
                <div class="invoice-title">
                  <h1>فاتورة</h1>
                  <p class="invoice-number">رقم الفاتورة: <strong>${invoice.invoice_number || invoice.invoiceNumber || 'غير محدد'}</strong></p>
                </div>
                <img src="${logoUrl}" alt="Logo" class="logo" />
              </div>

              <div class="info-section">
                <div class="info-box">
                  <h3>من:</h3>
                  <p><strong>${invoice.from_name || invoice.fromName || ''}</strong></p>
                  ${invoice.from_address || invoice.fromAddress ? `<p>${invoice.from_address || invoice.fromAddress}</p>` : ''}
                  ${invoice.from_phone || invoice.fromPhone ? `<p>هاتف: ${invoice.from_phone || invoice.fromPhone}</p>` : ''}
                  ${invoice.from_email || invoice.fromEmail ? `<p>بريد: ${invoice.from_email || invoice.fromEmail}</p>` : ''}
                  ${invoice.from_tax_id || invoice.fromTaxId ? `<p>الرقم الضريبي: ${invoice.from_tax_id || invoice.fromTaxId}</p>` : ''}
                </div>
                <div class="info-box">
                  <h3>إلى:</h3>
                  <p><strong>${invoice.to_name || invoice.toName || ''}</strong></p>
                  ${invoice.to_address || invoice.toAddress ? `<p>${invoice.to_address || invoice.toAddress}</p>` : ''}
                  ${invoice.to_phone || invoice.toPhone ? `<p>هاتف: ${invoice.to_phone || invoice.toPhone}</p>` : ''}
                  ${invoice.to_email || invoice.toEmail ? `<p>بريد: ${invoice.to_email || invoice.toEmail}</p>` : ''}
                  ${invoice.to_tax_id || invoice.toTaxId ? `<p>الرقم الضريبي: ${invoice.to_tax_id || invoice.toTaxId}</p>` : ''}
                </div>
              </div>

              <div class="dates">
                <p><strong>التاريخ:</strong> ${invoice.date || 'غير محدد'}</p>
                ${invoice.due_date || invoice.dueDate ? `<p><strong>تاريخ الاستحقاق:</strong> ${invoice.due_date || invoice.dueDate}</p>` : ''}
              </div>

              <div class="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>الوصف</th>
                      <th>الكمية</th>
                      <th>سعر الوحدة</th>
                      <th>المجموع</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(invoice.items || []).map((item: any) => `
                      <tr>
                        <td>${item.description || '-'}</td>
                        <td>${item.quantity || 0}</td>
                        <td>${((item.unitPrice || item.unit_price || 0)).toLocaleString()} جنيه مصري</td>
                        <td><strong>${((item.total || 0)).toLocaleString()} جنيه مصري</strong></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>

              <div class="totals">
                <div class="totals-box">
                  <h3>الحسابات:</h3>
                  <div class="total-row">
                    <span>المجموع الفرعي:</span>
                    <span><strong>${((invoice.subtotal || 0)).toLocaleString()} جنيه مصري</strong></span>
                  </div>
                  ${((invoice.tax || 0) > 0) ? `
                    <div class="total-row">
                      <span>الضريبة:</span>
                      <span><strong>${((invoice.tax || 0)).toLocaleString()} جنيه مصري</strong></span>
                    </div>
                  ` : ''}
                  ${((invoice.discount || 0) > 0) ? `
                    <div class="total-row">
                      <span>الخصم:</span>
                      <span><strong>${((invoice.discount || 0)).toLocaleString()} جنيه مصري</strong></span>
                    </div>
                  ` : ''}
                  <div class="total-row total-final">
                    <span>المجموع الكلي:</span>
                    <span>${((invoice.total || 0)).toLocaleString()} جنيه مصري</span>
                  </div>
                </div>
                <div class="totals-box">
                  <h3>الحالة:</h3>
                  <div class="status-badge status-${invoice.status || 'draft'}">
                    ${getStatusLabel(invoice.status || 'draft')}
                  </div>
                  ${invoice.notes ? `
                    <div style="margin-top: 15px;">
                      <h4 style="font-size: 14px; font-weight: bold; margin-bottom: 8px;">ملاحظات:</h4>
                      <p style="font-size: 12px; color: #64748b;">${invoice.notes}</p>
                    </div>
                  ` : ''}
                </div>
              </div>

              ${(invoice.legal_points || invoice.legalPoints) ? `
                <div class="legal-points">
                  <h3>النقاط القانونية والشروط:</h3>
                  <div class="legal-points-content">
                    ${invoice.legal_points || invoice.legalPoints}
                  </div>
                </div>
              ` : ''}
            </div>
          </body>
          </html>
        `

        await printHtmlAuto(printContent, {
          jobName: `فاتورة ${invoice.invoice_number || invoice.invoiceNumber || "فاتورة"}`,
        })
        })()
      }

      const handleExportPDF = async () => {
        try {
          const invoice = selectedInvoice
          if (!invoice) return

          // Create a temporary container for the invoice content
          const tempDiv = document.createElement('div')
          tempDiv.style.position = 'absolute'
          tempDiv.style.left = '-9999px'
          tempDiv.style.width = '210mm' // A4 width
          tempDiv.style.padding = '20mm'
          tempDiv.style.backgroundColor = '#fff'
          tempDiv.style.fontFamily = 'Arial, Helvetica, sans-serif'
          tempDiv.style.direction = 'rtl'
          tempDiv.innerHTML = `
            <div style="position: relative;">
              <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 120px; color: rgba(0, 0, 0, 0.03); font-weight: bold; z-index: 0; pointer-events: none; white-space: nowrap;">DORRA PRINT</div>
              <div style="position: relative; z-index: 1;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #e2e8f0;">
                  <div>
                    <h1 style="font-size: 32px; font-weight: bold; color: #0f172a; margin-bottom: 5px;">فاتورة</h1>
                    <p style="font-size: 16px; color: #64748b;">رقم الفاتورة: <strong>${invoice.invoice_number || invoice.invoiceNumber || 'غير محدد'}</strong></p>
                  </div>
                  <img src="/logo.png" alt="Logo" style="height: 80px; width: auto;" />
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px;">
                  <div style="background: #f8fafc; padding: 15px; border-radius: 8px;">
                    <h3 style="font-size: 14px; font-weight: bold; color: #0f172a; margin-bottom: 10px;">من:</h3>
                    <p style="font-size: 14px; color: #475569; margin: 5px 0;"><strong>${invoice.from_name || invoice.fromName || ''}</strong></p>
                    ${invoice.from_address || invoice.fromAddress ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">${invoice.from_address || invoice.fromAddress}</p>` : ''}
                    ${invoice.from_phone || invoice.fromPhone ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">هاتف: ${invoice.from_phone || invoice.fromPhone}</p>` : ''}
                    ${invoice.from_email || invoice.fromEmail ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">بريد: ${invoice.from_email || invoice.fromEmail}</p>` : ''}
                    ${invoice.from_tax_id || invoice.fromTaxId ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">الرقم الضريبي: ${invoice.from_tax_id || invoice.fromTaxId}</p>` : ''}
                  </div>
                  <div style="background: #f8fafc; padding: 15px; border-radius: 8px;">
                    <h3 style="font-size: 14px; font-weight: bold; color: #0f172a; margin-bottom: 10px;">إلى:</h3>
                    <p style="font-size: 14px; color: #475569; margin: 5px 0;"><strong>${invoice.to_name || invoice.toName || ''}</strong></p>
                    ${invoice.to_address || invoice.toAddress ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">${invoice.to_address || invoice.toAddress}</p>` : ''}
                    ${invoice.to_phone || invoice.toPhone ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">هاتف: ${invoice.to_phone || invoice.toPhone}</p>` : ''}
                    ${invoice.to_email || invoice.toEmail ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">بريد: ${invoice.to_email || invoice.toEmail}</p>` : ''}
                    ${invoice.to_tax_id || invoice.toTaxId ? `<p style="font-size: 14px; color: #475569; margin: 5px 0;">الرقم الضريبي: ${invoice.to_tax_id || invoice.toTaxId}</p>` : ''}
                  </div>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 8px;">
                  <p style="font-size: 14px;"><strong>التاريخ:</strong> ${invoice.date || 'غير محدد'}</p>
                  ${invoice.due_date || invoice.dueDate ? `<p style="font-size: 14px;"><strong>تاريخ الاستحقاق:</strong> ${invoice.due_date || invoice.dueDate}</p>` : ''}
                </div>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                  <thead style="background: linear-gradient(to right, #f8fafc, #f1f5f9);">
                    <tr>
                      <th style="padding: 12px; text-align: right; font-size: 14px; font-weight: bold; color: #0f172a; border-bottom: 2px solid #e2e8f0;">الوصف</th>
                      <th style="padding: 12px; text-align: right; font-size: 14px; font-weight: bold; color: #0f172a; border-bottom: 2px solid #e2e8f0;">الكمية</th>
                      <th style="padding: 12px; text-align: right; font-size: 14px; font-weight: bold; color: #0f172a; border-bottom: 2px solid #e2e8f0;">سعر الوحدة</th>
                      <th style="padding: 12px; text-align: right; font-size: 14px; font-weight: bold; color: #0f172a; border-bottom: 2px solid #e2e8f0;">المجموع</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(invoice.items || []).map((item: any) => `
                      <tr style="border-bottom: 1px solid #e2e8f0;">
                        <td style="padding: 12px; text-align: right; font-size: 14px; color: #334155;">${item.description || '-'}</td>
                        <td style="padding: 12px; text-align: right; font-size: 14px; color: #334155;">${item.quantity || 0}</td>
                        <td style="padding: 12px; text-align: right; font-size: 14px; color: #334155;">${((item.unitPrice || item.unit_price || 0)).toLocaleString()} جنيه مصري</td>
                        <td style="padding: 12px; text-align: right; font-size: 14px; color: #334155; font-weight: bold;">${((item.total || 0)).toLocaleString()} جنيه مصري</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px;">
                  <div style="background: #f8fafc; padding: 20px; border-radius: 8px;">
                    <h3 style="font-size: 16px; font-weight: bold; color: #0f172a; margin-bottom: 15px;">الحسابات:</h3>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;">
                      <span>المجموع الفرعي:</span>
                      <span><strong>${((invoice.subtotal || 0)).toLocaleString()} جنيه مصري</strong></span>
                    </div>
                    ${((invoice.tax || 0) > 0) ? `
                      <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;">
                        <span>الضريبة:</span>
                        <span><strong>${((invoice.tax || 0)).toLocaleString()} جنيه مصري</strong></span>
                      </div>
                    ` : ''}
                    ${((invoice.discount || 0) > 0) ? `
                      <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;">
                        <span>الخصم:</span>
                        <span><strong>${((invoice.discount || 0)).toLocaleString()} جنيه مصري</strong></span>
                      </div>
                    ` : ''}
                    <div style="display: flex; justify-content: space-between; padding-top: 10px; border-top: 2px solid #e2e8f0; font-size: 18px; font-weight: bold; color: #0f172a;">
                      <span>المجموع الكلي:</span>
                      <span>${((invoice.total || 0)).toLocaleString()} جنيه مصري</span>
                    </div>
                  </div>
                  <div style="background: #f8fafc; padding: 20px; border-radius: 8px;">
                    <h3 style="font-size: 16px; font-weight: bold; color: #0f172a; margin-bottom: 15px;">الحالة:</h3>
                    <div style="display: inline-block; padding: 6px 12px; border-radius: 6px; font-size: 14px; font-weight: bold; background: #f1f5f9; color: #475569;">
                      ${getStatusLabel(invoice.status || 'draft')}
                    </div>
                    ${invoice.notes ? `
                      <div style="margin-top: 15px;">
                        <h4 style="font-size: 14px; font-weight: bold; margin-bottom: 8px;">ملاحظات:</h4>
                        <p style="font-size: 12px; color: #64748b;">${invoice.notes}</p>
                      </div>
                    ` : ''}
                  </div>
                </div>
                ${(invoice.legal_points || invoice.legalPoints) ? `
                  <div style="margin-top: 30px; padding-top: 20px; border-top: 2px solid #e2e8f0;">
                    <h3 style="font-size: 16px; font-weight: bold; color: #0f172a; margin-bottom: 10px;">النقاط القانونية والشروط:</h3>
                    <div style="background: #f8fafc; padding: 15px; border-radius: 8px; font-size: 12px; line-height: 1.8; color: #475569; white-space: pre-line;">
                      ${invoice.legal_points || invoice.legalPoints}
                    </div>
                  </div>
                ` : ''}
              </div>
            </div>
          `

          document.body.appendChild(tempDiv)

          // Wait for images to load
          await new Promise(resolve => setTimeout(resolve, 500))

          // Capture the content
          const canvas = await html2canvas(tempDiv, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff',
          })

          // Remove temporary div
          document.body.removeChild(tempDiv)

          // Create PDF
          const imgData = canvas.toDataURL('image/png')
          const pdf = new jsPDF('p', 'mm', 'a4')
          const pdfWidth = pdf.internal.pageSize.getWidth()
          const pdfHeight = pdf.internal.pageSize.getHeight()
          const imgWidth = canvas.width
          const imgHeight = canvas.height
          const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight)
          const imgScaledWidth = imgWidth * ratio
          const imgScaledHeight = imgHeight * ratio
          const xOffset = (pdfWidth - imgScaledWidth) / 2
          const yOffset = 0

          // Add watermark text
          pdf.setTextColor(200, 200, 200)
          pdf.setFontSize(80)
          pdf.setFont('helvetica', 'bold')
          pdf.text('DORRA PRINT', pdfWidth / 2, pdfHeight / 2, {
            angle: -45,
            align: 'center',
            baseline: 'middle'
          })

          // Add the invoice content
          pdf.addImage(imgData, 'PNG', xOffset, yOffset, imgScaledWidth, imgScaledHeight)

          // Save PDF
          const fileName = `فاتورة_${invoice.invoice_number || invoice.invoiceNumber || 'فاتورة'}_${new Date().getTime()}.pdf`
          pdf.save(fileName)

          if ((window as any).showToast) {
            ;(window as any).showToast("تم تصدير الفاتورة كملف PDF بنجاح", "success")
          }
        } catch (error) {
          console.error('Error exporting PDF:', error)
          if ((window as any).showToast) {
            ;(window as any).showToast("حدث خطأ أثناء تصدير PDF", "error")
          }
        }
      }

      const getStatusVariant = (status: string) => {
        switch (status) {
          case 'draft': return 'default'
          case 'sent': return 'warning'
          case 'paid': return 'success'
          case 'overdue': return 'danger'
          case 'cancelled': return 'danger'
          default: return 'default'
        }
      }

      const getStatusLabel = (status: string) => {
        switch (status) {
          case 'draft': return 'مسودة'
          case 'sent': return 'مرسلة'
          case 'paid': return 'مدفوعة'
          case 'overdue': return 'متأخرة'
          case 'cancelled': return 'ملغاة'
          default: return status
        }
      }

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">الفواتير</h2>
              <p className="text-slate-600">إدارة الفواتير والفواتير الصادرة</p>
            </div>
            <Button
              onClick={() => {
                // Reset form with company information
                setInvoiceFormData({
                  invoiceNumber: "",
                  fromName: companySettings.name,
                  fromAddress: companySettings.address,
                  fromPhone: companySettings.phone,
                  fromEmail: companySettings.email,
                  fromTaxId: companySettings.taxId,
                  toName: "",
                  toAddress: "",
                  toPhone: "",
                  toEmail: "",
                  toTaxId: "",
                  date: new Date().toISOString().split('T')[0],
                  dueDate: "",
                  currency: "EGP",
                  items: [{ description: "", quantity: "1", unitPrice: "0", total: "0" }],
                  subtotal: "0",
                  tax: "0",
                  discount: "0",
                  total: "0",
                  status: "draft",
                  notes: "",
                  legalPoints: "",
                })
                setIsAddInvoiceDialogOpen(true)
              }}
              className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              إضافة فاتورة
            </Button>
          </div>

          <AdvancedDataTable
            title="قائمة الفواتير"
            tableId="finance-invoices-table"
            columns={[
              { header: "الرقم", accessor: "id" },
              { header: "رقم الفاتورة", accessor: "invoiceNumber" },
              { header: "من", accessor: "fromName" },
              { header: "إلى", accessor: "toName" },
              { header: "التاريخ", accessor: "date" },
              { header: "المجموع", accessor: "total" },
              { header: "الحالة", accessor: "status" },
            ]}
            data={invoices.length > 0 ? invoices.map((invoice) => ({
              id: invoice.id,
              invoiceNumber: invoice.invoice_number,
              fromName: invoice.from_name,
              toName: invoice.to_name,
              date: invoice.date,
              total: `${invoice.total.toLocaleString()} جنيه مصري`,
              status: { type: "badge", text: getStatusLabel(invoice.status), variant: getStatusVariant(invoice.status) },
              _original: invoice,
            })) : []}
            onEdit={handleEditInvoice}
            onView={handleViewInvoice}
          />

          {/* Add Invoice Dialog */}
          <Dialog open={isAddInvoiceDialogOpen} onOpenChange={setIsAddInvoiceDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="h-6 w-6 text-slate-900" />
                  إضافة فاتورة جديدة
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بإضافة فاتورة جديدة
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddInvoice}>
                <div className="space-y-6 py-4">
                  {/* Invoice Number and Dates */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="invoice-number" className="text-sm font-semibold text-slate-700">
                        رقم الفاتورة
                      </Label>
                      <Input
                        id="invoice-number"
                        value={invoiceFormData.invoiceNumber}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, invoiceNumber: e.target.value })}
                        placeholder="سيتم إنشاؤه تلقائياً"
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="invoice-date" className="text-sm font-semibold text-slate-700">
                        التاريخ <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="invoice-date"
                        type="date"
                        value={invoiceFormData.date}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, date: e.target.value })}
                        required
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="due-date" className="text-sm font-semibold text-slate-700">
                        تاريخ الاستحقاق
                      </Label>
                      <Input
                        id="due-date"
                        type="date"
                        value={invoiceFormData.dueDate}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, dueDate: e.target.value })}
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                  </div>

                  {/* From Information - Read Only */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">من (المرسل)</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="from-name" className="text-sm font-semibold text-slate-700">
                          الاسم <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="from-name"
                          value={invoiceFormData.fromName}
                          readOnly
                          className="rounded-lg border-slate-200 bg-slate-50 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="from-tax-id" className="text-sm font-semibold text-slate-700">
                          الرقم الضريبي
                        </Label>
                        <Input
                          id="from-tax-id"
                          value={invoiceFormData.fromTaxId}
                          readOnly
                          className="rounded-lg border-slate-200 bg-slate-50 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="from-address" className="text-sm font-semibold text-slate-700">
                          العنوان
                        </Label>
                        <Input
                          id="from-address"
                          value={invoiceFormData.fromAddress}
                          readOnly
                          className="rounded-lg border-slate-200 bg-slate-50 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="from-phone" className="text-sm font-semibold text-slate-700">
                          الهاتف
                        </Label>
                        <Input
                          id="from-phone"
                          value={invoiceFormData.fromPhone}
                          readOnly
                          className="rounded-lg border-slate-200 bg-slate-50 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="from-email" className="text-sm font-semibold text-slate-700">
                          البريد الإلكتروني
                        </Label>
                        <Input
                          id="from-email"
                          type="email"
                          value={invoiceFormData.fromEmail}
                          readOnly
                          className="rounded-lg border-slate-200 bg-slate-50 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  {/* To Information */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">إلى (المستلم)</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="to-name" className="text-sm font-semibold text-slate-700">
                          الاسم <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="to-name"
                          value={invoiceFormData.toName}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toName: e.target.value })}
                          required
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="to-tax-id" className="text-sm font-semibold text-slate-700">
                          الرقم الضريبي
                        </Label>
                        <Input
                          id="to-tax-id"
                          value={invoiceFormData.toTaxId}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toTaxId: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="to-address" className="text-sm font-semibold text-slate-700">
                          العنوان
                        </Label>
                        <Input
                          id="to-address"
                          value={invoiceFormData.toAddress}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toAddress: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="to-phone" className="text-sm font-semibold text-slate-700">
                          الهاتف
                        </Label>
                        <Input
                          id="to-phone"
                          value={invoiceFormData.toPhone}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toPhone: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="to-email" className="text-sm font-semibold text-slate-700">
                          البريد الإلكتروني
                        </Label>
                        <Input
                          id="to-email"
                          type="email"
                          value={invoiceFormData.toEmail}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toEmail: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="border-t border-slate-200 pt-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-slate-900">البنود</h3>
                      <Button type="button" onClick={handleAddItem} variant="outline" size="sm">
                        <UserPlus className="mr-2 h-4 w-4" />
                        إضافة بند
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {invoiceFormData.items.map((item, index) => (
                        <div key={index} className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-5 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">الوصف</Label>
                            <Input
                              value={item.description}
                              onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                              placeholder="وصف البند"
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">الكمية</Label>
                            <Input
                              type="number"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">سعر الوحدة</Label>
                            <Input
                              type="number"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">المجموع</Label>
                            <Input
                              value={item.total}
                              readOnly
                              className="rounded-lg border-slate-200 bg-slate-50"
                            />
                          </div>
                          <div className="col-span-1">
                            {invoiceFormData.items.length > 1 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleRemoveItem(index)}
                                className="text-red-600 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Calculations */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">الحسابات</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-tax" className="text-sm font-semibold text-slate-700">
                          الضريبة (%)
                        </Label>
                        <Select
                          id="edit-tax"
                          value={invoiceFormData.tax}
                          onChange={(e) => handleTaxOrDiscountChange('tax', e.target.value)}
                          className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        >
                          {vatRates.length > 0 ? (
                            vatRates.map((rate) => (
                              <option key={rate.id} value={rate.rate.toString()}>
                                {rate.name ? `${rate.name} (${rate.rate}%)` : `${rate.rate}%`}
                              </option>
                            ))
                          ) : (
                            <option value="0">0%</option>
                          )}
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-discount" className="text-sm font-semibold text-slate-700">
                          الخصم (%)
                        </Label>
                        <Select
                          id="edit-discount"
                          value={invoiceFormData.discount}
                          onChange={(e) => handleTaxOrDiscountChange('discount', e.target.value)}
                          className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        >
                          {discountRates.length > 0 ? (
                            discountRates.map((rate) => (
                              <option key={rate.id} value={rate.rate.toString()}>
                                {rate.name ? `${rate.name} (${rate.rate}%)` : `${rate.rate}%`}
                              </option>
                            ))
                          ) : (
                            <option value="0">0%</option>
                          )}
                        </Select>
                      </div>
                    </div>
                    <div className="mt-4 space-y-2 bg-slate-50 p-4 rounded-lg">
                      <div className="flex justify-between">
                        <span className="font-semibold">المجموع الفرعي:</span>
                        <span>{parseFloat(invoiceFormData.subtotal).toLocaleString()} جنيه مصري</span>
                      </div>
                      <div className="flex justify-between">
                        <span>الضريبة:</span>
                        <span>{((parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.tax || "0")) / 100).toLocaleString()} جنيه مصري</span>
                      </div>
                      <div className="flex justify-between">
                        <span>الخصم:</span>
                        <span>{((parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100).toLocaleString()} جنيه مصري</span>
                      </div>
                      <div className="flex justify-between text-lg font-bold border-t border-slate-200 pt-2">
                        <span>المجموع الكلي:</span>
                        <span>{parseFloat(invoiceFormData.total).toLocaleString()} جنيه مصري</span>
                      </div>
                    </div>
                  </div>

                  {/* Status */}
                  <div className="border-t border-slate-200 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="invoice-status" className="text-sm font-semibold text-slate-700">
                        الحالة
                      </Label>
                      <Select
                        id="invoice-status"
                        value={invoiceFormData.status}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, status: e.target.value })}
                        className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      >
                        <option value="draft">مسودة</option>
                        <option value="sent">مرسلة</option>
                        <option value="paid">مدفوعة</option>
                        <option value="overdue">متأخرة</option>
                        <option value="cancelled">ملغاة</option>
                      </Select>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="border-t border-slate-200 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="notes" className="text-sm font-semibold text-slate-700">
                        الملاحظات
                      </Label>
                      <Textarea
                        id="notes"
                        value={invoiceFormData.notes}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, notes: e.target.value })}
                        placeholder="ملاحظات إضافية"
                        className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAddInvoiceDialogOpen(false)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <Receipt className="mr-2 h-4 w-4" />
                    إضافة فاتورة
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Edit Invoice Dialog - Same as Add but with update handler */}
          <Dialog open={isEditInvoiceDialogOpen} onOpenChange={setIsEditInvoiceDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              <DialogHeader className="border-b border-slate-200 pb-4">
                <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Pencil className="h-6 w-6 text-slate-900" />
                  تعديل الفاتورة
                </DialogTitle>
                <DialogDescription className="text-slate-600 mt-2">
                  قم بتعديل بيانات الفاتورة
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleUpdateInvoice}>
                {/* Same form structure as Add Invoice */}
                <div className="space-y-6 py-4">
                  {/* Invoice Number, Dates, and Currency */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-invoice-number" className="text-sm font-semibold text-slate-700">
                        رقم الفاتورة
                      </Label>
                      <Input
                        id="edit-invoice-number"
                        value={invoiceFormData.invoiceNumber}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, invoiceNumber: e.target.value })}
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-invoice-date" className="text-sm font-semibold text-slate-700">
                        التاريخ <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="edit-invoice-date"
                        type="date"
                        value={invoiceFormData.date}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, date: e.target.value })}
                        required
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-due-date" className="text-sm font-semibold text-slate-700">
                        تاريخ الاستحقاق
                      </Label>
                      <Input
                        id="edit-due-date"
                        type="date"
                        value={invoiceFormData.dueDate}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, dueDate: e.target.value })}
                        className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-currency" className="text-sm font-semibold text-slate-700">
                        العملة
                      </Label>
                      <Input
                        id="edit-currency"
                        value={invoiceFormData.currency || "EGP"}
                        readOnly
                        className="rounded-lg border-slate-200 bg-slate-50"
                      />
                    </div>
                  </div>

                  {/* From Information */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">من (المرسل)</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-from-name" className="text-sm font-semibold text-slate-700">
                          الاسم <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="edit-from-name"
                          value={invoiceFormData.fromName}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromName: e.target.value })}
                          required
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-from-tax-id" className="text-sm font-semibold text-slate-700">
                          الرقم الضريبي
                        </Label>
                        <Input
                          id="edit-from-tax-id"
                          value={invoiceFormData.fromTaxId}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromTaxId: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-from-address" className="text-sm font-semibold text-slate-700">
                          العنوان
                        </Label>
                        <Input
                          id="edit-from-address"
                          value={invoiceFormData.fromAddress}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromAddress: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-from-phone" className="text-sm font-semibold text-slate-700">
                          الهاتف
                        </Label>
                        <Input
                          id="edit-from-phone"
                          value={invoiceFormData.fromPhone}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromPhone: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-from-email" className="text-sm font-semibold text-slate-700">
                          البريد الإلكتروني
                        </Label>
                        <Input
                          id="edit-from-email"
                          type="email"
                          value={invoiceFormData.fromEmail}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromEmail: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* To Information */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">إلى (المستلم)</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-to-name" className="text-sm font-semibold text-slate-700">
                          الاسم <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="edit-to-name"
                          value={invoiceFormData.toName}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toName: e.target.value })}
                          required
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-to-tax-id" className="text-sm font-semibold text-slate-700">
                          الرقم الضريبي
                        </Label>
                        <Input
                          id="edit-to-tax-id"
                          value={invoiceFormData.toTaxId}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toTaxId: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-to-address" className="text-sm font-semibold text-slate-700">
                          العنوان
                        </Label>
                        <Input
                          id="edit-to-address"
                          value={invoiceFormData.toAddress}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toAddress: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-to-phone" className="text-sm font-semibold text-slate-700">
                          الهاتف
                        </Label>
                        <Input
                          id="edit-to-phone"
                          value={invoiceFormData.toPhone}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toPhone: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-to-email" className="text-sm font-semibold text-slate-700">
                          البريد الإلكتروني
                        </Label>
                        <Input
                          id="edit-to-email"
                          type="email"
                          value={invoiceFormData.toEmail}
                          onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toEmail: e.target.value })}
                          className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="border-t border-slate-200 pt-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-slate-900">البنود</h3>
                      <Button type="button" onClick={handleAddItem} variant="outline" size="sm">
                        <UserPlus className="mr-2 h-4 w-4" />
                        إضافة بند
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {invoiceFormData.items.map((item, index) => (
                        <div key={index} className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-5 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">الوصف</Label>
                            <Input
                              value={item.description}
                              onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                              placeholder="وصف البند"
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">الكمية</Label>
                            <Input
                              type="number"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">سعر الوحدة</Label>
                            <Input
                              type="number"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-sm font-semibold text-slate-700">المجموع</Label>
                            <Input
                              value={item.total}
                              readOnly
                              className="rounded-lg border-slate-200 bg-slate-50"
                            />
                          </div>
                          <div className="col-span-1">
                            {invoiceFormData.items.length > 1 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleRemoveItem(index)}
                                className="text-red-600 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Calculations */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">الحسابات</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-tax" className="text-sm font-semibold text-slate-700">
                          الضريبة (%)
                        </Label>
                        <Select
                          id="edit-tax"
                          value={invoiceFormData.tax}
                          onChange={(e) => handleTaxOrDiscountChange('tax', e.target.value)}
                          className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        >
                          {vatRates.length > 0 ? (
                            vatRates.map((rate) => (
                              <option key={rate.id} value={rate.rate.toString()}>
                                {rate.name ? `${rate.name} (${rate.rate}%)` : `${rate.rate}%`}
                              </option>
                            ))
                          ) : (
                            <option value="0">0%</option>
                          )}
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-discount" className="text-sm font-semibold text-slate-700">
                          الخصم (%)
                        </Label>
                        <Select
                          id="edit-discount"
                          value={invoiceFormData.discount}
                          onChange={(e) => handleTaxOrDiscountChange('discount', e.target.value)}
                          className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                        >
                          {discountRates.length > 0 ? (
                            discountRates.map((rate) => (
                              <option key={rate.id} value={rate.rate.toString()}>
                                {rate.name ? `${rate.name} (${rate.rate}%)` : `${rate.rate}%`}
                              </option>
                            ))
                          ) : (
                            <option value="0">0%</option>
                          )}
                        </Select>
                      </div>
                    </div>
                    <div className="mt-4 space-y-2 bg-slate-50 p-4 rounded-lg">
                      <div className="flex justify-between">
                        <span className="font-semibold">المجموع الفرعي:</span>
                        <span>{parseFloat(invoiceFormData.subtotal).toLocaleString()} EGP</span>
                      </div>
                      <div className="flex justify-between">
                        <span>الخصم:</span>
                        <span>{((parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100).toLocaleString()} EGP</span>
                      </div>
                      <div className="flex justify-between">
                        <span>المجموع بعد الخصم:</span>
                        <span>{(parseFloat(invoiceFormData.subtotal) - (parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100).toLocaleString()} EGP</span>
                      </div>
                      <div className="flex justify-between">
                        <span>الضريبة:</span>
                        <span>{((parseFloat(invoiceFormData.subtotal) - (parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100) * parseFloat(invoiceFormData.tax || "0") / 100).toLocaleString()} EGP</span>
                      </div>
                      <div className="flex justify-between text-lg font-bold border-t border-slate-200 pt-2">
                        <span>المجموع الكلي:</span>
                        <span>{parseFloat(invoiceFormData.total).toLocaleString()} EGP</span>
                      </div>
                    </div>
                  </div>

                  {/* Status */}
                  <div className="border-t border-slate-200 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-invoice-status" className="text-sm font-semibold text-slate-700">
                        الحالة
                      </Label>
                      <Select
                        id="edit-invoice-status"
                        value={invoiceFormData.status}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, status: e.target.value })}
                        className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      >
                        <option value="draft">مسودة</option>
                        <option value="sent">مرسلة</option>
                        <option value="paid">مدفوعة</option>
                        <option value="overdue">متأخرة</option>
                        <option value="cancelled">ملغاة</option>
                      </Select>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="border-t border-slate-200 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-notes" className="text-sm font-semibold text-slate-700">
                        الملاحظات
                      </Label>
                      <Textarea
                        id="edit-notes"
                        value={invoiceFormData.notes}
                        onChange={(e) => setInvoiceFormData({ ...invoiceFormData, notes: e.target.value })}
                        placeholder="ملاحظات إضافية"
                        className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter className="border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditInvoiceDialogOpen(false)
                      setSelectedInvoice(null)
                    }}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                  >
                    <Pencil className="mr-2 h-4 w-4" />
                    حفظ التعديلات
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* View Invoice Dialog */}
          <Dialog open={isViewInvoiceDialogOpen} onOpenChange={setIsViewInvoiceDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
              {selectedInvoice && (
                <>
                  <DialogHeader className="border-b border-slate-200 pb-4">
                    <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                      <Receipt className="h-6 w-6 text-slate-900" />
                      فاتورة #{selectedInvoice.invoice_number || selectedInvoice.invoiceNumber || 'N/A'}
                    </DialogTitle>
                    <DialogDescription className="text-slate-600 mt-2">
                      تفاصيل الفاتورة
                    </DialogDescription>
                  </DialogHeader>
                  <InvoicePaymentPanel invoiceId={Number(selectedInvoice.id)} clientId={selectedInvoice.client_id ?? null} />
                  <div className="py-6">
                    {/* Invoice Header with Logo */}
                    <div className="relative mb-8">
                      {/* Watermark Logo */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
                        <img
                          src="/logo.png"
                          alt="Logo Watermark"
                          className="h-64 w-64"
                        />
                      </div>
                      
                      {/* Main Logo */}
                      <div className="relative flex items-center justify-between mb-6">
                        <div>
                          <img
                            src="/logo.png"
                            alt="Company Logo"
                            className="h-16 w-auto"
                          />
                        </div>
                        <div className="text-left">
                          <h1 className="text-3xl font-bold text-slate-900 mb-2">فاتورة</h1>
                          <p className="text-lg text-slate-600">رقم الفاتورة: <span className="font-bold">{selectedInvoice.invoice_number || selectedInvoice.invoiceNumber}</span></p>
                        </div>
                      </div>
                    </div>

                    {/* From - To Information */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                      <div className="bg-slate-50 p-4 rounded-lg">
                        <h3 className="font-bold text-slate-900 mb-3">من:</h3>
                        <p className="font-semibold text-slate-900">{selectedInvoice.from_name || selectedInvoice.fromName}</p>
                        {(selectedInvoice.from_address || selectedInvoice.fromAddress) && <p className="text-slate-600">{selectedInvoice.from_address || selectedInvoice.fromAddress}</p>}
                        {(selectedInvoice.from_phone || selectedInvoice.fromPhone) && <p className="text-slate-600">هاتف: {selectedInvoice.from_phone || selectedInvoice.fromPhone}</p>}
                        {(selectedInvoice.from_email || selectedInvoice.fromEmail) && <p className="text-slate-600">بريد: {selectedInvoice.from_email || selectedInvoice.fromEmail}</p>}
                        {(selectedInvoice.from_tax_id || selectedInvoice.fromTaxId) && <p className="text-slate-600">الرقم الضريبي: {selectedInvoice.from_tax_id || selectedInvoice.fromTaxId}</p>}
                      </div>
                      <div className="bg-slate-50 p-4 rounded-lg">
                        <h3 className="font-bold text-slate-900 mb-3">إلى:</h3>
                        <p className="font-semibold text-slate-900">{selectedInvoice.to_name || selectedInvoice.toName}</p>
                        {(selectedInvoice.to_address || selectedInvoice.toAddress) && <p className="text-slate-600">{selectedInvoice.to_address || selectedInvoice.toAddress}</p>}
                        {(selectedInvoice.to_phone || selectedInvoice.toPhone) && <p className="text-slate-600">هاتف: {selectedInvoice.to_phone || selectedInvoice.toPhone}</p>}
                        {(selectedInvoice.to_email || selectedInvoice.toEmail) && <p className="text-slate-600">بريد: {selectedInvoice.to_email || selectedInvoice.toEmail}</p>}
                        {(selectedInvoice.to_tax_id || selectedInvoice.toTaxId) && <p className="text-slate-600">الرقم الضريبي: {selectedInvoice.to_tax_id || selectedInvoice.toTaxId}</p>}
                      </div>
                    </div>

                    {/* Invoice Details */}
                    <div className="mb-6">
                      <div className="flex justify-between items-center mb-4">
                        <p className="text-slate-600">التاريخ: <span className="font-semibold text-slate-900">{selectedInvoice.date}</span></p>
                        {(selectedInvoice.due_date || selectedInvoice.dueDate) && (
                          <p className="text-slate-600">تاريخ الاستحقاق: <span className="font-semibold text-slate-900">{selectedInvoice.due_date || selectedInvoice.dueDate}</span></p>
                        )}
                      </div>
                      
                      {/* Items Table — hide prices for employees */}
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full">
                          <thead className="bg-gradient-to-r from-slate-50 to-slate-100">
                            <tr>
                              <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">الوصف</th>
                              <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">الكمية</th>
                              {!isEmployee && (
                                <>
                                  <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">سعر الوحدة</th>
                                  <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">المجموع</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {(selectedInvoice.items || []).map((item: any, index: number) => (
                              <tr key={index} className="hover:bg-slate-50">
                                <td className="px-4 py-3 text-sm text-slate-700">{item.description || '-'}</td>
                                <td className="px-4 py-3 text-sm text-slate-700">{item.quantity || 0}</td>
                                {!isEmployee && (
                                  <>
                                    <td className="px-4 py-3 text-sm text-slate-700">{((item.unitPrice || item.unit_price || 0)).toLocaleString()} جنيه مصري</td>
                                    <td className="px-4 py-3 text-sm font-semibold text-slate-900">{((item.total || 0)).toLocaleString()} جنيه مصري</td>
                                  </>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Calculations and Status — hide الحسابات for employees */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                      {!isEmployee && (
                        <div className="bg-slate-50 p-4 rounded-lg">
                          <h3 className="font-bold text-slate-900 mb-3">الحسابات:</h3>
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-slate-600">المجموع الفرعي:</span>
                              <span className="font-semibold text-slate-900">{((selectedInvoice.subtotal || 0)).toLocaleString()} جنيه مصري</span>
                            </div>
                            {((selectedInvoice.tax || 0) > 0) && (
                              <div className="flex justify-between">
                                <span className="text-slate-600">الضريبة:</span>
                                <span className="font-semibold text-slate-900">{((selectedInvoice.tax || 0)).toLocaleString()} جنيه مصري</span>
                              </div>
                            )}
                            {((selectedInvoice.discount || 0) > 0) && (
                              <div className="flex justify-between">
                                <span className="text-slate-600">الخصم:</span>
                                <span className="font-semibold text-slate-900">{((selectedInvoice.discount || 0)).toLocaleString()} جنيه مصري</span>
                              </div>
                            )}
                            <div className="flex justify-between text-lg font-bold border-t border-slate-200 pt-2">
                              <span>المجموع الكلي:</span>
                              <span>{((selectedInvoice.total || 0)).toLocaleString()} جنيه مصري</span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="bg-slate-50 p-4 rounded-lg">
                        <h3 className="font-bold text-slate-900 mb-3">الحالة:</h3>
                        <Badge variant={getStatusVariant(selectedInvoice.status || 'draft') as any} className="text-base px-4 py-2">
                          {getStatusLabel(selectedInvoice.status || 'draft')}
                        </Badge>
                        {selectedInvoice.notes && (
                          <div className="mt-4">
                            <h4 className="font-semibold text-slate-900 mb-2">ملاحظات:</h4>
                            <p className="text-slate-600 text-sm">{selectedInvoice.notes}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Legal Points */}
                        {(selectedInvoice.legal_points || selectedInvoice.legalPoints) && (
                          <div className="border-t border-slate-200 pt-6">
                            <h3 className="font-bold text-slate-900 mb-3">النقاط القانونية والشروط:</h3>
                            <div className="bg-slate-50 p-4 rounded-lg">
                              <p className="text-slate-700 whitespace-pre-line text-sm leading-relaxed">{selectedInvoice.legal_points || selectedInvoice.legalPoints}</p>
                            </div>
                          </div>
                        )}
                  </div>
                  <DialogFooter className="border-t border-slate-200 pt-4 flex gap-2">
                    {!isEmployee && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handlePrintInvoice}
                          className="flex items-center gap-2"
                        >
                          <Printer className="h-4 w-4" />
                          طباعة
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleExportPDF}
                          className="flex items-center gap-2"
                        >
                          <FileDown className="h-4 w-4" />
                          تصدير PDF
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsViewInvoiceDialogOpen(false)
                        setSelectedInvoice(null)
                      }}
                    >
                      إغلاق
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        setIsViewInvoiceDialogOpen(false)
                        handleEditInvoice(selectedInvoice)
                      }}
                      className="bg-gradient-to-r from-slate-900 to-slate-700 text-white"
                    >
                      <Pencil className="mr-2 h-4 w-4" />
                      تعديل
                    </Button>
                  </DialogFooter>
                </>
              )}
            </DialogContent>
          </Dialog>
        </div>
      )
    }

    // Suppliers - Overview
    if (panelId === "suppliers-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على الموردين</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن الموردين والتعاقدات</p>
          </div>
          <SuppliersStats />
        </div>
      )
    }

    // Stores - Overview
    if (panelId === "stores-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على المخازن</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن المخازن والمخزون</p>
          </div>
          <StoresStats />
        </div>
      )
    }

    // Machines - Overview
    if (panelId === "machines-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على الماكينات</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن الماكينات وحالتها</p>
          </div>
          <MachinesStats />
        </div>
      )
    }

    // Reports - Overview
    if (panelId === "reports-overview") {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">نظرة عامة على التقارير</h2>
            <p className="text-slate-600">إحصائيات ومعلومات شاملة عن التقارير المولدة</p>
          </div>
          <ReportsStats />
        </div>
      )
    }

    // Public Forms - main tab for employees, or sub-tab (employees-public-forms) for backward compat
    if (panelId === "employees-public-forms" || activeMainTab === "public-forms") {
      const formTypes = [
        {
          type: "leave",
          title: "طلب إجازة",
          fields: [
            { name: "start_date", label: "تاريخ البدء", type: "date" as const, required: true },
            { name: "end_date", label: "تاريخ الانتهاء", type: "date" as const, required: true },
            { name: "reason", label: "السبب", type: "textarea" as const, required: true },
          ],
        },
        {
          type: "overtime",
          title: "طلب عمل إضافي",
          fields: [
            { name: "date", label: "التاريخ", type: "date" as const, required: true },
            { name: "hours", label: "عدد الساعات", type: "number" as const, required: true },
            { name: "reason", label: "السبب", type: "textarea" as const, required: true },
          ],
        },
        {
          type: "advance",
          title: "طلب سلفة",
          fields: [
            { name: "amount", label: "المبلغ", type: "number" as const, required: true },
            { name: "reason", label: "السبب", type: "textarea" as const, required: true },
          ],
        },
        {
          type: "complaint",
          title: "شكوى",
          fields: [
            { name: "subject", label: "الموضوع", type: "text" as const, required: true },
            { name: "description", label: "الوصف", type: "textarea" as const, required: true },
          ],
        },
        {
          type: "suggestion",
          title: "اقتراح",
          fields: [
            { name: "subject", label: "الموضوع", type: "text" as const, required: true },
            { name: "description", label: "الوصف", type: "textarea" as const, required: true },
          ],
        },
        {
          type: "attendance_correction",
          title: "تصحيح حضور",
          fields: [
            { name: "date", label: "التاريخ", type: "date" as const, required: true },
            { name: "check_in", label: "وقت الحضور", type: "time" as const, required: false },
            { name: "check_out", label: "وقت الانصراف", type: "time" as const, required: false },
            { name: "reason", label: "السبب", type: "textarea" as const, required: true },
          ],
        },
      ]

      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">النماذج العامة</h2>
            <p className="text-slate-600">يمكنك إرسال أي من النماذج التالية وسيتم مراجعتها من قبل الإدارة</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {formTypes.map((formType) => (
              <div key={formType.type} className="border border-slate-200 rounded-lg p-6 bg-white shadow-sm">
                <h3 className="text-lg font-semibold text-slate-900 mb-4">{formType.title}</h3>
                <AdvancedFormSection
                  title=""
                  description=""
                  fields={formType.fields}
                  onSubmit={async (data) => {
                    try {
                      const response = await publicFormSubmissionApi.create({
                        form_type: formType.type,
                        form_title: formType.title,
                        form_data: data,
                      })
                      if (response.success) {
                        if ((window as any).showToast) {
                          ;(window as any).showToast("تم إرسال الطلب بنجاح", "success")
                        }
                        // Reload my submissions
                        const mySubsResponse = await publicFormSubmissionApi.getMySubmissions()
                        if (mySubsResponse.success && mySubsResponse.data) {
                          setMyFormSubmissions(mySubsResponse.data)
                        }
                      } else {
                        if ((window as any).showToast) {
                          ;(window as any).showToast(response.message || "فشل إرسال الطلب", "error")
                        }
                      }
                    } catch (error) {
                      if ((window as any).showToast) {
                        ;(window as any).showToast("حدث خطأ في الاتصال بالخادم", "error")
                      }
                    }
                  }}
                  submitLabel="إرسال الطلب"
                />
              </div>
            ))}
          </div>

          {/* My Submissions */}
          <div className="mt-8">
            <h3 className="text-xl font-semibold text-slate-900 mb-4">طلباتي</h3>
            {isLoadingFormSubmissions ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="animate-pulse h-20 bg-slate-200 rounded"></div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {myFormSubmissions.length === 0 ? (
                  <p className="text-slate-500 text-center py-8">لا توجد طلبات</p>
                ) : (
                  myFormSubmissions.map((submission) => (
                    <div key={submission.id} className="border border-slate-200 rounded-lg p-4 bg-white hover:shadow-md transition-shadow cursor-pointer" onClick={() => {
                      setSelectedMySubmission(submission)
                      setIsMySubmissionModalOpen(true)
                    }}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-900">{submission.form_title}</h4>
                          <p className="text-sm text-slate-500 mt-1">
                            {new Date(submission.created_at).toLocaleDateString('ar-SA', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                          {submission.admin_notes && (
                            <p className="text-sm text-slate-600 mt-2">ملاحظات: {submission.admin_notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                          submission.status === 'approved' ? 'bg-green-100 text-green-800' :
                          submission.status === 'rejected' ? 'bg-red-100 text-red-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {submission.status_label || (submission.status === 'approved' ? 'مقبول' : submission.status === 'rejected' ? 'مرفوض' : 'قيد الانتظار')}
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedMySubmission(submission)
                              setIsMySubmissionModalOpen(true)
                          }}
                            className="h-8 px-2 text-blue-600 hover:bg-blue-50"
                        >
                            <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                      </div>
                  </div>
                ))
              )}
            </div>
          )}
          </div>
        </div>
      )
    }

    return (
      <div className="flex h-96 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted">
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-600">لا يوجد محتوى</p>
          <p className="text-sm text-slate-500">اختر قسمًا من القائمة الجانبية</p>
        </div>
      </div>
    )
  }

  const isHomePage = activeMainTab === "home"

  // Filter main tabs based on permissions (can be single permission or array — any of array grants access)
  const getMainTabPermission = (tabId: string): string | string[] | null => {
    const operationsTabPerms = [
      "operations.workOrders.add", "operations.workOrders.edit", "operations.workOrders.delete",
      "operations.generalSettings.add", "operations.generalSettings.edit", "operations.generalSettings.delete",
      "operations.preProduction.add", "operations.preProduction.edit", "operations.preProduction.delete",
      "operations.products.addProduct.add", "operations.products.addProduct.edit", "operations.products.addProduct.delete",
      "operations.products.history.add", "operations.products.history.edit", "operations.products.history.delete",
      "operations.products.specifications.add", "operations.products.specifications.edit", "operations.products.specifications.delete",
      "operations.products.materials.add", "operations.products.materials.edit", "operations.products.materials.delete",
      "operations.products.sizes.add", "operations.products.sizes.edit", "operations.products.sizes.delete",
      "operations.products.covers.add", "operations.products.covers.edit", "operations.products.covers.delete",
      "operations.products.binding.add", "operations.products.binding.edit", "operations.products.binding.delete",
      "operations.products.printerGroups.add", "operations.products.printerGroups.edit", "operations.products.printerGroups.delete",
      // FIX 3: inventory permissions grant access to التشغيل tab
      "operations.inventory.view", "operations.inventory.add", "operations.inventory.edit", "operations.inventory.delete",
    ]
    const permissionMap: Record<string, string | string[]> = {
      operations: operationsTabPerms,
      clients: "clients.view",
      tax: "tax.view",
      reports: "reports.view",
      marketing: "marketing.view",
      accounts: "accounts.view",
      finance: ["finance.view", "finance.dashboard.view", "finance.safes.view"],
      suppliers: "suppliers.view",
      stores: "stores.view",
      machines: "machines.view",
      "company-info": "operations.generalSettings.edit",
      "pending-work-orders": "clients.contract_school_followup",
    }
    return permissionMap[tabId] || null
  }

  const baseFilteredMainTabs = mainTabs.filter((tab) => {
    // Hide tabs that are in the hidden list (do not remove from mainTabs)
    if (HIDDEN_MAIN_TAB_IDS.has(tab.id)) return false

    if (tab.id === "home") return true

    // Admin users see all (non-hidden) tabs (no النماذج العامة for admin)
    if (isAdmin) return true

    // النماذج العامة is added only for employees below, not from mainTabs
    if (tab.id === "public-forms") return false

    // For employees tab, check if user has ANY employee permission
    if (tab.id === "employees") {
      return hasAnyPermission([
        "employees.overview",
        "employees.attendance",
        "employees.create",
        "employees.view",
        "employees.edit",
        "employees.delete",
        "employees.tasks",
        "employees.communication",
        "employees.requests",
        "employees.dues",
        "employees.regulations",
        "employees.reports",
        "employees.performance",
      ])
    }

    // شاشات الماكينات: show for employees who have any screen permission
    if (tab.id === "machine-screens") {
      if (hasAnyPermission([
        "screens.work_orders_tracking",
        "screens.machines_tracking",
        "screens.operations_monitoring",
      ])) return true
      // Also show if employee has any individual machine screen permission
      return userPermissions.some((p) => p.startsWith("screens.machine."))
    }

    const requiredPerm = getMainTabPermission(tab.id)
    // If no permission is mapped, hide the tab (require permission)
    if (!requiredPerm) return false
    if (Array.isArray(requiredPerm)) return hasAnyPermission(requiredPerm)
    return hasPermission(requiredPerm)
  })

  // For employees only: add النماذج العامة as last main tab with icon
  const filteredMainTabs = (isEmployee
    ? [
        ...baseFilteredMainTabs,
        { id: "public-forms", label: "النماذج العامة", icon: <FileText className="h-5 w-5" /> },
      ]
    : baseFilteredMainTabs
  ).map((tab) =>
    tab.id === "pending-work-orders"
      ? { ...tab, badge: pendingWorkOrdersCount }
      : tab
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100/30 to-white overflow-x-hidden">
      <DashboardPathDefaults
        activeMainTab={activeMainTab}
        activeSubtab={activeSubtab}
        subtabs={sidebarData.subtabs}
        onSubtab={setActiveSubtab}
      />
      <div className="flex flex-col overflow-x-hidden">
        <AdvancedHeader />
        <AdvancedMainTabs
          tabs={filteredMainTabs}
          activeTab={activeMainTab}
          onTabChange={handleMainTabChange}
        />
        <div className="flex overflow-x-hidden">
          {!isHomePage && (
            <AdvancedSidebar
              {...sidebarData}
              activeSubtab={activeSubtab}
              activeNestedSubtab={activeNestedSubtab}
              onSubtabChange={handleSubtabChange}
              onNestedSubtabChange={setActiveNestedSubtab}
            />
          )}
          <main className={`${isHomePage ? 'w-full' : 'flex-1'} overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8`}>
            <div className={`mx-auto w-full ${isHomePage ? 'max-w-full px-2 sm:px-4' : 'max-w-7xl'}`}>
              {!isHomePage && hasNestedTabs && (
                hasTwoLevelNested ? (
                  <div className="space-y-4 mb-6">
                    <AdvancedPageNestedTabs
                      tabs={topLevelTabs.map((g) => ({ id: g.id, label: g.label }))}
                      activeTab={activeGroupId}
                      onTabChange={(tabId) => {
                        const g = topLevelTabs.find((x) => x.id === tabId)
                        const first = g?.nested?.[0] as NestedItem | undefined
                        if (first?.nested?.length) setActiveNestedSubtab(first.nested[0].id)
                        else if (first) setActiveNestedSubtab(first.id)
                      }}
                      visible={true}
                    />
                    <AdvancedPageNestedTabs
                      tabs={leafTabs.map((t) => ({ id: t.id, label: t.label, disabled: (t as NestedItem).disabled }))}
                      activeTab={activeLeafTabId}
                      onTabChange={(tabId) => {
                        const tab = leafTabs.find((t) => t.id === tabId) as NestedItem | undefined
                        if (tab?.disabled) return
                        if (tab?.nested?.length) setActiveNestedSubtab(tab.nested[0].id)
                        else setActiveNestedSubtab(tabId)
                      }}
                      visible={leafTabs.length > 0}
                    />
                    {hasThreeLevelNested && thirdLevelTabs.length > 0 && (
                      <AdvancedPageNestedTabs
                        tabs={thirdLevelTabs}
                        activeTab={activeNestedSubtab}
                        onTabChange={setActiveNestedSubtab}
                        visible={true}
                      />
                    )}
                  </div>
                ) : (
                  <AdvancedPageNestedTabs
                    tabs={currentSubtab!.nested!}
                    activeTab={activeNestedSubtab}
                    onTabChange={setActiveNestedSubtab}
                    visible={hasNestedTabs}
                  />
                )
              )}
              <div className="animate-fade-in w-full">
                {activeMainTab === "operations" && (
                  <OperationsUserJourney
                    subtab={activeSubtab}
                    nestedSubtab={activeNestedSubtab}
                  />
                )}
                {renderContent()}
              </div>
            </div>
          </main>
        </div>
      </div>
      {/* Global Edit Dialog */}
      {editingItem && editingItem.fields && editingItem.onSave && (
        <EditDialog
          isOpen={true}
          onClose={() => setEditingItem(null)}
          onSave={editingItem.onSave}
          title={`تعديل ${editingItem.type}`}
          fields={editingItem.fields}
          initialData={editingItem.data}
        />
      )}
      {/* Global Delete Dialog */}
      {deletingItem && deletingItem.onConfirm && (
        <DeleteDialog
          isOpen={true}
          onClose={() => setDeletingItem(null)}
          onConfirm={deletingItem.onConfirm}
          title={`حذف ${deletingItem.type}`}
          itemName={deletingItem.data.name || deletingItem.data.title || deletingItem.data.full_name || deletingItem.data.id}
        />
      )}
      {viewingProduct && (
        <ProductDetailModal
          product={viewingProduct}
          open={!!viewingProduct}
          onClose={() => setViewingProduct(null)}
          onEdit={() => {
            setEditingProduct(viewingProduct)
            setViewingProduct(null)
          }}
          onDelete={() => {
            const p = viewingProduct
            if (!p?.id) return
            setDeletingItem({
              type: "منتج",
              data: { id: p.id, name: p.name || "المنتج" },
              onConfirm: async () => {
                const response = await productApi.delete(p.id)
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم حذف المنتج بنجاح", "success")
                  }
                  await loadProducts()
                  setViewingProduct(null)
                } else {
                  throw new Error(response.message || "فشل حذف المنتج")
                }
              },
            })
          }}
        />
      )}
      {/* Product Edit Dialog - uses same form as Add Product */}
      {editingProduct && (
        <Dialog open={true} onOpenChange={(open) => { if (!open) setEditingProduct(null) }}>
          <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto bg-gradient-to-br from-slate-50 to-white border border-slate-200 shadow-2xl">
            <DialogHeader className="border-b border-slate-200 pb-4 bg-gradient-to-r from-slate-900 to-slate-700 text-white rounded-t-lg -m-6 mb-4 p-6">
              <DialogTitle className="text-2xl font-bold text-white flex items-center gap-3">
                <div className="p-2 bg-white/10 rounded-lg">
                  <Pencil className="h-6 w-6" />
                </div>
                تعديل المنتج
              </DialogTitle>
            </DialogHeader>
            <AddProductForm
              initialProduct={editingProduct}
              productId={editingProduct.id}
              onSubmit={async (data) => {
                const response = await productApi.update(editingProduct.id, data as UpdateProductData)
                if (response.success) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم تحديث المنتج بنجاح", "success")
                  }
                  setEditingProduct(null)
                  await loadProducts()
                } else {
                  if ((window as any).showToast) {
                    ;(window as any).showToast(response.message || "فشل تحديث المنتج", "error")
                  }
                }
              }}
            />
            <DialogFooter className="border-t border-slate-200 pt-4">
              <Button variant="outline" onClick={() => setEditingProduct(null)}>
                إلغاء
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {/* Employee Submission Detail Modal */}
      {selectedMySubmission && (
        <Dialog open={isMySubmissionModalOpen} onOpenChange={setIsMySubmissionModalOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
            <DialogHeader className="border-b border-slate-200 pb-4">
              <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <FileQuestion className="h-6 w-6 text-slate-900" />
                {selectedMySubmission.form_title}
              </DialogTitle>
              <DialogDescription className="text-slate-600 mt-2">
                تفاصيل طلبك
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6 py-4">
              {/* Request Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border border-slate-200 bg-slate-50">
                  <CardContent className="p-4">
                    <p className="text-sm font-medium text-slate-600 mb-2">نوع الطلب</p>
                    <p className="text-lg font-bold text-slate-900">{selectedMySubmission.form_title}</p>
                  </CardContent>
                </Card>
                <Card className="border border-slate-200 bg-slate-50">
                  <CardContent className="p-4">
                    <p className="text-sm font-medium text-slate-600 mb-2">تاريخ الإرسال</p>
                    <p className="text-lg font-bold text-slate-900">
                      {new Date(selectedMySubmission.created_at).toLocaleDateString('ar-SA', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border border-slate-200 bg-white md:col-span-2">
                  <CardContent className="p-4">
                    <p className="text-sm font-medium text-slate-600 mb-2">الحالة</p>
                    <Badge 
                      variant="outline" 
                      className={`border font-semibold ${
                        selectedMySubmission.status === 'pending' ? 'bg-yellow-50 text-yellow-800 border-yellow-200' :
                        selectedMySubmission.status === 'approved' ? 'bg-green-50 text-green-800 border-green-200' :
                        'bg-red-50 text-red-800 border-red-200'
                      }`}
                    >
                      {selectedMySubmission.status_label || (selectedMySubmission.status === 'approved' ? 'مقبول' : selectedMySubmission.status === 'rejected' ? 'مرفوض' : 'قيد الانتظار')}
                    </Badge>
                  </CardContent>
                </Card>
              </div>

              <Separator className="bg-slate-200" />

              {/* Form Data */}
              <Card className="border border-slate-200 bg-white">
                <CardHeader className="border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-5 w-5 text-slate-900" />
                    <h3 className="text-lg font-bold text-slate-900">بيانات الطلب</h3>
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Object.entries(selectedMySubmission.form_data || {}).map(([key, value]) => (
                      <Card key={key} className="border border-slate-200 bg-slate-50">
                        <CardContent className="p-4">
                          <p className="text-sm font-medium text-slate-600 mb-2">{key}</p>
                          <p className="text-base font-bold text-slate-900">{String(value) || '-'}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Admin Notes if available */}
              {selectedMySubmission.admin_notes && (
                <>
                  <Separator className="bg-slate-200" />
                  <Card className="border border-slate-200 bg-white">
                    <CardHeader className="border-b border-slate-200">
                      <h4 className="text-sm font-bold text-slate-900">ملاحظات الإدارة</h4>
                    </CardHeader>
                    <CardContent className="p-4">
                      <p className="text-sm text-slate-700">{selectedMySubmission.admin_notes}</p>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>

            <DialogFooter className="border-t border-slate-200 pt-4">
              <Button
                onClick={() => setIsMySubmissionModalOpen(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold"
              >
                إغلاق
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* مكافآتي - Rewards detail popup (for employee dashboard overview) */}
      <Dialog open={isRewardsDetailModalOpen} onOpenChange={setIsRewardsDetailModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
          <DialogHeader className="border-b border-slate-200 pb-4">
            <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Award className="h-6 w-6 text-green-600" />
              مكافآتي — سجل المكافآت
            </DialogTitle>
            <DialogDescription className="text-slate-600 mt-1">
              تفاصيل جميع المكافآت المسجلة لك
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {(() => {
              const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
              const currentEmployee = employees.find((emp: Employee) => emp.email === user.email)
              const currentEmployeeId = currentEmployee?.id
              const myRewards = currentEmployeeId ? rewards.filter((r: { employee_id: number }) => r.employee_id === currentEmployeeId) : []
              const getStatusLabel = (status: string, statusLabel?: string) => statusLabel || (status === "approved" ? "مقبول" : status === "paid" ? "مدفوع" : "قيد الانتظار")
              const getStatusClass = (status: string) => status === "approved" || status === "paid" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
              if (isLoadingRewards) {
                return (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse h-14 bg-slate-200 rounded" />
                    ))}
                  </div>
                )
              }
              if (myRewards.length === 0) {
                return (
                  <p className="text-center text-slate-500 py-8">لا توجد مكافآت مسجلة</p>
                )
              }
              return (
                <div className="space-y-4">
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-right">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">الرقم</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">نوع المكافأة</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">المبلغ</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">السبب</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">التاريخ</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {myRewards.map((reward: { id: number; reward_type: string; amount?: number; reason: string; date: string; status: string; status_label?: string }) => (
                          <tr key={reward.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-900">{reward.id}</td>
                            <td className="px-4 py-3 text-slate-700">{reward.reward_type || "—"}</td>
                            <td className="px-4 py-3 text-slate-700">{reward.amount != null ? `${reward.amount} ج.م` : "—"}</td>
                            <td className="px-4 py-3 text-slate-700 max-w-[200px] truncate" title={reward.reason}>{reward.reason || "—"}</td>
                            <td className="px-4 py-3 text-slate-600">{reward.date || "—"}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusClass(reward.status)}`}>
                                {getStatusLabel(reward.status, reward.status_label)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })()}
          </div>
          <DialogFooter className="border-t border-slate-200 pt-4">
            <Button onClick={() => setIsRewardsDetailModalOpen(false)} className="bg-slate-900 hover:bg-slate-800 text-white">
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* جزاءاتي - Sanctions detail popup (for employee dashboard overview) */}
      <Dialog open={isSanctionsDetailModalOpen} onOpenChange={setIsSanctionsDetailModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
          <DialogHeader className="border-b border-slate-200 pb-4">
            <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              جزاءاتي — سجل الجزاءات
            </DialogTitle>
            <DialogDescription className="text-slate-600 mt-1">
              تفاصيل جميع الجزاءات المسجلة لك
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {(() => {
              const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}") : {}
              const currentEmployee = employees.find((emp: Employee) => emp.email === user.email)
              const currentEmployeeId = currentEmployee?.id
              const mySanctions = currentEmployeeId ? sanctions.filter((s: { employee_id: number }) => s.employee_id === currentEmployeeId) : []
              const getStatusLabel = (status: string, statusLabel?: string) => statusLabel || (status === "approved" ? "مقبول" : status === "applied" ? "مُطبّق" : "قيد الانتظار")
              const getStatusClass = (status: string) => status === "approved" || status === "applied" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"
              if (isLoadingSanctions) {
                return (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse h-14 bg-slate-200 rounded" />
                    ))}
                  </div>
                )
              }
              if (mySanctions.length === 0) {
                return (
                  <p className="text-center text-slate-500 py-8">لا توجد جزاءات مسجلة</p>
                )
              }
              return (
                <div className="space-y-4">
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-right">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">الرقم</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">نوع الجزاء</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">السبب</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">التاريخ</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mySanctions.map((sanction: { id: number; sanction_type: string; reason: string; date: string; status: string; status_label?: string }) => (
                          <tr key={sanction.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-900">{sanction.id}</td>
                            <td className="px-4 py-3 text-slate-700">{sanction.sanction_type || "—"}</td>
                            <td className="px-4 py-3 text-slate-700 max-w-[240px] truncate" title={sanction.reason}>{sanction.reason || "—"}</td>
                            <td className="px-4 py-3 text-slate-600">{sanction.date || "—"}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusClass(sanction.status)}`}>
                                {getStatusLabel(sanction.status, sanction.status_label)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })()}
          </div>
          <DialogFooter className="border-t border-slate-200 pt-4">
            <Button onClick={() => setIsSanctionsDetailModalOpen(false)} className="bg-slate-900 hover:bg-slate-800 text-white">
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* اجازاتي - Leaves detail popup (for employee dashboard overview) */}
      <Dialog open={isLeavesDetailModalOpen} onOpenChange={setIsLeavesDetailModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
          <DialogHeader className="border-b border-slate-200 pb-4">
            <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="h-6 w-6 text-amber-600" />
              اجازاتي — سجل الإجازات والطلبات
            </DialogTitle>
            <DialogDescription className="text-slate-600 mt-1">
              تفاصيل طلبات الإجازة والإذن المسجلة لك
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {(() => {
              const leaveTypes = ["leave", "day_off", "sick_leave"]
              const myLeaves = myFormSubmissions.filter((s) => leaveTypes.includes(s.form_type))
              const getStatusLabel = (status: string, statusLabel?: string) =>
                statusLabel || (status === "approved" ? "مقبول" : status === "rejected" ? "مرفوض" : "قيد الانتظار")
              const getStatusClass = (status: string) =>
                status === "approved" ? "bg-green-100 text-green-800" : status === "rejected" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"
              if (isLoadingFormSubmissions) {
                return (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse h-14 bg-slate-200 rounded" />
                    ))}
                  </div>
                )
              }
              if (myLeaves.length === 0) {
                return <p className="text-center text-slate-500 py-8">لا توجد طلبات إجازة أو إذن مسجلة</p>
              }
              return (
                <div className="space-y-4">
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-right">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">العنوان</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">نوع الطلب</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">التاريخ</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700">الحالة</th>
                          <th className="px-4 py-3 text-sm font-semibold text-slate-700 w-20">عرض</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {myLeaves.map((sub) => (
                          <tr key={sub.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-900">{sub.form_title || "—"}</td>
                            <td className="px-4 py-3 text-slate-700">
                              {sub.form_type === "day_off" ? "إجازة" : sub.form_type === "sick_leave" ? "إجازة مرضية" : "إجازة / إذن"}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {new Date(sub.created_at).toLocaleDateString("ar-SA", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusClass(sub.status)}`}>
                                {getStatusLabel(sub.status, sub.status_label)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                                onClick={() => {
                                  setSelectedMySubmission(sub)
                                  setIsLeavesDetailModalOpen(false)
                                  setIsMySubmissionModalOpen(true)
                                }}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })()}
          </div>
          <DialogFooter className="border-t border-slate-200 pt-4">
            <Button onClick={() => setIsLeavesDetailModalOpen(false)} className="bg-slate-900 hover:bg-slate-800 text-white">
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Regulation info modal - اللوائح عرض التفاصيل */}
      <Dialog open={isRegulationModalOpen} onOpenChange={(open) => { if (!open) { setIsRegulationModalOpen(false); setSelectedRegulation(null) } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
          <DialogHeader className="border-b border-slate-200 pb-4">
            <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="h-6 w-6 text-blue-600" />
              {selectedRegulation?.title}
            </DialogTitle>
            {selectedRegulation?.type && (
              <DialogDescription className="text-slate-600 mt-1">
                {selectedRegulation.type}
              </DialogDescription>
            )}
          </DialogHeader>
          {selectedRegulation && (
            <div className="py-4">
              <div className="prose prose-slate max-w-none text-slate-700">
                <div
                  className="bg-slate-50 border border-slate-200 rounded-lg p-6 text-right"
                  dangerouslySetInnerHTML={{ __html: selectedRegulation.content || selectedRegulation.description || "" }}
                />
              </div>
            </div>
          )}
          <DialogFooter className="border-t border-slate-200 pt-4">
            <Button onClick={() => { setIsRegulationModalOpen(false); setSelectedRegulation(null) }} className="bg-slate-900 hover:bg-slate-800 text-white">
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Invoice Dialog - Available from all finance panels */}
      {activeMainTab === "finance" && (
        <>
          {/* Invoice handlers - defined here to be accessible from all finance panels */}
          {(() => {
            const calculateInvoiceTotals = (items: any[], tax: string, discount: string) => {
              const subtotal = items.reduce((sum, item) => {
                const qty = parseFloat(item.quantity) || 0
                const price = parseFloat(item.unitPrice) || 0
                return sum + (qty * price)
              }, 0)
              // Apply discount first on subtotal
              const discountAmount = (subtotal * (parseFloat(discount) || 0)) / 100
              const subtotalAfterDiscount = subtotal - discountAmount
              // Then calculate VAT on the discounted amount
              const taxAmount = (subtotalAfterDiscount * (parseFloat(tax) || 0)) / 100
              const total = subtotalAfterDiscount + taxAmount
              return { subtotal, taxAmount, discountAmount, total }
            }

            const handleItemChange = (index: number, field: string, value: string) => {
              const newItems = [...invoiceFormData.items]
              newItems[index] = { ...newItems[index], [field]: value }
              const qty = parseFloat(newItems[index].quantity) || 0
              const price = parseFloat(newItems[index].unitPrice) || 0
              newItems[index].total = (qty * price).toFixed(2)
              
              const totals = calculateInvoiceTotals(newItems, invoiceFormData.tax, invoiceFormData.discount)
              setInvoiceFormData({
                ...invoiceFormData,
                items: newItems,
                subtotal: totals.subtotal.toFixed(2),
                total: totals.total.toFixed(2),
              })
            }

            const handleAddItem = () => {
              setInvoiceFormData({
                ...invoiceFormData,
                items: [...invoiceFormData.items, { description: "", quantity: "1", unitPrice: "0", total: "0" }]
              })
            }

            const handleRemoveItem = (index: number) => {
              const newItems = invoiceFormData.items.filter((_, i) => i !== index)
              const totals = calculateInvoiceTotals(newItems, invoiceFormData.tax, invoiceFormData.discount)
              setInvoiceFormData({
                ...invoiceFormData,
                items: newItems,
                subtotal: totals.subtotal.toFixed(2),
                total: totals.total.toFixed(2),
              })
            }

            const handleTaxOrDiscountChange = (field: string, value: string) => {
              const totals = calculateInvoiceTotals(invoiceFormData.items, 
                field === 'tax' ? value : invoiceFormData.tax,
                field === 'discount' ? value : invoiceFormData.discount)
              setInvoiceFormData({
                ...invoiceFormData,
                [field]: value,
                subtotal: totals.subtotal.toFixed(2),
                total: totals.total.toFixed(2),
              })
            }

            const handleAddInvoice = async (e: React.FormEvent) => {
              e.preventDefault()
              try {
                setIsLoadingInvoices(true)
                
                const validItems = invoiceFormData.items
                  .filter(item => item.description && item.description.trim() !== '')
                  .map(item => {
                    const qty = parseFloat(String(item.quantity)) || 0
                    const price = parseFloat(String(item.unitPrice)) || 0
                    const itemTotal = parseFloat(String(item.total)) || 0
                    return {
                      description: item.description.trim(),
                      quantity: qty,
                      unitPrice: price,
                      total: itemTotal,
                    }
                  })
                
                if (validItems.length === 0) {
                  if ((window as any).showToast) {
                    ;(window as any).showToast("يجب إضافة على الأقل بند واحد بوصف صحيح", "error")
                  }
                  setIsLoadingInvoices(false)
                  return
                }
                
                const totals = calculateInvoiceTotals(invoiceFormData.items.filter(item => item.description && item.description.trim() !== ''), invoiceFormData.tax, invoiceFormData.discount)
                
                const requestData = {
                  invoiceNumber: invoiceFormData.invoiceNumber || undefined,
                  fromName: invoiceFormData.fromName.trim(),
                  fromAddress: invoiceFormData.fromAddress?.trim() || undefined,
                  fromPhone: invoiceFormData.fromPhone?.trim() || undefined,
                  fromEmail: invoiceFormData.fromEmail?.trim() || undefined,
                  fromTaxId: invoiceFormData.fromTaxId?.trim() || undefined,
                  toName: invoiceFormData.toName.trim(),
                  toAddress: invoiceFormData.toAddress?.trim() || undefined,
                  toPhone: invoiceFormData.toPhone?.trim() || undefined,
                  toEmail: invoiceFormData.toEmail?.trim() || undefined,
                  toTaxId: invoiceFormData.toTaxId?.trim() || undefined,
                  date: invoiceFormData.date,
                  dueDate: invoiceFormData.dueDate || undefined,
                  currency: invoiceFormData.currency || "EGP",
                  items: validItems,
                  subtotal: Number(totals.subtotal.toFixed(2)),
                  tax: Number(totals.taxAmount.toFixed(2)),
                  discount: Number(totals.discountAmount.toFixed(2)),
                  total: Number(totals.total.toFixed(2)),
                  status: invoiceFormData.status as any,
                  notes: invoiceFormData.notes?.trim() || undefined,
                  legalPoints: invoiceFormData.legalPoints?.trim() || undefined,
                }
                
                const response = await financeInvoiceApi.create(requestData)
                if (response.success && response.data) {
                  setInvoices([...invoices, response.data])
                  setInvoiceFormData({
                    invoiceNumber: "",
                    fromName: "",
                    fromAddress: "",
                    fromPhone: "",
                    fromEmail: "",
                    fromTaxId: "",
                    toName: "",
                    toAddress: "",
                    toPhone: "",
                    toEmail: "",
                    toTaxId: "",
                    date: "",
                    dueDate: "",
                    currency: "EGP",
                    items: [{ description: "", quantity: "1", unitPrice: "0", total: "0" }],
                    subtotal: "0",
                    tax: "0",
                    discount: "0",
                    total: "0",
                    status: "draft",
                    notes: "",
                    legalPoints: "",
                  })
                  setIsAddInvoiceDialogOpen(false)
                  if ((window as any).showToast) {
                    ;(window as any).showToast("تم إضافة الفاتورة بنجاح", "success")
                  }
                } else {
                  let errorMessage = response.message || "حدث خطأ أثناء إضافة الفاتورة"
                  if (response.errors) {
                    const errorKeys = Object.keys(response.errors)
                    if (errorKeys.length > 0) {
                      const firstError = response.errors[errorKeys[0]]
                      if (Array.isArray(firstError) && firstError.length > 0) {
                        errorMessage = firstError[0]
                      } else if (typeof firstError === 'string') {
                        errorMessage = firstError
                      }
                    }
                  }
                  if ((window as any).showToast) {
                    ;(window as any).showToast(errorMessage, "error")
                  }
                }
                setIsLoadingInvoices(false)
              } catch (error) {
                setIsLoadingInvoices(false)
                if ((window as any).showToast) {
                  ;(window as any).showToast("حدث خطأ أثناء إضافة الفاتورة", "error")
                }
              }
            }

            return (
              <Dialog open={isAddInvoiceDialogOpen} onOpenChange={setIsAddInvoiceDialogOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-lg">
                  <DialogHeader className="border-b border-slate-200 pb-4">
                    <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                      <Receipt className="h-6 w-6 text-slate-900" />
                      إضافة فاتورة جديدة
                    </DialogTitle>
                    <DialogDescription className="text-slate-600 mt-2">
                      قم بإضافة فاتورة جديدة
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleAddInvoice}>
                    <div className="space-y-6 py-4">
                      {/* Invoice Number, Dates, and Currency */}
                      <div className="grid grid-cols-4 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="invoice-number" className="text-sm font-semibold text-slate-700">
                            رقم الفاتورة
                          </Label>
                          <Input
                            id="invoice-number"
                            value={invoiceFormData.invoiceNumber}
                            onChange={(e) => setInvoiceFormData({ ...invoiceFormData, invoiceNumber: e.target.value })}
                            placeholder="سيتم إنشاؤه تلقائياً"
                            className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="invoice-date" className="text-sm font-semibold text-slate-700">
                            التاريخ <span className="text-red-500">*</span>
                          </Label>
                          <Input
                            id="invoice-date"
                            type="date"
                            value={invoiceFormData.date}
                            onChange={(e) => setInvoiceFormData({ ...invoiceFormData, date: e.target.value })}
                            required
                            className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="due-date" className="text-sm font-semibold text-slate-700">
                            تاريخ الاستحقاق
                          </Label>
                          <Input
                            id="due-date"
                            type="date"
                            value={invoiceFormData.dueDate}
                            onChange={(e) => setInvoiceFormData({ ...invoiceFormData, dueDate: e.target.value })}
                            className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="currency" className="text-sm font-semibold text-slate-700">
                            العملة
                          </Label>
                          <Input
                            id="currency"
                            value={invoiceFormData.currency}
                            readOnly
                            className="rounded-lg border-slate-200 bg-slate-50"
                          />
                        </div>
                      </div>

                      {/* From Information */}
                      <div className="border-t border-slate-200 pt-4">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">من (المرسل)</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="from-name" className="text-sm font-semibold text-slate-700">
                              الاسم <span className="text-red-500">*</span>
                            </Label>
                            <Input
                              id="from-name"
                              value={invoiceFormData.fromName}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromName: e.target.value })}
                              required
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="from-tax-id" className="text-sm font-semibold text-slate-700">
                              الرقم الضريبي
                            </Label>
                            <Input
                              id="from-tax-id"
                              value={invoiceFormData.fromTaxId}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromTaxId: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="from-address" className="text-sm font-semibold text-slate-700">
                              العنوان
                            </Label>
                            <Input
                              id="from-address"
                              value={invoiceFormData.fromAddress}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromAddress: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="from-phone" className="text-sm font-semibold text-slate-700">
                              الهاتف
                            </Label>
                            <Input
                              id="from-phone"
                              value={invoiceFormData.fromPhone}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromPhone: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="from-email" className="text-sm font-semibold text-slate-700">
                              البريد الإلكتروني
                            </Label>
                            <Input
                              id="from-email"
                              type="email"
                              value={invoiceFormData.fromEmail}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, fromEmail: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                        </div>
                      </div>

                      {/* To Information */}
                      <div className="border-t border-slate-200 pt-4">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">إلى (المستلم)</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="to-name" className="text-sm font-semibold text-slate-700">
                              الاسم <span className="text-red-500">*</span>
                            </Label>
                            <Input
                              id="to-name"
                              value={invoiceFormData.toName}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toName: e.target.value })}
                              required
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="to-tax-id" className="text-sm font-semibold text-slate-700">
                              الرقم الضريبي
                            </Label>
                            <Input
                              id="to-tax-id"
                              value={invoiceFormData.toTaxId}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toTaxId: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="to-address" className="text-sm font-semibold text-slate-700">
                              العنوان
                            </Label>
                            <Input
                              id="to-address"
                              value={invoiceFormData.toAddress}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toAddress: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="to-phone" className="text-sm font-semibold text-slate-700">
                              الهاتف
                            </Label>
                            <Input
                              id="to-phone"
                              value={invoiceFormData.toPhone}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toPhone: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="to-email" className="text-sm font-semibold text-slate-700">
                              البريد الإلكتروني
                            </Label>
                            <Input
                              id="to-email"
                              type="email"
                              value={invoiceFormData.toEmail}
                              onChange={(e) => setInvoiceFormData({ ...invoiceFormData, toEmail: e.target.value })}
                              className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="border-t border-slate-200 pt-4">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-semibold text-slate-900">البنود</h3>
                          <Button type="button" onClick={handleAddItem} variant="outline" size="sm">
                            <UserPlus className="mr-2 h-4 w-4" />
                            إضافة بند
                          </Button>
                        </div>
                        <div className="space-y-3">
                          {invoiceFormData.items.map((item, index) => (
                            <div key={index} className="grid grid-cols-12 gap-2 items-end">
                              <div className="col-span-5 space-y-2">
                                <Label className="text-sm font-semibold text-slate-700">الوصف</Label>
                                <Input
                                  value={item.description}
                                  onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                                  placeholder="وصف البند"
                                  className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                                />
                              </div>
                              <div className="col-span-2 space-y-2">
                                <Label className="text-sm font-semibold text-slate-700">الكمية</Label>
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={item.quantity}
                                  onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                  className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                                />
                              </div>
                              <div className="col-span-2 space-y-2">
                                <Label className="text-sm font-semibold text-slate-700">سعر الوحدة</Label>
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={item.unitPrice}
                                  onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                  className="rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                                />
                              </div>
                              <div className="col-span-2 space-y-2">
                                <Label className="text-sm font-semibold text-slate-700">المجموع</Label>
                                <Input
                                  value={item.total}
                                  readOnly
                                  className="rounded-lg border-slate-200 bg-slate-50"
                                />
                              </div>
                              <div className="col-span-1">
                                {invoiceFormData.items.length > 1 && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleRemoveItem(index)}
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Calculations */}
                      <div className="border-t border-slate-200 pt-4">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">الحسابات</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="tax" className="text-sm font-semibold text-slate-700">
                              الضريبة (%)
                            </Label>
                            <Select
                              id="tax"
                              value={invoiceFormData.tax}
                              onChange={(e) => handleTaxOrDiscountChange('tax', e.target.value)}
                              className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            >
                              {vatRates.length > 0 ? (
                                vatRates.map((rate) => (
                                  <option key={rate.id} value={rate.rate.toString()}>
                                    {rate.name || `${rate.rate}%`}
                                  </option>
                                ))
                              ) : (
                                <option value="0">0%</option>
                              )}
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="discount" className="text-sm font-semibold text-slate-700">
                              الخصم (%)
                            </Label>
                            <Select
                              id="discount"
                              value={invoiceFormData.discount}
                              onChange={(e) => handleTaxOrDiscountChange('discount', e.target.value)}
                              className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                            >
                              {discountRates.length > 0 ? (
                                discountRates.map((rate) => (
                                  <option key={rate.id} value={rate.rate.toString()}>
                                    {rate.name || `${rate.rate}%`}
                                  </option>
                                ))
                              ) : (
                                <option value="0">0%</option>
                              )}
                            </Select>
                          </div>
                        </div>
                        <div className="mt-4 space-y-2 bg-slate-50 p-4 rounded-lg">
                          <div className="flex justify-between">
                            <span className="font-semibold">المجموع الفرعي:</span>
                            <span>{parseFloat(invoiceFormData.subtotal).toLocaleString()} EGP</span>
                          </div>
                          <div className="flex justify-between">
                            <span>الخصم:</span>
                            <span>{((parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100).toLocaleString()} EGP</span>
                          </div>
                          <div className="flex justify-between">
                            <span>المجموع بعد الخصم:</span>
                            <span>{(parseFloat(invoiceFormData.subtotal) - (parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100).toLocaleString()} EGP</span>
                          </div>
                          <div className="flex justify-between">
                            <span>الضريبة:</span>
                            <span>{((parseFloat(invoiceFormData.subtotal) - (parseFloat(invoiceFormData.subtotal) * parseFloat(invoiceFormData.discount || "0")) / 100) * parseFloat(invoiceFormData.tax || "0") / 100).toLocaleString()} EGP</span>
                          </div>
                          <div className="flex justify-between text-lg font-bold border-t border-slate-200 pt-2">
                            <span>المجموع الكلي:</span>
                            <span>{parseFloat(invoiceFormData.total).toLocaleString()} EGP</span>
                          </div>
                        </div>
                      </div>

                      {/* Status */}
                      <div className="border-t border-slate-200 pt-4">
                        <div className="space-y-2">
                          <Label htmlFor="invoice-status" className="text-sm font-semibold text-slate-700">
                            الحالة
                          </Label>
                          <Select
                            id="invoice-status"
                            value={invoiceFormData.status}
                            onChange={(e) => setInvoiceFormData({ ...invoiceFormData, status: e.target.value })}
                            className="w-full rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                          >
                            <option value="draft">مسودة</option>
                            <option value="sent">مرسلة</option>
                            <option value="paid">مدفوعة</option>
                            <option value="overdue">متأخرة</option>
                            <option value="cancelled">ملغاة</option>
                          </Select>
                        </div>
                      </div>

                      {/* Notes */}
                      <div className="border-t border-slate-200 pt-4">
                        <div className="space-y-2">
                          <Label htmlFor="notes" className="text-sm font-semibold text-slate-700">
                            الملاحظات
                          </Label>
                          <Textarea
                            id="notes"
                            value={invoiceFormData.notes}
                            onChange={(e) => setInvoiceFormData({ ...invoiceFormData, notes: e.target.value })}
                            placeholder="ملاحظات إضافية"
                            className="min-h-[100px] rounded-lg border-slate-200 bg-white focus:border-slate-900 focus:ring-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                    <DialogFooter className="border-t border-slate-200 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsAddInvoiceDialogOpen(false)}
                      >
                        إلغاء
                      </Button>
                      <Button
                        type="submit"
                        className="bg-gradient-to-r from-slate-900 to-slate-700 text-white shadow-lg shadow-slate-900/30 hover:shadow-xl hover:shadow-slate-900/40"
                      >
                        <Receipt className="mr-2 h-4 w-4" />
                        إضافة فاتورة
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )
          })()}
        </>
      )}
    </div>
  )
}

function DashboardPathDefaults({
  activeMainTab,
  activeSubtab,
  subtabs,
  onSubtab,
}: {
  activeMainTab: string
  activeSubtab: string
  subtabs: Array<{ id: string; separator?: boolean }>
  onSubtab: (subtabId: string) => void
}) {
  useEffect(() => {
    if (activeSubtab) return
    if (
      activeMainTab === "home" ||
      activeMainTab === "company-info" ||
      activeMainTab === "machine-screens" ||
      activeMainTab === "pending-work-orders" ||
      activeMainTab === "public-forms"
    ) {
      return
    }
    const items = subtabs.filter((item) => !item.separator)
    if (items.length === 0) return
    const overview = items.find((item) => item.id === "overview")
    onSubtab(overview?.id ?? items[0].id)
  }, [activeMainTab, activeSubtab, subtabs, onSubtab])

  return null
}

export default function Dashboard() {
  return (
    <PermissionProvider>
      <DashboardContent />
    </PermissionProvider>
  )
}
