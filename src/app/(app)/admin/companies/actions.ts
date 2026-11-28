"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";
import { normalizeArabicText } from "@/lib/format";

export interface CompanyActionState {
  error: string | null;
}

async function checkCompanyDuplicate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  nameAr: string,
  taxNumber: string | null,
  excludeId?: string
): Promise<string | null> {
  const { data: existing } = await supabase
    .from("companies")
    .select("id, name_ar, tax_number");

  const normName = normalizeArabicText(nameAr);
  const normTax = taxNumber ? taxNumber.trim().toLowerCase() : null;

  for (const row of existing || []) {
    if (excludeId && row.id === excludeId) continue;
    if (normalizeArabicText(row.name_ar) === normName) {
      return "اسم الشركة مسجل من قبل ولا يمكن تكراره";
    }
    if (normTax && row.tax_number && row.tax_number.trim().toLowerCase() === normTax) {
      return "السجل الضريبي مسجل لشركة أخرى ولا يمكن تكراره";
    }
  }
  return null;
}

export async function addCompanyAction(
  _prevState: CompanyActionState,
  formData: FormData
): Promise<CompanyActionState> {
  try {
    await requireActionPermission("MANAGE_COMPANIES_STORAGE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const nameAr = String(formData.get("name_ar") || "").trim();
  const taxNumber = String(formData.get("tax_number") || "").trim() || null;
  const phone = String(formData.get("phone") || "").trim() || null;

  if (!nameAr) {
    return { error: "يرجى إدخال اسم الشركة" };
  }

  const supabase = await createClient();
  const dupError = await checkCompanyDuplicate(supabase, nameAr, taxNumber);
  if (dupError) {
    return { error: dupError };
  }

  const { error } = await supabase.from("companies").insert({
    name_ar: nameAr,
    tax_number: taxNumber,
    phone,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "اسم الشركة مسجل من قبل" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/admin/companies");
  revalidatePath("/pdn/new");
  return { error: null };
}

export async function updateCompanyAction(
  id: string,
  nameAr: string,
  taxNumber: string,
  phone: string
): Promise<{ error: string | null }> {
  let actor;
  try {
    actor = await requireActionPermission("MANAGE_COMPANIES_STORAGE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }
  if (actor.role !== "admin") {
    return { error: "تعديل بيانات الشركات متاح لمدير النظام فقط" };
  }

  const trimmed = nameAr.trim();
  if (!trimmed) {
    return { error: "اسم الشركة مطلوب" };
  }

  const supabase = await createClient();
  const dupError = await checkCompanyDuplicate(
    supabase,
    trimmed,
    taxNumber.trim() || null,
    id
  );
  if (dupError) {
    return { error: dupError };
  }

  const { error } = await supabase
    .from("companies")
    .update({
      name_ar: trimmed,
      tax_number: taxNumber.trim() || null,
      phone: phone.trim() || null,
    })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return { error: "اسم الشركة مسجل من قبل" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/admin/companies");
  revalidatePath("/pdn/new");
  return { error: null };
}

export async function toggleCompanyAction(
  id: string,
  isActive: boolean
): Promise<{ error: string | null }> {
  let actor;
  try {
    actor = await requireActionPermission("MANAGE_COMPANIES_STORAGE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }
  if (actor.role !== "admin") {
    return { error: "تعديل بيانات الشركات متاح لمدير النظام فقط" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/admin/companies");
  revalidatePath("/pdn/new");
  return { error: null };
}
