// ===========================================================
// نظام إمداد - التحقق من الهوية والصلاحيات على الخادم
// Server-side Auth & RBAC Guards (Defense-in-Depth Layer 4)
// ===========================================================
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, type PermissionKey, type UserRole } from "@/lib/roles";

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  technicalBodyId: string | null;
  assignedTechnicalBodyIds: string[];
  assignedCategoryIds: string[];
  customPermissions: string[];
  isActive: boolean;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const [{ data: profile }, { data: userBodies }, { data: userCats }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, role, technical_body_id, custom_permissions, is_active"
        )
        .eq("id", user.id)
        .single(),
      supabase
        .from("user_technical_bodies")
        .select("technical_body_id")
        .eq("user_id", user.id),
      supabase
        .from("user_categories")
        .select("category_id")
        .eq("user_id", user.id),
    ]);

  if (!profile || !profile.is_active) return null;

  const bodyIds = (userBodies || []).map((r) => r.technical_body_id);
  if (profile.technical_body_id && !bodyIds.includes(profile.technical_body_id)) {
    bodyIds.push(profile.technical_body_id);
  }

  return {
    id: profile.id,
    email: user.email || "",
    fullName: profile.full_name,
    role: profile.role,
    technicalBodyId: profile.technical_body_id,
    assignedTechnicalBodyIds: bodyIds,
    assignedCategoryIds: (userCats || []).map((r) => r.category_id),
    customPermissions: Array.isArray(profile.custom_permissions)
      ? profile.custom_permissions
      : [],
    isActive: profile.is_active,
  };
}

export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requirePagePermission(
  permission: PermissionKey
): Promise<CurrentUser> {
  const user = await requireAuth();
  if (!can(user.role, permission, user.customPermissions)) {
    redirect("/");
  }
  return user;
}

export async function requireActionPermission(
  permission: PermissionKey
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("FORBIDDEN");
  }
  if (!can(user.role, permission, user.customPermissions)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}
