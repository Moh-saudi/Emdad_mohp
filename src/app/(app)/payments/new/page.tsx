import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import BackButton from "@/components/BackButton";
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
      .select(
        "id, pdn_number, pdn_date, supplier_name, amount, supply_order_date, supply_order_requests(sor_number, technical_bodies(name_ar))"
      )
      .eq("status", "unpaid")
      .order("supply_order_date", { ascending: true })
      .order("pdn_date", { ascending: true })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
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

  const unpaidPdnOptions = (unpaidPdns || []).map((p: any, idx: number) => ({
    id: p.id,
    queue_order: idx + 1,
    pdn_number: p.pdn_number,
    pdn_date: p.pdn_date,
    supply_order_date: p.supply_order_date,
    supplier_name: p.supplier_name,
    amount: Number(p.amount),
    sor_number: p.supply_order_requests?.sor_number || "—",
    technical_body_name: p.supply_order_requests?.technical_bodies?.name_ar || "—",
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton fallbackHref="/payments" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">إنشاء مدفوعة جديدة</h1>
          <p className="text-sm text-slate-500">
            تحديد المرحلة ومصدر التمويل، ثم اختيار الأذون آلياً حسب الدور أو يدوياً في تجميعة خاصة
          </p>
        </div>
      </div>

      <CreatePaymentForm
        stages={stageOptions}
        totalUnpaidPdns={totalUnpaidPdns}
        unpaidPdns={unpaidPdnOptions}
      />
    </div>
  );
}
