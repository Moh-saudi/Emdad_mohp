"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";
import { encryptForAdmin } from "@/lib/crypto";
import { normalizeArabicText } from "@/lib/format";
import type { UserRole } from "@/lib/roles";
import type { TechnicalBodyLevel } from "@/lib/org-levels";

export interface AdminActionResult {
  error: string | null;
  createdCredentials?: {
    fullName: string;
    email: string;
    password: string;
    phone: string | null;
  };
}

// ---------------- Technical Bodies ----------------
export async function addTechnicalBodyAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const parentId = String(formData.get("parent_id") || "").trim() || null;
  const bodyLevel = (String(formData.get("body_level") || "sector").trim() ||
    "sector") as TechnicalBodyLevel;
  const nameAr = String(formData.get("name_ar") || "").trim();
  if (!nameAr) return { error: "اسم الجهة الفنية مطلوب" };
  if (bodyLevel !== "sector" && !parentId) {
    return { error: "يجب تحديد الجهة الأعلى التي يتبعها هذا المستوى" };
  }

  // توليد الكود تلقائياً من النظام دون تدخل المستخدم
  const code = `TB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const supabase = await createClient();
  const { data: existingBodies } = await supabase
    .from("technical_bodies")
    .select("id, parent_id, name_ar");
  const normName = normalizeArabicText(nameAr);
  if (
    (existingBodies || []).some(
      (b) =>
        (b.parent_id || null) === parentId &&
        normalizeArabicText(b.name_ar) === normName
    )
  ) {
    return { error: "اسم الجهة الفنية مسجل من قبل في نفس المستوى" };
  }

  const { error } = await supabase.from("technical_bodies").insert({
    parent_id: parentId,
    body_level: bodyLevel,
    code,
    name_ar: nameAr,
  });

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/technical-bodies");
  return { error: null };
}

export async function updateTechnicalBodyAction(
  id: string,
  nameAr: string
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  if (!nameAr.trim()) return { error: "الاسم مطلوب" };
  const supabase = await createClient();
  const { data: currentBody } = await supabase
    .from("technical_bodies")
    .select("parent_id")
    .eq("id", id)
    .single();
  const { data: existingBodies } = await supabase
    .from("technical_bodies")
    .select("id, parent_id, name_ar");
  const normName = normalizeArabicText(nameAr);
  if (
    (existingBodies || []).some(
      (b) =>
        b.id !== id &&
        (b.parent_id || null) === (currentBody?.parent_id || null) &&
        normalizeArabicText(b.name_ar) === normName
    )
  ) {
    return { error: "اسم الجهة الفنية مسجل من قبل في نفس المستوى" };
  }

  const { error } = await supabase
    .from("technical_bodies")
    .update({ name_ar: nameAr.trim() })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/technical-bodies");
  return { error: null };
}

export async function toggleTechnicalBodyAction(
  id: string,
  isActive: boolean
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("technical_bodies")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/technical-bodies");
  return { error: null };
}

export async function updateTechnicalBodyParentAction(
  id: string,
  parentId: string | null
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  if (id === parentId) {
    return { error: "لا يمكن ربط الجهة بنفسها" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("technical_bodies")
    .update({ parent_id: parentId })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/technical-bodies");
  return { error: null };
}

// ---------------- Categories ----------------
export async function addCategoryAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const parentId = String(formData.get("parent_id") || "").trim() || null;
  const nameAr = String(formData.get("name_ar") || "").trim();
  if (!nameAr) return { error: "اسم الفئة مطلوب" };

  // توليد الكود تلقائياً من النظام دون تدخل المستخدم
  const code = `CAT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const supabase = await createClient();
  const { data: existingCats } = await supabase
    .from("categories")
    .select("id, parent_id, name_ar");
  const normCat = normalizeArabicText(nameAr);
  if (
    (existingCats || []).some(
      (c) =>
        (c.parent_id || null) === parentId &&
        normalizeArabicText(c.name_ar) === normCat
    )
  ) {
    return { error: "اسم الفئة مسجل من قبل في نفس المستوى" };
  }

  const { error } = await supabase
    .from("categories")
    .insert({ parent_id: parentId, code, name_ar: nameAr });

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/categories");
  return { error: null };
}

export async function renameCategoryAction(
  id: string,
  nameAr: string
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  if (!nameAr.trim()) return { error: "الاسم مطلوب" };
  const supabase = await createClient();
  const { data: currentCat } = await supabase
    .from("categories")
    .select("parent_id")
    .eq("id", id)
    .single();
  const { data: existingCats } = await supabase
    .from("categories")
    .select("id, parent_id, name_ar");
  const normCat = normalizeArabicText(nameAr);
  if (
    (existingCats || []).some(
      (c) =>
        c.id !== id &&
        (c.parent_id || null) === (currentCat?.parent_id || null) &&
        normalizeArabicText(c.name_ar) === normCat
    )
  ) {
    return { error: "اسم الفئة مسجل من قبل في نفس المستوى" };
  }

  const { error } = await supabase
    .from("categories")
    .update({ name_ar: nameAr.trim() })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/categories");
  return { error: null };
}

export async function toggleCategoryAction(
  id: string,
  isActive: boolean
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/categories");
  return { error: null };
}

// ---------------- Fiscal Years & Payment Stages ----------------
export async function addFiscalYearAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const label = String(formData.get("label") || "").trim();
  const startDate = String(formData.get("start_date") || "").trim();
  const endDate = String(formData.get("end_date") || "").trim();
  if (!label || !startDate || !endDate) {
    return { error: "جميع بيانات السنة المالية مطلوبة" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("fiscal_years")
    .insert({ label, start_date: startDate, end_date: endDate });

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/stages");
  return { error: null };
}

export async function addPaymentStageAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const fiscalYearId = String(formData.get("fiscal_year_id") || "").trim();
  const stageNumber = parseInt(String(formData.get("stage_number") || "0"), 10);
  const nameAr = String(formData.get("name_ar") || "").trim();
  const startDate = String(formData.get("start_date") || "").trim() || null;
  const endDate = String(formData.get("end_date") || "").trim() || null;

  if (!fiscalYearId || !stageNumber || stageNumber <= 0 || !nameAr) {
    return { error: "بيانات مرحلة الصرف غير مكتملة" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("payment_stages").insert({
    fiscal_year_id: fiscalYearId,
    stage_number: stageNumber,
    name_ar: nameAr,
    start_date: startDate,
    end_date: endDate,
  });

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/stages");
  return { error: null };
}

export async function toggleStageAction(
  id: string,
  isActive: boolean
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("payment_stages")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/stages");
  return { error: null };
}

// ---------------- Users (uses Service Role strictly inside Admin Action) ----------------
export async function createUserAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_USERS");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const phone = String(formData.get("phone") || "").trim() || null;
  const nationalId = String(formData.get("national_id") || "").trim() || null;
  const role = String(formData.get("role") || "viewer") as UserRole;
  const customPermissions = formData
    .getAll("custom_permissions")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const primaryBodyId =
    String(formData.get("technical_body_id") || "").trim() || null;
  const technicalBodyIds = formData
    .getAll("technical_body_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const categoryIds = formData
    .getAll("category_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (!fullName || !email || password.length < 8) {
    return { error: "الاسم والبريد وكلمة المرور (8 أحرف على الأقل) مطلوبة" };
  }
  if (nationalId && !/^\d{14}$/.test(nationalId)) {
    return { error: "الرقم القومي يجب أن يتكون من 14 رقماً" };
  }

  const adminClient = createAdminClient();
  const { data: existingProfiles } = await adminClient
    .from("profiles")
    .select("id, email, national_id, phone");

  const normEmail = email.trim().toLowerCase();
  for (const p of existingProfiles || []) {
    if (p.email && p.email.trim().toLowerCase() === normEmail) {
      return { error: "البريد الإلكتروني مسجل لمستخدم آخر ولا يمكن تكراره" };
    }
    if (nationalId && p.national_id && p.national_id.trim() === nationalId) {
      return { error: "الرقم القومي مسجل لمستخدم آخر ولا يمكن تكراره" };
    }
    if (phone && p.phone && p.phone.trim() === phone) {
      return { error: "رقم الهاتف مسجل لمستخدم آخر ولا يمكن تكراره" };
    }
  }

  const { data: createdAuth, error: authError } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (authError || !createdAuth.user) {
    return { error: authError?.message || "تعذر إنشاء حساب المصادقة" };
  }

  const newUserId = createdAuth.user.id;
  const { error: profileError } = await adminClient.from("profiles").insert({
    id: newUserId,
    full_name: fullName,
    email,
    phone,
    national_id: nationalId,
    role,
    custom_permissions: customPermissions,
    technical_body_id: primaryBodyId || technicalBodyIds[0] || null,
    encrypted_password: encryptForAdmin(password),
  });

  if (profileError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return { error: parseSupabaseError(profileError) };
  }

  if (technicalBodyIds.length > 0) {
    await adminClient.from("user_technical_bodies").insert(
      technicalBodyIds.map((tbId) => ({
        user_id: newUserId,
        technical_body_id: tbId,
      }))
    );
  }

  if (categoryIds.length > 0) {
    await adminClient.from("user_categories").insert(
      categoryIds.map((catId) => ({
        user_id: newUserId,
        category_id: catId,
      }))
    );
  }

  revalidatePath("/admin/users");
  return {
    error: null,
    createdCredentials: { fullName, email, password, phone },
  };
}

export async function updateUserDetailsAction(
  targetUserId: string,
  formData: FormData
): Promise<AdminActionResult> {
  let currentUser;
  try {
    currentUser = await requireActionPermission("MANAGE_USERS");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const nationalId = String(formData.get("national_id") || "").trim() || null;
  const role = String(formData.get("role") || "").trim() as UserRole;
  const technicalBodyId =
    String(formData.get("technical_body_id") || "").trim() || null;
  const newPassword = String(formData.get("new_password") || "").trim();
  const customPermissions = formData
    .getAll("custom_permissions")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const hasScopeFields = formData.get("has_scope_fields") === "1";
  const technicalBodyIds = formData
    .getAll("technical_body_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const categoryIds = formData
    .getAll("category_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (!fullName) {
    return { error: "الاسم الكامل مطلوب" };
  }
  if (nationalId && !/^\d{14}$/.test(nationalId)) {
    return { error: "الرقم القومي يجب أن يتكون من 14 رقماً" };
  }
  if (newPassword && newPassword.length < 8) {
    return { error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" };
  }

  const adminClient = createAdminClient();
  const supabase = await createClient();

  const { data: existingProfiles } = await adminClient
    .from("profiles")
    .select("id, email, national_id, phone");
  const normEmail = email ? email.trim().toLowerCase() : null;
  for (const p of existingProfiles || []) {
    if (p.id === targetUserId) continue;
    if (normEmail && p.email && p.email.trim().toLowerCase() === normEmail) {
      return { error: "البريد الإلكتروني مسجل لمستخدم آخر ولا يمكن تكراره" };
    }
    if (nationalId && p.national_id && p.national_id.trim() === nationalId) {
      return { error: "الرقم القومي مسجل لمستخدم آخر ولا يمكن تكراره" };
    }
    if (phone && p.phone && p.phone.trim() === phone) {
      return { error: "رقم الهاتف مسجل لمستخدم آخر ولا يمكن تكراره" };
    }
  }

  if (newPassword || email) {
    const authUpdate: { password?: string; email?: string; email_confirm?: boolean } = {};
    if (newPassword) authUpdate.password = newPassword;
    if (email) {
      authUpdate.email = email;
      authUpdate.email_confirm = true;
    }
    const { error: authUpdErr } = await adminClient.auth.admin.updateUserById(
      targetUserId,
      authUpdate
    );
    if (authUpdErr) {
      return { error: authUpdErr.message || "تعذر تحديث بيانات المصادقة" };
    }
    if (newPassword) {
      // تسجيل حدث تغيير كلمة المرور في سجل المراجعة بدون حفظ كلمة المرور نفسها
      await supabase.rpc("log_event", {
        p_action: "PASSWORD_CHANGED",
        p_record: targetUserId,
        p_details: { changed_by: currentUser.id },
      });
    }
  }

  const updatePayload: {
    full_name: string;
    email?: string;
    phone: string | null;
    national_id: string | null;
    technical_body_id: string | null;
    custom_permissions: string[];
    role?: UserRole;
    encrypted_password?: string;
  } = {
    full_name: fullName,
    phone,
    national_id: nationalId,
    technical_body_id: technicalBodyId,
    custom_permissions: customPermissions,
  };
  if (email) updatePayload.email = email;
  if (newPassword) {
    updatePayload.encrypted_password = encryptForAdmin(newPassword);
  }
  if (currentUser.id !== targetUserId && role) {
    updatePayload.role = role;
  }

  const { error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", targetUserId);

  if (error) return { error: parseSupabaseError(error) };

  if (hasScopeFields) {
    await adminClient
      .from("user_technical_bodies")
      .delete()
      .eq("user_id", targetUserId);
    await adminClient
      .from("user_categories")
      .delete()
      .eq("user_id", targetUserId);

    if (technicalBodyIds.length > 0) {
      const { error: tbErr } = await adminClient
        .from("user_technical_bodies")
        .insert(
          technicalBodyIds.map((tbId) => ({
            user_id: targetUserId,
            technical_body_id: tbId,
          }))
        );
      if (tbErr) return { error: parseSupabaseError(tbErr) };
    }

    if (categoryIds.length > 0) {
      const { error: catErr } = await adminClient
        .from("user_categories")
        .insert(
          categoryIds.map((catId) => ({
            user_id: targetUserId,
            category_id: catId,
          }))
        );
      if (catErr) return { error: parseSupabaseError(catErr) };
    }
  }

  revalidatePath("/admin/users");
  return { error: null };
}

export async function updateUserScopeAction(
  targetUserId: string,
  technicalBodyIds: string[],
  categoryIds: string[]
): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_USERS");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const adminClient = createAdminClient();
  await adminClient
    .from("user_technical_bodies")
    .delete()
    .eq("user_id", targetUserId);
  await adminClient.from("user_categories").delete().eq("user_id", targetUserId);

  if (technicalBodyIds.length > 0) {
    const { error } = await adminClient.from("user_technical_bodies").insert(
      technicalBodyIds.map((tbId) => ({
        user_id: targetUserId,
        technical_body_id: tbId,
      }))
    );
    if (error) return { error: parseSupabaseError(error) };
  }

  if (categoryIds.length > 0) {
    const { error } = await adminClient.from("user_categories").insert(
      categoryIds.map((catId) => ({
        user_id: targetUserId,
        category_id: catId,
      }))
    );
    if (error) return { error: parseSupabaseError(error) };
  }

  await adminClient
    .from("profiles")
    .update({ technical_body_id: technicalBodyIds[0] || null })
    .eq("id", targetUserId);

  revalidatePath("/admin/users");
  return { error: null };
}

export async function updateUserRoleAction(
  targetUserId: string,
  role: UserRole
): Promise<AdminActionResult> {
  let currentUser;
  try {
    currentUser = await requireActionPermission("MANAGE_USERS");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  if (currentUser.id === targetUserId) {
    return { error: "لا يمكنك تغيير صلاحيتك بنفسك" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", targetUserId);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/users");
  return { error: null };
}

export async function toggleUserActiveAction(
  targetUserId: string,
  isActive: boolean
): Promise<AdminActionResult> {
  let currentUser;
  try {
    currentUser = await requireActionPermission("MANAGE_USERS");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  if (currentUser.id === targetUserId) {
    return { error: "لا يمكنك إيقاف حسابك بنفسك" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", targetUserId);

  if (error) return { error: parseSupabaseError(error) };
  revalidatePath("/admin/users");
  return { error: null };
}

// ---------------- Clear Demo Test Data (TEST-*) ----------------
export async function clearDemoDataAction(): Promise<AdminActionResult> {
  try {
    await requireActionPermission("MANAGE_USERS");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const adminClient = createAdminClient();

  // 1. Find TEST-* PDNs and their linked payments
  const { data: testPdns } = await adminClient
    .from("priced_delivery_notes")
    .select("id, payment_id")
    .ilike("pdn_number", "TEST-%");

  const paymentIds = Array.from(
    new Set(
      (testPdns || []).map((p) => p.payment_id).filter(Boolean) as string[]
    )
  );

  // Unlink & delete TEST-* PDNs (using direct service role; triggers allow if unpaid or we delete payment after)
  // Note: guard_pdn_changes blocks deleting non-unpaid PDNs unless emdad.internal='1' or status is reset.
  // So we delete TEST-* PDNs that are unpaid, and for paid/in_payment we use SQL or clear via admin.
  const { error: pdnDelErr } = await adminClient
    .from("priced_delivery_notes")
    .delete()
    .ilike("pdn_number", "TEST-%")
    .eq("status", "unpaid");

  if (pdnDelErr) return { error: parseSupabaseError(pdnDelErr) };

  if (paymentIds.length > 0) {
    await adminClient.from("payments").delete().in("id", paymentIds);
  }

  const { error: sorDelErr } = await adminClient
    .from("supply_order_requests")
    .delete()
    .ilike("sor_number", "TEST-%");

  if (sorDelErr) return { error: parseSupabaseError(sorDelErr) };

  revalidatePath("/");
  revalidatePath("/sor");
  revalidatePath("/pdn");
  revalidatePath("/payments");
  return { error: null };
}
