"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireActionPermission, requireAuth } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";
import type { FundingSource } from "@/types/database";

export interface PaymentFormState {
  error: string | null;
}

export async function createPaymentAction(
  _prevState: PaymentFormState,
  formData: FormData
): Promise<PaymentFormState> {
  try {
    await requireActionPermission("CREATE_PAYMENT");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const stageId = String(formData.get("payment_stage_id") || "").trim();
  const source = String(formData.get("funding_source") || "").trim() as FundingSource;
  const requestedAmount = parseFloat(String(formData.get("requested_amount") || "0"));

  if (!stageId || (source !== "treasury" && source !== "self_funding")) {
    return { error: "يرجى اختيار مرحلة الصرف ومصدر التمويل" };
  }

  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    return { error: "المبلغ المطلوب غير صالح" };
  }

  const supabase = await createClient();
  const { data: paymentId, error } = await supabase.rpc("create_payment", {
    p_stage_id: stageId,
    p_requested: Number(requestedAmount.toFixed(2)),
    p_source: source,
  });

  if (error || !paymentId) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/payments");
  revalidatePath("/pdn");
  revalidatePath("/");
  redirect(`/payments/${paymentId}`);
}

export async function forwardPaymentAction(
  paymentId: string
): Promise<{ error: string | null }> {
  try {
    await requireActionPermission("FORWARD_PAYMENT");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("forward_payment", {
    p_payment_id: paymentId,
  });

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/payments");
  revalidatePath(`/payments/${paymentId}`);
  revalidatePath("/");
  return { error: null };
}

export async function issueLetterAction(
  paymentId: string
): Promise<{ error: string | null; letterNo?: string }> {
  try {
    await requireActionPermission("ISSUE_LETTER");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const supabase = await createClient();
  const { data: letterNo, error } = await supabase.rpc("issue_payment_letter", {
    p_payment_id: paymentId,
  });

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/payments");
  revalidatePath(`/payments/${paymentId}`);
  revalidatePath(`/payments/${paymentId}/letter`);
  revalidatePath("/pdn");
  revalidatePath("/");
  return { error: null, letterNo: letterNo || undefined };
}

export async function cancelPaymentAction(
  paymentId: string,
  reason: string
): Promise<{ error: string | null }> {
  const user = await requireAuth();
  if (!["contracts", "finance_letters", "admin"].includes(user.role)) {
    return { error: "ليس لديك صلاحية لتنفيذ هذه العملية" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_payment", {
    p_payment_id: paymentId,
    p_reason: reason.trim(),
  });

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/payments");
  revalidatePath(`/payments/${paymentId}`);
  revalidatePath("/pdn");
  revalidatePath("/");
  return { error: null };
}

export async function logLetterPrintedAction(paymentId: string): Promise<void> {
  await requireAuth();
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    p_action: "LETTER_PRINTED",
    p_record: paymentId,
  });
}
