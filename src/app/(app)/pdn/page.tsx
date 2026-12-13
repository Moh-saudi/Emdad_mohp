import Link from "next/link";
import { Plus, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { requireAuth } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDate, formatMoney } from "@/lib/format";
import { getExpandedUserScope } from "@/lib/scoping";
import Pagination from "@/components/Pagination";
import PrintButton from "@/components/PrintButton";

interface PdnListPageProps {
  searchParams: Promise<{
    page?: string;
    status?: string;
    technical_body_id?: string;
    supplier?: string;
    sor_number?: string;
    from_date?: string;
    to_date?: string;
    payment_type?: string;
  }>;
}

const PAGE_SIZE = 25;

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  unpaid: { label: "غير مدفوع", cls: "bg-amber-100 text-amber-800" },
  in_payment: { label: "قيد السداد", cls: "bg-blue-100 text-blue-800" },
  paid: { label: "تم مخاطبة المالية للدفع", cls: "bg-emerald-100 text-emerald-800" },
};

export default async function PdnListPage({ searchParams }: PdnListPageProps) {
  const user = await requireAuth();
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();

  const [
    { data: technicalBodies },
    { data: categories },
    sors,
    payments,
    { data: profiles },
  ] = await Promise.all([
    supabase.from("technical_bodies").select("id, parent_id, name_ar").order("name_ar"),
    supabase.from("categories").select("id, parent_id, name_ar"),
    fetchAllRows((fromIdx, toIdx) =>
      supabase
        .from("supply_order_requests")
        .select("id, sor_number, technical_body_id, payment_type, contract_description")
        .range(fromIdx, toIdx)
    ),
    fetchAllRows((fromIdx, toIdx) =>
      supabase.from("payments").select("id, payment_number").range(fromIdx, toIdx)
    ),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const scope = getExpandedUserScope(
    user.assignedTechnicalBodyIds,
    user.assignedCategoryIds,
    technicalBodies || [],
    categories || []
  );

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const catById = new Map((categories || []).map((c) => [c.id, c]));
  const resolveCategoryPair = (catId: string) => {
    const cat = catById.get(catId);
    if (!cat) return { main: "—", sub: null as string | null };
    if (cat.parent_id && catById.has(cat.parent_id)) {
      let root = catById.get(cat.parent_id)!;
      while (root.parent_id && catById.has(root.parent_id)) {
        root = catById.get(root.parent_id)!;
      }
      return { main: root.name_ar, sub: cat.name_ar };
    }
    return { main: cat.name_ar, sub: null as string | null };
  };
  const sorMap = new Map((sors || []).map((s) => [s.id, s]));
  const paymentMap = new Map((payments || []).map((p) => [p.id, p.payment_number]));
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));

  // Pre-filter SOR IDs if technical_body_id, sor_number, or payment_type filter is set
  let matchingSorIds: string[] | null = null;
  if (params.technical_body_id || params.sor_number || params.payment_type) {
    matchingSorIds = (sors || [])
      .filter((s) => {
        if (
          params.technical_body_id &&
          s.technical_body_id !== params.technical_body_id
        ) {
          return false;
        }
        if (
          params.sor_number &&
          !s.sor_number
            .toLowerCase()
            .includes(params.sor_number.trim().toLowerCase())
        ) {
          return false;
        }
        if (
          (params.payment_type === "advance" ||
            params.payment_type === "after_supply") &&
          s.payment_type !== params.payment_type
        ) {
          return false;
        }
        return true;
      })
      .map((s) => s.id);
  }

  let query = supabase
    .from("priced_delivery_notes")
    .select("*", { count: "exact" })
    .order("supply_order_date", { ascending: true })
    .order("pdn_date", { ascending: true });

  if (scope.hasBodyScope) {
    const allowedSors = (sors || [])
      .filter((s) => scope.allowedBodyIds.has(s.technical_body_id))
      .map((s) => s.id);
    if (allowedSors.length === 0) {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    } else {
      query = query.in("sor_id", allowedSors);
    }
  }
  if (scope.hasCategoryScope) {
    query = query.in("category_id", Array.from(scope.allowedCategoryIds));
  }
  if (params.status) {
    query = query.eq("status", params.status as any);
  }
  if (params.supplier) {
    query = query.ilike("supplier_name", `%${params.supplier.trim()}%`);
  }
  if (params.from_date) {
    query = query.gte("supply_order_date", params.from_date);
  }
  if (params.to_date) {
    query = query.lte("supply_order_date", params.to_date);
  }
  if (matchingSorIds !== null) {
    if (matchingSorIds.length === 0) {
      // Force empty result cleanly
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    } else {
      query = query.in("sor_id", matchingSorIds);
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
          <h1 className="text-2xl font-bold text-slate-900">أذون التسليم المسعّرة</h1>
          <p className="text-sm text-slate-500">
            مرتبة تصاعدياً حسب تاريخ أمر التوريد (مفتاح الاختيار الآلي للصرف)
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {params.status === "unpaid" ? (
            <Link
              href="/pdn"
              className="btn-primary"
            >
              <span>إلغاء فلتر الدور (عرض الكل)</span>
            </Link>
          ) : (
            <Link
              href="/pdn?status=unpaid"
              className="btn-secondary"
            >
              <span>عرض الأذون التي عليها الدور</span>
            </Link>
          )}

          <PrintButton label="طباعة التقرير" />

          <a
            href={`/api/export/pdn?${exportParams.toString()}`}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>تصدير Excel</span>
          </a>

          {can(user.role, "CREATE_PDN") && (
            <Link href="/pdn/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              <span>تسجيل إذن تسليم</span>
            </Link>
          )}
        </div>
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block mb-4 border-b border-slate-400 pb-3 text-center">
        <div className="text-lg font-bold">
          وزارة الصحة والسكان — تقرير أذون التسليم المسعّرة{" "}
          {params.status === "unpaid" ? "(التي عليها الدور للصرف)" : ""}
        </div>
        <div className="text-xs text-slate-600">
          مرتبة تصاعدياً بأقدمية تاريخ أمر التوريد — إجمالي القيمة المعروضة:{" "}
          {formatMoney(
            (rows || []).reduce((acc, r) => acc + Number(r.amount), 0)
          )}
        </div>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="no-print grid grid-cols-1 gap-3 card p-4 sm:grid-cols-3 lg:grid-cols-7"
      >
        <select name="status" defaultValue={params.status || ""} className="input-field">
          <option value="">كل الحالات</option>
          <option value="unpaid">غير مدفوع</option>
          <option value="in_payment">قيد السداد</option>
          <option value="paid">تم مخاطبة المالية للدفع</option>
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
          name="technical_body_id"
          defaultValue={params.technical_body_id || ""}
          className="input-field"
        >
          <option value="">كل الجهات الفنية</option>
          {(technicalBodies || []).map((tb) => (
            <option key={tb.id} value={tb.id}>
              {tb.name_ar}
            </option>
          ))}
        </select>

        <input
          name="supplier"
          type="text"
          defaultValue={params.supplier || ""}
          placeholder="اسم المورد..."
          className="input-field"
        />

        <input
          name="sor_number"
          type="text"
          defaultValue={params.sor_number || ""}
          placeholder="رقم طلب الإمداد..."
          className="input-field"
        />

        <input
          name="from_date"
          type="date"
          dir="ltr"
          defaultValue={params.from_date || ""}
          className="input-field text-left"
          title="تاريخ أمر التوريد من"
        />

        <input
          name="to_date"
          type="date"
          dir="ltr"
          defaultValue={params.to_date || ""}
          className="input-field text-left"
          title="تاريخ أمر التوريد إلى"
        />

        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-3 lg:col-span-7">
          {(params.status ||
            params.payment_type ||
            params.technical_body_id ||
            params.supplier ||
            params.sor_number ||
            params.from_date ||
            params.to_date) && (
            <Link href="/pdn" className="btn-secondary">
              إلغاء الفلتر
            </Link>
          )}
          <button type="submit" className="btn-primary px-6">
            بحث
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>ترتيب الدور</th>
              <th>رقم الإذن</th>
              <th>تاريخ الإذن</th>
              <th>المورد</th>
              <th>رقم طلب الإمداد</th>
              <th>طبيعة السداد / العقد</th>
              <th>الجهة الفنية</th>
              <th>الفئة الرئيسية / الفرعية</th>
              <th>تاريخ أمر التوريد</th>
              <th>القيمة</th>
              <th>الحالة</th>
              <th>رقم المدفوعة</th>
              <th>المسجِّل</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).length === 0 ? (
              <tr>
                <td colSpan={13} className="text-center text-slate-500">
                  لا توجد أذون مطابقة
                </td>
              </tr>
            ) : (
              (rows || []).map((row, idx) => {
                const sor = sorMap.get(row.sor_id);
                const badge = STATUS_BADGES[row.status] || {
                  label: row.status,
                  cls: "bg-slate-100 text-slate-700",
                };
                const payNum = row.payment_id ? paymentMap.get(row.payment_id) : null;
                const isEdited = Boolean(row.updated_by || row.edit_reason);
                const isContract = sor?.payment_type === "advance";
                const isOverUpa = Boolean((row as any).exceeds_sor_with_upa);
                const isOverBase = Boolean((row as any).exceeds_sor_base);
                const overageAmt = Number((row as any).overage_amount || 0);
                return (
                  <tr
                    key={row.id}
                    className={
                      isOverUpa
                        ? "bg-rose-50/75 hover:bg-rose-100/60"
                        : isEdited
                        ? "bg-amber-50/75 hover:bg-amber-100/60"
                        : isContract
                        ? "bg-violet-50/45 hover:bg-violet-50/80"
                        : undefined
                    }
                  >
                    <td className="font-mono text-xs font-bold text-slate-600">
                      {from + idx + 1}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/pdn/${row.id}`}
                          className="font-bold text-[#0f4c81] hover:underline"
                        >
                          {row.pdn_number}
                        </Link>
                        {isOverUpa ? (
                          <span
                            title={
                              overageAmt > 0
                                ? `تجاوز قيمة الطلب + 7% بمقدار ${formatMoney(overageAmt)}`
                                : "تجاوز قيمة طلب الإمداد + 7% رسوم هيئة الشراء"
                            }
                            className="rounded-md border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-900"
                          >
                            تجاوز الطلب + 7%
                          </span>
                        ) : isOverBase ? (
                          <span
                            title="تجاوز القيمة الأساسية للطلب ضمن هامش 7% رسوم هيئة الشراء"
                            className="rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900"
                          >
                            ضمن هامش 7%
                          </span>
                        ) : null}
                        {isEdited && (
                          <span
                            title={row.edit_reason || "تم تعديل الإذن"}
                            className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                          >
                            معدّل
                          </span>
                        )}
                      </div>
                      {isEdited && (
                        <div className="mt-0.5 text-[11px] font-semibold text-amber-800">
                          عدّله: {row.updated_by ? profileMap.get(row.updated_by) || "—" : "—"}
                          {row.edit_reason ? ` — ${row.edit_reason}` : ""}
                        </div>
                      )}
                    </td>
                    <td>{formatDate(row.pdn_date)}</td>
                    <td>{row.supplier_name}</td>
                    <td>
                      {sor ? (
                        <Link
                          href={`/sor/${sor.id}`}
                          className="text-[#0f4c81] hover:underline"
                        >
                          {sor.sor_number}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {sor ? (
                        isContract ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-100/80 px-2 py-0.5 text-[11px] font-bold text-violet-900">
                              عقد • سداد مقدم
                            </span>
                            {sor.contract_description && (
                              <div className="max-w-[180px] truncate text-[11px] text-violet-800" title={sor.contract_description}>
                                {sor.contract_description}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            سداد بعد التوريد
                          </span>
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{sor ? bodyMap.get(sor.technical_body_id) || "—" : "—"}</td>
                    <td>
                      {(() => {
                        const pair = resolveCategoryPair(row.category_id);
                        return (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-slate-800">
                              {pair.main}
                            </div>
                            {pair.sub && (
                              <div className="text-[11px] font-medium text-teal-800">
                                ↳ {pair.sub}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="font-semibold">{formatDate(row.supply_order_date)}</td>
                    <td className="font-semibold">{formatMoney(row.amount)}</td>
                    <td>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td>
                      {row.payment_id && payNum ? (
                        <Link
                          href={`/payments/${row.payment_id}`}
                          className="font-semibold text-[#0f4c81] hover:underline"
                        >
                          #{payNum}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{profileMap.get(row.created_by) || "—"}</td>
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
        basePath="/pdn"
        searchParams={params}
      />
    </div>
  );
}
