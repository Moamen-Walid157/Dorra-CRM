import type { InventoryStand, InventoryStandCell } from "@/lib/types/inventory-stands"
import type { ProductionStepOrderEntry } from "@/lib/production-steps-order"
import { invalidateQzSigningCache } from "@/lib/qz-tray-print"
import {
  confirmInsufficientStock,
  isWorkOrderEndpoint,
  shortagesFromResponse,
  withStockOverride,
  type StockShortage,
} from "@/lib/stock-confirmation"

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/backend/api'

/** Multipart uploads go straight to Laravel so the Next rewrite cannot stall after the browser finishes sending. */
function resolveFormUploadUrl(baseURL: string, endpoint: string): string {
  if (typeof window === 'undefined') return `${baseURL}${endpoint}`
  if (/^https?:\/\//i.test(baseURL)) return `${baseURL}${endpoint}`
  return `${window.location.protocol}//${window.location.hostname}:8000/api${endpoint}`
}

/**
 * Base URL for `fetch()` from the browser when `NEXT_PUBLIC_API_URL` is relative (e.g. `/backend/api`).
 * Must match `ApiClient` so public routes go through the same Next rewrite to Laravel.
 */
export function getPublicFetchApiBase(): string {
  const raw = API_BASE_URL.replace(/\/$/, '')
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${raw.startsWith('/') ? raw : `/${raw}`}`
  }
  return 'http://127.0.0.1:8000/api'
}

interface ApiResponse<T> {
  success: boolean
  data?: T
  message?: string
  errors?: Record<string, string[]>
  item?: string
  available?: number
  required?: number
  error_code?: string
  shortages?: StockShortage[]
  can_override_balance?: boolean
  collection_due?: {
    id: number
    amount: number
    urgency?: string
    status?: string
  } | null
}

class ApiClient {
  private baseURL: string

  constructor(baseURL: string) {
    this.baseURL = baseURL
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const result = await this.sendRequest<T>(endpoint, options)
    const shortages = result.shortages
    if (!result.success && result.error_code === 'insufficient_stock' && shortages
        && isWorkOrderEndpoint(endpoint)) {
      const retryEndpoint = withStockOverride(endpoint, shortages)
      const flag = retryEndpoint.slice(endpoint.length + 1)
      if (!endpoint.includes(flag)) {
        if (await confirmInsufficientStock(shortages)) {
          return this.sendRequest<T>(retryEndpoint, options)
        }
        return { ...result, message: 'لم يتم إتمام العملية بسبب نقص المخزون.' }
      }
    }
    return result
  }

  private async sendRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`
    
    const config: RequestInit = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers,
      },
    }

    // Add auth token if available
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth_token')
      if (token) {
        config.headers = {
          ...config.headers,
          'Authorization': `Bearer ${token}`,
        }
      }
    }

    try {
      const response = await fetch(url, config)

      // On 401 Unauthorized, clear token and notify app to show login
      if (response.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('auth_token')
        window.dispatchEvent(new CustomEvent('auth:unauthorized'))
      }

      // Check if response is ok before trying to parse JSON
      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json()
        } catch {
          errorData = { message: `HTTP ${response.status}: ${response.statusText}` }
        }
        return {
          success: false,
          message: errorData.message || 'An error occurred',
          errors: errorData.errors,
          item: typeof errorData.item === 'string' ? errorData.item : undefined,
          available: typeof errorData.available === 'number' ? errorData.available : undefined,
          required: typeof errorData.required === 'number' ? errorData.required : undefined,
          error_code: typeof errorData.error_code === 'string' ? errorData.error_code : undefined,
          shortages: shortagesFromResponse(errorData) ?? undefined,
          can_override_balance: Boolean(errorData.can_override_balance),
        }
      }

      // Parse JSON response
      let data;
      try {
        data = await response.json()
      } catch {
        return {
          success: false,
          message: 'Invalid JSON response from server',
        }
      }

      return {
        success: true,
        data: data.data || data,
        message: data.message,
        collection_due: data.collection_due ?? null,
      }
    } catch (error) {
      // Network errors (CORS, connection refused, etc.)
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Network error occurred',
      }
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' })
  }

  async post<T>(endpoint: string, data: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  /** POST with FormData (e.g. file upload). Does not set Content-Type so browser sets multipart boundary. */
  async postFormData<T>(
    endpoint: string,
    formData: FormData,
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<T>> {
    const result = await this.sendFormData<T>(endpoint, formData, onProgress)
    if (!result.success && result.error_code === 'insufficient_stock' && result.shortages
        && isWorkOrderEndpoint(endpoint)) {
      if (await confirmInsufficientStock(result.shortages)) {
        return this.sendFormData<T>(withStockOverride(endpoint), formData, onProgress)
      }
      return { ...result, message: 'لم يتم إتمام العملية بسبب نقص المخزون.' }
    }
    return result
  }

  private async sendFormData<T>(
    endpoint: string,
    formData: FormData,
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<T>> {
    const url = resolveFormUploadUrl(this.baseURL, endpoint)
    const headers: Record<string, string> = {
      'Accept': 'application/json',
    }
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth_token')
      if (token) headers['Authorization'] = `Bearer ${token}`
    }

    const parseBody = (raw: string, ok: boolean, status: number, statusText: string): ApiResponse<T> => {
      let parsed: any = null
      try {
        parsed = raw ? JSON.parse(raw) : null
      } catch {
        parsed = null
      }
      if (!ok) {
        return {
          success: false,
          message: parsed?.message || `HTTP ${status}: ${statusText}`,
          errors: parsed?.errors,
          item: typeof parsed?.item === 'string' ? parsed.item : undefined,
          available: typeof parsed?.available === 'number' ? parsed.available : undefined,
          required: typeof parsed?.required === 'number' ? parsed.required : undefined,
          error_code: typeof parsed?.error_code === 'string' ? parsed.error_code : undefined,
          shortages: shortagesFromResponse(parsed) ?? undefined,
        }
      }
      if (!parsed) {
        return { success: false, message: 'Invalid JSON response from server' }
      }
      return {
        success: true,
        data: parsed.data || parsed,
        message: parsed.message,
      }
    }

    if (onProgress && typeof XMLHttpRequest !== 'undefined') {
      return await new Promise<ApiResponse<T>>((resolve) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', url)
        Object.entries(headers).forEach(([key, value]) => xhr.setRequestHeader(key, value))
        xhr.timeout = 30 * 60 * 1000
        xhr.upload.onprogress = (event) => {
          if (!event.lengthComputable || event.total <= 0) return
          onProgress(Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100))))
        }
        xhr.upload.onload = () => onProgress(100)
        xhr.onload = () => {
          if (xhr.status === 401 && typeof window !== 'undefined') {
            localStorage.removeItem('auth_token')
            window.dispatchEvent(new CustomEvent('auth:unauthorized'))
          }
          onProgress(100)
          resolve(parseBody(xhr.responseText || '', xhr.status >= 200 && xhr.status < 300, xhr.status, xhr.statusText))
        }
        xhr.onerror = () => {
          resolve({ success: false, message: 'Network error occurred' })
        }
        xhr.ontimeout = () => {
          resolve({ success: false, message: 'انتهت مهلة حفظ أمر الشغل — السيرفر لم يرد' })
        }
        xhr.send(formData)
      })
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      })
      if (response.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('auth_token')
        window.dispatchEvent(new CustomEvent('auth:unauthorized'))
      }
      if (!response.ok) {
        let errorData: any
        try {
          errorData = await response.json()
        } catch {
          errorData = { message: `HTTP ${response.status}: ${response.statusText}` }
        }
        return {
          success: false,
          message: errorData.message || 'An error occurred',
          errors: errorData.errors,
          item: typeof errorData.item === 'string' ? errorData.item : undefined,
          available: typeof errorData.available === 'number' ? errorData.available : undefined,
          required: typeof errorData.required === 'number' ? errorData.required : undefined,
          error_code: typeof errorData.error_code === 'string' ? errorData.error_code : undefined,
          shortages: shortagesFromResponse(errorData) ?? undefined,
        }
      }
      const data = await response.json()
      return {
        success: true,
        data: data.data || data,
        message: data.message,
      }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Network error occurred',
      }
    }
  }

  async put<T>(endpoint: string, data: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async patch<T>(endpoint: string, data: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }
}

export const apiClient = new ApiClient(API_BASE_URL)

// Employee API functions
export interface Employee {
  id: number
  full_name: string
  email: string
  phone?: string
  department: string
  position: string
  start_date?: string
  salary?: number
  permissions?: string[]
  created_at?: string
  updated_at?: string
}

export interface CreateEmployeeData {
  fullName: string
  email: string
  phone?: string
  department: string
  position: string
  startDate?: string
  salary?: string
  permissions?: string[]
}

// Auth interfaces and API
export interface User {
  id: number
  name: string
  email: string
  phone?: string
  avatar?: string
  role?: string
  position?: string
  permissions?: string[]
}

/** Avatar and other Laravel public paths served via Next `/backend` proxy. */
export function resolveBackendAssetUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined
  if (path.startsWith('http://') || path.startsWith('https://')) {
    try {
      const u = new URL(path)
      return `/backend${u.pathname}`
    } catch {
      return path
    }
  }
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `/backend${normalized}`
}

export interface LoginData {
  email: string
  password: string
}

export interface RegisterData {
  name: string
  email: string
  password: string
  password_confirmation: string
}

export interface AuthResponse {
  user: User
  token: string
  permissions: string[]
}

export const authApi = {
  login: async (data: LoginData): Promise<ApiResponse<AuthResponse>> => {
    const response = await apiClient.post<AuthResponse>('/login', data)
    if (response.success && response.data) {
      localStorage.setItem('auth_token', response.data.token)
      localStorage.setItem('user', JSON.stringify(response.data.user))
      localStorage.setItem('userPermissions', JSON.stringify(response.data.permissions || []))
      invalidateQzSigningCache()
    }
    return response
  },

  register: async (data: RegisterData): Promise<ApiResponse<AuthResponse>> => {
    const response = await apiClient.post<AuthResponse>('/register', data)
    if (response.success && response.data) {
      localStorage.setItem('auth_token', response.data.token)
      localStorage.setItem('user', JSON.stringify(response.data.user))
      localStorage.setItem('userPermissions', JSON.stringify(response.data.permissions || []))
      invalidateQzSigningCache()
    }
    return response
  },

  updateProfile: async (data: { name?: string; email?: string; phone?: string }): Promise<ApiResponse<{ user: User }>> => {
    return apiClient.put<{ user: User }>('/profile', data)
  },

  uploadProfileAvatar: async (file: File): Promise<ApiResponse<{ user: User }>> => {
    const formData = new FormData()
    formData.append('avatar', file)
    return apiClient.postFormData<{ user: User }>('/profile/avatar', formData)
  },

  changePassword: async (data: { current_password: string; new_password: string; new_password_confirmation: string }): Promise<ApiResponse<void>> => {
    return apiClient.post<void>('/change-password', data)
  },

  requestPasswordReset: async (email: string): Promise<ApiResponse<void>> => {
    return apiClient.post<void>('/request-password-reset', { email })
  },

  resetPassword: async (data: { email: string; password: string; password_confirmation: string; token: string }): Promise<ApiResponse<void>> => {
    return apiClient.post<void>('/reset-password', data)
  },

  logout: async (): Promise<ApiResponse<void>> => {
    const response = await apiClient.post<void>('/logout', {})
    localStorage.removeItem('auth_token')
    localStorage.removeItem('user')
    localStorage.removeItem('userPermissions')
    return response
  },

  getUser: async (): Promise<ApiResponse<{ user: User; permissions: string[] }>> => {
    return apiClient.get<{ user: User; permissions: string[] }>('/user')
  },
}

// Public Announcements API functions
export interface PublicAnnouncement {
  id: number
  title: string
  content: string
  type: 'info' | 'success' | 'warning' | 'important'
  is_active: boolean
  created_by: number
  created_at: string
  updated_at: string
}

export const announcementsApi = {
  // Public endpoint - no auth required
  getActive: async (): Promise<ApiResponse<PublicAnnouncement[]>> => {
    try {
      const response = await fetch(`${API_BASE_URL}/announcements`, {
        headers: { Accept: 'application/json' },
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return {
          success: false,
          message: (data as { message?: string }).message || `HTTP ${response.status}`,
        }
      }
      return {
        success: true,
        data: Array.isArray((data as { data?: unknown }).data)
          ? (data as { data: PublicAnnouncement[] }).data
          : Array.isArray(data)
            ? (data as PublicAnnouncement[])
            : [],
      }
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Failed to fetch announcements',
      }
    }
  },

  // Admin endpoints
  getAll: async (): Promise<ApiResponse<PublicAnnouncement[]>> => {
    return apiClient.get<PublicAnnouncement[]>('/admin/announcements')
  },

  create: async (data: Partial<PublicAnnouncement>): Promise<ApiResponse<PublicAnnouncement>> => {
    return apiClient.post<PublicAnnouncement>('/admin/announcements', data)
  },

  update: async (id: number, data: Partial<PublicAnnouncement>): Promise<ApiResponse<PublicAnnouncement>> => {
    return apiClient.put<PublicAnnouncement>(`/admin/announcements/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/admin/announcements/${id}`)
  },
}

// Employee API functions
export interface Employee {
  id: number
  full_name: string
  email: string
  phone?: string
  department: string
  position: string
  start_date?: string
  salary?: number
  permissions?: string[]
  created_at?: string
  updated_at?: string
}

export interface CreateEmployeeData {
  fullName: string
  email: string
  phone?: string
  department: string
  position: string
  startDate?: string
  salary?: string
  permissions?: string[]
}

export const employeeApi = {
  getAll: async (): Promise<ApiResponse<Employee[]>> => {
    return apiClient.get<Employee[]>('/employees')
  },

  getById: async (id: number): Promise<ApiResponse<Employee>> => {
    return apiClient.get<Employee>(`/employees/${id}`)
  },

  create: async (data: CreateEmployeeData): Promise<ApiResponse<Employee>> => {
    return apiClient.post<Employee>('/employees', data)
  },

  update: async (
    id: number,
    data: Partial<CreateEmployeeData>
  ): Promise<ApiResponse<Employee>> => {
    return apiClient.put<Employee>(`/employees/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/employees/${id}`)
  },
}

// Operation API
export interface Operation {
  id: number
  title: string
  description?: string
  responsible?: { id: number; name: string }
  due_date?: string
  priority: 'منخفضة' | 'متوسطة' | 'عالية'
  status: 'معلق' | 'قيد التنفيذ' | 'مكتمل' | 'ملغي'
}

export interface CreateOperationData {
  title: string
  description?: string
  responsible?: number
  dueDate?: string
  priority: 'منخفضة' | 'متوسطة' | 'عالية'
}

export const operationApi = {
  getAll: async (): Promise<ApiResponse<Operation[]>> => {
    return apiClient.get<Operation[]>('/operations')
  },

  getById: async (id: number): Promise<ApiResponse<Operation>> => {
    return apiClient.get<Operation>(`/operations/${id}`)
  },

  create: async (data: CreateOperationData): Promise<ApiResponse<Operation>> => {
    // Convert Arabic priority to English for backend
    const priorityMap: Record<string, 'low' | 'medium' | 'high'> = {
      'منخفضة': 'low',
      'متوسطة': 'medium',
      'عالية': 'high',
    }
    const backendData = {
      ...data,
      priority: priorityMap[data.priority] || 'medium',
    }
    return apiClient.post<Operation>('/operations', backendData)
  },

  update: async (
    id: number,
    data: Partial<CreateOperationData>
  ): Promise<ApiResponse<Operation>> => {
    return apiClient.put<Operation>(`/operations/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/operations/${id}`)
  },
}

// Client API (بيانات العملاء)
export interface ClientInventoryItem {
  id: number
  client_id: number
  item_name: string
  item_type?: string
  quantity: number
  min_alert_quantity: number
  unit: string
  notes?: string
  is_low_stock: boolean
  created_at?: string
  updated_at?: string
}

export type CommerceType = 'individual' | 'press'

export interface ClientWorkOrderContext {
  commerce_type?: CommerceType
  balance: number
  balance_credit_limit?: number
  client_inventory: ClientInventoryItem[]
}

export interface Client {
  id: number
  code?: string
  name: string
  email?: string
  phone?: string
  mobile?: string
  company?: string
  address?: string
  city?: string
  country?: string
  client_segment_id?: number
  client_segment?: { id: number; name: string; category: string }
  discount_percentage?: number
  has_contract?: boolean
  /** فردي (تجزئة) أو مطبعة (جملة) */
  commerce_type?: CommerceType
  /** حد الائتمان للمطابع فقط — قابل للتعديل للأدمن */
  balance_credit_limit?: number
  client_inventory?: ClientInventoryItem[]
  price_list?: string
  /** قائمة اسعار العميل: بنود مع أسعار (محفوظة مع العميل وتُعرض في البروفايل) */
  price_list_items?: { key: string; label: string; price: string; mainPrice?: string }[]
  student_faculty_id?: number
  student_faculty?: { id: number; name: string }
  classification?: string
  degree?: string
  how_know_us_id?: number
  how_know_us?: { id: number; method: string }
  balance?: number
  expire_balance_date?: string | null
  seller?: string
  /** مربوط ببوت Telegram للإشعارات (يُملأ عبر البوت فقط) */
  telegram_chat_id?: string | null
  created_at?: string
}

export interface CreateClientData {
  name: string
  /** Do not send on create — server allocates code from commerce_type */
  code?: string
  email?: string
  phone?: string
  mobile?: string
  company?: string
  address?: string
  city?: string
  country?: string
  client_segment_id?: number
  discount_percentage?: number
  commerce_type?: CommerceType
  balance_credit_limit?: number
  price_list?: string
  price_list_items?: { key: string; label: string; price: string; mainPrice?: string }[]
  student_faculty_id?: number
  classification?: string
  degree?: string
  how_know_us_id?: number
  balance?: number
  expire_balance_date?: string | null
  seller?: string
}

export interface ClientNextCodePreview {
  commerce_type: CommerceType
  preview_code: string
  note?: string
}

export const clientApi = {
  getAll: async (params?: { commerce_type?: CommerceType; q?: string }): Promise<ApiResponse<Client[]>> => {
    const q: Record<string, string> = {}
    if (params?.commerce_type) q.commerce_type = params.commerce_type
    if (params?.q?.trim()) q.q = params.q.trim()
    const search = Object.keys(q).length ? `?${new URLSearchParams(q).toString()}` : ''
    return apiClient.get<Client[]>(`/clients${search}`)
  },

  getById: async (id: number): Promise<ApiResponse<Client>> => {
    return apiClient.get<Client>(`/clients/${id}`)
  },

  /** Preview next client code for commerce_type (final code confirmed on save). */
  nextCode: async (commerceType: CommerceType = 'individual'): Promise<ApiResponse<ClientNextCodePreview>> => {
    return apiClient.get<ClientNextCodePreview>(
      `/clients/next-code?commerce_type=${encodeURIComponent(commerceType)}`
    )
  },

  create: async (data: CreateClientData): Promise<ApiResponse<Client>> => {
    return apiClient.post<Client>('/clients', data)
  },

  update: async (
    id: number,
    data: Partial<CreateClientData>
  ): Promise<ApiResponse<Client>> => {
    return apiClient.put<Client>(`/clients/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/clients/${id}`)
  },

  getBalanceLogs: async (clientId: number): Promise<ApiResponse<ClientBalanceLogEntry[]>> => {
    return apiClient.get<ClientBalanceLogEntry[]>(`/clients/${clientId}/balance-logs`)
  },

  /** Fetch client type, balance, and inventory for the work order form (contract clients). */
  workOrderContext: async (clientId: number): Promise<ApiResponse<ClientWorkOrderContext>> => {
    return apiClient.get<ClientWorkOrderContext>(`/clients/${clientId}/work-order-context`)
  },

  /** Client inventory CRUD */
  getInventory: async (clientId: number): Promise<ApiResponse<ClientInventoryItem[]>> => {
    return apiClient.get<ClientInventoryItem[]>(`/clients/${clientId}/inventory`)
  },

  addInventoryItem: async (clientId: number, data: Omit<ClientInventoryItem, 'id' | 'client_id' | 'is_low_stock' | 'created_at' | 'updated_at'>): Promise<ApiResponse<ClientInventoryItem>> => {
    return apiClient.post<ClientInventoryItem>(`/clients/${clientId}/inventory`, data)
  },

  updateInventoryItem: async (clientId: number, itemId: number, data: Partial<Omit<ClientInventoryItem, 'id' | 'client_id' | 'is_low_stock'>>): Promise<ApiResponse<ClientInventoryItem>> => {
    return apiClient.put<ClientInventoryItem>(`/clients/${clientId}/inventory/${itemId}`, data)
  },

  deleteInventoryItem: async (clientId: number, itemId: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/clients/${clientId}/inventory/${itemId}`)
  },

  adjustInventoryItem: async (
    clientId: number,
    itemId: number,
    data: { direction: "increase" | "decrease"; quantity: number; reason: string }
  ): Promise<ApiResponse<ClientInventoryItem>> => {
    return apiClient.post<ClientInventoryItem>(`/clients/${clientId}/inventory/${itemId}/adjust`, data)
  },
}

export interface ClientBalanceLogEntry {
  id: number
  client_id: number
  amount_delta: number
  balance_after: number
  reason: string
  reference_type?: string | null
  reference_id?: number | null
  notes?: string | null
  created_by?: number | null
  creator?: { id: number; name: string } | null
  created_at: string
}

// Work Order (فاتورة جديدة / سجل الفواتير)
export interface WorkOrderPart {
  label: string
  descriptionLines?: { label: string; value: string }[]
  quantity: number
  unitPrice: number
  total: number
  notes?: string
}

export interface WorkOrderSection {
  sectionTitle: string
  parts: WorkOrderPart[]
}

export interface ItemBarcodePrintData {
  id: number
  item_name: string
  /** Item lifecycle status: waiting | pending | in_progress | completed */
  item_status?: string
  invoice_number: string
  machine_slot_label: string | null
  barcode_start: string
  barcode_done: string
  machine_name?: string
  step_label?: string
}

/** One ready product line on a work order (API + stored ready_product_ids JSON). */
export interface ReadyProductLine {
  product_id: number
  quantity: number
}

export interface WorkOrder {
  id: number
  invoice_number: string
  /** Linear barcode WR##### — public view / discover */
  barcode_value?: string | null
  client_id: number
  client?: {
    id: number
    code?: string
    name: string
    email?: string
    phone?: string
    mobile?: string
    company?: string
    address?: string
    commerce_type?: CommerceType
    balance?: number
  } | null
  created_by?: number | null
  creator?: { id: number; name: string; email: string } | null
  delivery_date?: string | null
  delivery_after_minutes?: number | null
  notes?: string | null
  pdf_file_path?: string | null
  without_files: boolean
  print_option?: string | null
  service_option?: string | null
  sections: WorkOrderSection[]
  inventory_deduction?: InventoryDeductionPayload | null
  main_stand_cell_id?: number | null
  main_stand_cell?: InventoryStandCell | null
  total: number
  /** e.g. retail | wholesale | wholesale -10% */
  price_profile?: string | null
  pending_reason?: string | null
  pending_note?: string | null
  pending_since?: string | null
  assigned_to?: number | null
  assignee?: { id: number; name: string; email?: string } | null
  status: string
  steps_progress?: WorkOrderStepProgress[] | null
  execution_status?: 'not_started' | 'in_progress' | 'completed'
  execution_started_at?: string | null
  /** Production-based status: لم تبدأ بعد | قيد التنفيذ | مكتمل */
  production_status?: 'not_started' | 'in_progress' | 'completed'
  /** Legacy: ids only (qty 1). New saves: { product_id, quantity }[] */
  ready_product_ids?: number[] | ReadyProductLine[] | null
  product_slot_reservations?: WorkOrderSlotReservations | null
  items_initialized?: boolean
  /** When set, one PR/PD pair is used for every step (see also item_barcodes for legacy rows). */
  execution_barcode_start?: string | null
  execution_barcode_done?: string | null
  item_barcodes?: ItemBarcodePrintData[] | null
  /** Contract client: how payment is made for this work order */
  payment_type?: 'instant' | 'from_balance'
  /** Contract client: source of raw materials */
  inventory_source?: 'company' | 'client'
  client_inventory_id?: number | null
  client_inventory_deducted?: number | null
  page_count?: number | null
  /** HP Indigo / Production Pro jobs linked to this WO (impressions = clicks) */
  print_jobs?: WorkOrderPrintJob[]
  /** Sum of actual press clicks for list/detail (null until DFE reports) */
  printer_impressions?: number | null
  /** Sum of estimated impressions from submit */
  printer_estimated_impressions?: number | null
  /** Press meter reading before print job(s) */
  printer_counter_before?: number | null
  /** Press meter reading after print job(s) */
  printer_counter_after?: number | null
  created_at: string
  updated_at: string
  work_order_items?: WorkOrderItem[]
}

/** Row from GET /work-orders/pending */
export interface PendingWorkOrderRow {
  id: number
  invoice_number: string
  client_code?: string | null
  client_name?: string | null
  pending_reason?: string | null
  pending_note?: string | null
  assigned_to?: number | null
  assignee_name?: string | null
  pending_since?: string | null
  age_days: number
  stale: boolean
  total?: number | null
  price_profile?: string | null
}

export interface WorkOrderStepProgress {
  id: string
  title: string
  status: 'pending' | 'available' | 'completed'
  completedAt: string | null
}

export interface WorkOrderSlotStep {
  step_key:   string
  step_label: string
  machine_id: number | null
  slot_id:    number | null
  slot_label: string | null
  item_id:    number | null
}

export interface WorkOrderProductReservation {
  product_id:   number
  product_name: string
  steps:        WorkOrderSlotStep[]
}

export interface WorkOrderSlotReservations {
  main_slot: { slot_id: number; slot_label: string } | null
  products:  WorkOrderProductReservation[]
}

export interface InventoryDeductionPayload {
  farkh_type: string
  product_size_id: number
  sheet_quantity: number
  deduct_from_client?: boolean
}

export interface CreateWorkOrderData {
  client_id: number
  allow_insufficient_stock?: boolean
  local_pdf_token?: string
  delivery_date?: string | null
  delivery_after_minutes?: number | null
  notes?: string | null
  without_files?: boolean
  print_option?: string | null
  service_option?: string | null
  sections: WorkOrderSection[]
  total?: number
  status?: 'draft' | 'confirmed' | 'pending'
  pending_reason?: 'school_approval' | 'needs_review' | 'awaiting_files' | 'awaiting_payment' | 'insufficient_balance' | 'other'
  pending_note?: string | null
  inventory_deduction?: InventoryDeductionPayload | null
  page_count?: number | null
  client_inventory_quantity?: number | null
  client_inventory_unit?: string | null
  /** @deprecated Prefer ready_products for per-line quantities */
  ready_product_ids?: number[]
  /** Ready-made products: id + quantity per line (matches بنود الإنتاج quantities). */
  ready_products?: ReadyProductLine[]
}

export interface UpdateWorkOrderData {
  status?: string
  reason?: string
  client_id?: number
  delivery_date?: string | null
  delivery_after_minutes?: number | null
  notes?: string | null
  without_files?: boolean
  print_option?: string | null
  service_option?: string | null
  sections?: WorkOrderSection[]
}

export interface WorkOrderListResponse {
  items: WorkOrder[]
  pagination: { current_page: number; last_page: number; per_page: number; total: number }
}

/** Production step for Run Work Order Process (sequential flow) */
export interface WorkOrderProductionStep {
  id: number
  work_order_id: number
  step_name: string
  step_order: number
  status: 'pending' | 'active' | 'completed'
  completed_at: string | null
  created_at: string
  updated_at: string
}

/** Arabic label for work-order price_profile (retail / wholesale ± discount). */
export function formatPriceProfileLabel(profile: string | null | undefined): string | null {
  if (!profile?.trim()) return null
  const raw = profile.trim()
  if (raw === 'retail') return 'تجزئة (فردي)'
  const wholesaleMatch = /^wholesale(?:\s*-?\s*(\d+(?:\.\d+)?)%)?$/i.exec(raw)
  if (wholesaleMatch) {
    const pct = wholesaleMatch[1]
    return pct ? `جملة (مطبعة) — خصم ${pct}%` : 'جملة (مطبعة)'
  }
  if (raw.startsWith('wholesale')) {
    const pct = raw.match(/(\d+(?:\.\d+)?)\s*%/)
    return pct ? `جملة (مطبعة) — خصم ${pct[1]}%` : 'جملة (مطبعة)'
  }
  return raw
}

export const workOrderApi = {
  getAll: async (params?: {
    client_id?: number
    status?: string
    per_page?: number
    page?: number
    search?: string
  }): Promise<ApiResponse<WorkOrderListResponse>> => {
    const q: Record<string, string> = {}
    if (params?.client_id != null) q.client_id = String(params.client_id)
    if (params?.status) q.status = params.status
    if (params?.per_page != null) q.per_page = String(params.per_page)
    if (params?.page != null) q.page = String(params.page)
    if (params?.search?.trim()) q.search = params.search.trim()
    const search = Object.keys(q).length ? new URLSearchParams(q).toString() : ''
    const url = search ? `/work-orders?${search}` : '/work-orders'
    return apiClient.get<WorkOrderListResponse>(url)
  },

  /** Pending queue: GET /work-orders/pending */
  getPending: async (params?: {
    stale_days?: number
    pending_reason?: string
    assigned_to?: number
  }): Promise<ApiResponse<PendingWorkOrderRow[]>> => {
    const q: Record<string, string> = {}
    if (params?.stale_days != null) q.stale_days = String(params.stale_days)
    if (params?.pending_reason) q.pending_reason = params.pending_reason
    if (params?.assigned_to != null) q.assigned_to = String(params.assigned_to)
    const search = Object.keys(q).length ? `?${new URLSearchParams(q).toString()}` : ''
    return apiClient.get<PendingWorkOrderRow[]>(`/work-orders/pending${search}`)
  },

  /** Assign pending work order to current user (or given user id). */
  pendingAssign: async (
    id: number,
    data?: { assigned_to?: number; note?: string }
  ): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.post<WorkOrder>(`/work-orders/${id}/pending-assign`, data ?? {})
  },

  /** Approve pending → confirmed. May include balance override for accountant. */
  pendingApprove: async (
    id: number,
    data?: { allow_balance_override?: boolean; override_note?: string }
  ): Promise<ApiResponse<WorkOrder>> => {
    const res = await apiClient.post<WorkOrder>(`/work-orders/${id}/pending-approve`, data ?? {})
    if (res.success && /لا توجد خانات متاحة/.test(res.message || '')) {
      const started = await apiClient.post<WorkOrder>(`/work-orders/${id}/start`, {})
      if (started.success && started.data) {
        return { ...res, data: started.data, message: 'تم اعتماد أمر الشغل وبدء التنفيذ' }
      }
    }
    return res
  },

  get: async (id: number): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.get<WorkOrder>(`/work-orders/${id}`)
  },

  create: async (data: CreateWorkOrderData): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.post<WorkOrder>('/work-orders', data)
  },

  checkStock: async (data: CreateWorkOrderData): Promise<ApiResponse<{ shortages: StockShortage[] }>> => {
    return apiClient.post<{ shortages: StockShortage[] }>('/work-orders/stock-check', data)
  },

  /** Create work order with optional PDF file (multipart). PDF is stored in Laravel storage under client name folder. */
  createWithPdf: async (
    formData: FormData,
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.postFormData<WorkOrder>('/work-orders', formData, onProgress)
  },

  update: async (id: number, data: UpdateWorkOrderData): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.put<WorkOrder>(`/work-orders/${id}`, data)
  },

  /** Update with optional PDF replace (multipart). Same 2GB limit as create. */
  updateWithPdf: async (id: number, formData: FormData): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.postFormData<WorkOrder>(`/work-orders/${id}`, formData)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/work-orders/${id}`)
  },

  /** Get production steps for a work order (creates default steps if none exist) */
  getSteps: async (workOrderId: number): Promise<ApiResponse<WorkOrderProductionStep[]>> => {
    return apiClient.get<WorkOrderProductionStep[]>(`/work-orders/${workOrderId}/steps`)
  },

  /** Complete the current active step; backend validates sequence and enables next step */
  completeStep: async (workOrderId: number, stepId: number): Promise<ApiResponse<WorkOrderProductionStep[]>> => {
    return apiClient.put<WorkOrderProductionStep[]>(`/work-orders/${workOrderId}/steps/${stepId}/complete`, {})
  },

  startExecution: async (workOrderId: number): Promise<ApiResponse<WorkOrder & { item_barcodes?: ItemBarcodePrintData[] }>> => {
    return apiClient.post<WorkOrder & { item_barcodes?: ItemBarcodePrintData[] }>(`/work-orders/${workOrderId}/start`, {})
  },

  /** Pull Indigo/Production Pro clicks for a work order and update machine_print_jobs */
  syncPrintImpressions: async (
    workOrderId: number
  ): Promise<
    ApiResponse<{
      sync: { checked: number; updated: number }
      print_jobs: WorkOrderPrintJob[]
      printer_impressions: number | null
      printer_estimated_impressions: number | null
      printer_counter_before: number | null
      printer_counter_after: number | null
    }>
  > =>
    apiClient.post(`/work-orders/${workOrderId}/sync-print-impressions`, {}),

  completeExecutionStep: async (
    workOrderId: number,
    stepId: string,
    waste?: {
      farkh_type: string
      product_size_id: number
      quantity: number
      reason: string
      stock_type?: string
      product_material_id?: number
      client_id?: number
    }[]
  ): Promise<ApiResponse<WorkOrder>> => {
    return apiClient.patch<WorkOrder>(`/work-orders/${workOrderId}/steps/${stepId}/complete`, waste ? { waste } : {})
  },

  balanceCredit: async (workOrderId: number, amount: number, reason: string): Promise<ApiResponse<{ balance: number }>> => {
    return apiClient.post<{ balance: number }>(`/work-orders/${workOrderId}/balance-credit`, { amount, reason })
  },

  /** Manual execution for school client work orders (pending → confirmed). */
  manualExecute: async (workOrderId: number): Promise<ApiResponse<{ data: WorkOrder; message: string }>> => {
    const res = await apiClient.post<{ data: WorkOrder; message: string }>(`/work-orders/${workOrderId}/execute`, {})
    if (res.success && /لا توجد خانات متاحة/.test(res.message || '')) {
      const started = await apiClient.post<WorkOrder>(`/work-orders/${workOrderId}/start`, {})
      if (started.success && started.data) {
        return { ...res, data: started.data as unknown as { data: WorkOrder; message: string }, message: 'تم تأكيد أمر الشغل وبدء التنفيذ' }
      }
    }
    return res
  },

  getItems: (workOrderId: number): Promise<ApiResponse<WorkOrderItem[]>> =>
    apiClient.get<WorkOrderItem[]>(`/work-orders/${workOrderId}/items`),

  /**
   * ينشئ work_order_items للأمر من أقسامه المخزّنة (sections) ليظهر في مراحل الانتاج.
   * للأوامر القديمة أو الأوامر التي لم تُعيَّن لها ماكينة عند الإنشاء.
   */
  registerProduction: async (workOrderId: number): Promise<ApiResponse<{ created: number; message: string }>> =>
    apiClient.post<{ created: number; message: string }>(`/work-orders/${workOrderId}/register-production`, {}),

  /** Optional: re-trigger barcode print flow on server. Falls back client-side when route is missing (404). */
  reprintBarcodes: async (workOrderId: number): Promise<ApiResponse<void>> =>
    apiClient.post<void>(`/work-orders/${workOrderId}/reprint-barcodes`, {}),

  /** Show work order PDF in an in-page modal (no pop-up). Fetches with auth, then displays in overlay. */
  openPdfInNewTab: async (workOrderId: number): Promise<void> => {
    if (typeof window === 'undefined') return
    const base = API_BASE_URL.replace(/\/$/, '')
    const token = localStorage.getItem('auth_token')
    const url = `${base}/work-orders/${workOrderId}/pdf`
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/pdf',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
      if (!res.ok) {
        let msg = 'فشل تحميل PDF'
        if (res.status === 404) msg = 'الملف غير موجود'
        else if (res.status === 401) msg = 'يجب تسجيل الدخول'
        else {
          try {
            const json = await res.json()
            if (json?.message) msg = json.message
          } catch {
            if (res.status >= 500) msg = 'خطأ في الخادم، حاول لاحقاً'
          }
        }
        if ((window as any).showToast) (window as any).showToast(msg, 'error')
        return
      }
      const contentType = res.headers.get('content-type') || ''
      const blob = await res.blob()
      if (!contentType.includes('pdf') && blob.size < 100) {
        try {
          const text = await blob.text()
          const json = JSON.parse(text)
          if ((window as any).showToast) (window as any).showToast(json?.message || 'فشل تحميل PDF', 'error')
        } catch {
          if ((window as any).showToast) (window as any).showToast('فشل تحميل PDF', 'error')
        }
        return
      }
      const blobUrl = URL.createObjectURL(blob)
      const overlay = document.createElement('div')
      overlay.setAttribute('role', 'dialog')
      overlay.setAttribute('aria-label', 'عرض PDF')
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;padding:1rem;'
      overlay.innerHTML = `
        <div style="background:#fff;border-radius:12px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);max-width:95vw;max-height:95vh;width:900px;height:90vh;display:flex;flex-direction:column;overflow:hidden;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #e2e8f0;">
            <span style="font-weight:600;color:#1e293b;">عرض PDF</span>
            <button type="button" id="pdf-viewer-close" style="background:#f1f5f9;border:none;border-radius:8px;padding:8px 12px;cursor:pointer;font-size:14px;color:#475569;">إغلاق</button>
          </div>
          <iframe src="${blobUrl}" title="PDF" style="flex:1;width:100%;border:none;"></iframe>
        </div>
      `
      document.body.appendChild(overlay)
      const close = () => {
        if (overlay.parentNode) document.body.removeChild(overlay)
        URL.revokeObjectURL(blobUrl)
      }
      overlay.addEventListener('click', (e) => { if (e.target === overlay) close() })
      overlay.querySelector('#pdf-viewer-close')?.addEventListener('click', close)
    } catch (err) {
      if ((window as any).showToast) (window as any).showToast('حدث خطأ أثناء فتح PDF', 'error')
    }
  },
}

// Contract API
export interface Contract {
  id: number
  client?: { id: number; name: string }
  contract_number: string
  title: string
  description?: string
  start_date: string
  end_date?: string
  value: number
  status: 'مسودة' | 'نشط' | 'منتهي' | 'ملغي'
}

export interface CreateContractData {
  clientId: number
  contractNumber: string
  title: string
  description?: string
  startDate: string
  endDate?: string
  value: number
  status?: 'مسودة' | 'نشط' | 'منتهي' | 'ملغي'
}

export const contractApi = {
  getAll: async (): Promise<ApiResponse<Contract[]>> => {
    return apiClient.get<Contract[]>('/contracts')
  },

  getById: async (id: number): Promise<ApiResponse<Contract>> => {
    return apiClient.get<Contract>(`/contracts/${id}`)
  },

  create: async (data: CreateContractData): Promise<ApiResponse<Contract>> => {
    return apiClient.post<Contract>('/contracts', data)
  },

  update: async (
    id: number,
    data: Partial<CreateContractData>
  ): Promise<ApiResponse<Contract>> => {
    return apiClient.put<Contract>(`/contracts/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/contracts/${id}`)
  },
}

// Tax Declaration API
export interface TaxDeclaration {
  id: number
  declaration_number: string
  tax_type: string
  filing_date: string
  period_start: string
  period_end: string
  taxable_amount: number
  tax_amount: number
  status: 'مسودة' | 'مقدم' | 'موافق عليه' | 'مرفوض'
  notes?: string
}

export interface CreateTaxDeclarationData {
  declarationNumber: string
  taxType: string
  filingDate: string
  periodStart: string
  periodEnd: string
  taxableAmount: number
  taxAmount: number
  status?: 'مسودة' | 'مقدم' | 'موافق عليه' | 'مرفوض'
  notes?: string
}

export const taxApi = {
  getAll: async (): Promise<ApiResponse<TaxDeclaration[]>> => {
    return apiClient.get<TaxDeclaration[]>('/tax')
  },

  getById: async (id: number): Promise<ApiResponse<TaxDeclaration>> => {
    return apiClient.get<TaxDeclaration>(`/tax/${id}`)
  },

  create: async (data: CreateTaxDeclarationData): Promise<ApiResponse<TaxDeclaration>> => {
    return apiClient.post<TaxDeclaration>('/tax', data)
  },

  update: async (
    id: number,
    data: Partial<CreateTaxDeclarationData>
  ): Promise<ApiResponse<TaxDeclaration>> => {
    return apiClient.put<TaxDeclaration>(`/tax/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/tax/${id}`)
  },
}

// Payment API
export interface Payment {
  id: number
  payment_number: string
  client?: { id: number; name: string }
  contract?: { id: number; contract_number: string }
  amount: number
  payment_date: string
  payment_method: 'نقدي' | 'تحويل بنكي' | 'شيك' | 'بطاقة ائتمان' | 'أخرى'
  status: 'معلق' | 'مكتمل' | 'فشل' | 'ملغي'
  notes?: string
}

export interface CreatePaymentData {
  paymentNumber: string
  clientId?: number
  contractId?: number
  amount: number
  paymentDate: string
  paymentMethod: 'نقدي' | 'تحويل بنكي' | 'شيك' | 'بطاقة ائتمان' | 'أخرى'
  status?: 'معلق' | 'مكتمل' | 'فشل' | 'ملغي'
  notes?: string
}

export const paymentApi = {
  getAll: async (): Promise<ApiResponse<Payment[]>> => {
    return apiClient.get<Payment[]>('/payments')
  },

  getById: async (id: number): Promise<ApiResponse<Payment>> => {
    return apiClient.get<Payment>(`/payments/${id}`)
  },

  create: async (data: CreatePaymentData): Promise<ApiResponse<Payment>> => {
    return apiClient.post<Payment>('/payments', data)
  },

  update: async (
    id: number,
    data: Partial<CreatePaymentData>
  ): Promise<ApiResponse<Payment>> => {
    return apiClient.put<Payment>(`/payments/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/payments/${id}`)
  },
}

// Employee Statistics API
export interface EmployeeStats {
  total_employees: number
  total_employees_change: string
  active_employees: number
  active_employees_change: string
  new_employees: number
  new_employees_change: string
  attendance_today: number
  attendance_percentage: string
}

export interface AttendanceRecord {
  id: number
  employee_id: number
  employee_name: string
  date: string
  check_in: string | null
  check_out: string | null
  hours_worked: string
  status: string
}

export const employeeStatsApi = {
  getStats: async (): Promise<ApiResponse<EmployeeStats>> => {
    return apiClient.get<EmployeeStats>('/employee-stats')
  },

  getAttendanceToday: async (): Promise<ApiResponse<AttendanceRecord[]>> => {
    return apiClient.get<AttendanceRecord[]>('/employee-stats/attendance')
  },

  getRecentAttendance: async (limit: number = 10): Promise<ApiResponse<AttendanceRecord[]>> => {
    return apiClient.get<AttendanceRecord[]>(`/employee-stats/recent-attendance?limit=${limit}`)
  },
}

// Dashboard stats and charts (admin home)
export interface OperationsStatsData {
  total_tasks: number
  total_tasks_change: string
  completed_tasks: number
  completed_tasks_change: string
  in_progress: number
  in_progress_percentage: string
  overdue: number
  overdue_change: string
}

export interface ClientsStatsData {
  total_clients: number
  total_clients_change: string
  active_contracts: number
  active_contracts_change: string
  total_revenue: string
  total_revenue_raw?: number
  total_revenue_change: string
  new_clients: number
  new_clients_change: string
}

export interface TaxStatsData {
  total_declarations: number
  total_declarations_change: string
  completed_declarations: number
  completed_declarations_change: string
  payments_total: string
  payments_change: string
  overdue_declarations: number
  overdue_change: string
}

export interface MarketingStatsData {
  total_sales: string
  total_sales_change: string
  target_achievement: number
  target_achievement_change: string
  average_discount: string
  average_discount_change: string
  orders_count: number
  orders_count_change: string
}

export interface AccountsStatsData {
  total_revenue: string
  total_revenue_change: string
  total_expenses: string
  total_expenses_change: string
  net_profit: string
  net_profit_change: string
  cash_balance: string
  cash_balance_change: string
}

export interface SuppliersStatsData {
  total_vendors: number
  total_vendors_change: string
  active_contracts: number
  active_contracts_change: string
  debt: string
  debt_change: string
  pending_orders: number
  pending_orders_change: string
}

export interface StoresStatsData {
  total_stores: number
  total_stores_change: string
  total_items: number
  total_items_change: string
  imports: number
  imports_change: string
  exports: number
  exports_change: string
}

export interface MachinesStatsData {
  total_machines: number
  total_machines_change: string
  active_machines: number
  active_percentage: string
  maintenance: number
  maintenance_change: string
  inactive: number
  inactive_percentage: string
}

export interface ReportsStatsData {
  total_reports: number
  total_reports_change: string
  generated: number
  generated_change: string
  exported: number
  exported_change: string
  views: number
  views_change: string
}

export interface ChartSalesRevenuePoint {
  name: string
  مبيعات: number
  إيرادات: number
}

export interface ChartRevenueTrendPoint {
  name: string
  قيمة: number
}

export interface ChartExpensesProfitPoint {
  name: string
  مصروفات: number
  ربح: number
}

export interface ChartOrdersTrendPoint {
  name: string
  طلبات: number
}

export interface ChartDistributionItem {
  name: string
  value: number
  percentage?: number
  fill: string
}

export interface AllDashboardStats {
  operations: OperationsStatsData
  clients:    ClientsStatsData
  tax:        TaxStatsData
  marketing:  MarketingStatsData
  accounts:   AccountsStatsData
  suppliers:  SuppliersStatsData
  stores:     StoresStatsData
  machines:   MachinesStatsData
  reports:    ReportsStatsData
}

export interface AllDashboardCharts {
  salesRevenue:   ChartSalesRevenuePoint[]
  revenueTrend:   ChartRevenueTrendPoint[]
  expensesProfit: ChartExpensesProfitPoint[]
  ordersTrend:    ChartOrdersTrendPoint[]
  employeesDist:  ChartDistributionItem[]
  machinesStatus: ChartDistributionItem[]
}

export const dashboardApi = {
  getOperationsStats: () => apiClient.get<OperationsStatsData>('/dashboard/operations-stats'),
  getClientsStats: () => apiClient.get<ClientsStatsData>('/dashboard/clients-stats'),
  getTaxStats: () => apiClient.get<TaxStatsData>('/dashboard/tax-stats'),
  getMarketingStats: () => apiClient.get<MarketingStatsData>('/dashboard/marketing-stats'),
  getAccountsStats: () => apiClient.get<AccountsStatsData>('/dashboard/accounts-stats'),
  getSuppliersStats: () => apiClient.get<SuppliersStatsData>('/dashboard/suppliers-stats'),
  getStoresStats: () => apiClient.get<StoresStatsData>('/dashboard/stores-stats'),
  getMachinesStats: () => apiClient.get<MachinesStatsData>('/dashboard/machines-stats'),
  getReportsStats: () => apiClient.get<ReportsStatsData>('/dashboard/reports-stats'),
  getChartSalesRevenue: (months?: number) =>
    apiClient.get<ChartSalesRevenuePoint[]>(`/dashboard/charts/sales-revenue${months != null ? `?months=${months}` : ''}`),
  getChartRevenueTrend: (months?: number) =>
    apiClient.get<ChartRevenueTrendPoint[]>(`/dashboard/charts/revenue-trend${months != null ? `?months=${months}` : ''}`),
  getChartExpensesProfit: (months?: number) =>
    apiClient.get<ChartExpensesProfitPoint[]>(`/dashboard/charts/expenses-profit${months != null ? `?months=${months}` : ''}`),
  getChartOrdersTrend: (months?: number) =>
    apiClient.get<ChartOrdersTrendPoint[]>(`/dashboard/charts/orders-trend${months != null ? `?months=${months}` : ''}`),
  getChartEmployeesDistribution: () => apiClient.get<ChartDistributionItem[]>('/dashboard/charts/employees-distribution'),
  getChartMachinesStatus: () => apiClient.get<ChartDistributionItem[]>('/dashboard/charts/machines-status'),
  /** Single request that returns all 9 stat sections — replaces 9 individual calls */
  getAllStats: () => apiClient.get<AllDashboardStats>('/dashboard/all-stats'),
  /** Single request that returns all 6 chart datasets — replaces 6 individual calls */
  getAllCharts: (months?: number) =>
    apiClient.get<AllDashboardCharts>(`/dashboard/all-charts${months != null ? `?months=${months}` : ''}`),
}

// Attendance API
export interface Attendance {
  id: number
  employee_id: number
  employee_name: string
  date: string
  check_in: string | null
  check_out: string | null
  hours_worked: string
  status: string
  notes?: string
}

export interface CreateAttendanceData {
  employee_id: number
  date: string
  checkIn: string
  checkOut?: string
  status?: string
  notes?: string
}

export const attendanceApi = {
  getAll: async (params?: { employee_id?: number; start_date?: string; end_date?: string }): Promise<ApiResponse<Attendance[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.employee_id) queryParams.append('employee_id', params.employee_id.toString())
    if (params?.start_date) queryParams.append('start_date', params.start_date)
    if (params?.end_date) queryParams.append('end_date', params.end_date)
    const query = queryParams.toString()
    return apiClient.get<Attendance[]>(`/attendances${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<Attendance>> => {
    return apiClient.get<Attendance>(`/attendances/${id}`)
  },

  create: async (data: CreateAttendanceData): Promise<ApiResponse<Attendance>> => {
    return apiClient.post<Attendance>('/attendances', data)
  },

  update: async (id: number, data: Partial<CreateAttendanceData>): Promise<ApiResponse<Attendance>> => {
    return apiClient.put<Attendance>(`/attendances/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/attendances/${id}`)
  },
}

// Employee Request API
export interface EmployeeRequest {
  id: number
  employee_id: number
  employee_name: string
  request_type: 'leave' | 'overtime' | 'early_leave' | 'late_arrival' | 'advance'
  request_type_label: string
  request_date: string
  start_date?: string
  end_date?: string
  time?: string
  amount?: number
  reason?: string
  status: 'pending' | 'approved' | 'rejected'
  status_label: string
  admin_notes?: string
  reviewed_by?: number
  reviewed_at?: string
  created_at: string
}

export interface CreateEmployeeRequestData {
  employee_id: number
  request_type: 'leave' | 'overtime' | 'early_leave' | 'late_arrival' | 'advance'
  request_date: string
  start_date?: string
  end_date?: string
  time?: string
  amount?: number
  reason?: string
}

export const employeeRequestApi = {
  getAll: async (params?: { type?: string; status?: string; employee_id?: number }): Promise<ApiResponse<EmployeeRequest[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.type) queryParams.append('type', params.type)
    if (params?.status) queryParams.append('status', params.status)
    if (params?.employee_id) queryParams.append('employee_id', params.employee_id.toString())
    const query = queryParams.toString()
    return apiClient.get<EmployeeRequest[]>(`/employee-requests${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<EmployeeRequest>> => {
    return apiClient.get<EmployeeRequest>(`/employee-requests/${id}`)
  },

  create: async (data: CreateEmployeeRequestData): Promise<ApiResponse<EmployeeRequest>> => {
    return apiClient.post<EmployeeRequest>('/employee-requests', data)
  },

  updateStatus: async (id: number, status: 'approved' | 'rejected', admin_notes?: string): Promise<ApiResponse<EmployeeRequest>> => {
    return apiClient.put<EmployeeRequest>(`/employee-requests/${id}/status`, { status, admin_notes })
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/employee-requests/${id}`)
  },
}

// Regulation API
export interface Regulation {
  id: number
  type: string
  title: string
  content: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CreateRegulationData {
  type: string
  title: string
  content: string
  is_active?: boolean
}

export const regulationApi = {
  getAll: async (params?: { type?: string; is_active?: boolean }): Promise<ApiResponse<Regulation[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.type) queryParams.append('type', params.type)
    if (params?.is_active !== undefined) queryParams.append('is_active', params.is_active.toString())
    const query = queryParams.toString()
    return apiClient.get<Regulation[]>(`/regulations${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<Regulation>> => {
    return apiClient.get<Regulation>(`/regulations/${id}`)
  },

  create: async (data: CreateRegulationData): Promise<ApiResponse<Regulation>> => {
    return apiClient.post<Regulation>('/regulations', data)
  },

  update: async (id: number, data: Partial<CreateRegulationData>): Promise<ApiResponse<Regulation>> => {
    return apiClient.put<Regulation>(`/regulations/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/regulations/${id}`)
  },
}

// Reward API
export interface Reward {
  id: number
  employee_id: number
  employee_name: string
  type: string
  reward_type: string
  amount?: number
  reason: string
  date: string
  status: 'pending' | 'approved' | 'paid'
  status_label: string
}

export interface CreateRewardData {
  employee_id: number
  type: string
  reward_type: string
  amount?: number
  reason: string
  date: string
  status?: 'pending' | 'approved' | 'paid'
}

export const rewardApi = {
  getAll: async (params?: { type?: string; employee_id?: number }): Promise<ApiResponse<Reward[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.type) queryParams.append('type', params.type)
    if (params?.employee_id) queryParams.append('employee_id', params.employee_id.toString())
    const query = queryParams.toString()
    return apiClient.get<Reward[]>(`/rewards${query ? `?${query}` : ''}`)
  },

  create: async (data: CreateRewardData): Promise<ApiResponse<Reward>> => {
    return apiClient.post<Reward>('/rewards', data)
  },

  update: async (id: number, data: Partial<CreateRewardData>): Promise<ApiResponse<Reward>> => {
    return apiClient.put<Reward>(`/rewards/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/rewards/${id}`)
  },
}

// Sanction API
export interface Sanction {
  id: number
  employee_id: number
  employee_name: string
  type: string
  sanction_type: string
  amount?: number
  reason: string
  date: string
  status: 'pending' | 'approved' | 'applied'
  status_label: string
}

export interface CreateSanctionData {
  employee_id: number
  type: string
  sanction_type: string
  amount?: number
  reason: string
  date: string
  status?: 'pending' | 'approved' | 'applied'
}

export const sanctionApi = {
  getAll: async (params?: { type?: string; employee_id?: number }): Promise<ApiResponse<Sanction[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.type) queryParams.append('type', params.type)
    if (params?.employee_id) queryParams.append('employee_id', params.employee_id.toString())
    const query = queryParams.toString()
    return apiClient.get<Sanction[]>(`/sanctions${query ? `?${query}` : ''}`)
  },

  create: async (data: CreateSanctionData): Promise<ApiResponse<Sanction>> => {
    return apiClient.post<Sanction>('/sanctions', data)
  },

  update: async (id: number, data: Partial<CreateSanctionData>): Promise<ApiResponse<Sanction>> => {
    return apiClient.put<Sanction>(`/sanctions/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/sanctions/${id}`)
  },
}

// Waste Record API
export interface WasteRecord {
  id: number
  employee_id: number
  employee_name: string
  waste_type: string
  description: string
  amount?: number
  date: string
  status: 'pending' | 'approved' | 'recorded'
  status_label: string
}

export interface CreateWasteRecordData {
  employee_id: number
  waste_type: string
  description: string
  amount?: number
  date: string
  status?: 'pending' | 'approved' | 'recorded'
}

export const wasteRecordApi = {
  getAll: async (params?: { employee_id?: number }): Promise<ApiResponse<WasteRecord[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.employee_id) queryParams.append('employee_id', params.employee_id.toString())
    const query = queryParams.toString()
    return apiClient.get<WasteRecord[]>(`/waste-records${query ? `?${query}` : ''}`)
  },

  create: async (data: CreateWasteRecordData): Promise<ApiResponse<WasteRecord>> => {
    return apiClient.post<WasteRecord>('/waste-records', data)
  },

  update: async (id: number, data: Partial<CreateWasteRecordData>): Promise<ApiResponse<WasteRecord>> => {
    return apiClient.put<WasteRecord>(`/waste-records/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/waste-records/${id}`)
  },
}

// Attendance Setting API
export interface AttendanceSetting {
  id: number
  setting_type: string
  name: string
  description?: string
  settings?: any
  start_date?: string
  end_date?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CreateAttendanceSettingData {
  setting_type: string
  name: string
  description?: string
  settings?: any
  start_date?: string
  end_date?: string
  is_active?: boolean
}

export const attendanceSettingApi = {
  getAll: async (params?: { setting_type?: string; is_active?: boolean }): Promise<ApiResponse<AttendanceSetting[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.setting_type) queryParams.append('setting_type', params.setting_type)
    if (params?.is_active !== undefined) queryParams.append('is_active', params.is_active.toString())
    const query = queryParams.toString()
    return apiClient.get<AttendanceSetting[]>(`/attendance-settings${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<AttendanceSetting>> => {
    return apiClient.get<AttendanceSetting>(`/attendance-settings/${id}`)
  },

  create: async (data: CreateAttendanceSettingData): Promise<ApiResponse<AttendanceSetting>> => {
    return apiClient.post<AttendanceSetting>('/attendance-settings', data)
  },

  update: async (id: number, data: Partial<CreateAttendanceSettingData>): Promise<ApiResponse<AttendanceSetting>> => {
    return apiClient.put<AttendanceSetting>(`/attendance-settings/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/attendance-settings/${id}`)
  },
}

// Department API
export interface Department {
  id: number
  name: string
  description?: string
  manager?: { id: number; name: string }
  manager_id?: number
  employee_count?: number
  is_active: boolean
  status: string
  created_at?: string
  updated_at?: string
}

export interface CreateDepartmentData {
  name: string
  description?: string
  manager_id?: number
  is_active?: boolean
}

export const departmentApi = {
  getAll: async (): Promise<ApiResponse<Department[]>> => {
    return apiClient.get<Department[]>('/departments')
  },

  getById: async (id: number): Promise<ApiResponse<Department>> => {
    return apiClient.get<Department>(`/departments/${id}`)
  },

  create: async (data: CreateDepartmentData): Promise<ApiResponse<Department>> => {
    return apiClient.post<Department>('/departments', data)
  },

  update: async (
    id: number,
    data: Partial<CreateDepartmentData>
  ): Promise<ApiResponse<Department>> => {
    return apiClient.put<Department>(`/departments/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/departments/${id}`)
  },
}

// Employee Report API
export interface EmployeeReport {
  id: number
  report_number: string
  title: string
  description?: string
  employee?: { id: number; name: string }
  employee_id?: number
  report_type: string
  report_date: string
  data?: any
  status: 'draft' | 'submitted' | 'approved' | 'rejected'
  status_label: string
  created_at?: string
  updated_at?: string
}

export interface CreateEmployeeReportData {
  reportNumber: string
  title: string
  description?: string
  employeeId?: number
  reportType?: string
  reportDate: string
  data?: any
  status?: 'draft' | 'submitted' | 'approved' | 'rejected'
}

export const employeeReportApi = {
  getAll: async (params?: { employee_id?: number; report_type?: string; status?: string }): Promise<ApiResponse<EmployeeReport[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.employee_id) queryParams.append('employee_id', params.employee_id.toString())
    if (params?.report_type) queryParams.append('report_type', params.report_type)
    if (params?.status) queryParams.append('status', params.status)
    const query = queryParams.toString()
    return apiClient.get<EmployeeReport[]>(`/employee-reports${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<EmployeeReport>> => {
    return apiClient.get<EmployeeReport>(`/employee-reports/${id}`)
  },

  create: async (data: CreateEmployeeReportData): Promise<ApiResponse<EmployeeReport>> => {
    return apiClient.post<EmployeeReport>('/employee-reports', {
      report_number: data.reportNumber,
      title: data.title,
      description: data.description,
      employee_id: data.employeeId,
      report_type: data.reportType || 'general',
      report_date: data.reportDate,
      data: data.data,
      status: data.status || 'draft',
    })
  },

  update: async (
    id: number,
    data: Partial<CreateEmployeeReportData>
  ): Promise<ApiResponse<EmployeeReport>> => {
    return apiClient.put<EmployeeReport>(`/employee-reports/${id}`, {
      report_number: data.reportNumber,
      title: data.title,
      description: data.description,
      employee_id: data.employeeId,
      report_type: data.reportType,
      report_date: data.reportDate,
      data: data.data,
      status: data.status,
    })
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/employee-reports/${id}`)
  },
}

// Operation Report API
export interface OperationReport {
  id: number
  report_number: string
  title: string
  description?: string
  operation?: { id: number; title: string }
  operation_id?: number
  report_type: string
  report_date: string
  data?: any
  status: 'draft' | 'submitted' | 'approved' | 'rejected'
  status_label: string
  created_at?: string
  updated_at?: string
}

export interface CreateOperationReportData {
  reportNumber: string
  title: string
  description?: string
  operationId?: number
  reportType?: string
  reportDate: string
  data?: any
  status?: 'draft' | 'submitted' | 'approved' | 'rejected'
}

export const operationReportApi = {
  getAll: async (params?: { operation_id?: number; report_type?: string; status?: string }): Promise<ApiResponse<OperationReport[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.operation_id) queryParams.append('operation_id', params.operation_id.toString())
    if (params?.report_type) queryParams.append('report_type', params.report_type)
    if (params?.status) queryParams.append('status', params.status)
    const query = queryParams.toString()
    return apiClient.get<OperationReport[]>(`/operation-reports${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<OperationReport>> => {
    return apiClient.get<OperationReport>(`/operation-reports/${id}`)
  },

  create: async (data: CreateOperationReportData): Promise<ApiResponse<OperationReport>> => {
    return apiClient.post<OperationReport>('/operation-reports', {
      report_number: data.reportNumber,
      title: data.title,
      description: data.description,
      operation_id: data.operationId,
      report_type: data.reportType || 'general',
      report_date: data.reportDate,
      data: data.data,
      status: data.status || 'draft',
    })
  },

  update: async (
    id: number,
    data: Partial<CreateOperationReportData>
  ): Promise<ApiResponse<OperationReport>> => {
    return apiClient.put<OperationReport>(`/operation-reports/${id}`, {
      report_number: data.reportNumber,
      title: data.title,
      description: data.description,
      operation_id: data.operationId,
      report_type: data.reportType,
      report_date: data.reportDate,
      data: data.data,
      status: data.status,
    })
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/operation-reports/${id}`)
  },
}

// Notification API
export interface Notification {
  id: number
  user_id: number
  type: 'info' | 'success' | 'warning' | 'error' | 'important'
  title: string
  message: string
  is_read: boolean
  link?: string
  created_at: string
  updated_at: string
}

export const notificationApi = {
  getAll: async (params?: { is_read?: boolean }): Promise<ApiResponse<{ data: Notification[]; unread_count: number }>> => {
    const queryParams = new URLSearchParams()
    if (params?.is_read !== undefined) queryParams.append('is_read', params.is_read.toString())
    const query = queryParams.toString()
    const response = await apiClient.get<any>(`/notifications${query ? `?${query}` : ''}`)
    // Handle the response structure - backend returns { success: true, data: { data: [...], unread_count: ... } }
    if (response.success && response.data) {
      // If data is already in the correct format
      if (response.data.data && typeof response.data.unread_count === 'number') {
        return response as ApiResponse<{ data: Notification[]; unread_count: number }>
      }
      // If data is just an array, wrap it
      return {
        success: true,
        data: {
          data: Array.isArray(response.data) ? response.data : [],
          unread_count: 0,
        }
      }
    }
    return {
      success: false,
      data: { data: [], unread_count: 0 }
    }
  },

  markAsRead: async (id: number): Promise<ApiResponse<Notification>> => {
    return apiClient.put<Notification>(`/notifications/${id}/read`, {})
  },

  markAllAsRead: async (): Promise<ApiResponse<void>> => {
    return apiClient.put<void>('/notifications/read-all', {})
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/notifications/${id}`)
  },

  create: async (data: { user_id?: number; type: string; title: string; message: string; link?: string }): Promise<ApiResponse<Notification>> => {
    return apiClient.post<Notification>('/notifications', data)
  },
}

// Search API
export interface SearchResult {
  employees: Array<{ id: number; type: string; title: string; subtitle: string; link: string }>
  clients: Array<{ id: number; type: string; title: string; subtitle: string; link: string }>
  contracts: Array<{ id: number; type: string; title: string; subtitle: string; link: string }>
  operations: Array<{ id: number; type: string; title: string; subtitle: string; link: string }>
  tax_declarations: Array<{ id: number; type: string; title: string; subtitle: string; link: string }>
}

export const searchApi = {
  search: async (query: string): Promise<ApiResponse<SearchResult>> => {
    return apiClient.get<SearchResult>(`/search?q=${encodeURIComponent(query)}`)
  },
}

// Public Form Submissions API
export interface PublicFormSubmission {
  id: number
  user_id: number
  user_name?: string
  form_type: string
  form_title: string
  form_data: Record<string, any>
  status: 'pending' | 'approved' | 'rejected'
  status_label?: string
  form_type_label?: string
  admin_notes?: string
  reviewed_by?: number
  reviewer_name?: string
  reviewed_at?: string
  created_at: string
  updated_at: string
}

export interface CreateFormSubmissionData {
  form_type: string
  form_title: string
  form_data: Record<string, any>
}

export const publicFormSubmissionApi = {
  getMySubmissions: async (params?: { status?: string }): Promise<ApiResponse<PublicFormSubmission[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.status) queryParams.append('status', params.status)
    const query = queryParams.toString()
    return apiClient.get<PublicFormSubmission[]>(`/form-submissions/my-submissions${query ? `?${query}` : ''}`)
  },

  getAll: async (params?: { status?: string; form_type?: string; user_id?: number }): Promise<ApiResponse<PublicFormSubmission[]>> => {
    const queryParams = new URLSearchParams()
    if (params?.status) queryParams.append('status', params.status)
    if (params?.form_type) queryParams.append('form_type', params.form_type)
    if (params?.user_id) queryParams.append('user_id', params.user_id.toString())
    const query = queryParams.toString()
    return apiClient.get<PublicFormSubmission[]>(`/form-submissions${query ? `?${query}` : ''}`)
  },

  getById: async (id: number): Promise<ApiResponse<PublicFormSubmission>> => {
    return apiClient.get<PublicFormSubmission>(`/form-submissions/${id}`)
  },

  create: async (data: CreateFormSubmissionData): Promise<ApiResponse<PublicFormSubmission>> => {
    return apiClient.post<PublicFormSubmission>('/form-submissions', data)
  },

  updateStatus: async (id: number, status: 'approved' | 'rejected', admin_notes?: string): Promise<ApiResponse<PublicFormSubmission>> => {
    return apiClient.put<PublicFormSubmission>(`/form-submissions/${id}/status`, { status, admin_notes })
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/form-submissions/${id}`)
  },

  getPendingCount: async (): Promise<ApiResponse<{ count: number }>> => {
    return apiClient.get<{ count: number }>('/form-submissions/pending-count')
  },
}

// Finance Customer API
export interface FinanceCustomer {
  id: number
  name: string
  company?: string
  tax_id?: string
  email?: string
  phone?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceCustomerData {
  name: string
  company?: string
  taxId?: string
  email?: string
  phone?: string
}

export const financeCustomerApi = {
  getAll: async (): Promise<ApiResponse<FinanceCustomer[]>> => {
    return apiClient.get<FinanceCustomer[]>('/finance/customers')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceCustomer>> => {
    return apiClient.get<FinanceCustomer>(`/finance/customers/${id}`)
  },

  create: async (data: CreateFinanceCustomerData): Promise<ApiResponse<FinanceCustomer>> => {
    return apiClient.post<FinanceCustomer>('/finance/customers', data)
  },

  update: async (id: number, data: Partial<CreateFinanceCustomerData>): Promise<ApiResponse<FinanceCustomer>> => {
    return apiClient.put<FinanceCustomer>(`/finance/customers/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/customers/${id}`)
  },
}

// Finance Vendor API
export interface FinanceVendor {
  id: number
  name: string
  company?: string
  tax_id?: string
  email?: string
  phone?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceVendorData {
  name: string
  company?: string
  taxId?: string
  email?: string
  phone?: string
}

export const financeVendorApi = {
  getAll: async (): Promise<ApiResponse<FinanceVendor[]>> => {
    return apiClient.get<FinanceVendor[]>('/finance/vendors')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceVendor>> => {
    return apiClient.get<FinanceVendor>(`/finance/vendors/${id}`)
  },

  create: async (data: CreateFinanceVendorData): Promise<ApiResponse<FinanceVendor>> => {
    return apiClient.post<FinanceVendor>('/finance/vendors', data)
  },

  update: async (id: number, data: Partial<CreateFinanceVendorData>): Promise<ApiResponse<FinanceVendor>> => {
    return apiClient.put<FinanceVendor>(`/finance/vendors/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/vendors/${id}`)
  },
}

// Finance Bank Account API
export interface FinanceBankAccount {
  id: number
  bank_name: string
  account_number: string
  account_type: string
  balance: number
  currency: string
  date: string
  description?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceBankAccountData {
  bankName: string
  accountNumber: string
  accountType: string
  balance: number
  currency?: string
  date: string
  description?: string
}

export const financeBankAccountApi = {
  getAll: async (): Promise<ApiResponse<FinanceBankAccount[]>> => {
    return apiClient.get<FinanceBankAccount[]>('/finance/bank-accounts')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceBankAccount>> => {
    return apiClient.get<FinanceBankAccount>(`/finance/bank-accounts/${id}`)
  },

  create: async (data: CreateFinanceBankAccountData): Promise<ApiResponse<FinanceBankAccount>> => {
    return apiClient.post<FinanceBankAccount>('/finance/bank-accounts', data)
  },

  update: async (id: number, data: Partial<CreateFinanceBankAccountData>): Promise<ApiResponse<FinanceBankAccount>> => {
    return apiClient.put<FinanceBankAccount>(`/finance/bank-accounts/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/bank-accounts/${id}`)
  },
}

// Finance Cash Transaction API
export interface FinanceCashTransaction {
  id: number
  type: 'in' | 'out'
  amount: number
  date: string
  category?: string
  description?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceCashTransactionData {
  type: 'in' | 'out'
  amount: number
  date: string
  category?: string
  description?: string
}

export const financeCashTransactionApi = {
  getAll: async (): Promise<ApiResponse<FinanceCashTransaction[]>> => {
    return apiClient.get<FinanceCashTransaction[]>('/finance/cash-transactions')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceCashTransaction>> => {
    return apiClient.get<FinanceCashTransaction>(`/finance/cash-transactions/${id}`)
  },

  create: async (data: CreateFinanceCashTransactionData): Promise<ApiResponse<FinanceCashTransaction>> => {
    return apiClient.post<FinanceCashTransaction>('/finance/cash-transactions', data)
  },

  update: async (id: number, data: Partial<CreateFinanceCashTransactionData>): Promise<ApiResponse<FinanceCashTransaction>> => {
    return apiClient.put<FinanceCashTransaction>(`/finance/cash-transactions/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/cash-transactions/${id}`)
  },
}

// Finance Chart of Account API
export interface FinanceChartOfAccount {
  id: number
  account_code: string
  account_name: string
  account_type: string
  parent_account?: string
  balance: number
  date: string
  description?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceChartOfAccountData {
  accountCode: string
  accountName: string
  accountType: string
  parentAccount?: string
  balance: number
  date: string
  description?: string
}

export const financeChartOfAccountApi = {
  getAll: async (): Promise<ApiResponse<FinanceChartOfAccount[]>> => {
    return apiClient.get<FinanceChartOfAccount[]>('/finance/chart-of-accounts')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceChartOfAccount>> => {
    return apiClient.get<FinanceChartOfAccount>(`/finance/chart-of-accounts/${id}`)
  },

  create: async (data: CreateFinanceChartOfAccountData): Promise<ApiResponse<FinanceChartOfAccount>> => {
    return apiClient.post<FinanceChartOfAccount>('/finance/chart-of-accounts', data)
  },

  update: async (id: number, data: Partial<CreateFinanceChartOfAccountData>): Promise<ApiResponse<FinanceChartOfAccount>> => {
    return apiClient.put<FinanceChartOfAccount>(`/finance/chart-of-accounts/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/chart-of-accounts/${id}`)
  },
}

// Finance VAT Tax Record API
export interface FinanceVatTaxRecord {
  id: number
  type: string
  amount: number
  date: string
  description?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceVatTaxRecordData {
  type: string
  amount: number
  date: string
  description?: string
}

export const financeVatTaxRecordApi = {
  getAll: async (): Promise<ApiResponse<FinanceVatTaxRecord[]>> => {
    return apiClient.get<FinanceVatTaxRecord[]>('/finance/vat-tax-records')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceVatTaxRecord>> => {
    return apiClient.get<FinanceVatTaxRecord>(`/finance/vat-tax-records/${id}`)
  },

  create: async (data: CreateFinanceVatTaxRecordData): Promise<ApiResponse<FinanceVatTaxRecord>> => {
    return apiClient.post<FinanceVatTaxRecord>('/finance/vat-tax-records', data)
  },

  update: async (id: number, data: Partial<CreateFinanceVatTaxRecordData>): Promise<ApiResponse<FinanceVatTaxRecord>> => {
    return apiClient.put<FinanceVatTaxRecord>(`/finance/vat-tax-records/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/vat-tax-records/${id}`)
  },
}

// Finance Invoice API
export interface FinanceInvoiceItem {
  description: string
  quantity: number
  unitPrice: number
  total: number
}

export interface FinanceInvoice {
  id: number
  invoice_number: string
  from_name: string
  from_address?: string
  from_phone?: string
  from_email?: string
  from_tax_id?: string
  to_name: string
  to_address?: string
  to_phone?: string
  to_email?: string
  to_tax_id?: string
  date: string
  due_date?: string
  currency?: string
  items: FinanceInvoiceItem[]
  subtotal: number
  tax: number
  discount: number
  total: number
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled'
  notes?: string
  legal_points?: string
  created_at?: string
  updated_at?: string
}

export interface CreateFinanceInvoiceData {
  invoiceNumber?: string
  fromName: string
  fromAddress?: string
  fromPhone?: string
  fromEmail?: string
  fromTaxId?: string
  toName: string
  toAddress?: string
  toPhone?: string
  toEmail?: string
  toTaxId?: string
  date: string
  dueDate?: string
  currency?: string
  items: FinanceInvoiceItem[]
  subtotal: number
  tax?: number
  discount?: number
  total: number
  status?: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled'
  notes?: string
  legalPoints?: string
}

export const financeInvoiceApi = {
  getAll: async (): Promise<ApiResponse<FinanceInvoice[]>> => {
    return apiClient.get<FinanceInvoice[]>('/finance/invoices')
  },

  getById: async (id: number): Promise<ApiResponse<FinanceInvoice>> => {
    return apiClient.get<FinanceInvoice>(`/finance/invoices/${id}`)
  },

  create: async (data: CreateFinanceInvoiceData): Promise<ApiResponse<FinanceInvoice>> => {
    return apiClient.post<FinanceInvoice>('/finance/invoices', data)
  },

  update: async (id: number, data: Partial<CreateFinanceInvoiceData>): Promise<ApiResponse<FinanceInvoice>> => {
    return apiClient.put<FinanceInvoice>(`/finance/invoices/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/finance/invoices/${id}`)
  },
}

export interface TaxRate {
  id: number
  type: 'vat' | 'discount'
  rate: number
  name?: string
  is_active: boolean
  sort_order: number
  created_at?: string
  updated_at?: string
}

export interface CreateTaxRateData {
  type: 'vat' | 'discount'
  rate: number
  name?: string
  is_active?: boolean
  sort_order?: number
}

export const taxRateApi = {
  getAll: async (type?: 'vat' | 'discount'): Promise<ApiResponse<TaxRate[]>> => {
    const url = type ? `/tax-rates?type=${type}` : '/tax-rates'
    return apiClient.get<TaxRate[]>(url)
  },

  getById: async (id: number): Promise<ApiResponse<TaxRate>> => {
    return apiClient.get<TaxRate>(`/tax-rates/${id}`)
  },

  create: async (data: CreateTaxRateData): Promise<ApiResponse<TaxRate>> => {
    return apiClient.post<TaxRate>('/tax-rates', data)
  },

  update: async (id: number, data: Partial<CreateTaxRateData>): Promise<ApiResponse<TaxRate>> => {
    return apiClient.put<TaxRate>(`/tax-rates/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/tax-rates/${id}`)
  },
}

export interface CompanySetting {
  id: number
  name: string
  address?: string
  phone?: string
  email?: string
  tax_id?: string
  created_at?: string
  updated_at?: string
}

export interface UpdateCompanySettingData {
  name: string
  address?: string
  phone?: string
  email?: string
  taxId?: string
}

export const companySettingApi = {
  get: async (): Promise<ApiResponse<CompanySetting>> => {
    return apiClient.get<CompanySetting>('/company-settings')
  },

  update: async (data: UpdateCompanySettingData): Promise<ApiResponse<CompanySetting>> => {
    return apiClient.put<CompanySetting>('/company-settings', data)
  },
}

export interface TelegramSetting {
  id: number
  key: string
  enabled: boolean
  description?: string | null
  offer_content?: string | null
  created_at?: string
  updated_at?: string
}

export const telegramApi = {
  getSettings: async (): Promise<ApiResponse<TelegramSetting[]>> => {
    return apiClient.get<TelegramSetting[]>('/telegram/settings')
  },

  updateSetting: async (
    key: string,
    payload: { enabled: boolean; offer_content?: string | null }
  ): Promise<ApiResponse<TelegramSetting>> => {
    return apiClient.patch<TelegramSetting>(`/telegram/settings/${encodeURIComponent(key)}`, payload)
  },

  bulkUpdate: async (enabled: boolean): Promise<ApiResponse<TelegramSetting[]>> => {
    return apiClient.post<TelegramSetting[]>('/telegram/settings/bulk-update', { enabled })
  },
}

// ─── Product Parts types ──────────────────────────────────────────────────────

/** Per-part production step toggles (stable English keys in JSON). */
export interface ProductPartStepsFlags {
  bashr: boolean
  tiba3a: boolean
  slofan: boolean
  rega: boolean
  tajleed: boolean
  taghlef: boolean
  qas_taarish: boolean
}

/** Optional assembly stage (التجميع) — includes quality control flag. */
export interface ProductAssemblyStepsFlags extends ProductPartStepsFlags {
  raqabet_jawda: boolean
}

export interface ProductAssembly {
  steps_flags: ProductAssemblyStepsFlags
  steps_order: string[]
}

export function createEmptyProductPartStepsFlags(): ProductPartStepsFlags {
  return {
    bashr: false,
    tiba3a: false,
    slofan: false,
    rega: false,
    tajleed: false,
    taghlef: false,
    qas_taarish: false,
  }
}

export function createEmptyProductAssembly(): ProductAssembly {
  return {
    steps_flags: {
      ...createEmptyProductPartStepsFlags(),
      raqabet_jawda: false,
    },
    steps_order: [],
  }
}

/** One complete part of a product (local — id stripped before saving) */
export interface ProductPart {
  id: string
  description: string
  steps_flags: ProductPartStepsFlags
  /** Ordered Arabic labels for checked steps only */
  steps_order: string[]
}

/** Serialized form stored in DB (no local ids) — per-part specs live inside parts[] JSON */
export interface ProductPartSerialized {
  description: string
  printer_group?: string | null
  material?: string | null
  size?: string | null
  print_faces?: string | null
  print_colors?: string | null
  material_name?: string | null
  size_name?: string | null
  printer_group_name?: string | null
  /** Present on new saves; omitted on legacy rows until re-saved. */
  steps_flags?: ProductPartStepsFlags
  steps_order?: string[]
}

// ─────────────────────────────────────────────────────────────────────────────

// Product interfaces and API
export interface Product {
  id: number
  name: string
  specifications?: string[]
  materials?: string[]
  sizes?: string[]
  covers?: string[]
  binding?: string[]
  slovan?: string[]
  rig?: string[]
  printer_group?: string
  min_quantity?: number
  product_unit?: string
  status?: string
  total_price?: number
  can_edit_price?: boolean
  notes?: string | null
  production_steps_order?: ProductionStepOrderEntry[] | null
  parts?: ProductPartSerialized[] | null
  assembly?: ProductAssembly | null
  barcode_value?: string | null
  manufacturer_code?: string | null
  created_at?: string
  updated_at?: string
}

export interface CreateProductData {
  name: string
  specifications?: number[]
  materials?: number[]
  sizes?: number[]
  covers?: number[]
  binding?: number[]
  slovan?: string[]
  rig?: string[]
  printerGroup?: string
  minQuantity?: number
  productUnit?: string
  status?: string
  canEditPrice?: boolean
  totalPrice?: number
  notes?: string | null
  production_steps_order?: ProductionStepOrderEntry[] | null
  parts?: ProductPartSerialized[] | null
  assembly?: {
    steps_flags: Record<string, boolean>
    steps_order: string[]
  }
  manufacturerCode?: string | null
}

export interface UpdateProductData {
  name?: string
  specifications?: number[]
  materials?: number[]
  sizes?: number[]
  covers?: number[]
  binding?: number[]
  slovan?: string[]
  rig?: string[]
  printerGroup?: string
  minQuantity?: number
  productUnit?: string
  status?: string
  canEditPrice?: boolean
  totalPrice?: number
  notes?: string | null
  production_steps_order?: ProductionStepOrderEntry[] | null
  parts?: ProductPartSerialized[] | null
  assembly?: {
    steps_flags: Record<string, boolean>
    steps_order: string[]
  }
  /** Include `null` when clearing the field on update */
  manufacturerCode?: string | null
}

export const productApi = {
  getAll: async (): Promise<ApiResponse<Product[]>> => {
    return apiClient.get<Product[]>('/products')
  },

  get: async (id: number): Promise<ApiResponse<Product>> => {
    return apiClient.get<Product>(`/products/${id}`)
  },

  create: async (data: CreateProductData): Promise<ApiResponse<Product>> => {
    return apiClient.post<Product>('/products', data)
  },

  update: async (id: number, data: UpdateProductData): Promise<ApiResponse<Product>> => {
    return apiClient.put<Product>(`/products/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/products/${id}`)
  },
}

// Product Item interfaces
export interface ProductItem {
  id: number
  name: string
  price: number
  material_type?: string | null
  count_from_a3?: string | null
  length_m?: string | null
  width_m?: string | null
  sort_order?: number | null
  deduct_from_roll?: boolean
  created_at?: string
  updated_at?: string
}

// Printing material full details (خامات الطباعه)
export interface PrintingMaterialFull extends ProductItem {
  selected_sizes?: string[] | null
  print_types?: Record<string, boolean> | null
  colors?: Record<string, boolean> | null
  double_face?: boolean
  extra_options?: Record<string, boolean> | null
  weight_grams?: number | null
}

export interface CreateProductItemData {
  name: string
  price?: number
  material_type?: string | null
  count_from_a3?: string | null
  length_m?: string | null
  width_m?: string | null
  sort_order?: number | null
  deduct_from_roll?: boolean
  selected_sizes?: string[] | null
  print_types?: Record<string, boolean> | null
  colors?: Record<string, boolean> | null
  double_face?: boolean
  extra_options?: Record<string, boolean> | null
  weight_grams?: number | null
}

export interface UpdateProductItemData {
  name?: string
  price?: number
  material_type?: string | null
  count_from_a3?: string | null
  length_m?: string | null
  width_m?: string | null
  sort_order?: number | null
  deduct_from_roll?: boolean
  selected_sizes?: string[] | null
  print_types?: Record<string, boolean> | null
  colors?: Record<string, boolean> | null
  double_face?: boolean
  extra_options?: Record<string, boolean> | null
  weight_grams?: number | null
}

// Roll Size (مقاسات الرولات)
export interface RollSizeItem {
  id: number
  name: string
  width_cm: string
  calc_type: string
  color: string | null
  material_type: string | null
  created_at?: string
  updated_at?: string
}

export interface CreateRollSizeData {
  name: string
  width_cm: string
  calc_type?: string
  color?: string | null
  material_type?: string | null
}

export interface UpdateRollSizeData {
  name?: string
  width_cm?: string
  calc_type?: string
  color?: string | null
  material_type?: string | null
}

// Material Size Setting (مقاسات التجليد، الاسكان، الغلاف، الفولدر، السلوفان)
export type MaterialSizeSettingCategory =
  | 'binding_sizes'
  | 'scanner_sizes'
  | 'cover_sizes'
  | 'folder_sizes'
  | 'slovan_sizes'

export interface MaterialSizeSettingResponse {
  category: string
  enabled_size_ids: (string | number)[]
}

// Stand Size Setting (مقاسات الاستاندات)
export interface StandSizeSettingResponse {
  roll_up_type: string
  enabled_size_ids: (string | number)[]
}

// Slovan Type (أنواع السلوفان)
export interface SlovanTypeItem {
  id: number
  name: string
  created_at?: string
  updated_at?: string
}

// Product Specifications API
export const productSpecificationApi = {
  getAll: async (): Promise<ApiResponse<ProductItem[]>> => {
    return apiClient.get<ProductItem[]>('/product-specifications')
  },

  get: async (id: number): Promise<ApiResponse<ProductItem>> => {
    return apiClient.get<ProductItem>(`/product-specifications/${id}`)
  },

  create: async (data: CreateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.post<ProductItem>('/product-specifications', data)
  },

  update: async (id: number, data: UpdateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.put<ProductItem>(`/product-specifications/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/product-specifications/${id}`)
  },
}

// Product Materials API
export const productMaterialApi = {
  getAll: async (): Promise<ApiResponse<ProductItem[]>> => {
    return apiClient.get<ProductItem[]>('/product-materials')
  },

  get: async (id: number): Promise<ApiResponse<ProductItem>> => {
    return apiClient.get<ProductItem>(`/product-materials/${id}`)
  },

  create: async (data: CreateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.post<ProductItem>('/product-materials', data)
  },

  update: async (id: number, data: UpdateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.put<ProductItem>(`/product-materials/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/product-materials/${id}`)
  },
}

// Material Pricing (تسعير الخامات) API
export interface MaterialPricingItem {
  id: string
  product_material_id: number
  material_label?: string
  materialId?: string
  materialLabel?: string
  size: string
  sizeLabel?: string
  price: string
}

export interface CreateMaterialPricingData {
  product_material_id: number
  size: string
  price: number | string
}

export const materialPricingApi = {
  getAll: async (): Promise<ApiResponse<MaterialPricingItem[]>> => {
    return apiClient.get<MaterialPricingItem[]>('/material-pricing')
  },

  get: async (id: number): Promise<ApiResponse<MaterialPricingItem>> => {
    return apiClient.get<MaterialPricingItem>(`/material-pricing/${id}`)
  },

  create: async (data: CreateMaterialPricingData): Promise<ApiResponse<MaterialPricingItem>> => {
    return apiClient.post<MaterialPricingItem>('/material-pricing', {
      ...data,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    })
  },

  update: async (id: number, data: Partial<CreateMaterialPricingData>): Promise<ApiResponse<MaterialPricingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.price === 'string') payload.price = parseFloat(payload.price as string) || 0
    return apiClient.put<MaterialPricingItem>(`/material-pricing/${id}`, payload)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/material-pricing/${id}`)
  },
}

// General Print Pricing (تسعير الطباعة العام) - 6 types
export interface GeneralPrintPricingRow {
  id: string
  sizeId: string
  sizeLabel: string
  colorId?: string
  colorLabel?: string
  coverageId?: string
  coverageLabel?: string
  from: string
  to: string
  price: string
  doubleFacePrice?: string
}

function makeGeneralPricingApi(prefix: string) {
  return {
    getAll: async (): Promise<ApiResponse<GeneralPrintPricingRow[]>> =>
      apiClient.get<GeneralPrintPricingRow[]>(`/${prefix}`),
    get: async (id: number): Promise<ApiResponse<GeneralPrintPricingRow>> =>
      apiClient.get<GeneralPrintPricingRow>(`/${prefix}/${id}`),
    create: async (data: Record<string, unknown>): Promise<ApiResponse<GeneralPrintPricingRow>> =>
      apiClient.post<GeneralPrintPricingRow>(`/${prefix}`, data),
    update: async (id: number, data: Record<string, unknown>): Promise<ApiResponse<GeneralPrintPricingRow>> =>
      apiClient.put<GeneralPrintPricingRow>(`/${prefix}/${id}`, data),
    delete: async (id: number): Promise<ApiResponse<void>> =>
      apiClient.delete<void>(`/${prefix}/${id}`),
  }
}

export const generalPrintPricingApi = makeGeneralPricingApi('general-print-pricing')
export const generalCopyPricingApi = makeGeneralPricingApi('general-copy-pricing')
export const generalScanPricingApi = makeGeneralPricingApi('general-scan-pricing')
export const generalPrintCutPricingApi = makeGeneralPricingApi('general-print-cut-pricing')
export const generalCoveragePricingApi = makeGeneralPricingApi('general-coverage-pricing')
export const generalCutterPlotterPricingApi = makeGeneralPricingApi('general-cutter-plotter-pricing')

// Card / Folder / Services pricing (تعديل جميع الأسعار)
function makePricingCrudApi<T = Record<string, unknown>>(prefix: string) {
  return {
    getAll: async (): Promise<ApiResponse<T[]>> => apiClient.get<T[]>(`/${prefix}`),
    get: async (id: number): Promise<ApiResponse<T>> => apiClient.get<T>(`/${prefix}/${id}`),
    create: async (data: Record<string, unknown>): Promise<ApiResponse<T>> =>
      apiClient.post<T>(`/${prefix}`, data),
    update: async (id: number, data: Record<string, unknown>): Promise<ApiResponse<T>> =>
      apiClient.put<T>(`/${prefix}/${id}`, data),
    delete: async (id: number): Promise<ApiResponse<void>> =>
      apiClient.delete<void>(`/${prefix}/${id}`),
  }
}
export const cardPricingApi = makePricingCrudApi('card-pricing')
export const folderPricingApi = makePricingCrudApi('folder-pricing')
export const servicesPricingApi = makePricingCrudApi('services-pricing')

// Service groups & services (إعدادات الخدمات)
export interface ServiceGroupItem {
  id: number
  name: string
  value: string
  sort_order: number
  services: {
    id: number
    name: string
    value: string
    sort_order: number
    price?: string | null
    pin_price?: boolean
  }[]
}
export interface ServiceItemForForm {
  id: number
  service_group_id: number
  service_group_name: string
  service_group_value: string
  name: string
  value: string
  sort_order: number
  price?: string | null
  pin_price?: boolean
}
export const serviceGroupsApi = {
  getAll: (): Promise<ApiResponse<ServiceGroupItem[]>> => apiClient.get<ServiceGroupItem[]>('/service-groups'),
  create: (data: { name: string; value: string; sort_order?: number }): Promise<ApiResponse<ServiceGroupItem>> =>
    apiClient.post<ServiceGroupItem>('/service-groups', data),
  update: (id: number, data: { name?: string; value?: string; sort_order?: number }): Promise<ApiResponse<ServiceGroupItem>> =>
    apiClient.put<ServiceGroupItem>(`/service-groups/${id}`, data),
  delete: (id: number): Promise<ApiResponse<void>> => apiClient.delete<void>(`/service-groups/${id}`),
}
export const servicesApi = {
  getAll: (params?: { service_group_id?: number }): Promise<ApiResponse<ServiceItemForForm[]>> => {
    const q = params?.service_group_id != null ? `?service_group_id=${params.service_group_id}` : ""
    return apiClient.get<ServiceItemForForm[]>(`/services${q}`)
  },
  create: (data: {
    service_group_id: number
    name: string
    value: string
    sort_order?: number
    price?: number | string | null
    pin_price?: boolean
  }): Promise<ApiResponse<ServiceItemForForm>> => apiClient.post<ServiceItemForForm>('/services', data),
  update: (
    id: number,
    data: { name?: string; value?: string; sort_order?: number; price?: number | string | null; pin_price?: boolean }
  ): Promise<ApiResponse<ServiceItemForForm>> => apiClient.put<ServiceItemForForm>(`/services/${id}`, data),
  delete: (id: number): Promise<ApiResponse<void>> => apiClient.delete<void>(`/services/${id}`),
}
export interface ServiceSettingsHistoryItem {
  id: number
  entity_type: 'group' | 'service' | 'pricing'
  entity_id: number | null
  action: string
  old_data: Record<string, unknown> | null
  new_data: Record<string, unknown> | null
  user_id: number | null
  created_at: string
}
export const serviceSettingsHistoryApi = {
  getList: async (params?: { entity_type?: string; action?: string; per_page?: number; page?: number }) => {
    const q = new URLSearchParams()
    if (params?.entity_type) q.set('entity_type', params.entity_type)
    if (params?.action) q.set('action', params.action)
    if (params?.per_page) q.set('per_page', String(params.per_page))
    if (params?.page) q.set('page', String(params.page))
    const suffix = q.toString() ? `?${q.toString()}` : ''
    return apiClient.get<ServiceSettingsHistoryItem[]>(`/service-settings-history${suffix}`)
  },
  delete: (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/service-settings-history/${id}`),
}

// Folder Pocket / Cover / Stands Machines / Roll-up Stands / Waste pricing (تسعير الطباعة الخاص)
export const folderPocketPricingApi = makePricingCrudApi('folder-pocket-pricing')
export const coverPricingApi = makePricingCrudApi('cover-pricing')
export const standsMachinesPricingApi = makePricingCrudApi('stands-machines-pricing')
export const rollUpStandsPricingApi = makePricingCrudApi('roll-up-stands-pricing')
export const wastePricingApi = makePricingCrudApi('waste-pricing')

// Product Sizes API
export const productSizeApi = {
  getAll: async (): Promise<ApiResponse<ProductItem[]>> => {
    return apiClient.get<ProductItem[]>('/product-sizes')
  },

  get: async (id: number): Promise<ApiResponse<ProductItem>> => {
    return apiClient.get<ProductItem>(`/product-sizes/${id}`)
  },

  create: async (data: CreateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.post<ProductItem>('/product-sizes', data)
  },

  update: async (id: number, data: UpdateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.put<ProductItem>(`/product-sizes/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/product-sizes/${id}`)
  },
}

// Store contents (محتويات المخازن) API — مخازن الشركة | مخازن العملاء
export interface StoreContentRow {
  id?: number
  store_type?: string
  client_id?: number | null
  farkh_type: string
  product_size_id: number
  quantity: number
}

export interface StoreContentAddItem {
  product_size_id: number
  quantity: number
}

export const storeContentsApi = {
  /** Get totals. For company: storeType 'company'. For client: storeType 'client' and clientId. */
  getTotals: async (params?: { store_type?: 'company' | 'client'; client_id?: number }): Promise<ApiResponse<StoreContentRow[]>> => {
    const search = new URLSearchParams()
    if (params?.store_type) search.set('store_type', params.store_type)
    if (params?.client_id != null) search.set('client_id', String(params.client_id))
    const q = search.toString()
    return apiClient.get<StoreContentRow[]>(q ? `/store-contents?${q}` : '/store-contents')
  },

  add: async (
    farkhType: string,
    additions: StoreContentAddItem[],
    storeType: 'company' | 'client',
    clientId?: number | null
  ): Promise<ApiResponse<StoreContentRow[]>> => {
    return apiClient.post<StoreContentRow[]>('/store-contents/add', {
      farkh_type: farkhType,
      additions,
      store_type: storeType,
      client_id: storeType === 'client' ? clientId ?? undefined : undefined,
    })
  },

  /** Subtract (extract) quantities — bundle math, never below zero. Same shape as add(). */
  subtract: async (
    farkhType: string,
    additions: StoreContentAddItem[],
    storeType: 'company' | 'client',
    clientId?: number | null
  ): Promise<ApiResponse<StoreContentRow[]>> => {
    return apiClient.post<StoreContentRow[]>('/store-contents/subtract', {
      farkh_type: farkhType,
      additions,
      store_type: storeType,
      client_id: storeType === 'client' ? clientId ?? undefined : undefined,
    })
  },

  /** Get all inventory items for a client (مخزون العميل). */
  getByClient: async (clientId: number): Promise<ApiResponse<StoreContentRow[]>> => {
    return apiClient.get<StoreContentRow[]>(`/store-contents/client/${clientId}`)
  },

  adjust: async (
    id: number,
    data: { direction: "increase" | "decrease"; quantity: number; reason: string }
  ): Promise<ApiResponse<StoreContentRow>> => {
    return apiClient.post<StoreContentRow>(`/store-contents/${id}/adjust`, data)
  },
}

export interface StockMovementRow {
  id: number
  label?: string | null
  stock_type: string
  stock_id: number
  type: string
  quantity: number
  quantity_before: number
  quantity_after: number
  work_order_id?: number | null
  user_id?: number | null
  user_name?: string | null
  reason?: string | null
  created_at?: string | null
}

export const stockMovementsApi = {
  forStock: async (stockType: "company_sheet" | "client_inventory", stockId: number): Promise<ApiResponse<StockMovementRow[]>> => {
    const search = new URLSearchParams({ stock_type: stockType, stock_id: String(stockId) })
    return apiClient.get<StockMovementRow[]>(`/stock-movements?${search.toString()}`)
  },
  forWorkOrder: async (workOrderId: number): Promise<ApiResponse<StockMovementRow[]>> => {
    return apiClient.get<StockMovementRow[]>(`/work-orders/${workOrderId}/stock-movements`)
  },
}

export function stockFailureText(res: { item?: string; available?: number; required?: number; message?: string }): string {
  if (res.item != null && res.available != null && res.required != null) {
    return `المخزون غير كافٍ: ${res.item}. المتاح ${res.available}، المطلوب ${res.required}.`
  }
  return res.message ?? "خطأ"
}

export interface InventoryTypeItem {
  id: number
  name: string
}

export const inventoryTypesApi = {
  getAll: (): Promise<ApiResponse<InventoryTypeItem[]>> =>
    apiClient.get<InventoryTypeItem[]>('/inventory-types'),
  create: (data: { name: string }): Promise<ApiResponse<InventoryTypeItem>> =>
    apiClient.post<InventoryTypeItem>('/inventory-types', data),
  update: (id: number, data: { name: string }): Promise<ApiResponse<InventoryTypeItem>> =>
    apiClient.put<InventoryTypeItem>(`/inventory-types/${id}`, data),
  delete: (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/inventory-types/${id}`),
}

// Product Covers API
export const productCoverApi = {
  getAll: async (): Promise<ApiResponse<ProductItem[]>> => {
    return apiClient.get<ProductItem[]>('/product-covers')
  },

  get: async (id: number): Promise<ApiResponse<ProductItem>> => {
    return apiClient.get<ProductItem>(`/product-covers/${id}`)
  },

  create: async (data: CreateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.post<ProductItem>('/product-covers', data)
  },

  update: async (id: number, data: UpdateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.put<ProductItem>(`/product-covers/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/product-covers/${id}`)
  },
}

// Product Binding API
export const productBindingApi = {
  getAll: async (): Promise<ApiResponse<ProductItem[]>> => {
    return apiClient.get<ProductItem[]>('/product-binding')
  },

  get: async (id: number): Promise<ApiResponse<ProductItem>> => {
    return apiClient.get<ProductItem>(`/product-binding/${id}`)
  },

  create: async (data: CreateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.post<ProductItem>('/product-binding', data)
  },

  update: async (id: number, data: UpdateProductItemData): Promise<ApiResponse<ProductItem>> => {
    return apiClient.put<ProductItem>(`/product-binding/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/product-binding/${id}`)
  },
}

// Roll Sizes API (مقاسات الرولات)
export const rollSizeApi = {
  getAll: async (): Promise<ApiResponse<RollSizeItem[]>> => {
    return apiClient.get<RollSizeItem[]>('/roll-sizes')
  },
  get: async (id: number): Promise<ApiResponse<RollSizeItem>> => {
    return apiClient.get<RollSizeItem>(`/roll-sizes/${id}`)
  },
  create: async (data: CreateRollSizeData): Promise<ApiResponse<RollSizeItem>> => {
    return apiClient.post<RollSizeItem>('/roll-sizes', data)
  },
  update: async (id: number, data: UpdateRollSizeData): Promise<ApiResponse<RollSizeItem>> => {
    return apiClient.put<RollSizeItem>(`/roll-sizes/${id}`, data)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/roll-sizes/${id}`)
  },
}

// Material Size Settings API (مقاسات التجليد، الاسكان، الغلاف، الفولدر، السلوفان)
export const materialSizeSettingApi = {
  get: async (category: MaterialSizeSettingCategory): Promise<ApiResponse<MaterialSizeSettingResponse>> => {
    return apiClient.get<MaterialSizeSettingResponse>(`/material-size-settings/${category}`)
  },
  update: async (
    category: MaterialSizeSettingCategory,
    enabledSizeIds: (string | number)[]
  ): Promise<ApiResponse<MaterialSizeSettingResponse>> => {
    return apiClient.put<MaterialSizeSettingResponse>(`/material-size-settings/${category}`, {
      enabled_size_ids: enabledSizeIds,
    })
  },
}

// Stand Size Settings API (مقاسات الاستاندات)
export const standSizeSettingApi = {
  get: async (rollUpType: string): Promise<ApiResponse<StandSizeSettingResponse>> => {
    return apiClient.get<StandSizeSettingResponse>(`/stand-size-settings/${rollUpType}`)
  },
  update: async (
    rollUpType: string,
    enabledSizeIds: (string | number)[]
  ): Promise<ApiResponse<StandSizeSettingResponse>> => {
    return apiClient.put<StandSizeSettingResponse>(`/stand-size-settings/${rollUpType}`, {
      enabled_size_ids: enabledSizeIds,
    })
  },
}

// Slovan Types API (أنواع السلوفان)
export const slovanTypeApi = {
  getAll: async (): Promise<ApiResponse<SlovanTypeItem[]>> => {
    return apiClient.get<SlovanTypeItem[]>('/slovan-types')
  },
  get: async (id: number): Promise<ApiResponse<SlovanTypeItem>> => {
    return apiClient.get<SlovanTypeItem>(`/slovan-types/${id}`)
  },
  create: async (data: { name: string }): Promise<ApiResponse<SlovanTypeItem>> => {
    return apiClient.post<SlovanTypeItem>('/slovan-types', data)
  },
  update: async (id: number, data: { name: string }): Promise<ApiResponse<SlovanTypeItem>> => {
    return apiClient.put<SlovanTypeItem>(`/slovan-types/${id}`, data)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/slovan-types/${id}`)
  },
}

// Slovan Pricing (سجل تسعير السلوفان) - تسعير خدمات بعد الطباعة
export interface SlovanPricingItem {
  id: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

export interface SlovanPricingSettings {
  min_by_size: string
  min_per_meter: string
}

export interface CreateSlovanPricingData {
  slovan_type_id: number
  size: string
  quantity_from: number | string
  quantity_to: number | string
  price: number | string
}

export const slovanPricingApi = {
  getAll: async (): Promise<ApiResponse<SlovanPricingItem[]>> => {
    return apiClient.get<SlovanPricingItem[]>('/slovan-pricing')
  },
  get: async (id: number): Promise<ApiResponse<SlovanPricingItem>> => {
    return apiClient.get<SlovanPricingItem>(`/slovan-pricing/${id}`)
  },
  create: async (data: CreateSlovanPricingData): Promise<ApiResponse<SlovanPricingItem>> => {
    const payload = {
      slovan_type_id: data.slovan_type_id,
      size: data.size,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    }
    return apiClient.post<SlovanPricingItem>('/slovan-pricing', payload)
  },
  update: async (id: number, data: Partial<CreateSlovanPricingData>): Promise<ApiResponse<SlovanPricingItem>> => {
    const payload: Record<string, unknown> = {}
    if (data.slovan_type_id !== undefined) payload.slovan_type_id = data.slovan_type_id
    if (data.size !== undefined) payload.size = data.size
    if (data.quantity_from !== undefined) payload.quantity_from = typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from
    if (data.quantity_to !== undefined) payload.quantity_to = typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to
    if (data.price !== undefined) payload.price = typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price
    return apiClient.put<SlovanPricingItem>(`/slovan-pricing/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/slovan-pricing/${id}`)
  },
  getSettings: async (): Promise<ApiResponse<SlovanPricingSettings>> => {
    return apiClient.get<SlovanPricingSettings>('/slovan-pricing/settings')
  },
  updateSettings: async (data: { min_by_size?: number | string; min_per_meter?: number | string }): Promise<ApiResponse<SlovanPricingSettings>> => {
    const payload: Record<string, number> = {}
    if (data.min_by_size !== undefined) payload.min_by_size = typeof data.min_by_size === 'string' ? parseFloat(data.min_by_size) || 0 : data.min_by_size
    if (data.min_per_meter !== undefined) payload.min_per_meter = typeof data.min_per_meter === 'string' ? parseFloat(data.min_per_meter) || 0 : data.min_per_meter
    return apiClient.put<SlovanPricingSettings>('/slovan-pricing/settings', payload)
  },
}

// Rig Pricing (سجل تسعير الريجة) - type: "1"-"7" فردي إلى سباعي
export interface RigPricingItem {
  id: string
  typeId: string
  typeLabel: string
  from: string
  to: string
  price: string
}

export const rigPricingApi = {
  getAll: async (): Promise<ApiResponse<RigPricingItem[]>> => apiClient.get<RigPricingItem[]>('/rig-pricing'),
  get: async (id: number): Promise<ApiResponse<RigPricingItem>> => apiClient.get<RigPricingItem>(`/rig-pricing/${id}`),
  create: async (data: { type: string; quantity_from: number | string; quantity_to: number | string; price: number | string }): Promise<ApiResponse<RigPricingItem>> => {
    const payload = {
      type: data.type,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    }
    return apiClient.post<RigPricingItem>('/rig-pricing', payload)
  },
  update: async (id: number, data: Partial<{ type: string; quantity_from: number | string; quantity_to: number | string; price: number | string }>): Promise<ApiResponse<RigPricingItem>> => {
    const payload: Record<string, unknown> = {}
    if (data.type !== undefined) payload.type = data.type
    if (data.quantity_from !== undefined) payload.quantity_from = typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from
    if (data.quantity_to !== undefined) payload.quantity_to = typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to
    if (data.price !== undefined) payload.price = typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price
    return apiClient.put<RigPricingItem>(`/rig-pricing/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => apiClient.delete<void>(`/rig-pricing/${id}`),
}

// Sharshara Pricing (سجل تسعير الشرشرة) - النوع ثابت: تذاكر، ايصالات، فواتير، أوامر شغل، روشتات (22,23,25,26,24)
export interface SharsharaPricingItem {
  id: string
  bookTypeId: string
  bookTypeLabel: string
  bookCountId: string
  bookCountLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

export const sharsharaPricingApi = {
  getAll: async (): Promise<ApiResponse<SharsharaPricingItem[]>> => apiClient.get<SharsharaPricingItem[]>('/sharshara-pricing'),
  get: async (id: number): Promise<ApiResponse<SharsharaPricingItem>> => apiClient.get<SharsharaPricingItem>(`/sharshara-pricing/${id}`),
  create: async (data: { type: string; book_count: string; size: string; quantity_from: number | string; quantity_to: number | string; price: number | string }): Promise<ApiResponse<SharsharaPricingItem>> => {
    const payload = {
      type: data.type,
      book_count: data.book_count,
      size: data.size,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    }
    return apiClient.post<SharsharaPricingItem>('/sharshara-pricing', payload)
  },
  update: async (id: number, data: Partial<{ type: string; book_count: string; size: string; quantity_from: number | string; quantity_to: number | string; price: number | string }>): Promise<ApiResponse<SharsharaPricingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.quantity_from === 'string') payload.quantity_from = parseFloat(payload.quantity_from as string) || 0
    if (typeof payload.quantity_to === 'string') payload.quantity_to = parseFloat(payload.quantity_to as string) || 0
    if (typeof payload.price === 'string') payload.price = parseFloat(payload.price as string) || 0
    return apiClient.put<SharsharaPricingItem>(`/sharshara-pricing/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => apiClient.delete<void>(`/sharshara-pricing/${id}`),
}

// Double Face Pricing (سجل تسعير الدبل فيس)
export interface DoubleFacePricingItem {
  id: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

export const doubleFacePricingApi = {
  getAll: async (): Promise<ApiResponse<DoubleFacePricingItem[]>> => apiClient.get<DoubleFacePricingItem[]>('/double-face-pricing'),
  get: async (id: number): Promise<ApiResponse<DoubleFacePricingItem>> => apiClient.get<DoubleFacePricingItem>(`/double-face-pricing/${id}`),
  create: async (data: { double_face_type_id: number; size: string; quantity_from: number | string; quantity_to: number | string; price: number | string }): Promise<ApiResponse<DoubleFacePricingItem>> => {
    const payload = {
      double_face_type_id: data.double_face_type_id,
      size: data.size,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    }
    return apiClient.post<DoubleFacePricingItem>('/double-face-pricing', payload)
  },
  update: async (id: number, data: Partial<{ double_face_type_id: number; size: string; quantity_from: number | string; quantity_to: number | string; price: number | string }>): Promise<ApiResponse<DoubleFacePricingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.quantity_from === 'string') payload.quantity_from = parseFloat(payload.quantity_from as string) || 0
    if (typeof payload.quantity_to === 'string') payload.quantity_to = parseFloat(payload.quantity_to as string) || 0
    if (typeof payload.price === 'string') payload.price = parseFloat(payload.price as string) || 0
    return apiClient.put<DoubleFacePricingItem>(`/double-face-pricing/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => apiClient.delete<void>(`/double-face-pricing/${id}`),
}

// Rig Type item (الريجه) - تسعير خدمات بعد الطباعة
export interface RigTypeItem {
  id: number
  name: string
  created_at?: string
  updated_at?: string
}

export const rigTypeApi = {
  getAll: async (): Promise<ApiResponse<RigTypeItem[]>> => {
    return apiClient.get<RigTypeItem[]>('/rig-types')
  },
  get: async (id: number): Promise<ApiResponse<RigTypeItem>> => {
    return apiClient.get<RigTypeItem>(`/rig-types/${id}`)
  },
  create: async (data: { name: string }): Promise<ApiResponse<RigTypeItem>> => {
    return apiClient.post<RigTypeItem>('/rig-types', data)
  },
  update: async (id: number, data: { name: string }): Promise<ApiResponse<RigTypeItem>> => {
    return apiClient.put<RigTypeItem>(`/rig-types/${id}`, data)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/rig-types/${id}`)
  },
}

// Sharshara Type item (الشرشره) - تسعير خدمات بعد الطباعة
export interface SharsharaTypeItem {
  id: number
  name: string
  created_at?: string
  updated_at?: string
}

export const sharsharaTypeApi = {
  getAll: async (): Promise<ApiResponse<SharsharaTypeItem[]>> => {
    return apiClient.get<SharsharaTypeItem[]>('/sharshara-types')
  },
  get: async (id: number): Promise<ApiResponse<SharsharaTypeItem>> => {
    return apiClient.get<SharsharaTypeItem>(`/sharshara-types/${id}`)
  },
  create: async (data: { name: string }): Promise<ApiResponse<SharsharaTypeItem>> => {
    return apiClient.post<SharsharaTypeItem>('/sharshara-types', data)
  },
  update: async (id: number, data: { name: string }): Promise<ApiResponse<SharsharaTypeItem>> => {
    return apiClient.put<SharsharaTypeItem>(`/sharshara-types/${id}`, data)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/sharshara-types/${id}`)
  },
}

// Double Face Type item (الدبل فيس) - تسعير خدمات بعد الطباعة
export interface DoubleFaceTypeItem {
  id: number
  name: string
  created_at?: string
  updated_at?: string
}

export const doubleFaceTypeApi = {
  getAll: async (): Promise<ApiResponse<DoubleFaceTypeItem[]>> => {
    return apiClient.get<DoubleFaceTypeItem[]>('/double-face-types')
  },
  get: async (id: number): Promise<ApiResponse<DoubleFaceTypeItem>> => {
    return apiClient.get<DoubleFaceTypeItem>(`/double-face-types/${id}`)
  },
  create: async (data: { name: string }): Promise<ApiResponse<DoubleFaceTypeItem>> => {
    return apiClient.post<DoubleFaceTypeItem>('/double-face-types', data)
  },
  update: async (id: number, data: { name: string }): Promise<ApiResponse<DoubleFaceTypeItem>> => {
    return apiClient.put<DoubleFaceTypeItem>(`/double-face-types/${id}`, data)
  },
  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/double-face-types/${id}`)
  },
}

// ——— تسعير الخامات - اعدادات التجليد ———

export interface BindingCubeSettingData {
  id: string
  plasticEnabled: boolean
  plasticSizeIds: string[]
  doubleWireEnabled: boolean
  doubleWireSizeIds: string[]
  spiralEnabled: boolean
  spiralSizeIds: string[]
}

export const bindingCubeSettingApi = {
  get: async (): Promise<ApiResponse<BindingCubeSettingData>> =>
    apiClient.get<BindingCubeSettingData>('/binding-cube-settings'),
  update: async (data: Partial<{
    plastic_enabled: boolean
    plastic_size_ids: string[]
    double_wire_enabled: boolean
    double_wire_size_ids: string[]
    spiral_enabled: boolean
    spiral_size_ids: string[]
  }>): Promise<ApiResponse<BindingCubeSettingData>> =>
    apiClient.put<BindingCubeSettingData>('/binding-cube-settings', data),
}

export interface BindingPaperCountSettingItem {
  id: string
  typeId: string
  typeLabel: string
  thicknessId: string
  thicknessLabel: string
  from: string
  to: string
}

export const bindingPaperCountSettingApi = {
  getAll: async (): Promise<ApiResponse<BindingPaperCountSettingItem[]>> =>
    apiClient.get<BindingPaperCountSettingItem[]>('/binding-paper-count-settings'),
  get: async (id: number): Promise<ApiResponse<BindingPaperCountSettingItem>> =>
    apiClient.get<BindingPaperCountSettingItem>(`/binding-paper-count-settings/${id}`),
  create: async (data: { binding_type: string; thickness_id: string; quantity_from: number | string; quantity_to: number | string }): Promise<ApiResponse<BindingPaperCountSettingItem>> => {
    const payload = {
      binding_type: data.binding_type,
      thickness_id: data.thickness_id,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
    }
    return apiClient.post<BindingPaperCountSettingItem>('/binding-paper-count-settings', payload)
  },
  update: async (id: number, data: Partial<{ binding_type: string; thickness_id: string; quantity_from: number | string; quantity_to: number | string }>): Promise<ApiResponse<BindingPaperCountSettingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.quantity_from === 'string') payload.quantity_from = parseFloat(payload.quantity_from as string) || 0
    if (typeof payload.quantity_to === 'string') payload.quantity_to = parseFloat(payload.quantity_to as string) || 0
    return apiClient.put<BindingPaperCountSettingItem>(`/binding-paper-count-settings/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/binding-paper-count-settings/${id}`),
}

export interface BindingRingCountSettingItem {
  id: string
  typeId: string
  typeLabel: string
  thicknessId: string
  thicknessLabel: string
  sizeId: string
  sizeLabel: string
  topRings: string
  sideRings: string
}

export const bindingRingCountSettingApi = {
  getAll: async (): Promise<ApiResponse<BindingRingCountSettingItem[]>> =>
    apiClient.get<BindingRingCountSettingItem[]>('/binding-ring-count-settings'),
  get: async (id: number): Promise<ApiResponse<BindingRingCountSettingItem>> =>
    apiClient.get<BindingRingCountSettingItem>(`/binding-ring-count-settings/${id}`),
  create: async (data: { binding_type: string; thickness_id: string; paper_size_id: string; top_rings: number | string; side_rings: number | string }): Promise<ApiResponse<BindingRingCountSettingItem>> => {
    const payload = {
      binding_type: data.binding_type,
      thickness_id: data.thickness_id,
      paper_size_id: data.paper_size_id,
      top_rings: typeof data.top_rings === 'string' ? parseInt(data.top_rings, 10) || 0 : data.top_rings,
      side_rings: typeof data.side_rings === 'string' ? parseInt(data.side_rings, 10) || 0 : data.side_rings,
    }
    return apiClient.post<BindingRingCountSettingItem>('/binding-ring-count-settings', payload)
  },
  update: async (id: number, data: Partial<{ binding_type: string; thickness_id: string; paper_size_id: string; top_rings: number | string; side_rings: number | string }>): Promise<ApiResponse<BindingRingCountSettingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.top_rings === 'string') payload.top_rings = parseInt(payload.top_rings as string, 10) || 0
    if (typeof payload.side_rings === 'string') payload.side_rings = parseInt(payload.side_rings as string, 10) || 0
    return apiClient.put<BindingRingCountSettingItem>(`/binding-ring-count-settings/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/binding-ring-count-settings/${id}`),
}

export interface BindingPricingItem {
  id: string
  groupId: string
  typeId: string
  typeLabel: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

export const bindingPricingApi = {
  getAll: async (): Promise<ApiResponse<BindingPricingItem[]>> =>
    apiClient.get<BindingPricingItem[]>('/binding-pricing'),
  get: async (id: number): Promise<ApiResponse<BindingPricingItem>> =>
    apiClient.get<BindingPricingItem>(`/binding-pricing/${id}`),
  create: async (data: { binding_type: string; size_id: string; quantity_from: number | string; quantity_to: number | string; price: number | string }): Promise<ApiResponse<BindingPricingItem>> => {
    const payload = {
      binding_type: data.binding_type,
      size_id: data.size_id,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    }
    return apiClient.post<BindingPricingItem>('/binding-pricing', payload)
  },
  update: async (id: number, data: Partial<{ binding_type: string; size_id: string; quantity_from: number | string; quantity_to: number | string; price: number | string }>): Promise<ApiResponse<BindingPricingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.quantity_from === 'string') payload.quantity_from = parseFloat(payload.quantity_from as string) || 0
    if (typeof payload.quantity_to === 'string') payload.quantity_to = parseFloat(payload.quantity_to as string) || 0
    if (typeof payload.price === 'string') payload.price = parseFloat(payload.price as string) || 0
    return apiClient.put<BindingPricingItem>(`/binding-pricing/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/binding-pricing/${id}`),
}

export interface CoverSizePricingItem {
  id: string
  sizeId: string
  sizeLabel: string
  from: string
  to: string
  price: string
}

export const coverSizePricingApi = {
  getAll: async (): Promise<ApiResponse<CoverSizePricingItem[]>> =>
    apiClient.get<CoverSizePricingItem[]>('/cover-size-pricing'),
  get: async (id: number): Promise<ApiResponse<CoverSizePricingItem>> =>
    apiClient.get<CoverSizePricingItem>(`/cover-size-pricing/${id}`),
  create: async (data: { size_id: string; quantity_from: number | string; quantity_to: number | string; price: number | string }): Promise<ApiResponse<CoverSizePricingItem>> => {
    const payload = {
      size_id: data.size_id,
      quantity_from: typeof data.quantity_from === 'string' ? parseFloat(data.quantity_from) || 0 : data.quantity_from,
      quantity_to: typeof data.quantity_to === 'string' ? parseFloat(data.quantity_to) || 0 : data.quantity_to,
      price: typeof data.price === 'string' ? parseFloat(data.price) || 0 : data.price,
    }
    return apiClient.post<CoverSizePricingItem>('/cover-size-pricing', payload)
  },
  update: async (id: number, data: Partial<{ size_id: string; quantity_from: number | string; quantity_to: number | string; price: number | string }>): Promise<ApiResponse<CoverSizePricingItem>> => {
    const payload: Record<string, unknown> = { ...data }
    if (typeof payload.quantity_from === 'string') payload.quantity_from = parseFloat(payload.quantity_from as string) || 0
    if (typeof payload.quantity_to === 'string') payload.quantity_to = parseFloat(payload.quantity_to as string) || 0
    if (typeof payload.price === 'string') payload.price = parseFloat(payload.price as string) || 0
    return apiClient.put<CoverSizePricingItem>(`/cover-size-pricing/${id}`, payload)
  },
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/cover-size-pricing/${id}`),
}

export interface BookCountSettingItem {
  id: string
  typeId: string
  typeLabel: string
  bookCount: string
}

export const bookCountSettingApi = {
  getAll: async (): Promise<ApiResponse<BookCountSettingItem[]>> =>
    apiClient.get<BookCountSettingItem[]>('/book-count-settings'),
  get: async (id: number): Promise<ApiResponse<BookCountSettingItem>> =>
    apiClient.get<BookCountSettingItem>(`/book-count-settings/${id}`),
  create: async (data: { book_type: string; book_count: string }): Promise<ApiResponse<BookCountSettingItem>> =>
    apiClient.post<BookCountSettingItem>('/book-count-settings', data),
  update: async (id: number, data: Partial<{ book_type: string; book_count: string }>): Promise<ApiResponse<BookCountSettingItem>> =>
    apiClient.put<BookCountSettingItem>(`/book-count-settings/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/book-count-settings/${id}`),
}

// ——— قوائم الأسعار وتعديل الأسعار ———

export interface PriceListItem {
  id: string
  title: string
  type: string
  addedDate: string
}

export interface PriceListDataMap {
  print?: Record<string, unknown>[]
  copy?: Record<string, unknown>[]
  scan?: Record<string, unknown>[]
  slovan?: Record<string, unknown>[]
  bcard?: Record<string, unknown>[]
  folder?: Record<string, unknown>[]
  services?: Record<string, unknown>[]
  binding?: Record<string, unknown>[]
  /** Per-list price overrides: itemKey -> price string (used in قوائم الاسعار) */
  itemsOverrides?: Record<string, string>
}

export const priceListApi = {
  getAll: async (): Promise<ApiResponse<PriceListItem[]>> =>
    apiClient.get<PriceListItem[]>('/price-lists'),
  get: async (id: number): Promise<ApiResponse<PriceListItem>> =>
    apiClient.get<PriceListItem>(`/price-lists/${id}`),
  create: async (data: { title: string; type?: 'special' | 'empty' }): Promise<ApiResponse<PriceListItem>> =>
    apiClient.post<PriceListItem>('/price-lists', { title: data.title, type: data.type ?? 'special' }),
  update: async (id: number, data: { title?: string; type?: string }): Promise<ApiResponse<PriceListItem>> =>
    apiClient.put<PriceListItem>(`/price-lists/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/price-lists/${id}`),
  getData: async (id: number): Promise<ApiResponse<PriceListDataMap>> =>
    apiClient.get<PriceListDataMap>(`/price-lists/${id}/data`),
  putAllData: async (id: number, data: PriceListDataMap): Promise<ApiResponse<{ success: boolean }>> =>
    apiClient.put<{ success: boolean }>(`/price-lists/${id}/data`, { data }),
}

/** أنواع مجموعات الطابعات — يجب أن تطابق الـ API */
export type PrinterGroupType = 'طباعة' | 'سلوفان' | 'ريجة' | 'تغليف' | 'تجليد'

// Printer Group interface
export interface PrinterGroup {
  id: number
  name: string
  group_type: PrinterGroupType | string
  price: number
  created_at?: string
  updated_at?: string
}

export interface CreatePrinterGroupData {
  name: string
  group_type: PrinterGroupType | string
  price: number
}

export interface UpdatePrinterGroupData {
  name?: string
  group_type?: PrinterGroupType | string
  price?: number
}

/** عنصر قائمة انتظار مراحل الإنتاج (صف مسطّح من work_order_items) */
export interface ProductionQueueRow {
  id: number
  work_order_id: number
  invoice_number: string
  client_name: string
  item_name: string
  quantity: number
  process_steps?: WorkOrderItem['process_steps']
  item_status: WorkOrderItem['item_status']
  sort_order: number
  machine_id: number
  printer_group_id?: number | null
  machine_slot_id?: number | null
  machine_slot_label?: string | null
  stand_id?: number | null
  cell_id?: number | null
  machine?: Machine
  stand_cell?: InventoryStandCell | null
  work_order?: WorkOrder & { main_stand_cell?: InventoryStandCell | null }
}

export interface PrinterGroupProductionData {
  printer_group: PrinterGroup
  machines: Machine[]
  accent_color: string
  active_items_count: number
  work_orders: WorkOrderWithItems[]
  production_queue?: ProductionQueueRow[]
}

/** ماكينات مرتبطة بكل مجموعة طابعات — نفس منطق «إدارة مجموعات الطابعات» */
export interface PrinterGroupMachineScreensRow {
  printer_group: Pick<PrinterGroup, 'id' | 'name' | 'group_type' | 'price'>
  machines: Machine[]
}

// Printer Groups API
export const printerGroupApi = {
  getAll: async (): Promise<ApiResponse<PrinterGroup[]>> => {
    return apiClient.get<PrinterGroup[]>('/printer-groups')
  },

  getMachineScreensCatalog: async (): Promise<ApiResponse<PrinterGroupMachineScreensRow[]>> => {
    return apiClient.get<PrinterGroupMachineScreensRow[]>('/printer-groups/machine-screens-catalog')
  },

  get: async (id: number): Promise<ApiResponse<PrinterGroup>> => {
    return apiClient.get<PrinterGroup>(`/printer-groups/${id}`)
  },

  create: async (data: CreatePrinterGroupData): Promise<ApiResponse<PrinterGroup>> => {
    return apiClient.post<PrinterGroup>('/printer-groups', data)
  },

  update: async (id: number, data: UpdatePrinterGroupData): Promise<ApiResponse<PrinterGroup>> => {
    return apiClient.put<PrinterGroup>(`/printer-groups/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/printer-groups/${id}`)
  },

  getProductionWorkOrders: async (
    printerGroupId: number
  ): Promise<ApiResponse<PrinterGroupProductionData>> => {
    return apiClient.get<PrinterGroupProductionData>(
      `/printer-groups/${printerGroupId}/production-work-orders`
    )
  },

  /**
   * يضبط printer_group_id على البنود القديمة التي تنتمي لماكينة مرتبطة بهذه المجموعة.
   * مفيد للبيانات المُنشأة قبل إضافة عمود printer_group_id.
   */
  backfillItems: async (printerGroupId: number): Promise<ApiResponse<{ updated: number; message: string }>> =>
    apiClient.post<{ updated: number; message: string }>(
      `/printer-groups/${printerGroupId}/backfill-items`,
      {}
    ),
}

// Client Segment (شرائح العملاء) - category: طالب | شركة | افراد
export interface ClientSegment {
  id: number
  name: string
  category: string
  created_at?: string
  updated_at?: string
}

export interface CreateClientSegmentData {
  name: string
  category: string
}

export interface UpdateClientSegmentData {
  name?: string
  category?: string
}

export const clientSegmentApi = {
  getAll: async (): Promise<ApiResponse<ClientSegment[]>> => {
    return apiClient.get<ClientSegment[]>('/client-segments')
  },

  get: async (id: number): Promise<ApiResponse<ClientSegment>> => {
    return apiClient.get<ClientSegment>(`/client-segments/${id}`)
  },

  create: async (data: CreateClientSegmentData): Promise<ApiResponse<ClientSegment>> => {
    return apiClient.post<ClientSegment>('/client-segments', data)
  },

  update: async (id: number, data: UpdateClientSegmentData): Promise<ApiResponse<ClientSegment>> => {
    return apiClient.put<ClientSegment>(`/client-segments/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/client-segments/${id}`)
  },
}

// Client Purchasing Power (القوة الشرائية للعملاء)
export interface ClientPurchasingPower {
  id: number
  classification: string
  amount_from: number
  amount_to: number
  discount_percentage: number
  created_at?: string
  updated_at?: string
}

export interface CreateClientPurchasingPowerData {
  classification: string
  amount_from: number
  amount_to: number
  discount_percentage: number
}

export interface UpdateClientPurchasingPowerData {
  classification?: string
  amount_from?: number
  amount_to?: number
  discount_percentage?: number
}

export const clientPurchasingPowerApi = {
  getAll: async (): Promise<ApiResponse<ClientPurchasingPower[]>> => {
    return apiClient.get<ClientPurchasingPower[]>('/client-purchasing-power')
  },

  get: async (id: number): Promise<ApiResponse<ClientPurchasingPower>> => {
    return apiClient.get<ClientPurchasingPower>(`/client-purchasing-power/${id}`)
  },

  create: async (data: CreateClientPurchasingPowerData): Promise<ApiResponse<ClientPurchasingPower>> => {
    return apiClient.post<ClientPurchasingPower>('/client-purchasing-power', data)
  },

  update: async (id: number, data: UpdateClientPurchasingPowerData): Promise<ApiResponse<ClientPurchasingPower>> => {
    return apiClient.put<ClientPurchasingPower>(`/client-purchasing-power/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/client-purchasing-power/${id}`)
  },
}

// Student Faculties (إعدادت الكليات)
export interface StudentFaculty {
  id: number
  name: string
  created_at?: string
  updated_at?: string
}

export interface CreateStudentFacultyData {
  name: string
}

export interface UpdateStudentFacultyData {
  name?: string
}

export const studentFacultyApi = {
  getAll: async (): Promise<ApiResponse<StudentFaculty[]>> => {
    return apiClient.get<StudentFaculty[]>('/student-faculties')
  },

  get: async (id: number): Promise<ApiResponse<StudentFaculty>> => {
    return apiClient.get<StudentFaculty>(`/student-faculties/${id}`)
  },

  create: async (data: CreateStudentFacultyData): Promise<ApiResponse<StudentFaculty>> => {
    return apiClient.post<StudentFaculty>('/student-faculties', data)
  },

  update: async (id: number, data: UpdateStudentFacultyData): Promise<ApiResponse<StudentFaculty>> => {
    return apiClient.put<StudentFaculty>(`/student-faculties/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/student-faculties/${id}`)
  },
}

// How Know Us (كيف تعرفت علينا) - الطريقة
export interface HowKnowUs {
  id: number
  method: string
  created_at?: string
  updated_at?: string
}

export interface CreateHowKnowUsData {
  method: string
}

export interface UpdateHowKnowUsData {
  method?: string
}

export const howKnowUsApi = {
  getAll: async (): Promise<ApiResponse<HowKnowUs[]>> => {
    return apiClient.get<HowKnowUs[]>('/how-know-us')
  },

  get: async (id: number): Promise<ApiResponse<HowKnowUs>> => {
    return apiClient.get<HowKnowUs>(`/how-know-us/${id}`)
  },

  create: async (data: CreateHowKnowUsData): Promise<ApiResponse<HowKnowUs>> => {
    return apiClient.post<HowKnowUs>('/how-know-us', data)
  },

  update: async (id: number, data: UpdateHowKnowUsData): Promise<ApiResponse<HowKnowUs>> => {
    return apiClient.put<HowKnowUs>(`/how-know-us/${id}`, data)
  },

  delete: async (id: number): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/how-know-us/${id}`)
  },
}

// =========================================================
// HR MODULE TYPES & APIs
// =========================================================

export interface HrEmployee {
  id: number
  employee_code: string
  first_name: string
  last_name: string
  full_name?: string
  national_id?: string
  birth_date?: string
  gender?: 'male' | 'female'
  nationality?: string
  phone?: string
  personal_email?: string
  address?: string
  profile_photo?: string
  hire_date?: string
  status: 'active' | 'suspended' | 'terminated'
  user_id?: number
  current_position?: HrEmployeePosition
  financials?: HrEmployeeFinancial
  contracts?: HrEmployeeContract[]
  history?: HrEmployeeHistory[]
  created_at?: string
  updated_at?: string
}

export interface HrJobTitle {
  id: number
  title_name: string
  grade_level?: string
  description?: string
  created_at?: string
}

export interface HrDepartment {
  id: number
  department_name: string
  parent_department_id?: number
  manager_employee_id?: number
  parent?: HrDepartment
  manager?: HrEmployee
  children?: HrDepartment[]
  created_at?: string
}

export interface HrEmployeePosition {
  id: number
  employee_id: number
  department_id?: number
  job_title_id?: number
  direct_manager_id?: number
  start_date?: string
  end_date?: string
  is_current: boolean
  department?: HrDepartment
  job_title?: HrJobTitle
  direct_manager?: HrEmployee
}

export interface HrEmployeeFinancial {
  id: number
  employee_id: number
  basic_salary: number
  currency: string
  bank_name?: string
  account_number?: string
  iban?: string
  social_insurance_number?: string
  tax_number?: string
}

export interface HrEmployeeContract {
  id: number
  employee_id: number
  contract_type: 'permanent' | 'temporary' | 'part-time' | 'freelance'
  start_date: string
  end_date?: string
  file_url?: string
  notes?: string
  created_at?: string
}

export interface HrEmployeeHistory {
  id: number
  employee_id: number
  change_type: string
  old_value?: Record<string, any>
  new_value?: Record<string, any>
  changed_by?: number
  changed_at: string
  changed_by_user?: { name: string }
}

export interface HrWorkShift {
  id: number
  shift_name: string
  start_time: string
  end_time: string
  shift_type: 'fixed' | 'variable' | 'flexible'
  working_days?: string[]
  grace_period_minutes: number
  created_at?: string
}

export interface HrAttendanceRecord {
  id: number
  employee_id: number
  date: string
  check_in?: string
  check_out?: string
  source: 'manual' | 'fingerprint' | 'face_id'
  status: 'present' | 'absent' | 'late' | 'early_leave' | 'holiday' | 'weekend'
  late_minutes: number
  early_leave_minutes: number
  overtime_minutes: number
  approved_by?: number
  notes?: string
  employee?: HrEmployee
  created_at?: string
}

export interface HrOvertimeRequest {
  id: number
  employee_id: number
  date: string
  overtime_hours: number
  reason?: string
  status: 'pending' | 'approved' | 'rejected'
  approved_by?: number
  approved_at?: string
  notes?: string
  employee?: HrEmployee
}

export interface HrFingerprintDevice {
  id: number
  device_name: string
  device_ip?: string
  location?: string
  is_active: boolean
  last_sync?: string
}

export interface HrLeaveType {
  id: number
  type_name: string
  is_paid: boolean
  max_days_per_year: number
  carry_over: boolean
  requires_approval: boolean
}

export interface HrLeaveBalance {
  id: number
  employee_id: number
  leave_type_id: number
  year: number
  total_days: number
  used_days: number
  remaining_days: number
  leave_type?: HrLeaveType
}

export interface HrLeaveRequest {
  id: number
  employee_id: number
  leave_type_id: number
  start_date: string
  end_date: string
  total_days: number
  reason?: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  approved_by?: number
  manager_notes?: string
  employee?: HrEmployee
  leave_type?: HrLeaveType
  created_at?: string
}

export interface HrWfhRequest {
  id: number
  employee_id: number
  date: string
  reason?: string
  status: 'pending' | 'approved' | 'rejected'
  approved_by?: number
  employee?: HrEmployee
  created_at?: string
}

export interface HrPermissionRequest {
  id: number
  employee_id: number
  date: string
  from_time: string
  to_time: string
  total_hours: number
  reason?: string
  status: 'pending' | 'approved' | 'rejected'
  approved_by?: number
  employee?: HrEmployee
  created_at?: string
}

export interface HrPayrollMonth {
  id: number
  month: number
  year: number
  status: 'draft' | 'approved' | 'exported'
  processed_by?: number
  approved_by?: number
  employee_payrolls?: HrEmployeePayroll[]
  created_at?: string
}

export interface HrEmployeePayroll {
  id: number
  payroll_month_id: number
  employee_id: number
  basic_salary: number
  total_allowances: number
  total_deductions: number
  social_insurance: number
  tax_amount: number
  net_salary: number
  working_days_in_month: number
  actual_working_days: number
  absent_days: number
  late_deduction_amount: number
  overtime_addition_amount: number
  rewards_total: number
  deductions_total: number
  advances_deducted: number
  notes?: string
  employee?: HrEmployee
}

export interface HrAllowance {
  id: number
  employee_id: number
  allowance_type: string
  amount: number
  is_permanent: boolean
  start_date?: string
  end_date?: string
}

// HR API functions
export const hrEmployeeApi = {
  getAll: async (params?: Record<string, string>): Promise<ApiResponse<HrEmployee[]>> => {
    const query = params ? '?' + new URLSearchParams(params).toString() : ''
    return apiClient.get<HrEmployee[]>(`/hr/employees${query}`)
  },
  get: async (id: number): Promise<ApiResponse<HrEmployee>> =>
    apiClient.get<HrEmployee>(`/hr/employees/${id}`),
  create: async (data: Record<string, any>): Promise<ApiResponse<HrEmployee>> =>
    apiClient.post<HrEmployee>('/hr/employees', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrEmployee>> =>
    apiClient.put<HrEmployee>(`/hr/employees/${id}`, data),
  updateStatus: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrEmployee>> =>
    apiClient.put<HrEmployee>(`/hr/employees/${id}/status`, data),
  updatePosition: async (id: number, data: Record<string, any>): Promise<ApiResponse<any>> =>
    apiClient.put<any>(`/hr/employees/${id}/position`, data),
  updateSalary: async (id: number, data: Record<string, any>): Promise<ApiResponse<any>> =>
    apiClient.put<any>(`/hr/employees/${id}/salary`, data),
  addContract: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrEmployeeContract>> =>
    apiClient.post<HrEmployeeContract>(`/hr/employees/${id}/contracts`, data),
  getContracts: async (id: number): Promise<ApiResponse<HrEmployeeContract[]>> =>
    apiClient.get<HrEmployeeContract[]>(`/hr/employees/${id}/contracts`),
  getHistory: async (id: number): Promise<ApiResponse<HrEmployeeHistory[]>> =>
    apiClient.get<HrEmployeeHistory[]>(`/hr/employees/${id}/history`),
}

export const hrJobTitleApi = {
  getAll: async (): Promise<ApiResponse<HrJobTitle[]>> => apiClient.get<HrJobTitle[]>('/hr/job-titles'),
  create: async (data: Record<string, any>): Promise<ApiResponse<HrJobTitle>> =>
    apiClient.post<HrJobTitle>('/hr/job-titles', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrJobTitle>> =>
    apiClient.put<HrJobTitle>(`/hr/job-titles/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/hr/job-titles/${id}`),
}

export const hrDepartmentApi = {
  getAll: async (): Promise<ApiResponse<HrDepartment[]>> => apiClient.get<HrDepartment[]>('/hr/departments'),
  create: async (data: Record<string, any>): Promise<ApiResponse<HrDepartment>> =>
    apiClient.post<HrDepartment>('/hr/departments', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrDepartment>> =>
    apiClient.put<HrDepartment>(`/hr/departments/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/hr/departments/${id}`),
  getOrgChart: async (): Promise<ApiResponse<HrDepartment[]>> => apiClient.get<HrDepartment[]>('/hr/org-chart'),
}

export const hrAttendanceApi = {
  getAll: async (params?: Record<string, string>): Promise<ApiResponse<HrAttendanceRecord[]>> => {
    const query = params ? '?' + new URLSearchParams(params).toString() : ''
    return apiClient.get<HrAttendanceRecord[]>(`/hr/attendance${query}`)
  },
  checkIn: async (data: Record<string, any>): Promise<ApiResponse<HrAttendanceRecord>> =>
    apiClient.post<HrAttendanceRecord>('/hr/attendance/checkin', data),
  checkOut: async (data: Record<string, any>): Promise<ApiResponse<HrAttendanceRecord>> =>
    apiClient.post<HrAttendanceRecord>('/hr/attendance/checkout', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrAttendanceRecord>> =>
    apiClient.put<HrAttendanceRecord>(`/hr/attendance/${id}`, data),
  getSummary: async (employeeId: number, month?: number, year?: number): Promise<ApiResponse<any>> => {
    const params = new URLSearchParams()
    if (month) params.set('month', String(month))
    if (year) params.set('year', String(year))
    return apiClient.get<any>(`/hr/attendance/summary/${employeeId}?${params}`)
  },
}

export const hrWorkShiftApi = {
  getAll: async (): Promise<ApiResponse<HrWorkShift[]>> => apiClient.get<HrWorkShift[]>('/hr/work-shifts'),
  create: async (data: Record<string, any>): Promise<ApiResponse<HrWorkShift>> =>
    apiClient.post<HrWorkShift>('/hr/work-shifts', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrWorkShift>> =>
    apiClient.put<HrWorkShift>(`/hr/work-shifts/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/hr/work-shifts/${id}`),
  assignToEmployee: async (employeeId: number, data: Record<string, any>): Promise<ApiResponse<any>> =>
    apiClient.put<any>(`/hr/employee-shifts/${employeeId}`, data),
}

export const hrOvertimeApi = {
  getAll: async (params?: Record<string, string>): Promise<ApiResponse<HrOvertimeRequest[]>> => {
    const query = params ? '?' + new URLSearchParams(params).toString() : ''
    return apiClient.get<HrOvertimeRequest[]>(`/hr/overtime${query}`)
  },
  create: async (data: Record<string, any>): Promise<ApiResponse<HrOvertimeRequest>> =>
    apiClient.post<HrOvertimeRequest>('/hr/overtime', data),
  approve: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrOvertimeRequest>> =>
    apiClient.put<HrOvertimeRequest>(`/hr/overtime/${id}/approve`, data),
}

export const hrFingerprintDeviceApi = {
  getAll: async (): Promise<ApiResponse<HrFingerprintDevice[]>> =>
    apiClient.get<HrFingerprintDevice[]>('/hr/fingerprint-devices'),
  create: async (data: Record<string, any>): Promise<ApiResponse<HrFingerprintDevice>> =>
    apiClient.post<HrFingerprintDevice>('/hr/fingerprint-devices', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrFingerprintDevice>> =>
    apiClient.put<HrFingerprintDevice>(`/hr/fingerprint-devices/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/hr/fingerprint-devices/${id}`),
  pullFingerprint: async (data: Record<string, any>): Promise<ApiResponse<any>> =>
    apiClient.post<any>('/hr/attendance/pull-fingerprint', data),
}

export const hrLeaveTypeApi = {
  getAll: async (): Promise<ApiResponse<HrLeaveType[]>> => apiClient.get<HrLeaveType[]>('/hr/leave-types'),
  create: async (data: Record<string, any>): Promise<ApiResponse<HrLeaveType>> =>
    apiClient.post<HrLeaveType>('/hr/leave-types', data),
  update: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrLeaveType>> =>
    apiClient.put<HrLeaveType>(`/hr/leave-types/${id}`, data),
  delete: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/hr/leave-types/${id}`),
}

export const hrLeaveApi = {
  getAll: async (params?: Record<string, string>): Promise<ApiResponse<HrLeaveRequest[]>> => {
    const query = params ? '?' + new URLSearchParams(params).toString() : ''
    return apiClient.get<HrLeaveRequest[]>(`/hr/leave-requests${query}`)
  },
  create: async (data: Record<string, any>): Promise<ApiResponse<HrLeaveRequest>> =>
    apiClient.post<HrLeaveRequest>('/hr/leave-requests', data),
  approve: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrLeaveRequest>> =>
    apiClient.put<HrLeaveRequest>(`/hr/leave-requests/${id}/approve`, data),
  cancel: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.put<void>(`/hr/leave-requests/${id}/cancel`, {}),
  getBalances: async (employeeId: number, year?: number): Promise<ApiResponse<HrLeaveBalance[]>> => {
    const query = year ? `?year=${year}` : ''
    return apiClient.get<HrLeaveBalance[]>(`/hr/leave-balances/${employeeId}${query}`)
  },
  updateBalance: async (employeeId: number, data: Record<string, any>): Promise<ApiResponse<HrLeaveBalance>> =>
    apiClient.put<HrLeaveBalance>(`/hr/leave-balances/${employeeId}`, data),
}

export const hrWfhApi = {
  getAll: async (params?: Record<string, string>): Promise<ApiResponse<HrWfhRequest[]>> => {
    const query = params ? '?' + new URLSearchParams(params).toString() : ''
    return apiClient.get<HrWfhRequest[]>(`/hr/wfh-requests${query}`)
  },
  create: async (data: Record<string, any>): Promise<ApiResponse<HrWfhRequest>> =>
    apiClient.post<HrWfhRequest>('/hr/wfh-requests', data),
  approve: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrWfhRequest>> =>
    apiClient.put<HrWfhRequest>(`/hr/wfh-requests/${id}/approve`, data),
}

export const hrPermissionApi = {
  getAll: async (params?: Record<string, string>): Promise<ApiResponse<HrPermissionRequest[]>> => {
    const query = params ? '?' + new URLSearchParams(params).toString() : ''
    return apiClient.get<HrPermissionRequest[]>(`/hr/permission-requests${query}`)
  },
  create: async (data: Record<string, any>): Promise<ApiResponse<HrPermissionRequest>> =>
    apiClient.post<HrPermissionRequest>('/hr/permission-requests', data),
  approve: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrPermissionRequest>> =>
    apiClient.put<HrPermissionRequest>(`/hr/permission-requests/${id}/approve`, data),
}

// ─── Machine & Inventory Tracking ────────────────────────────────────────────

export type MachineStepType =
  | 'طباعة'
  | 'سلوفان'
  | 'ريجة'
  | 'تغليف'
  | 'تجليد'
  | 'تعليف'
  | 'اخرى'

export interface Machine {
  id: number
  name: string
  code: string
  color: string
  description: string | null
  is_active: boolean
  printer_group_id?: number | null
  /** Production step category from DB (e.g. طباعة، سلوفان، تعليف / تغليف) */
  step_type?: string | null
  price?: number | string
  /** HP Production Pro DFE hot-folder connection (Dorra printer flow) */
  print_connection_enabled?: boolean
  dfe_host?: string | null
  share_host?: string | null
  jobs_share_name?: string | null
  asset_folder?: string | null
  jdf_folder?: string | null
  jmf_port?: number | null
  /** Local/mapped Jobs path when UNC is blocked for PHP (e.g. Z:\\ or Z:\\Jobs) */
  jobs_root?: string | null
  /** After RIP, auto-route job to this press DeviceID / Network Location (e.g. HPI7800) */
  auto_send_to_press?: boolean
  press_device_id?: string | null
  /** Press queue name: Print | Held */
  press_queue?: string | null
  sub_inventory_slots_count?: number
  reserved_slots_count?: number
  active_items_count?: number
  created_at: string
  updated_at: string
}

export type MachinePrintSubmitMode = "queue" | "held"

export interface MachinePrintJobResult {
  ok: boolean
  job_id: string
  job_name: string
  copies: number
  faces: string
  colors: string
  submit_mode: MachinePrintSubmitMode
  asset_unc: string
  jdf_unc: string
  print_job_id?: number
  status?: string
  queued?: boolean
  estimated_impressions?: number | null
  impressions?: number | null
  jmf?: { ok: boolean; status: number | null; message: string }
}

export interface WorkOrderPrintJob {
  id: number
  machine_id: number
  machine?: { id: number; name: string } | null
  dfe_job_id: string
  job_name?: string | null
  original_filename?: string | null
  copies: number
  faces?: string | null
  colors?: string | null
  status: string
  failure_message?: string | null
  estimated_impressions?: number | null
  impressions?: number | null
  /** Indigo ProductionCounter before job */
  machine_counter_before?: number | null
  /** Indigo ProductionCounter after job */
  machine_counter_after?: number | null
  machine_counter_delta?: number | null
  sheets?: number | null
  completed_at?: string | null
  created_at?: string | null
}

export interface MachineInventorySlot {
  id: number
  machine_id: number
  slot_label: string
  is_reserved: boolean
  work_order_id: number | null
  work_order_item_id: number | null
  work_order_number: string | null
  reserved_at: string | null
  released_at: string | null
}

export interface MachineSummary {
  machine_id: number
  machine_name: string
  machine_code: string
  machine_color: string
  total: number
  completed: number
  pending: number
}

export interface MainInventorySlot {
  id: number
  slot_label: string
  is_reserved: boolean
  work_order_id: number | null
  work_order_number: string | null
  reserved_at: string | null
  machine_breakdown?: MachineSummary[]
  total_items?: number
  completed_items?: number
  client_name?: string | null
  work_order?: { id: number; invoice_number: string; client_id: number; delivery_date: string | null; status: string }
}

export interface ProcessStep {
  id: string
  name: string
  order: number
  status: 'pending' | 'available' | 'completed'
  completed_at: string | null
  completed_by: string | null
}

/** Single step row on a work_order_item (may embed production specs from reservation). */
export interface WorkOrderItemProcessStep {
  id: string
  title: string
  status: 'waiting' | 'pending' | 'in_progress' | 'completed' | 'available'
  material?: string
  size?: string
  colors?: string
  faces?: string
  print_types?: string[]
  printer_group?: string
  sheet_count?: number
  type?: string
  quantity?: number
}

export function isLegacyWorkOrderProcessStep(
  step: WorkOrderItemProcessStep | ProcessStep
): step is ProcessStep {
  return 'order' in step && 'name' in step
}

export function workOrderProcessStepLabel(
  step: WorkOrderItemProcessStep | ProcessStep
): string {
  if (isLegacyWorkOrderProcessStep(step)) return step.name
  return step.title
}

export function workOrderProcessStepUiStatus(
  step: WorkOrderItemProcessStep | ProcessStep
): 'pending' | 'available' | 'completed' {
  if (isLegacyWorkOrderProcessStep(step)) {
    if (step.status === 'completed') return 'completed'
    if (step.status === 'available') return 'available'
    return 'pending'
  }
  if (step.status === 'completed') return 'completed'
  if (step.status === 'available' || step.status === 'in_progress') return 'available'
  return 'pending'
}

export interface WorkOrderItem {
  id: number
  work_order_id: number
  machine_id: number | null
  item_name: string
  quantity: number
  process_steps: WorkOrderItemProcessStep[] | ProcessStep[]
  item_status: 'pending' | 'in_progress' | 'completed' | 'waiting'
  is_collector?: boolean
  barcode_start?: string | null
  barcode_done?: string | null
  machine_slot_id: number | null
  machine_slot_label: string | null
  sort_order: number
  printer_group_id?: number | null
  stand_id?: number | null
  cell_id?: number | null
  stand_cell?: InventoryStandCell | null
  stand?: InventoryStand | null
  machine?: Machine
  machine_slot?: MachineInventorySlot
  /** Present when API includes printer group (e.g. خطوة الطباعة) */
  printer_group?: { id: number; name: string } | null
  work_order?: WorkOrder
  updated_at?: string
}

export const inventoryStandApi = {
  getAll: async (): Promise<InventoryStand[]> => {
    const res = await apiClient.get<InventoryStand[]>('/inventory-stands')
    if (!res.success || !res.data) throw new Error(res.message || 'فشل تحميل الرفوف')
    return res.data
  },
  get: async (id: number): Promise<InventoryStand> => {
    const res = await apiClient.get<InventoryStand>(`/inventory-stands/${id}`)
    if (!res.success || !res.data) throw new Error(res.message || 'فشل تحميل الرف')
    return res.data
  },
  releaseCell: async (standId: number, cellId: number): Promise<void> => {
    const res = await apiClient.post<void>(`/inventory-stands/${standId}/release-cell/${cellId}`, {})
    if (!res.success) throw new Error(res.message || 'فشل تحرير المكان')
  },
}

/** Sent in the work order create payload — auto-built from sections with machine assignments */
export interface WorkOrderItemInput {
  machine_id: number
  item_name: string
  quantity: number
  process_steps: string[] // section title(s) this item passes through, e.g. ["الطباعة"]
  sort_order: number
  /** ربط بمجموعة الطابعات (إعدادات ما قبل الانتاج) — لشاشة مراحل الانتاج */
  printer_group_id?: number
}

export interface MainInventoryData {
  slots: MainInventorySlot[]
  /** Legacy field (backwards compat) */
  reserved_slots?: MainInventorySlot[]
  available_count: number
  total_count: number
}

export interface MachineQueueData {
  machine: Machine
  active_items: WorkOrderItem[]
  completed_today: WorkOrderItem[]
}

// ─── Machine screens: slots + per-machine queue ───────────────────────────────

export interface MachineSlot {
  id: number
  label: string
  is_free: boolean
  work_order_id: number | null
  invoice_number: string | null
  item_id: number | null
  item_name: string | null
  item_status: 'pending' | 'in_progress' | 'completed' | null
}

export interface MachineWithSlots {
  machine: {
    id: number
    name: string
    code: string
    color: string | null
    printer_group_id: number | null
    step_type: string | null
    price?: number | string | null
  }
  slots: MachineSlot[]
  stats: {
    total: number
    free: number
    reserved: number
    pending: number
    in_progress: number
    completed: number
  }
}

export interface MachineQueueItem {
  id: number
  item_name: string
  item_status: 'waiting' | 'pending' | 'in_progress' | 'completed'
  quantity: number
  machine_slot_label: string | null
  work_order_id: number | null
  invoice_number: string | null
  client_name: string | null
  main_slot_label: string | null
  /** For optimistic PR/PD match on the machine screen (optional on older caches). */
  barcode_start?: string | null
  barcode_done?: string | null
  work_order_execution_barcode_start?: string | null
  work_order_execution_barcode_done?: string | null
  process_steps: WorkOrderItemProcessStep[] | null
  sort_order: number
  /** Filled on machine screen after a successful PR scan (invoice detail blocks for operators). */
  step_spec_details?: {
    blocks?: Array<{
      section_title: string
      parts: Array<{
        label: string
        notes: string | null
        quantity: number | null
        lines: Array<{ label: string; value: string }>
      }>
    }>
  } | null
}

export const machineApi = {
  getAll:      ():                                      Promise<ApiResponse<Machine[]>>           => apiClient.get<Machine[]>('/machines'),
  getQueue:    (code: string):                          Promise<ApiResponse<MachineQueueData>>    => apiClient.get<MachineQueueData>(`/machines/${code}/queue`),
  getWorkOrders: (code: string):                        Promise<ApiResponse<MachineWorkOrdersData>> => apiClient.get<MachineWorkOrdersData>(`/machines/${code}/work-orders`),
  getSlotsWithStatus: (code: string): Promise<ApiResponse<MachineWithSlots>> =>
    apiClient.get<MachineWithSlots>(`/machines/${code}/slots`),
  getMachineQueue: (code: string): Promise<ApiResponse<MachineQueueItem[]>> =>
    apiClient.get<MachineQueueItem[]>(`/machines/${code}/machine-queue`),
  create:      (data: { name: string; code?: string; color?: string; description?: string; slot_count?: number; step_type?: string | null; price?: number; print_connection_enabled?: boolean; dfe_host?: string | null; share_host?: string | null; jobs_share_name?: string | null; asset_folder?: string | null; jdf_folder?: string | null; jmf_port?: number | null; jobs_root?: string | null; auto_send_to_press?: boolean; press_device_id?: string | null; press_queue?: string | null }): Promise<ApiResponse<Machine>> =>
    apiClient.post<Machine>('/machines', data),
  update:      (id: number, data: Partial<Machine>):   Promise<ApiResponse<Machine>>             => apiClient.put<Machine>(`/machines/${id}`, data),
  delete:      (id: number):                            Promise<ApiResponse<void>>                => apiClient.delete<void>(`/machines/${id}`),
  /** Submit PDF to HP Production Pro via JDF hot folder (quantity / faces / colors). */
  submitPrintJob: (
    machineId: number,
    formData: FormData,
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<MachinePrintJobResult>> =>
    apiClient.postFormData<MachinePrintJobResult>(`/machines/${machineId}/print-jobs`, formData, onProgress),
  /** Send a PDF already copied into the local staging folder. */
  submitStagedPrintJob: (
    machineId: number,
    payload: {
      staging_token: string
      work_order_id?: number
      job_name?: string
      copies?: number
      faces?: string
      colors?: string
      submit_mode?: string
      pages?: number
      estimated_impressions?: number
    }
  ): Promise<ApiResponse<MachinePrintJobResult>> =>
    apiClient.post<MachinePrintJobResult>(`/machines/${machineId}/print-jobs`, payload),
  /** Send the PDF already stored on the work order, without uploading the same file again. */
  submitStoredPrintJob: (
    machineId: number,
    payload: {
      work_order_id: number
      job_name?: string
      copies?: number
      faces?: string
      colors?: string
      submit_mode?: string
      pages?: number
      estimated_impressions?: number
    }
  ): Promise<ApiResponse<MachinePrintJobResult>> =>
    apiClient.post<MachinePrintJobResult>(`/machines/${machineId}/print-jobs`, {
      ...payload,
      use_stored_pdf: true,
    }),
  testPrintConnection: (machineId: number): Promise<ApiResponse<{ ok: boolean; status: number | null; message: string }>> =>
    apiClient.post<{ ok: boolean; status: number | null; message: string }>(`/machines/${machineId}/print-connection/test`, {}),
  getPrintJob: (printJobId: number): Promise<ApiResponse<WorkOrderPrintJob>> =>
    apiClient.get<WorkOrderPrintJob>(`/machine-print-jobs/${printJobId}`),
}

export const workOrderItemApi = {
  getByWorkOrder: (workOrderId: number): Promise<ApiResponse<WorkOrderItem[]>> =>
    apiClient.get<WorkOrderItem[]>(`/work-orders/${workOrderId}/items`),
  getByMachine: (workOrderId: number, machineId: number): Promise<ApiResponse<WorkOrderItem[]>> =>
    apiClient.get<WorkOrderItem[]>(`/work-orders/${workOrderId}/items/by-machine/${machineId}`),
  completeStep: (itemId: number, stepId: string): Promise<ApiResponse<WorkOrderItem>> =>
    apiClient.patch<WorkOrderItem>(`/work-order-items/${itemId}/steps/${stepId}/complete`, {}),
  manualAdvance: (itemId: number, machineCode?: string | null): Promise<ApiResponse<{ message?: string; item_status?: string }>> =>
    apiClient.post<{ message?: string; item_status?: string }>(`/work-order-items/${itemId}/manual-advance`, machineCode ? { machine_code: machineCode } : {}),
}

export const mainInventoryApi = {
  get: (): Promise<ApiResponse<MainInventoryData>> => apiClient.get<MainInventoryData>('/main-inventory'),
  release: (slotId: number): Promise<ApiResponse<{ message: string }>> =>
    apiClient.post<{ message: string }>(`/main-inventory/${slotId}/release`, {}),
}

// ─── Production Stages (مراحل الانتاج) ────────────────────────────────────────

export interface WorkOrderWithItems {
  id: number
  invoice_number: string
  client_id: number
  client_name: string
  delivery_date: string
  status: string
  execution_status: string
  work_order_items: WorkOrderItem[]
}

export interface MachineWorkOrdersData {
  machine: Machine
  work_orders: WorkOrderWithItems[]
}

// ─────────────────────────────────────────────────────────────────────────────

export interface CashierPrinterRow {
  id: number
  name: string
  ip: string
  port: number
  paper_width_mm: number
  is_default: boolean
  last_probe_ok: boolean | null
  last_probe_message: string | null
  last_probe_at: string | null
}

export interface CashierPrintAgentRow {
  id: number
  name: string
  hostname: string | null
  online: boolean
  paired: boolean
  last_seen_at: string | null
  printers: CashierPrinterRow[]
}

export interface CashierPrintPairing {
  agent: CashierPrintAgentRow
  pairing_token: string
  install_url: string
  powershell: string
}

export const cashierPrintApi = {
  list: (): Promise<ApiResponse<CashierPrintAgentRow[]>> => apiClient.get<CashierPrintAgentRow[]>('/cashier-print/agents'),
  createAgent: (name: string): Promise<ApiResponse<CashierPrintPairing>> =>
    apiClient.post<CashierPrintPairing>('/cashier-print/agents', { name }),
  refreshPairing: (agentId: number): Promise<ApiResponse<CashierPrintPairing>> =>
    apiClient.post<CashierPrintPairing>(`/cashier-print/agents/${agentId}/pairing`, {}),
  deleteAgent: (agentId: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/cashier-print/agents/${agentId}`),
  addPrinter: (
    agentId: number,
    data: { name: string; ip: string; port?: number; paper_width_mm?: number }
  ): Promise<ApiResponse<CashierPrinterRow>> =>
    apiClient.post<CashierPrinterRow>(`/cashier-print/agents/${agentId}/printers`, data),
  setDefaultPrinter: (printerId: number): Promise<ApiResponse<CashierPrinterRow>> =>
    apiClient.post<CashierPrinterRow>(`/cashier-print/printers/${printerId}/default`, {}),
  probePrinter: (printerId: number): Promise<ApiResponse<CashierPrinterRow>> =>
    apiClient.post<CashierPrinterRow>(`/cashier-print/printers/${printerId}/probe`, {}),
  deletePrinter: (printerId: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/cashier-print/printers/${printerId}`),
}

export const hrPayrollApi = {
  getAll: async (): Promise<ApiResponse<HrPayrollMonth[]>> => apiClient.get<HrPayrollMonth[]>('/hr/payroll'),
  process: async (data: Record<string, any>): Promise<ApiResponse<HrPayrollMonth>> =>
    apiClient.post<HrPayrollMonth>('/hr/payroll/process', data),
  getMonth: async (monthId: number): Promise<ApiResponse<HrPayrollMonth>> =>
    apiClient.get<HrPayrollMonth>(`/hr/payroll/${monthId}`),
  getEmployeePayroll: async (monthId: number, employeeId: number): Promise<ApiResponse<HrEmployeePayroll>> =>
    apiClient.get<HrEmployeePayroll>(`/hr/payroll/${monthId}/employee/${employeeId}`),
  approve: async (monthId: number): Promise<ApiResponse<HrPayrollMonth>> =>
    apiClient.put<HrPayrollMonth>(`/hr/payroll/${monthId}/approve`, {}),
  getAllowances: async (employeeId: number): Promise<ApiResponse<HrAllowance[]>> =>
    apiClient.get<HrAllowance[]>(`/hr/allowances/${employeeId}`),
  createAllowance: async (data: Record<string, any>): Promise<ApiResponse<HrAllowance>> =>
    apiClient.post<HrAllowance>('/hr/allowances', data),
  updateAllowance: async (id: number, data: Record<string, any>): Promise<ApiResponse<HrAllowance>> =>
    apiClient.put<HrAllowance>(`/hr/allowances/${id}`, data),
  deleteAllowance: async (id: number): Promise<ApiResponse<void>> =>
    apiClient.delete<void>(`/hr/allowances/${id}`),
}

