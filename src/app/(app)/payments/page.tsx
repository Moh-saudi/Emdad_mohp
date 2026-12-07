import Link from "next/link";
import { Plus, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { requireAuth } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDate, formatMoney } from "@/lib/format";
import Pagination from "@/components/Pagination";

interface PaymentsListPageProps {
  searchParams: Promise<{
    page?: string;
    stage_id?: string;
    funding_source?: string;
    status?: string;
    payment_type?: string;
  }>;
}

const PAGE_SIZE = 25;

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  draft: { label: "مسودة", cls: "bg-slate-100 text-slate-800" },
  forwarded: { label: "مرحّلة للشئون المالية", cls: "bg-blue-100 text-blue-800" },
  letter_issued: { label: "صدر الخطاب", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "ملغاة", cls: "bg-red-100 text-red-800" },
};

export default async function PaymentsListPage({
  searchParams,
}: PaymentsListPageProps) {
  const user = await requireAuth();
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();

  const [{ data: stages }, { data: profiles }, pdnLinks, sors] = await Promise.all([
    supabase
      .from("payment_stages")
      .select("id, stage_number, name_ar, fiscal_years(label)")
      .order("stage_number"),
    supabase.from("profiles").select("id, full_name"),
    fetchAllRows((fromIdx, toIdx) =>
      supabase
        .from("priced_delivery_notes")
        .select("payment_id, sor_id")
        .not("payment_id", "is", null)
        .range(fromIdx, toIdx)
    ),
    fetchAllRows((fromIdx, toIdx) =>
      supabase
        .from("supply_order_requests")
        .select("id, payment_type")
        .range(fromIdx, toIdx)
    ),
  ]);

  const stageMap = new Map((stages || []).map((s) => [s.id, s]));
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const sorTypeMap = new Map((sors || []).map((s) => [s.id, s.payment_type]));

  // Map each payment_id to the set of payment_types among its linked PDNs
  const paymentNatureMap = new Map<string, { hasAdvance: boolean; hasAfter: boolean }>();
  for (const link of pdnLinks || []) {
    if (!link.payment_id) continue;
    const pType = sorTypeMap.get(link.sor_id);
    if (!pType) continue;
    const cur = paymentNatureMap.get(link.payment_id) || {
      hasAdvance: false,
      hasAfter: false,
    };
    if (pType === "advance") cur.hasAdvance = true;
    else cur.hasAfter = true;
    paymentNatureMap.set(link.payment_id, cur);
  }

  let matchingPaymentIds: string[] | null = null;
  if (params.payment_type === "advance" || params.payment_type === "after_supply") {
    matchingPaymentIds = [];
    for (const [pid, flags] of paymentNatureMap.entries()) {
      if (params.payment_type === "advance" && flags.hasAdvance) {
        matchingPaymentIds.push(pid);
      } else if (params.payment_type === "after_supply" && flags.hasAfter) {
        matchingPaymentIds.push(pid);
      }
    }
  }

  let query = supabase
    .from("payments")
    .select("*", { count: "exact" })
    .order("payment_number", { ascending: false });

  if (params.stage_id) {
    query = query.eq("payment_stage_id", params.stage_id);
  }
  if (params.funding_source) {
    query = query.eq("funding_source", params.funding_source as any);
  }
  if (params.status) {
    query = query.eq("status", params.status as any);
  }
  if (matchingPaymentIds !== null) {
    if (matchingPaymentIds.length === 0) {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    } else {
      query = query.in("id", matchingPaymentIds);
    }
  }

  const { data: rows, count } = await query.range(from, to);

  const exportParams = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v && k !== "page") exportParams.set(k, v);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">المدفوعات</h1>
          <p className="text-sm text-slate-500">
            متابعة المدفوعات الموجهة لوزارة المالية وخطابات الصرف
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`/api/export/payments?${exportParams.toString()}`}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>تصدير Excel</span>
          </a>

          {can(user.role, "CREATE_PAYMENT") && (
            <Link href="/payments/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              <span>إنشاء مدفوعة جديدة</span>
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="grid grid-cols-1 gap-3 card p-4 sm:grid-cols-5"
      >
        <select
          name="stage_id"
          defaultValue={params.stage_id || ""}
          className="input-field"
        >
          <option value="">كل مراحل الصرف</option>
          {(stages || []).map((st) => (
            <option key={st.id} value={st.id}>
              المرحلة {st.stage_number} — {st.name_ar} (
              {(st as any).fiscal_years?.label})
            </option>
          ))}
        </select>

        <select
          name="funding_source"
          defaultValue={params.funding_source || ""}
          className="input-field"
        >
          <option value="">كل مصادر التمويل</option>
          <option value="treasury">الخزانة</option>
          <option value="self_funding">التمويل الذاتي</option>
        </select>

        <select
          name="payment_type"
          defaultValue={params.payment_type || ""}
          className="input-field"
        >
          <option value="">كل أنواع السداد</option>
          <option value="advance">عقود (سداد مقدم)</option>
          <option value="after_supply">سداد بعد التوريد</option>
        </select>

        <select
          name="status"
          defaultValue={params.status || ""}
          className="input-field"
        >
          <option value="">كل الحالات</option>
          <option value="draft">مسودة</option>
          <option value="forwarded">مرحّلة للشئون المالية</option>
          <option value="letter_issued">صدر الخطاب</option>
          <option value="cancelled">ملغاة</option>
        </select>

        <button type="submit" className="btn-primary">
          تطبيق الفلتر
        </button>
      </form>

      {/* Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>رقم المدفوعة</th>
              <th>مرحلة الصرف</th>
              <th>طبيعة السداد</th>
              <th>مصدر التمويل</th>
              <th>المبلغ المطلوب</th>
              <th>المبلغ المحدد</th>
              <th>الحالة</th>
              <th>رقم الخطاب</th>
              <th>المسجِّل</th>
              <th>تاريخ الإنشاء</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).length === 0 ? (
              <tr>
                <td colSpan={10} className="text-center text-slate-500">
                  لا توجد مدفوعات مطابقة
                </td>
              </tr>
            ) : (
              (rows || []).map((row) => {
                const st = stageMap.get(row.payment_stage_id);
                const badge = STATUS_BADGES[row.status] || {
                  label: row.status,
                  cls: "bg-slate-100 text-slate-700",
                };
                const isManual = row.selection_mode === "manual";
                const isCancelled = row.status === "cancelled";
                const nature = paymentNatureMap.get(row.id);
                const isPureContract = Boolean(nature?.hasAdvance && !nature?.hasAfter);
                const isMixed = Boolean(nature?.hasAdvance && nature?.hasAfter);
                return (
                  <tr
                    key={row.id}
                    className={
                      isCancelled
                        ? "bg-rose-50/60"
                        : isManual
                        ? "bg-amber-50/75 hover:bg-amber-100/60"
                        : nature?.hasAdvance
                        ? "bg-violet-50/45 hover:bg-violet-50/80"
                        : undefined
                    }
                  >
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/payments/${row.id}`}
                          className="font-bold text-[#0f4c81] hover:underline"
                        >
                          #{row.payment_number}
                        </Link>
                        {isManual && (
                          <span
                            title={row.selection_reason || "تجميعة يدوية"}
                            className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                          >
                            تجميعة يدوية
                          </span>
                        )}
                      </div>
                      {isManual && row.selection_reason && (
                        <div className="mt-0.5 text-[11px] font-semibold text-amber-800">
                          {row.selection_reason}
                        </div>
                      )}
                    </td>
                    <td>
                      {st
                        ? `المرحلة ${st.stage_number} — ${st.name_ar}`
                        : "—"}
                    </td>
                    <td>
                      {isMixed ? (
                        <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-100/80 px-2 py-0.5 text-[11px] font-bold text-violet-900">
                          عقود + سداد بعد التوريد
                        </span>
                      ) : isPureContract ? (
                        <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-100/80 px-2 py-0.5 text-[11px] font-bold text-violet-900">
                          عقود (سداد مقدم)
                        </span>
                      ) : nature?.hasAfter ? (
                        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          سداد بعد التوريد
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {row.funding_source === "treasury"
                        ? "الخزانة"
                        : "التمويل الذاتي"}
                    </td>
                    <td>{formatMoney(row.requested_amount)}</td>
                    <td className="font-semibold">
                      {formatMoney(row.selected_amount)}
                    </td>
                    <td>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td dir="ltr" className="text-right font-mono text-xs">
                      {row.letter_no || "—"}
                    </td>
                    <td>{profileMap.get(row.created_by) || "—"}</td>
                    <td>{formatDate(row.created_at)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalCount={count || 0}
        pageSize={PAGE_SIZE}
        basePath="/payments"
        searchParams={params}
      />
    </div>
  );
}
