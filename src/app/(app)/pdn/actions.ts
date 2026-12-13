"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireActionPermission } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { parseSupabaseError } from "@/lib/errors";
import { moneyToArabicWords } from "@/lib/format";

export interface PdnFormState {
  error: string | null;
  createdSummary?: {
    id: string;
    pdnNumber: string;
    pdnDate: string;
    supplyOrderDate: string | null;
    supplierName: string;
    amount: number;
    amountInWords: string;
    sorId: string;
    sorNumber: string;
    paymentType: "advance" | "after_supply";
    exceedsSorBase?: boolean;
    exceedsSorWithUpa?: boolean;
  } | null;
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
  const companyId = String(formData.get("company_id") || "").trim();
  const sorId = String(formData.get("sor_id") || "").trim();
  const categoryId = String(formData.get("category_id") || "").trim();
  const amount = parseFloat(String(formData.get("amount") || "0"));
  const supplyOrderDate =
    String(formData.get("supply_order_date") || "").trim() || null;
  const rawStorageId = String(formData.get("storage_location_id") || "").trim() || null;

  if (
    !pdnNumber ||
    !pdnDate ||
    !companyId ||
    !sorId ||
    !categoryId
  ) {
    return { error: "يرجى استكمال جميع الحقول المطلوبة" };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "قيمة الإذن يجب أن تكون أكبر من صفر" };
  }

  const supabase = await createClient();
  const [{ data: company }, { data: sorRow }, { data: loc }] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name_ar")
      .eq("id", companyId)
      .single(),
    supabase
      .from("sor_summary")
      .select("id, sor_number, request_date, payment_type, total_amount, covered_amount")
      .eq("id", sorId)
      .single(),
    rawStorageId
      ? supabase
          .from("storage_locations")
          .select("id, name_ar, location_type")
          .eq("id", rawStorageId)
          .single()
      : Promise.resolve({ data: null }),
  ]);

  if (!company) {
    return { error: "الشركة المختارة غير موجودة" };
  }
  if (!sorRow) {
    return { error: "طلب أمر الإمداد المختار غير موجود" };
  }
  if (sorRow.request_date && supplyOrderDate && supplyOrderDate <= sorRow.request_date) {
    return {
      error: "تاريخ أمر التوريد يجب أن يكون بعد تاريخ طلب الإمداد ولا يصح أن يكون في نفس اليوم",
    };
  }
  if (supplyOrderDate && pdnDate <= supplyOrderDate) {
    return {
      error: "تاريخ إذن التسليم يجب أن يكون بعد تاريخ أمر التوريد ولا يصح أن يكون في نفس اليوم",
    };
  }
  if (sorRow.request_date && !supplyOrderDate && pdnDate <= sorRow.request_date) {
    return {
      error: "تاريخ إذن التسليم يجب أن يكون بعد تاريخ طلب الإمداد ولا يصح أن يكون في نفس اليوم",
    };
  }

  const storageLocation: "main" | "branch" | null = loc ? loc.location_type : null;
  const storageLocationName: string | null = loc ? loc.name_ar : null;

  const roundedAmount = Number(amount.toFixed(2));
  const maxAllowedWithUpa = Number((Number(sorRow.total_amount) * 1.07).toFixed(2));
  const projectedCovered = Number(
    (Number(sorRow.covered_amount) + roundedAmount).toFixed(2)
  );
  if (
    projectedCovered > maxAllowedWithUpa &&
    !can(user.role, "ALLOW_OVER_UPA_PDN", user.customPermissions)
  ) {
    return {
      error:
        "لا يمكن تسجيل قيمة تتجاوز إجمالي طلب الإمداد + 7% رسوم هيئة الشراء — يتطلب صلاحية التجاوز من مدير النظام",
    };
  }

  const amountInWords = moneyToArabicWords(roundedAmount);
  const writeClient = user.role === "contracts" ? supabase : createAdminClient();

  const { data, error } = await writeClient
    .from("priced_delivery_notes")
    .insert({
      pdn_number: pdnNumber,
      pdn_date: pdnDate,
      company_id: company.id,
      supplier_name: company.name_ar,
      sor_id: sorId,
      category_id: categoryId,
      amount: roundedAmount,
      amount_in_words: amountInWords,
      supply_order_date: supplyOrderDate,
      storage_location: storageLocation,
      storage_location_id: rawStorageId,
      storage_location_name: storageLocationName,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      const adminClient = createAdminClient();
      const { data: existing } = await adminClient
        .from("priced_delivery_notes")
        .select("created_by")
        .ilike("pdn_number", pdnNumber.replace(/[%_\\]/g, "\\$&"))
        .limit(1)
        .maybeSingle();
      let ownerName = "";
      if (existing?.created_by) {
        const { data: prof } = await adminClient
          .from("profiles")
          .select("full_name")
          .eq("id", existing.created_by)
          .maybeSingle();
        if (prof?.full_name) ownerName = ` بواسطة: ${prof.full_name}`;
      }
      return {
        error: `رقم إذن التسليم المسعّر مسجل من قبل${ownerName} ولا يمكن تكراره`,
      };
    }
    return { error: parseSupabaseError(error) };
  }

  revalidatePath("/pdn");
  revalidatePath(`/sor/${sorId}`);
  revalidatePath("/");
  return {
    error: null,
    createdSummary: {
      id: data.id,
      pdnNumber,
      pdnDate,
      supplyOrderDate,
      supplierName: company.name_ar,
      amount: roundedAmount,
      amountInWords,
      sorId,
      sorNumber: sorRow.sor_number,
      paymentType: (sorRow.payment_type || "after_supply") as
        | "advance"
        | "after_supply",
      exceedsSorBase: Boolean((data as any).exceeds_sor_base),
      exceedsSorWithUpa: Boolean((data as any).exceeds_sor_with_upa),
    },
  };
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
  const companyId = String(formData.get("company_id") || "").trim();
  const sorId = String(formData.get("sor_id") || "").trim();
  const categoryId = String(formData.get("category_id") || "").trim();
  const amount = parseFloat(String(formData.get("amount") || "0"));
  const supplyOrderDate =
    String(formData.get("supply_order_date") || "").trim() || null;
  const rawStorageId = String(formData.get("storage_location_id") || "").trim() || null;
  const editReason = String(formData.get("edit_reason") || "").trim();

  if (
    !pdnNumber ||
    !pdnDate ||
    !companyId ||
    !sorId ||
    !categoryId
  ) {
    return { error: "يرجى استكمال جميع الحقول المطلوبة" };
  }

  if (editReason.length < 3) {
    return { error: "يرجى إدخال سبب التعديل (3 أحرف على الأقل)" };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "قيمة الإذن يجب أن تكون أكبر من صفر" };
  }

  const supabase = await createClient();
  const [{ data: existingPdn }, { data: company }, { data: sorRow }, { data: loc }] =
    await Promise.all([
      supabase
        .from("priced_delivery_notes")
        .select("sor_id, amount")
        .eq("id", pdnId)
        .single(),
      supabase
        .from("companies")
        .select("id, name_ar")
        .eq("id", companyId)
        .single(),
      supabase
        .from("sor_summary")
        .select("id, sor_number, request_date, payment_type, total_amount, covered_amount")
        .eq("id", sorId)
        .single(),
      rawStorageId
        ? supabase
            .from("storage_locations")
            .select("id, name_ar, location_type")
            .eq("id", rawStorageId)
            .single()
        : Promise.resolve({ data: null }),
    ]);

  if (!company) {
    return { error: "الشركة المختارة غير موجودة" };
  }
  if (!sorRow) {
    return { error: "طلب أمر الإمداد المختار غير موجود" };
  }
  if (sorRow.request_date && supplyOrderDate && supplyOrderDate <= sorRow.request_date) {
    return {
      error: "تاريخ أمر التوريد يجب أن يكون بعد تاريخ طلب الإمداد ولا يصح أن يكون في نفس اليوم",
    };
  }
  if (supplyOrderDate && pdnDate <= supplyOrderDate) {
    return {
      error: "تاريخ إذن التسليم يجب أن يكون بعد تاريخ أمر التوريد ولا يصح أن يكون في نفس اليوم",
    };
  }
  if (sorRow.request_date && !supplyOrderDate && pdnDate <= sorRow.request_date) {
    return {
      error: "تاريخ إذن التسليم يجب أن يكون بعد تاريخ طلب الإمداد ولا يصح أن يكون في نفس اليوم",
    };
  }

  const storageLocation: "main" | "branch" | null = loc ? loc.location_type : null;
  const storageLocationName: string | null = loc ? loc.name_ar : null;

  const roundedAmount = Number(amount.toFixed(2));
  const maxAllowedWithUpa = Number((Number(sorRow.total_amount) * 1.07).toFixed(2));
  const prevSameSorAmount =
    existingPdn && existingPdn.sor_id === sorId ? Number(existingPdn.amount || 0) : 0;
  const projectedCovered = Number(
    (Number(sorRow.covered_amount) - prevSameSorAmount + roundedAmount).toFixed(2)
  );
  if (
    projectedCovered > maxAllowedWithUpa &&
    !can(user.role, "ALLOW_OVER_UPA_PDN", user.customPermissions)
  ) {
    return {
      error:
        "لا يمكن تسجيل قيمة تتجاوز إجمالي طلب الإمداد + 7% رسوم هيئة الشراء — يتطلب صلاحية التجاوز من مدير النظام",
    };
  }

  const amountInWords = moneyToArabicWords(roundedAmount);
  const writeClient = user.role === "contracts" ? supabase : createAdminClient();

  const { error } = await writeClient
    .from("priced_delivery_notes")
    .update({
      pdn_number: pdnNumber,
      pdn_date: pdnDate,
      company_id: company.id,
      supplier_name: company.name_ar,
      sor_id: sorId,
      category_id: categoryId,
      amount: roundedAmount,
      amount_in_words: amountInWords,
      supply_order_date: supplyOrderDate,
      storage_location: storageLocation,
      storage_location_id: rawStorageId,
      storage_location_name: storageLocationName,
      is_returned: false,
      updated_by: user.id,
      edit_reason: editReason,
    })
    .eq("id", pdnId);

  if (error) {
    if (error.code === "23505") {
      return { error: "رقم إذن التسليم المسعّر مسجل من قبل ولا يمكن تكراره" };
    }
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
  let user;
  try {
    user = await requireActionPermission("DELETE_PDN");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const writeClient =
    user.role === "contracts" ? await createClient() : createAdminClient();
  const { error } = await writeClient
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
