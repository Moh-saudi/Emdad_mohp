"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";

export interface SorFormState {
  error: string | null;
}

export async function createSorAction(
  _prevState: SorFormState,
  formData: FormData
): Promise<SorFormState> {
  let user;
  try {
    user = await requireActionPermission("CREATE_SOR");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const sorNumber = String(formData.get("sor_number") || "").trim();
  const technicalBodyId = String(formData.get("technical_body_id") || "").trim();
  const categoryId = String(formData.get("category_id") || "").trim();
  const totalAmount = parseFloat(String(formData.get("total_amount") || "0"));
  const fundingSource =
    String(formData.get("funding_source") || "treasury").trim() === "self_funding"
      ? "self_funding"
      : "treasury";
  const contractDescription =
    String(formData.get("contract_description") || "").trim() || null;
  const rawPaymentType = String(formData.get("payment_type") || "").trim();
  const paymentType: "advance" | "after_supply" =
    rawPaymentType === "advance" || (rawPaymentType !== "after_supply" && Boolean(contractDescription))
      ? "advance"
      : "after_supply";
  const requestDate = String(formData.get("request_date") || "").trim() || null;
  const approvedByName = String(formData.get("approved_by_name") || "").trim();
  const notes = String(formData.get("notes") || "").trim() || null;

  if (!sorNumber || !technicalBodyId || !categoryId || !approvedByName) {
    return { error: "يرجى استكمال جميع الحقول المطلوبة" };
  }

  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    return { error: "المبلغ الإجمالي يجب أن يكون صفراً أو أكبر" };
  }

  const writeClient =
    user.role === "finance_entry" ? await createClient() : createAdminClient();
  const { data, error } = await writeClient
    .from("supply_order_requests")
    .insert({
      sor_number: sorNumber,
      technical_body_id: technicalBodyId,
      category_id: categoryId,
      total_amount: Number(totalAmount.toFixed(2)),
      funding_source: fundingSource,
      payment_type: paymentType,
      contract_description: contractDescription,
      request_date: requestDate,
      approved_by_name: approvedByName,
      notes,
      registered_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return { error: "رقم طلب الإمداد مسجل من قبل ولا يمكن تكراره" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/sor");
  revalidatePath("/");
  redirect(`/sor/${data.id}`);
}

export async function updateSorAction(
  sorId: string,
  _prevState: SorFormState,
  formData: FormData
): Promise<SorFormState> {
  let user;
  try {
    user = await requireActionPermission("EDIT_SOR");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const sorNumber = String(formData.get("sor_number") || "").trim();
  const technicalBodyId = String(formData.get("technical_body_id") || "").trim();
  const categoryId = String(formData.get("category_id") || "").trim();
  const totalAmount = parseFloat(String(formData.get("total_amount") || "0"));
  const fundingSource =
    String(formData.get("funding_source") || "treasury").trim() === "self_funding"
      ? "self_funding"
      : "treasury";
  const contractDescription =
    String(formData.get("contract_description") || "").trim() || null;
  const rawPaymentType = String(formData.get("payment_type") || "").trim();
  const paymentType: "advance" | "after_supply" =
    rawPaymentType === "advance" || (rawPaymentType !== "after_supply" && Boolean(contractDescription))
      ? "advance"
      : "after_supply";
  const requestDate = String(formData.get("request_date") || "").trim() || null;
  const approvedByName = String(formData.get("approved_by_name") || "").trim();
  const notes = String(formData.get("notes") || "").trim() || null;
  const editReason = String(formData.get("edit_reason") || "").trim();

  if (!sorNumber || !technicalBodyId || !categoryId || !approvedByName) {
    return { error: "يرجى استكمال جميع الحقول المطلوبة" };
  }

  if (editReason.length < 3) {
    return { error: "يرجى إدخال سبب التعديل (3 أحرف على الأقل)" };
  }

  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    return { error: "المبلغ الإجمالي يجب أن يكون صفراً أو أكبر" };
  }

  const writeClient =
    user.role === "finance_entry" ? await createClient() : createAdminClient();
  const { error } = await writeClient
    .from("supply_order_requests")
    .update({
      sor_number: sorNumber,
      technical_body_id: technicalBodyId,
      category_id: categoryId,
      total_amount: Number(totalAmount.toFixed(2)),
      funding_source: fundingSource,
      payment_type: paymentType,
      contract_description: contractDescription,
      request_date: requestDate,
      approved_by_name: approvedByName,
      notes,
      is_returned: false,
      updated_by: user.id,
      edit_reason: editReason,
    })
    .eq("id", sorId);

  if (error) {
    if (error.code === "23505") {
      return { error: "رقم طلب الإمداد مسجل من قبل ولا يمكن تكراره" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/sor");
  revalidatePath(`/sor/${sorId}`);
  revalidatePath("/");
  redirect(`/sor/${sorId}`);
}

export async function returnSorAction(
  sorId: string,
  reason: string
): Promise<{ error: string | null }> {
  try {
    await requireActionPermission("MANAGE_REFERENCE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("return_sor_for_correction", {
    p_sor_id: sorId,
    p_reason: reason,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "رقم طلب الإمداد مسجل من قبل ولا يمكن تكراره" };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/sor");
  revalidatePath(`/sor/${sorId}`);
  return { error: null };
}
