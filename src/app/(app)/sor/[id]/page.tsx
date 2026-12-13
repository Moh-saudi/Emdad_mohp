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

  const [{ data: tb }, { data: allCategories }, { data: pdns }, { data: profiles }] = await Promise.all([
    supabase
      .from("technical_bodies")
      .select("name_ar")
      .eq("id", sor.technical_body_id)
      .single(),
    supabase.from("categories").select("id, parent_id, name_ar"),
    supabase
      .from("priced_delivery_notes")
      .select("*")
      .eq("sor_id", id)
      .order("supply_order_date", { ascending: true }),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const catById = new Map((allCategories || []).map((c) => [c.id, c]));
  const currentCat = catById.get(sor.category_id);
  let mainCatName = currentCat?.name_ar || "—";
  let subCatName: string | null = null;
  if (currentCat?.parent_id && catById.has(currentCat.parent_id)) {
    let root = catById.get(currentCat.parent_id)!;
    while (root.parent_id && catById.has(root.parent_id)) {
      root = catById.get(root.parent_id)!;
    }
    mainCatName = root.name_ar;
    subCatName = currentCat.name_ar;
  }

  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const canReturnSor = user.role === "admin" && (pdns || []).length === 0;
  const boundReturnSor = returnSorAction.bind(null, id);

  const isContract = sor.payment_type === "advance";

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
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                طلب أمر إمداد رقم {sor.sor_number}
              </h1>
              {isContract ? (
                <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-900 border border-violet-300">
                  عقد • سداد مقدم
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  سداد بعد التوريد
                </span>
              )}
            </div>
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card">
          <div className="detail-label">إجمالي الطلب</div>
          <div className="mt-1 text-lg font-bold text-[#0f4c81]">
            {formatMoney(sor.total_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="detail-label">المسدَّد (الأذون)</div>
          <div className="mt-1 text-lg font-bold text-emerald-700">
            {formatMoney(sor.covered_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="detail-label">المتبقي</div>
          <div className="mt-1 text-lg font-bold text-amber-700">
            {formatMoney(sor.remaining_amount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="detail-label">نسبة السداد</div>
          <div className="mt-1 text-lg font-bold text-slate-900">
            {formatPercent(sor.coverage_pct)}
          </div>
        </div>
      </div>

      {/* Header details */}
      <div
        className={`card space-y-4 ${
          isContract ? "border-violet-300 bg-violet-50/40" : ""
        }`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="detail-cell">
            <div className="detail-label">الجهة الفنية</div>
            <div className="detail-value">{tb?.name_ar || "—"}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">الفئة الرئيسية</div>
            <div className="detail-value">{mainCatName}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">الفئة الفرعية</div>
            <div className="detail-value">{subCatName || mainCatName}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">تاريخ الطلب</div>
            <div className="detail-value">{formatDate(sor.request_date)}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">المعتمد على نظام الشراء الموحد</div>
            <div className="detail-value">{sor.approved_by_name}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">مصدر التمويل</div>
            <div className="detail-value">
              {sor.funding_source === "self_funding" ? "التمويل الذاتي" : "الخزانة"}
            </div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">طبيعة السداد</div>
            <div className="detail-value">
              {isContract ? (
                <span className="font-bold text-violet-800">سداد مقدم (عقد)</span>
              ) : (
                "سداد بعد التوريد"
              )}
            </div>
          </div>
          {sor.contract_description && (
            <div className="detail-cell">
              <div className="detail-label">رقم / وصف العقد</div>
              <div className="detail-value font-bold text-violet-900">
                {sor.contract_description}
              </div>
            </div>
          )}
          {sor.approval_authority && (
            <div className="detail-cell">
              <div className="detail-label">جهة التصديق</div>
              <div className="detail-value">{sor.approval_authority}</div>
            </div>
          )}
          {sor.notes && (
            <div className="detail-cell sm:col-span-2 lg:col-span-4">
              <div className="detail-label">ملاحظات</div>
              <div className="mt-1 text-xs text-slate-700 leading-relaxed">
                {sor.notes}
              </div>
            </div>
          )}
        </div>

        <div className="detail-audit-strip">
          <div>
            <span className="text-slate-500">مسجَّل بواسطة: </span>
            <span className="font-semibold text-slate-800">
              {profileMap.get(sor.registered_by) || "—"}
            </span>
            <span className="mx-1.5 text-slate-300">|</span>
            <span>{formatDateTime(sor.created_at)}</span>
          </div>
          <div>
            <span className="text-slate-500">آخر تعديل: </span>
            {sor.updated_by ? (
              <>
                <span className="font-semibold text-amber-800">
                  {profileMap.get(sor.updated_by) || "—"}
                </span>
                <span className="mx-1.5 text-slate-300">|</span>
                <span>{formatDateTime(sor.updated_at)}</span>
                {sor.edit_reason && (
                  <span className="mr-2 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                    السبب: {sor.edit_reason}
                  </span>
                )}
              </>
            ) : (
              <span className="text-slate-400">لم يُعدّل بعد</span>
            )}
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
