import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import CreatePaymentForm from "./CreatePaymentForm";

export default async function NewPaymentPage() {
  await requirePagePermission("CREATE_PAYMENT");
  const supabase = await createClient();

  const [{ data: stages }, { data: unpaidPdns }] = await Promise.all([
    supabase
      .from("payment_stages")
      .select("id, stage_number, name_ar, fiscal_years(label)")
      .eq("is_active", true)
      .order("stage_number"),
    supabase
      .from("priced_delivery_notes")
      .select("amount")
      .eq("status", "unpaid"),
  ]);

  const totalUnpaidPdns = (unpaidPdns || []).reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );

  const stageOptions = (stages || []).map((st) => ({
    id: st.id,
    stage_number: st.stage_number,
    name_ar: st.name_ar,
    fiscal_label: (st as any).fiscal_years?.label || "",
  }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">إنشاء مدفوعة جديدة</h1>
        <p className="text-sm text-slate-500">
          تحديد المرحلة ومصدر التمويل والمبلغ المطلوب ليتم اختيار الأذون آلياً
        </p>
      </div>

      <CreatePaymentForm
        stages={stageOptions}
        totalUnpaidPdns={totalUnpaidPdns}
      />
    </div>
  );
}
