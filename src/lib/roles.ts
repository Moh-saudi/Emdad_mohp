// ===========================================================
// نظام إمداد - Roles and Permissions
// ===========================================================

export type UserRole =
  | "admin"
  | "supervisor"
  | "finance_entry"
  | "contracts"
  | "finance_letters"
  | "viewer";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "مدير النظام",
  supervisor: "مشرف (الجهات والفئات والمتابعة)",
  finance_entry: "موظف المالية (إدخال)",
  contracts: "موظف العقود والمشتريات",
  finance_letters: "موظف المالية (خطابات)",
  viewer: "متابع / قراءة فقط",
};

export const ROLE_ROUTES: Record<UserRole, string[]> = {
  admin: ["/", "/sor", "/pdn", "/payments", "/admin"],
  supervisor: [
    "/",
    "/sor",
    "/pdn",
    "/payments",
    "/admin/technical-bodies",
    "/admin/categories",
  ],
  finance_entry: ["/", "/sor"],
  contracts: ["/", "/sor", "/pdn", "/payments"],
  finance_letters: ["/", "/payments"],
  viewer: ["/"],
};

export function canAccess(role: UserRole | undefined, path: string): boolean {
  if (!role) return false;
  const allowed = ROLE_ROUTES[role] || [];
  return allowed.some((r) => path === r || path.startsWith(r + "/"));
}

export const PERMISSIONS = {
  CREATE_SOR: ["finance_entry"] as UserRole[],
  EDIT_SOR: ["finance_entry"] as UserRole[],
  CREATE_PDN: ["contracts"] as UserRole[],
  EDIT_PDN: ["contracts"] as UserRole[],
  DELETE_PDN: ["contracts"] as UserRole[],
  CREATE_PAYMENT: ["contracts"] as UserRole[],
  FORWARD_PAYMENT: ["contracts"] as UserRole[],
  ISSUE_LETTER: ["finance_letters"] as UserRole[],
  CANCEL_DRAFT_PAYMENT: ["contracts"] as UserRole[],
  CANCEL_FORWARDED_PAYMENT: ["finance_letters", "admin"] as UserRole[],
  MANAGE_USERS: ["admin"] as UserRole[],
  MANAGE_STAGES: ["admin"] as UserRole[],
  MANAGE_REFERENCE: ["admin", "supervisor"] as UserRole[],
  RETURN_FOR_CORRECTION: ["admin", "supervisor"] as UserRole[],
  VIEW_AUDIT_LOG: ["admin"] as UserRole[],
  READ_ALL: [
    "admin",
    "supervisor",
    "finance_entry",
    "contracts",
    "finance_letters",
    "viewer",
  ] as UserRole[],
};

export function can(
  role: UserRole | undefined,
  permission: keyof typeof PERMISSIONS
): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as UserRole[]).includes(role);
}
