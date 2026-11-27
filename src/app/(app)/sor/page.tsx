import Link from "next/link";
import { Plus, Download } from "lucide-react";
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

  const [{ data: technicalBodies }, { data: categories }, { data: profiles }] =
    await Promise.all([
      supabase.from("technical_bodies").select("id, parent_id, name_ar").order("name_ar"),
      supabase.from("categories").select("id, parent_id, name_ar").order("name_ar"),
      supabase.from("profiles").select("id, full_name"),
    ]);

  const scope = getExpandedUserScope(
    user.assignedTechnicalBodyIds,
    user.assignedCategoryIds,
    technicalBodies || [],
    categories || []
  );

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const catMap = new Map((categories || []).map((c) => [c.id, c.name_ar]));
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));

  let query = supabase
    .from("sor_summary")
    .select("*", { count: "exact" })
    .order("request_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (scope.hasBodyScope) {
    query = query.in("technical_body_id", Array.from(scope.allowedBodyIds));
  }
  if (scope.hasCategoryScope) {
    query = query.in("category_id", Array.from(scope.allowedCategoryIds));
  }

  if (params.search) {
    query = query.ilike("sor_number", `%${params.search.trim()}%`);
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

  const { data: rows, count } = await query.range(from, to);

  const exportParams = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v && k !== "page") exportParams.set(k, v);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">طلبات أوامر الإمداد (SOR)</h1>
          <p className="text-sm text-slate-500">
            سجل طلبات أوامر الإمداد المعتمدة من الهيئة المصرية للشراء الموحد
          </p>
        </div>

        <div className="flex items-center gap-2">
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

      {/* Filters */}
      <form
        method="GET"
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3 lg:grid-cols-6"
      >
        <input
          name="search"
          type="text"
          defaultValue={params.search || ""}
          placeholder="بحث برقم الطلب..."
          className="input-field"
        />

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

        <select
          name="category_id"
          defaultValue={params.category_id || ""}
          className="input-field"
        >
          <option value="">كل الفئات</option>
          {(categories || []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name_ar}
            </option>
          ))}
        </select>

        <select
          name="status"
          defaultValue={params.status || ""}
          className="input-field"
        >
          <option value="">كل الحالات</option>
          <option value="open">مفتوح (لم يكتمل)</option>
          <option value="complete">مكتمل (100%)</option>
        </select>

        <input
          name="from_date"
          type="date"
          dir="ltr"
          defaultValue={params.from_date || ""}
          className="input-field text-left"
          title="من تاريخ"
        />

        <div className="flex gap-2">
          <input
            name="to_date"
            type="date"
            dir="ltr"
            defaultValue={params.to_date || ""}
            className="input-field text-left"
            title="إلى تاريخ"
          />
          <button type="submit" className="btn-primary shrink-0 px-3">
            بحث
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>رقم الطلب</th>
              <th>الجهة الفنية</th>
              <th>الفئة</th>
              <th>تاريخ الطلب</th>
              <th>الإجمالي</th>
              <th>المسدَّد</th>
              <th>المتبقي</th>
              <th>نسبة السداد</th>
              <th>المسجِّل</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center text-slate-500">
                  لا توجد طلبات مطابقة
                </td>
              </tr>
            ) : (
              (rows || []).map((row) => {
                const pct = Math.min(100, Number(row.coverage_pct) || 0);
                return (
                  <tr key={row.id}>
                    <td>
                      <Link
                        href={`/sor/${row.id}`}
                        className="font-bold text-[#0f4c81] hover:underline"
                      >
                        {row.sor_number}
                      </Link>
                    </td>
                    <td>{bodyMap.get(row.technical_body_id) || "—"}</td>
                    <td>{catMap.get(row.category_id) || "—"}</td>
                    <td>{formatDate(row.request_date)}</td>
                    <td className="font-semibold">{formatMoney(row.total_amount)}</td>
                    <td>{formatMoney(row.covered_amount)}</td>
                    <td>{formatMoney(row.remaining_amount)}</td>
                    <td className="min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full ${
                              pct >= 100 ? "bg-emerald-600" : "bg-[#0f4c81]"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold">
                          {formatPercent(row.coverage_pct)}
                        </span>
                      </div>
                    </td>
                    <td>{profileMap.get(row.registered_by) || "—"}</td>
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
