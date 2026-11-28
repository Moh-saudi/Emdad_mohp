import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import PaymentActions from "./PaymentActions";
import BackButton from "@/components/BackButton";

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  draft: { label: "مسودة", cls: "bg-slate-100 text-slate-800" },
  forwarded: { label: "مرحّلة للشئون المالية", cls: "bg-blue-100 text-blue-800" },
  letter_issued: { label: "صدر الخطاب", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "ملغاة", cls: "bg-red-100 text-red-800" },
};

export default async function PaymentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;
  const supabase = await createClient();

  const { data: payment } = await supabase
    .from("payments")
    .select("*")
    .eq("id", id)
    .single();

  if (!payment) notFound();

  const [{ data: stage }, { data: pdns }, { data: sors }, { data: bodies }, { data: profiles }] =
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
      supabase.from("profiles").select("id, full_name"),
    ]);

  const sorMap = new Map((sors || []).map((s) => [s.id, s]));
  const bodyMap = new Map((bodies || []).map((b) => [b.id, b.name_ar]));
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const canceller = payment.cancelled_by
    ? { full_name: profileMap.get(payment.cancelled_by) || null }
    : null;

  const pdnList = pdns || [];
  const diff = Number(payment.requested_amount) - Number(payment.selected_amount);
  const oldestDate = pdnList.length > 0 ? pdnList[0].supply_order_date : null;
  const newestDate =
    pdnList.length > 0 ? pdnList[pdnList.length - 1].supply_order_date : null;

  const badge = STATUS_BADGES[payment.status] || {
    label: payment.status,
    cls: "bg-slate-100 text-slate-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <BackButton fallbackHref="/payments" />
          <div>
            <div className="text-xs font-semibold text-slate-500">
              <Link href="/payments" className="hover:underline">
                المدفوعات
              </Link>{" "}
              / #{payment.payment_number}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                مدفوعة رقم #{payment.payment_number}
              </h1>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${badge.cls}`}
              >
                {badge.label}
              </span>
              {payment.selection_mode === "manual" && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  تجميعة يدوية (استثناء من الدور)
                </span>
              )}
            </div>
          </div>
        </div>

        <PaymentActions paymentId={id} status={payment.status} role={user.role} />
      </div>

      {/* Manual selection governance notice */}
      {payment.selection_mode === "manual" && payment.selection_reason && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="font-bold">سبب التجميعة اليدوية المسجل:</div>
          <div className="mt-1 text-xs">{payment.selection_reason}</div>
        </div>
      )}

      {/* Cancelled info */}
      {payment.status === "cancelled" && (
        <div className="alert-error">
          <div className="font-bold">تم إلغاء هذه المدفوعة</div>
          <div className="mt-1 text-xs">
            بواسطة: {canceller?.full_name || "—"} | بتاريخ:{" "}
            {formatDateTime(payment.cancelled_at)} | السبب: {payment.cancel_reason}
          </div>
        </div>
      )}

      {/* Header stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card">
          <div className="text-xs text-slate-500">المبلغ المطلوب</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatMoney(payment.requested_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-slate-500">المبلغ المحدد فعلياً</div>
          <div className="mt-1 text-xl font-bold text-[#0f4c81]">
            {formatMoney(payment.selected_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-slate-500">الفرق (يبقى غير مدفوع)</div>
          <div className="mt-1 text-xl font-bold text-amber-700">
            {formatMoney(diff)}
          </div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-slate-500">عدد الأذون المختارة</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {pdnList.length}
          </div>
        </div>
      </div>

      <div className="card space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="detail-cell">
            <div className="detail-label">مرحلة الصرف</div>
            <div className="detail-value">
              {stage
                ? `${(stage as any).fiscal_years?.label || ""} — المرحلة ${stage.stage_number}: ${stage.name_ar}`
                : "—"}
            </div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">مصدر التمويل</div>
            <div className="detail-value">
              {payment.funding_source === "treasury" ? "الخزانة" : "التمويل الذاتي"}
            </div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">أقدم / أحدث أمر توريد</div>
            <div className="detail-value">
              {formatDate(oldestDate)} — {formatDate(newestDate)}
            </div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">رقم الخطاب الرسمي</div>
            <div className="detail-value font-mono" dir="ltr">
              {payment.letter_no || "—"}
            </div>
          </div>
        </div>

        <div className="detail-audit-strip">
          <div>
            <span className="text-slate-500">مسجَّل بواسطة: </span>
            <span className="font-semibold text-slate-800">
              {profileMap.get(payment.created_by) || "—"}
            </span>
            <span className="mx-1.5 text-slate-300">|</span>
            <span>{formatDateTime(payment.created_at)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {payment.forwarded_by && (
              <span>
                <span className="text-slate-500">ترحيل: </span>
                <span className="font-semibold text-slate-800">
                  {profileMap.get(payment.forwarded_by) || "—"}
                </span>
              </span>
            )}
            {payment.letter_issued_by && (
              <span>
                <span className="text-slate-500">إصدار الخطاب: </span>
                <span className="font-semibold text-emerald-800">
                  {profileMap.get(payment.letter_issued_by) || "—"}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Selected PDNs table */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          أذون التسليم المختارة (بترتيب الاختيار الآلي)
        </h2>
        <div className="table-wrapper">
          <table className="table-custom">
            <thead>
              <tr>
                <th>#</th>
                <th>رقم الإذن</th>
                <th>تاريخ الإذن</th>
                <th>المورد</th>
                <th>رقم طلب الإمداد</th>
                <th>الجهة الفنية</th>
                <th>تاريخ أمر التوريد</th>
                <th>المبلغ</th>
              </tr>
            </thead>
            <tbody>
              {pdnList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-slate-500">
                    لا توجد أذون مرتبطة (مدفوعة ملغاة)
                  </td>
                </tr>
              ) : (
                <>
                  {pdnList.map((pdn, idx) => {
                    const sor = sorMap.get(pdn.sor_id);
                    return (
                      <tr key={pdn.id}>
                        <td>{idx + 1}</td>
                        <td>
                          <Link
                            href={`/pdn/${pdn.id}`}
                            className="font-bold text-[#0f4c81] hover:underline"
                          >
                            {pdn.pdn_number}
                          </Link>
                        </td>
                        <td>{formatDate(pdn.pdn_date)}</td>
                        <td>{pdn.supplier_name}</td>
                        <td>{sor?.sor_number || "—"}</td>
                        <td>
                          {sor ? bodyMap.get(sor.technical_body_id) || "—" : "—"}
                        </td>
                        <td>{formatDate(pdn.supply_order_date)}</td>
                        <td className="font-semibold">{formatMoney(pdn.amount)}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={7} className="text-left">
                      الإجمالي
                    </td>
                    <td>{formatMoney(payment.selected_amount)}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
