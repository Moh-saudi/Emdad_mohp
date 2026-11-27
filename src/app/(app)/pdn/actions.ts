"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";

export interface PdnFormState {
  error: string | null;
}

export async function createPdnAction(
  _prevState: PdnFormState,
  formData: FormData
): Promise<PdnFormState> {
  let user;
  try {
    user = await requireActionPermission("CREATE_PDN");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const pdnNumber = String(formData.get("pdn_number") || "").trim();
  const pdnDate = String(formData.get("pdn_date") || "").trim();
  const supplierName = String(formData.get("supplier_name") || "").trim();
  const sorId = String(formData.get("sor_id") || "").trim();
  const categoryId = String(formData.get("category_id") || "").trim();
  const amount = parseFloat(String(formData.get("amount") || "0"));
  const supplyOrderDate = String(formData.get("supply_order_date") || "").trim();

  if (
    !pdnNumber ||
    !pdnDate ||
    !supplierName ||
    !sorId ||
    !categoryId ||
    !supplyOrderDate
  ) {
    return { error: "يرجى استكمال جميع الحقول المطلوبة" };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "قيمة الإذن يجب أن تكون أكبر من صفر" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("priced_delivery_notes")
    .insert({
      pdn_number: pdnNumber,
      pdn_date: pdnDate,
      supplier_name: supplierName,
      sor_id: sorId,
      category_id: categoryId,
      amount: Number(amount.toFixed(2)),
      supply_order_date: supplyOrderDate,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/pdn");
  revalidatePath(`/sor/${sorId}`);
  revalidatePath("/");
  redirect(`/pdn/${data.id}`);
}

export async function updatePdnAction(
  pdnId: string,
  _prevState: PdnFormState,
  formData: FormData
): Promise<PdnFormState> {
  let user;
  try {
    user = await requireActionPermission("EDIT_PDN");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const pdnNumber = String(formData.get("pdn_number") || "").trim();
  const pdnDate = String(formData.get("pdn_date") || "").trim();
  const supplierName = String(formData.get("supplier_name") || "").trim();
  const sorId = String(formData.get("sor_id") || "").trim();
  const categoryId = String(formData.get("category_id") || "").trim();
  const amount = parseFloat(String(formData.get("amount") || "0"));
  const supplyOrderDate = String(formData.get("supply_order_date") || "").trim();

  if (
    !pdnNumber ||
    !pdnDate ||
    !supplierName ||
    !sorId ||
    !categoryId ||
    !supplyOrderDate
  ) {
    return { error: "يرجى استكمال جميع الحقول المطلوبة" };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "قيمة الإذن يجب أن تكون أكبر من صفر" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("priced_delivery_notes")
    .update({
      pdn_number: pdnNumber,
      pdn_date: pdnDate,
      supplier_name: supplierName,
      sor_id: sorId,
      category_id: categoryId,
      amount: Number(amount.toFixed(2)),
      supply_order_date: supplyOrderDate,
      is_returned: false,
      updated_by: user.id,
    })
    .eq("id", pdnId);

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/pdn");
  revalidatePath(`/pdn/${pdnId}`);
  revalidatePath(`/sor/${sorId}`);
  revalidatePath("/");
  redirect(`/pdn/${pdnId}`);
}

export async function returnPdnAction(
  pdnId: string,
  reason: string
): Promise<{ error: string | null }> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("return_pdn_for_correction", {
    p_pdn_id: pdnId,
    p_reason: reason,
  });

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/pdn");
  revalidatePath(`/pdn/${pdnId}`);
  return { error: null };
}

export async function deletePdnAction(pdnId: string): Promise<{ error: string | null }> {
  try {
    await requireActionPermission("DELETE_PDN");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("priced_delivery_notes")
    .delete()
    .eq("id", pdnId);

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/pdn");
  revalidatePath("/");
  redirect("/pdn");
}
