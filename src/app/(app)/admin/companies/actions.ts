"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";

export interface CompanyActionState {
  error: string | null;
}

export async function addCompanyAction(
  _prevState: CompanyActionState,
  formData: FormData
): Promise<CompanyActionState> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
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
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const trimmed = nameAr.trim();
  if (!trimmed) {
    return { error: "اسم الشركة مطلوب" };
  }

  const supabase = await createClient();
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
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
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
