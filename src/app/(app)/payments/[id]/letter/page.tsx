import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { formatDate } from "@/lib/format";
import PaymentLetter from "@/components/PaymentLetter";

export default async function PaymentLetterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  if (!["finance_letters", "contracts", "admin"].includes(user.role)) {
    redirect(`/payments/${(await params).id}`);
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: payment } = await supabase
    .from("payments")
    .select("*")
    .eq("id", id)
    .single();

  if (!payment) notFound();
  if (payment.status === "draft" || payment.status === "cancelled") {
    redirect(`/payments/${id}`);
  }

  const [{ data: stage }, { data: pdns }, { data: sors }, { data: bodies }] =
    await Promise.all([
      supabase
        .from("payment_stages")
        .select("stage_number, name_ar, fiscal_years(label)")
        .eq("id", payment.payment_stage_id)
        .single(),
      supabase
        .from("priced_delivery_notes")
        .select("*")
        .eq("payment_id", id)
        .order("supply_order_date", { ascending: true })
        .order("pdn_date", { ascending: true })
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
      supabase.from("supply_order_requests").select("id, sor_number, technical_body_id"),
      supabase.from("technical_bodies").select("id, name_ar"),
    ]);

  const sorMap = new Map((sors || []).map((s) => [s.id, s]));
  const bodyMap = new Map((bodies || []).map((b) => [b.id, b.name_ar]));

  const rows = (pdns || []).map((p) => {
    const sor = sorMap.get(p.sor_id);
    return {
      id: p.id,
      pdn_number: p.pdn_number,
      pdn_date: p.pdn_date,
      supplier_name: p.supplier_name,
      sor_number: sor?.sor_number || "—",
      technical_body_name: sor ? bodyMap.get(sor.technical_body_id) || "—" : "—",
      supply_order_date: p.supply_order_date,
      amount: Number(p.amount),
    };
  });

  const displayDate = formatDate(payment.letter_issued_at || new Date());

  return (
    <PaymentLetter
      paymentId={id}
      status={payment.status}
      letterNo={payment.letter_no}
      cairoDateStr={displayDate}
      selectedAmount={Number(payment.selected_amount)}
      fundingSource={payment.funding_source}
      stageNumber={stage?.stage_number || 1}
      stageName={stage?.name_ar || ""}
      fiscalYearLabel={(stage as any)?.fiscal_years?.label || ""}
      pdns={rows}
    />
  );
}
