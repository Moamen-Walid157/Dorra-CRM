export const FINANCE_RESOURCES: { key: string; label: string }[] = [
  { key: "dashboard", label: "لوحة الخزينة" },
  { key: "safes", label: "الخزائن" },
  { key: "safe_transactions", label: "حركات الخزينة" },
  { key: "safe_transfers", label: "التحويلات" },
  { key: "safe_closing", label: "الإقفال" },
  { key: "receipts", label: "سندات القبض" },
  { key: "payments", label: "سندات الصرف" },
  { key: "expenses", label: "المصروفات" },
  { key: "expense_categories", label: "بنود المصروف" },
  { key: "invoices", label: "فواتير مالية" },
  { key: "customer_accounts", label: "حسابات العملاء" },
  { key: "supplier_accounts", label: "حسابات الموردين" },
  { key: "cheques", label: "الشيكات" },
  { key: "reports", label: "تقارير الخزينة" },
  { key: "settings", label: "إعدادات الخزينة" },
  { key: "audit_log", label: "سجل التدقيق" },
]

const ACTIONS: { key: string; label: string }[] = [
  { key: "view", label: "عرض" },
  { key: "create", label: "إنشاء" },
  { key: "update", label: "تعديل" },
  { key: "delete", label: "حذف" },
  { key: "approve", label: "اعتماد" },
  { key: "export", label: "تصدير" },
]

export const financePermissionOptions = [
  ...FINANCE_RESOURCES.flatMap((resource) =>
    ACTIONS.map((action) => ({
      id: `finance.${resource.key}.${action.key}`,
      label: `${resource.label} — ${action.label}`,
      description: `صلاحية ${action.label} على ${resource.label}`,
      category: "المالية",
    }))
  ),
  {
    id: "finance.safes.view_all",
    label: "عرض كل الخزائن",
    description: "مدير المالية يرى ويشغّل كل الخزائن",
    category: "المالية",
  },
]
