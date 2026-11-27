import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { formatDateTime } from "@/lib/format";
import Pagination from "@/components/Pagination";

interface AuditPageProps {
  searchParams: Promise<{
    page?: string;
    actor_id?: string;
    table_name?: string;
    action?: string;
    from_date?: string;
    to_date?: string;
  }>;
}

const PAGE_SIZE = 25;

export default async function AuditLogPage({ searchParams }: AuditPageProps) {
  await requirePagePermission("VIEW_AUDIT_LOG");
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name")
    .order("full_name");

  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));

  let query = supabase
    .from("audit_log")
    .select("*", { count: "exact" })
    .order("at", { ascending: false });

  if (params.actor_id) query = query.eq("actor_id", params.actor_id);
  if (params.table_name) query = query.eq("table_name", params.table_name);
  if (params.action) query = query.eq("action", params.action);
  if (params.from_date) query = query.gte("at", `${params.from_date}T00:00:00Z`);
  if (params.to_date) query = query.lte("at", `${params.to_date}T23:59:59Z`);

  const { data: logs, count } = await query.range(from, to);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">سجل المراجعة (Audit Log)</h1>
        <p className="text-sm text-slate-500">
          سجل غير قابل للتعديل أو الحذف لجميع العمليات والأحداث في النظام
        </p>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3 lg:grid-cols-6"
      >
        <select
          name="actor_id"
          defaultValue={params.actor_id || ""}
          className="input-field"
        >
          <option value="">كل المستخدمين</option>
          {(profiles || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>

        <select
          name="table_name"
          defaultValue={params.table_name || ""}
          className="input-field"
        >
          <option value="">كل الجداول</option>
          <option value="supply_order_requests">طلبات أوامر الإمداد</option>
          <option value="priced_delivery_notes">أذون التسليم</option>
          <option value="payments">المدفوعات</option>
          <option value="technical_bodies">الجهات الفنية</option>
          <option value="categories">الفئات</option>
          <option value="payment_stages">مراحل الصرف</option>
          <option value="profiles">المستخدمون</option>
        </select>

        <select
          name="action"
          defaultValue={params.action || ""}
          className="input-field"
        >
          <option value="">كل العمليات</option>
          <option value="INSERT">INSERT</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="LOGIN">LOGIN</option>
          <option value="LETTER_PRINTED">LETTER_PRINTED</option>
          <option value="EXPORT">EXPORT</option>
        </select>

        <input
          name="from_date"
          type="date"
          dir="ltr"
          defaultValue={params.from_date || ""}
          className="input-field text-left"
        />

        <input
          name="to_date"
          type="date"
          dir="ltr"
          defaultValue={params.to_date || ""}
          className="input-field text-left"
        />

        <button type="submit" className="btn-primary">
          تصفية
        </button>
      </form>

      {/* Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>الوقت</th>
              <th>المستخدم</th>
              <th>العملية</th>
              <th>الجدول</th>
              <th>القيمة السابقة</th>
              <th>القيمة الجديدة</th>
            </tr>
          </thead>
          <tbody>
            {(logs || []).length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-slate-500">
                  لا توجد سجلات مطابقة
                </td>
              </tr>
            ) : (
              (logs || []).map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="whitespace-nowrap text-xs">
                    {formatDateTime(log.at)}
                  </td>
                  <td className="font-semibold">
                    {log.actor_id ? profileMap.get(log.actor_id) || log.actor_id : "النظام"}
                  </td>
                  <td>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold">
                      {log.action}
                    </span>
                  </td>
                  <td className="font-mono text-xs">{log.table_name || "—"}</td>
                  <td className="max-w-xs">
                    {log.old_data ? (
                      <pre
                        dir="ltr"
                        className="max-h-36 overflow-auto rounded bg-red-50 p-2 text-left text-[11px] text-red-900"
                      >
                        {JSON.stringify(log.old_data, null, 2)}
                      </pre>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="max-w-xs">
                    {log.new_data ? (
                      <pre
                        dir="ltr"
                        className="max-h-36 overflow-auto rounded bg-emerald-50 p-2 text-left text-[11px] text-emerald-900"
                      >
                        {JSON.stringify(log.new_data, null, 2)}
                      </pre>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalCount={count || 0}
        pageSize={PAGE_SIZE}
        basePath="/admin/audit"
        searchParams={params}
      />
    </div>
  );
}
