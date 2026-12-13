import Link from "next/link";
import {
  Plus,
  Download,
  Search,
  FileCheck2,
  Clock,
  RotateCcw,
  Layers,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDate, formatMoney, formatPercent } from "@/lib/format";
import { getExpandedUserScope } from "@/lib/scoping";
import Pagination from "@/components/Pagination";

interface SorListPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    technical_body_id?: string;
    category_id?: string;
    from_date?: string;
    to_date?: string;
    status?: string;
    payment_type?: string;
  }>;
}

const PAGE_SIZE = 25;

export default async function SorListPage({ searchParams }: SorListPageProps) {
  const user = await requireAuth();
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();

  const [
    { data: technicalBodies },
    { data: categories },
    { data: profiles },
    { data: sorEditRows },
  ] = await Promise.all([
    supabase.from("technical_bodies").select("id, parent_id, name_ar").order("name_ar"),
    supabase.from("categories").select("id, parent_id, name_ar").order("name_ar"),
    supabase.from("profiles").select("id, full_name"),
    supabase
      .from("supply_order_requests")
      .select("id, updated_by, edit_reason, updated_at")
      .not("updated_by", "is", null),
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
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const editMap = new Map((sorEditRows || []).map((e) => [e.id, e]));

  const applyScope = <T extends { in: (col: string, vals: string[]) => T }>(q: T): T => {
    let scoped = q;
    if (scope.hasBodyScope) {
      scoped = scoped.in("technical_body_id", Array.from(scope.allowedBodyIds));
    }
    if (scope.hasCategoryScope) {
      scoped = scoped.in("category_id", Array.from(scope.allowedCategoryIds));
    }
    return scoped;
  };

  let query = applyScope(
    supabase
      .from("sor_summary")
      .select("*", { count: "exact" })
      .order("request_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
  );

  if (params.search) {
    const q = params.search.trim();
    query = query.or(`sor_number.ilike.%${q}%,contract_description.ilike.%${q}%`);
  }
  if (params.technical_body_id) {
    query = query.eq("technical_body_id", params.technical_body_id);
  }
  if (params.category_id) {
    query = query.eq("category_id", params.category_id);
  }
  if (params.from_date) {
    query = query.gte("request_date", params.from_date);
  }
  if (params.to_date) {
    query = query.lte("request_date", params.to_date);
  }
  if (params.status === "complete") {
    query = query.gte("coverage_pct", 100);
  } else if (params.status === "open") {
    query = query.lt("coverage_pct", 100);
  }
  if (params.payment_type === "advance" || params.payment_type === "after_supply") {
    query = query.eq("payment_type", params.payment_type);
  }

  const [
    { data: rows, count },
    { count: allCount },
    { count: advanceCount },
    { count: afterSupplyCount },
  ] = await Promise.all([
    query.range(from, to),
    applyScope(supabase.from("sor_summary").select("*", { count: "exact", head: true })),
    applyScope(
      supabase
        .from("sor_summary")
        .select("*", { count: "exact", head: true })
        .eq("payment_type", "advance")
    ),
    applyScope(
      supabase
        .from("sor_summary")
        .select("*", { count: "exact", head: true })
        .eq("payment_type", "after_supply")
    ),
  ]);

  const exportParams = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v && k !== "page") exportParams.set(k, v);
  });

  const buildTabHref = (paymentType: string) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && k !== "page" && k !== "payment_type") sp.set(k, v);
    });
    if (paymentType) sp.set("payment_type", paymentType);
    const qs = sp.toString();
    return qs ? `/sor?${qs}` : "/sor";
  };

  const hasActiveFilters = Boolean(
    params.search ||
      params.technical_body_id ||
      params.category_id ||
      params.from_date ||
      params.to_date ||
      params.status ||
      params.payment_type
  );

  const activeTab = params.payment_type || "";

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            طلبات أوامر الإمداد
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            سجل طلبات أوامر الإمداد المعتمدة على منظومة الهيئة المصرية للشراء الموحد
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/api/export/sor?${exportParams.toString()}`}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>تصدير Excel</span>
          </a>

          {can(user.role, "CREATE_SOR") && (
            <Link href="/sor/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              <span>تسجيل طلب جديد</span>
            </Link>
          )}
        </div>
      </div>

      {/* Segmented Quick-Filter Tabs (All / Contracts Advance / After Supply) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-xs"
        role="tablist"
        aria-label="تصنيف طلبات الإمداد حسب طبيعة السداد"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={buildTabHref("")}
            role="tab"
            aria-selected={activeTab === ""}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === ""
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>جميع الطلبات</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                activeTab === ""
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {(allCount || 0).toLocaleString("en-US")}
            </span>
          </Link>

          <Link
            href={buildTabHref("advance")}
            role="tab"
            aria-selected={activeTab === "advance"}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === "advance"
                ? "border-violet-700 bg-violet-700 text-white shadow-xs"
                : "border-violet-200 bg-violet-50/70 text-violet-900 hover:bg-violet-100"
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>عقود (سداد مقدم)</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                activeTab === "advance"
                  ? "bg-white/20 text-white"
                  : "bg-violet-200/80 text-violet-900"
              }`}
            >
              {(advanceCount || 0).toLocaleString("en-US")}
            </span>
          </Link>

          <Link
            href={buildTabHref("after_supply")}
            role="tab"
            aria-selected={activeTab === "after_supply"}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === "after_supply"
                ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>سداد بعد التوريد</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                activeTab === "after_supply"
                  ? "bg-white/20 text-white"
                  : "bg-slate-200/70 text-slate-700"
              }`}
            >
              {(afterSupplyCount || 0).toLocaleString("en-US")}
            </span>
          </Link>
        </div>

        <div className="hidden items-center gap-3 px-2 text-[11px] text-slate-500 lg:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-violet-400 bg-violet-200" />
            <span>صفوف العقود مميزة باللون البنفسجي (سداد مقدم)</span>
          </span>
        </div>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="card space-y-3 p-4"
      >
        {params.payment_type && (
          <input type="hidden" name="payment_type" value={params.payment_type} />
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              name="search"
              type="text"
              defaultValue={params.search || ""}
              placeholder="بحث برقم الطلب أو رقم/وصف العقد..."
              className="input-field pr-9"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              name="technical_body_id"
              defaultValue={params.technical_body_id || ""}
              className="input-field"
              aria-label="الجهة الفنية"
            >
              <option value="">كل الجهات الفنية / القطاعات</option>
              {(technicalBodies || []).map((tb) => (
                <option key={tb.id} value={tb.id}>
                  {tb.name_ar}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              name="category_id"
              defaultValue={params.category_id || ""}
              className="input-field"
              aria-label="الفئة"
            >
              <option value="">كل الفئات الرئيسية والفرعية</option>
              {(categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_ar}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              name="status"
              defaultValue={params.status || ""}
              className="input-field"
              aria-label="حالة التغطية"
            >
              <option value="">كل الحالات</option>
              <option value="open">مفتوح (لم يكتمل)</option>
              <option value="complete">مكتمل (100%)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <span className="shrink-0 font-medium">من:</span>
              <input
                name="from_date"
                type="date"
                dir="ltr"
                defaultValue={params.from_date || ""}
                className="input-field h-9 w-36 text-left text-xs"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <span className="shrink-0 font-medium">إلى:</span>
              <input
                name="to_date"
                type="date"
                dir="ltr"
                defaultValue={params.to_date || ""}
                className="input-field h-9 w-36 text-left text-xs"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <Link href="/sor" className="btn-secondary h-9 px-3 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>مسح الفلاتر</span>
              </Link>
            )}
            <button type="submit" className="btn-primary h-9 px-5 text-xs">
              تطبيق البحث
            </button>
          </div>
        </div>
      </form>

      {/* Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>رقم الطلب والعقد</th>
              <th>الجهة الفنية / القطاع</th>
              <th>الفئة الرئيسية / الفرعية</th>
              <th>طبيعة السداد</th>
              <th>الإجمالي</th>
              <th>المسدَّد</th>
              <th>المتبقي</th>
              <th>نسبة السداد</th>
              <th>التاريخ / المسجِّل</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <div className="mx-auto max-w-sm space-y-2">
                    <div className="text-sm font-bold text-slate-700">
                      لا توجد طلبات إمداد مطابقة لمعايير البحث
                    </div>
                    <p className="text-xs text-slate-500">
                      جرّب تعديل كلمات البحث أو مسح الفلاتر لعرض جميع السجلات.
                    </p>
                    {hasActiveFilters && (
                      <div className="pt-2">
                        <Link href="/sor" className="btn-secondary btn-sm">
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>عرض جميع الطلبات</span>
                        </Link>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              (rows || []).map((row) => {
                const pct = Math.min(100, Number(row.coverage_pct) || 0);
                const totalNum = Number(row.total_amount) || 0;
                const coveredNum = Number(row.covered_amount) || 0;
                const totalWithUpa = Number((totalNum * 1.07).toFixed(2));
                const isOverUpa = coveredNum > totalWithUpa;
                const isOverBase = !isOverUpa && coveredNum > totalNum;
                const editInfo = editMap.get(row.id);
                const isEdited = Boolean(editInfo?.updated_by || editInfo?.edit_reason);
                const isContract = row.payment_type === "advance";
                const rowCls = isOverUpa
                  ? "bg-rose-50/75 hover:bg-rose-100/70"
                  : isContract
                    ? "bg-violet-50/75 hover:bg-violet-100/75"
                    : isEdited
                      ? "bg-amber-50/70 hover:bg-amber-100/60"
                      : "hover:bg-slate-50/80";

                return (
                  <tr key={row.id} className={rowCls}>
                    <td className="min-w-[175px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/sor/${row.id}`}
                          className={`text-sm font-bold tabular-nums hover:underline ${
                            isContract ? "text-violet-950" : "text-[#0f4c81]"
                          }`}
                        >
                          {row.sor_number}
                        </Link>
                        {isOverUpa ? (
                          <span
                            title={`تجاوز إجمالي الطلب + 7% (${formatMoney(totalWithUpa)})`}
                            className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900"
                          >
                            تجاوز +7%
                          </span>
                        ) : isOverBase ? (
                          <span
                            title="ضمن هامش 7% رسوم هيئة الشراء"
                            className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                          >
                            هامش 7%
                          </span>
                        ) : null}
                        {isEdited && (
                          <span
                            title={editInfo?.edit_reason || "تم تعديل السجل"}
                            className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900"
                          >
                            معدّل
                          </span>
                        )}
                      </div>
                      {isContract && row.contract_description && (
                        <div
                          className="mt-1 max-w-[240px] truncate text-[11px] font-medium text-violet-800"
                          title={row.contract_description}
                        >
                          {row.contract_description}
                        </div>
                      )}
                    </td>

                    <td className="min-w-[150px]">
                      <div className="font-medium text-slate-800">
                        {bodyMap.get(row.technical_body_id) || "—"}
                      </div>
                    </td>

                    <td className="min-w-[155px]">
                      {(() => {
                        const pair = resolveCategoryPair(row.category_id);
                        return (
                          <div className="space-y-0.5">
                            <span className="inline-block rounded-md border border-slate-200/80 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                              {pair.main}
                            </span>
                            {pair.sub && (
                              <div className="text-[11px] font-medium text-teal-800">
                                ↳ {pair.sub}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="whitespace-nowrap">
                      {isContract ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-violet-300 bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-900">
                          <FileCheck2 className="h-3 w-3" />
                          <span>عقد • سداد مقدم</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          <Clock className="h-3 w-3" />
                          <span>سداد بعد التوريد</span>
                        </span>
                      )}
                    </td>

                    <td
                      className={`whitespace-nowrap font-bold tabular-nums ${
                        totalNum === 0 ? "text-slate-400" : "text-slate-900"
                      }`}
                    >
                      <div>{formatMoney(row.total_amount)}</div>
                      {totalNum > 0 && (
                        <div className="text-[10px] font-medium text-teal-700">
                          شامل 7%: {formatMoney(totalWithUpa)}
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap tabular-nums text-emerald-700">
                      {formatMoney(row.covered_amount)}
                    </td>

                    <td className="whitespace-nowrap tabular-nums text-slate-700">
                      {formatMoney(row.remaining_amount)}
                    </td>

                    <td className="min-w-[130px]">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className={`h-full transition-all ${
                              pct >= 100
                                ? "bg-emerald-600"
                                : isContract
                                  ? "bg-violet-600"
                                  : "bg-[#0f4c81]"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-11 text-left text-[11px] font-semibold tabular-nums text-slate-700">
                          {formatPercent(row.coverage_pct)}
                        </span>
                      </div>
                    </td>

                    <td className="min-w-[130px]">
                      <div className="text-[11px] font-medium text-slate-700">
                        {profileMap.get(row.registered_by) || "—"}
                      </div>
                      <div className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                        {row.request_date ? formatDate(row.request_date) : "بدون تاريخ"}
                      </div>
                      {isEdited && (
                        <div className="mt-0.5 text-[10px] font-semibold text-amber-800">
                          عدّله: {editInfo?.updated_by ? profileMap.get(editInfo.updated_by) || "—" : "—"}
                        </div>
                      )}
                    </td>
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
        basePath="/sor"
        searchParams={params}
      />
    </div>
  );
}
