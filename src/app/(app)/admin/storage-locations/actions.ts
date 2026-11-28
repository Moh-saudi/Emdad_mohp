"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";
import { normalizeArabicText } from "@/lib/format";

export interface StorageLocationState {
  error: string | null;
}

async function checkDuplicateStorageName(
  supabase: Awaited<ReturnType<typeof createClient>>,
  nameAr: string,
  excludeId?: string
): Promise<string | null> {
  const { data: existing } = await supabase
    .from("storage_locations")
    .select("id, name_ar");
  const norm = normalizeArabicText(nameAr);
  for (const row of existing || []) {
    if (excludeId && row.id === excludeId) continue;
    if (normalizeArabicText(row.name_ar) === norm) {
      return "اسم مكان التخزين مسجل من قبل ولا يمكن تكراره";
    }
  }
  return null;
}

export async function addStorageLocationAction(
  _prevState: StorageLocationState,
  formData: FormData
): Promise<StorageLocationState> {
  try {
    await requireActionPermission("MANAGE_COMPANIES_STORAGE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const nameAr = String(formData.get("name_ar") || "").trim();
  const locationType =
    String(formData.get("location_type") || "main").trim() === "branch"
      ? "branch"
      : "main";

  if (!nameAr) {
    return { error: "يرجى إدخال اسم مكان التخزين" };
  }

  const supabase = await createClient();
  const dup = await checkDuplicateStorageName(supabase, nameAr);
  if (dup) return { error: dup };

  const { error } = await supabase.from("storage_locations").insert({
    name_ar: nameAr,
    location_type: locationType,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "اسم مكان التخزين مسجل من قبل ولا يمكن تكراره" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/admin/storage-locations");
  revalidatePath("/pdn/new");
  return { error: null };
}

export async function updateStorageLocationAction(
  id: string,
  nameAr: string,
  locationType: "main" | "branch"
): Promise<{ error: string | null }> {
  let actor;
  try {
    actor = await requireActionPermission("MANAGE_COMPANIES_STORAGE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }
  if (actor.role !== "admin") {
    return { error: "تعديل أماكن التخزين متاح لمدير النظام فقط" };
  }

  const trimmed = nameAr.trim();
  if (!trimmed) return { error: "اسم مكان التخزين مطلوب" };

  const supabase = await createClient();
  const dup = await checkDuplicateStorageName(supabase, trimmed, id);
  if (dup) return { error: dup };

  const { error } = await supabase
    .from("storage_locations")
    .update({
      name_ar: trimmed,
      location_type: locationType,
    })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return { error: "اسم مكان التخزين مسجل من قبل ولا يمكن تكراره" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/admin/storage-locations");
  revalidatePath("/pdn/new");
  return { error: null };
}

export async function toggleStorageLocationAction(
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
    return { error: "تعديل أماكن التخزين متاح لمدير النظام فقط" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("storage_locations")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) return { error: parseSupabaseError(error) };

  revalidatePath("/admin/storage-locations");
  revalidatePath("/pdn/new");
  return { error: null };
}
