import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDate, formatDateTime, formatMoney, formatPercent } from "@/lib/format";
import ReturnForCorrectionButton from "@/components/ReturnForCorrectionButton";
import BackButton from "@/components/BackButton";
import { returnSorAction } from "../actions";

const PDN_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  unpaid: { label: "غير مدفوع", cls: "bg-amber-100 text-amber-800" },
  in_payment: { label: "قيد السداد", cls: "bg-blue-100 text-blue-800" },
  paid: { label: "تم مخاطبة المالية للدفع", cls: "bg-emerald-100 text-emerald-800" },
};

export default async function SorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;
  const supabase = await createClient();

  const { data: sor } = await supabase
    .from("sor_summary")
    .select("*")
    .eq("id", id)
    .single();

  if (!sor) notFound();

  const [{ data: tb }, { data: cat }, { data: pdns }, { data: profiles }] = await Promise.all([
    supabase
      .from("technical_bodies")
      .select("name_ar")
      .eq("id", sor.technical_body_id)
      .single(),
    supabase.from("categories").select("name_ar").eq("id", sor.category_id).single(),
    supabase
      .from("priced_delivery_notes")
      .select("*")
      .eq("sor_id", id)
      .order("supply_order_date", { ascending: true }),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const canReturnSor = user.role === "admin" && (pdns || []).length === 0;
  const boundReturnSor = returnSorAction.bind(null, id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <BackButton fallbackHref="/sor" />
          <div>
            <div className="text-xs font-semibold text-slate-500">
              <Link href="/sor" className="hover:underline">
                طلبات أوامر الإمداد
              </Link>{" "}
              / {sor.sor_number}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              طلب أمر إمداد رقم {sor.sor_number}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canReturnSor && (
            <ReturnForCorrectionButton onReturn={boundReturnSor} />
          )}
          {can(user.role, "EDIT_SOR") && (
            <Link href={`/sor/${id}/edit`} className="btn-secondary">
              <Pencil className="h-4 w-4" />
              <span>تعديل الطلب</span>
            </Link>
          )}
          {can(user.role, "CREATE_PDN") && Number(sor.remaining_amount) > 0 && (
            <Link href={`/pdn/new?sor_id=${id}`} className="btn-primary">
              <Plus className="h-4 w-4" />
              <span>تسجيل إذن تسليم</span>
            </Link>
          )}
        </div>
      </div>

      {sor.is_returned && (
        <div className="alert-warning">
          <div>
            <div className="font-bold">تم إرجاع هذا الطلب للتصحيح</div>
            <div className="mt-1">
              السبب: {sor.return_reason} — بواسطة:{" "}
              {sor.returned_by ? profileMap.get(sor.returned_by) || "مدير النظام" : "مدير النظام"}{" "}
              بتاريخ {formatDateTime(sor.returned_at)}
            </div>
          </div>
        </div>
      )}

      {/* 4 Figures */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card">
          <div className="text-xs text-slate-500">إجمالي الطلب</div>
          <div className="mt-1 text-xl font-bold text-[#0f4c81]">
            {formatMoney(sor.total_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-slate-500">المسدَّد (الأذون)</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">
            {formatMoney(sor.covered_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-slate-500">المتبقي</div>
          <div className="mt-1 text-xl font-bold text-amber-700">
            {formatMoney(sor.remaining_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-slate-500">نسبة السداد</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatPercent(sor.coverage_pct)}
          </div>
        </div>
      </div>

      {/* Header details */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3">
        <div>
          <div className="text-xs text-slate-500">الجهة الفنية</div>
          <div className="mt-0.5 font-semibold">{tb?.name_ar || "—"}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">الفئة</div>
          <div className="mt-0.5 font-semibold">{cat?.name_ar || "—"}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">تاريخ الطلب</div>
          <div className="mt-0.5 font-semibold">{formatDate(sor.request_date)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">المعتمد على نظام الشراء الموحد</div>
          <div className="mt-0.5 font-semibold">{sor.approved_by_name}</div>
        </div>
        {sor.notes && (
          <div className="sm:col-span-2">
            <div className="text-xs text-slate-500">ملاحظات</div>
            <div className="mt-0.5 text-sm text-slate-700">{sor.notes}</div>
          </div>
        )}
        <div>
          <div className="text-xs text-slate-500">مسجَّل بواسطة / تاريخ التسجيل</div>
          <div className="mt-0.5 text-xs font-semibold text-slate-700">
            {profileMap.get(sor.registered_by) || "—"} — {formatDateTime(sor.created_at)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">آخر تعديل بواسطة / تاريخ التعديل</div>
          <div className="mt-0.5 text-xs font-semibold text-slate-700">
            {sor.updated_by ? profileMap.get(sor.updated_by) || "—" : "—"} —{" "}
            {formatDateTime(sor.updated_at)}
          </div>
        </div>
      </div>

      {/* Linked PDNs */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          أذون التسليم المسعّرة المرتبطة ({(pdns || []).length})
        </h2>
        <div className="table-wrapper">
          <table className="table-custom">
            <thead>
              <tr>
                <th>رقم الإذن</th>
                <th>تاريخ الإذن</th>
                <th>المورد</th>
                <th>تاريخ أمر التوريد</th>
                <th>المبلغ</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {(pdns || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-slate-500">
                    لا توجد أذون تسليم مسجّلة على هذا الطلب
                  </td>
                </tr>
              ) : (
                (pdns || []).map((pdn) => {
                  const badge = PDN_STATUS_LABELS[pdn.status] || {
                    label: pdn.status,
                    cls: "bg-slate-100 text-slate-700",
                  };
                  return (
                    <tr key={pdn.id}>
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
                      <td>{formatDate(pdn.supply_order_date)}</td>
                      <td className="font-semibold">{formatMoney(pdn.amount)}</td>
                      <td>
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
