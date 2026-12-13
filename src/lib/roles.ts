// ===========================================================
// نظام إمداد - Roles and Permissions
// ===========================================================

export type UserRole =
  | "admin"
  | "supervisor"
  | "department_manager"
  | "finance_entry"
  | "contracts"
  | "finance_letters"
  | "warehouse_entry"
  | "viewer";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "مدير النظام (إشراف كامل)",
  supervisor: "مشرف (الجهات والفئات والمتابعة)",
  department_manager: "مدير جهة / إدارة (اطلاع ومتابعة)",
  finance_entry: "موظف المالية (إدخال)",
  contracts: "موظف العقود والمشتريات",
  finance_letters: "موظف المالية (خطابات)",
  warehouse_entry: "موظف تحديد المخازن",
  viewer: "متابع / قراءة فقط",
};

export const ROLE_ROUTES: Record<UserRole, string[]> = {
  admin: ["/", "/sor", "/pdn", "/payments", "/reports", "/admin"],
  supervisor: [
    "/",
    "/sor",
    "/pdn",
    "/payments",
    "/reports",
    "/admin/technical-bodies",
    "/admin/categories",
    "/admin/companies",
    "/admin/storage-locations",
  ],
  department_manager: ["/", "/sor", "/pdn", "/payments", "/reports"],
  finance_entry: ["/", "/sor", "/reports"],
  contracts: [
    "/",
    "/sor",
    "/pdn",
    "/payments",
    "/reports",
  ],
  finance_letters: ["/", "/payments", "/reports"],
  warehouse_entry: ["/", "/pdn/warehouses"],
  viewer: ["/", "/reports"],
};

export const PERMISSIONS = {
  CREATE_SOR: ["finance_entry"] as UserRole[],
  EDIT_SOR: ["finance_entry"] as UserRole[],
  CREATE_PDN: ["contracts"] as UserRole[],
  EDIT_PDN: ["contracts"] as UserRole[],
  DELETE_PDN: ["contracts"] as UserRole[],
  CREATE_PAYMENT: ["finance_letters", "admin"] as UserRole[],
  FORWARD_PAYMENT: ["finance_letters", "admin"] as UserRole[],
  ISSUE_LETTER: ["finance_letters"] as UserRole[],
  CANCEL_DRAFT_PAYMENT: ["finance_letters", "admin"] as UserRole[],
  CANCEL_FORWARDED_PAYMENT: ["finance_letters", "admin"] as UserRole[],
  MANAGE_USERS: ["admin"] as UserRole[],
  MANAGE_STAGES: ["admin"] as UserRole[],
  MANAGE_REFERENCE: ["admin", "supervisor"] as UserRole[],
  MANAGE_COMPANIES_STORAGE: ["admin", "supervisor"] as UserRole[],
  ALLOW_OVER_UPA_PDN: ["admin"] as UserRole[],
  ASSIGN_PDN_WAREHOUSE: ["admin", "supervisor", "warehouse_entry"] as UserRole[],
  RETURN_FOR_CORRECTION: ["admin", "supervisor"] as UserRole[],
  VIEW_AUDIT_LOG: ["admin"] as UserRole[],
  READ_ALL: [
    "admin",
    "supervisor",
    "department_manager",
    "finance_entry",
    "contracts",
    "finance_letters",
    "warehouse_entry",
    "viewer",
  ] as UserRole[],
};

export type PermissionKey = keyof typeof PERMISSIONS;

export const CUSTOM_PERMISSION_OPTIONS: {
  key: PermissionKey;
  label: string;
}[] = [
  { key: "MANAGE_REFERENCE", label: "إضافة وتعديل الجهات الفنية والفئات والشركات والمخازن" },
  { key: "ALLOW_OVER_UPA_PDN", label: "السماح بتسجيل إذن تسليم يتجاوز قيمة الطلب + 7% هيئة الشراء" },
  { key: "ASSIGN_PDN_WAREHOUSE", label: "تحديد وتعيين المخازن على أذون التسليم المسجّلة" },
  { key: "RETURN_FOR_CORRECTION", label: "إرجاع السجلات للموظف للتصحيح" },
  { key: "CREATE_SOR", label: "تسجيل وتعديل طلبات أوامر الإمداد" },
  { key: "CREATE_PDN", label: "تسجيل وتعديل أذون التسليم" },
  { key: "CREATE_PAYMENT", label: "إنشاء وترحيل المدفوعات" },
  { key: "ISSUE_LETTER", label: "إصدار خطابات وزارة المالية" },
  { key: "VIEW_AUDIT_LOG", label: "الاطلاع على سجل الحركات الرقابي" },
];

export function can(
  role: UserRole | undefined,
  permission: PermissionKey,
  customPermissions?: string[] | null
): boolean {
  if (!role) return false;
  if ((PERMISSIONS[permission] as UserRole[]).includes(role)) return true;
  if (customPermissions && customPermissions.includes(permission)) return true;
  return false;
}

export function canAccess(
  role: UserRole | undefined,
  path: string,
  customPermissions?: string[] | null
): boolean {
  if (!role) return false;
  const allowed = ROLE_ROUTES[role] || [];
  if (allowed.some((r) => path === r || path.startsWith(r + "/"))) return true;
  if (
    customPermissions?.includes("MANAGE_REFERENCE") &&
    (path.startsWith("/admin/technical-bodies") ||
      path.startsWith("/admin/categories") ||
      path.startsWith("/admin/companies") ||
      path.startsWith("/admin/storage-locations"))
  ) {
    return true;
  }
  if (
    customPermissions?.includes("ASSIGN_PDN_WAREHOUSE") &&
    path.startsWith("/pdn/warehouses")
  ) {
    return true;
  }
  if (
    customPermissions?.includes("VIEW_AUDIT_LOG") &&
    path.startsWith("/admin/audit")
  ) {
    return true;
  }
  return false;
}
