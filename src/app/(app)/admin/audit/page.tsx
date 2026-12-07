import Link from "next/link";
import { Download, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { ROLE_LABELS, type UserRole } from "@/lib/roles";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import Pagination from "@/components/Pagination";
import PrintButton from "@/components/PrintButton";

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

const ACTION_META: Record<string, { label: string; cls: string }> = {
  INSERT: { label: "إضافة جديدة", cls: "bg-emerald-100 text-emerald-800" },
  UPDATE: { label: "تعديل بيانات", cls: "bg-amber-100 text-amber-800" },
  DELETE: { label: "حذف سجل", cls: "bg-rose-100 text-rose-800" },
  LOGIN: { label: "تسجيل دخول", cls: "bg-sky-100 text-sky-800" },
  PASSWORD_CHANGED: {
    label: "تغيير كلمة المرور",
    cls: "bg-purple-100 text-purple-800",
  },
  LETTER_PRINTED: { label: "طباعة خطاب", cls: "bg-teal-100 text-teal-800" },
  EXPORT: { label: "تصدير ملف", cls: "bg-indigo-100 text-indigo-800" },
  MANUAL_PAYMENT_CREATED: {
    label: "تجميعة مدفوعة يدوية",
    cls: "bg-amber-100 text-amber-900",
  },
  SOR_RETURNED_FOR_CORRECTION: {
    label: "إرجاع طلب للتصحيح",
    cls: "bg-orange-100 text-orange-800",
  },
  PDN_RETURNED_FOR_CORRECTION: {
    label: "إرجاع إذن للتصحيح",
    cls: "bg-orange-100 text-orange-800",
  },
};

const TABLE_LABELS: Record<string, string> = {
  supply_order_requests: "طلبات أوامر الإمداد",
  priced_delivery_notes: "أذون التسليم المسعّرة",
  payments: "المدفوعات والخطابات",
  companies: "الشركات والموردون",
  storage_locations: "أماكن التخزين",
  technical_bodies: "الجهات الفنية",
  categories: "الفئات",
  payment_stages: "مراحل الصرف",
  fiscal_years: "السنوات المالية",
  profiles: "المستخدمون",
};

const FIELD_LABELS: Record<string, string> = {
  full_name: "الاسم الكامل",
  email: "البريد الإلكتروني",
  phone: "رقم الهاتف",
  national_id: "الرقم القومي",
  role: "الدور الوظيفي",
  is_active: "الحالة",
  custom_permissions: "صلاحيات مخصصة",
  technical_body_id: "الجهة الفنية",
  category_id: "الفئة",
  sor_number: "رقم طلب الإمداد",
  pdn_number: "رقم إذن التسليم",
  pdn_date: "تاريخ الإذن",
  request_date: "تاريخ الطلب",
  supply_order_date: "تاريخ أمر التوريد",
  supplier_name: "الشركة / المورد",
  storage_location_name: "مكان التخزين",
  storage_location: "نوع التخزين",
  total_amount: "إجمالي الطلب",
  amount: "القيمة",
  requested_amount: "المبلغ المطلوب",
  selected_amount: "المبلغ المحدد",
  funding_source: "مصدر التمويل",
  status: "الحالة",
  letter_no: "رقم الخطاب",
  approved_by_name: "المعتمد",
  notes: "ملاحظات",
  edit_reason: "سبب التعديل",
  return_reason: "سبب الإرجاع",
  cancel_reason: "سبب الإلغاء",
  selection_reason: "سبب التجميعة اليدوية",
  selection_mode: "طريقة الاختيار",
  reason: "السبب",
  changed_by: "تم التغيير بواسطة",
  self_service: "تغيير ذاتي",
  pdn_count: "عدد الأذون",
  name_ar: "الاسم",
  tax_number: "السجل الضريبي",
  location_type: "النوع",
  payment_number: "رقم المدفوعة",
  is_returned: "مُرجع للتصحيح",
};

const IGNORED_KEYS = new Set([
  "id",
  "created_at",
  "updated_at",
  "encrypted_password",
  "company_id",
  "storage_location_id",
  "sor_id",
  "payment_id",
  "registered_by",
  "created_by",
  "updated_by",
  "returned_by",
  "returned_at",
  "forwarded_by",
  "forwarded_at",
  "letter_issued_by",
  "letter_issued_at",
  "cancelled_by",
  "cancelled_at",
]);

export default async function AuditLogPage({ searchParams }: AuditPageProps) {
  await requirePagePermission("VIEW_AUDIT_LOG");
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();

  const [{ data: profiles }, { data: bodies }, { data: categories }] =
    await Promise.all([
      supabase.from("profiles").select("id, full_name").order("full_name"),
      supabase.from("technical_bodies").select("id, name_ar"),
      supabase.from("categories").select("id, name_ar"),
    ]);

  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const bodyMap = new Map((bodies || []).map((b) => [b.id, b.name_ar]));
  const catMap = new Map((categories || []).map((c) => [c.id, c.name_ar]));

  function formatFieldValue(key: string, val: any): string {
    if (val === null || val === undefined || val === "") return "—";
    if (typeof val === "boolean") {
      if (key === "is_active") return val ? "نشط" : "معطّل";
      return val ? "نعم" : "لا";
    }
    if (key === "role") return ROLE_LABELS[val as UserRole] || String(val);
    if (key === "funding_source")
      return val === "treasury" ? "الخزانة" : val === "self_funding" ? "التمويل الذاتي" : String(val);
    if (key === "storage_location" || key === "location_type")
      return val === "main" ? "رئيسي" : val === "branch" ? "فرعي" : String(val);
    if (key === "selection_mode")
      return val === "manual" ? "تجميعة يدوية" : "اختيار آلي";
    if (key === "status") {
      const m: Record<string, string> = {
        unpaid: "غير مدفوع",
        in_payment: "قيد السداد",
        paid: "تم مخاطبة المالية للدفع",
        draft: "مسودة",
        forwarded: "مرحّلة للشئون المالية",
        letter_issued: "صدر الخطاب",
        cancelled: "ملغاة",
      };
      return m[String(val)] || String(val);
    }
    if (key === "technical_body_id") return bodyMap.get(String(val)) || String(val);
    if (key === "category_id") return catMap.get(String(val)) || String(val);
    if (key === "changed_by") return profileMap.get(String(val)) || String(val);
    if (
      key === "amount" ||
      key === "total_amount" ||
      key === "requested_amount" ||
      key === "selected_amount"
    ) {
      return formatMoney(val);
    }
    if (key.endsWith("_date")) return formatDate(String(val));
    if (Array.isArray(val)) return val.length ? val.join("، ") : "لا يوجد";
    return String(val);
  }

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

  const hasFilters = Boolean(
    params.actor_id ||
      params.table_name ||
      params.action ||
      params.from_date ||
      params.to_date
  );

  const exportParams = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v && k !== "page") exportParams.set(k, v);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="stat-icon bg-teal-50 text-teal-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">سجل الحركات الرقابي</h1>
            <p className="text-sm text-slate-500">
              سجل رقابي غير قابل للتعديل أو الحذف يعرض ملخص التغييرات باللغة العربية
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <PrintButton />
          <a
            href={`/api/export/audit?${exportParams.toString()}`}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>تصدير Excel</span>
          </a>
        </div>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="no-print card p-4 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5"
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
          <option value="">كل السجلات والجداول</option>
          {Object.entries(TABLE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <select
          name="action"
          defaultValue={params.action || ""}
          className="input-field"
        >
          <option value="">كل العمليات</option>
          {Object.entries(ACTION_META).map(([k, meta]) => (
            <option key={k} value={k}>
              {meta.label}
            </option>
          ))}
        </select>

        <input
          name="from_date"
          type="date"
          dir="ltr"
          defaultValue={params.from_date || ""}
          className="input-field text-left"
          title="من تاريخ"
        />

        <input
          name="to_date"
          type="date"
          dir="ltr"
          defaultValue={params.to_date || ""}
          className="input-field text-left"
          title="إلى تاريخ"
        />

        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-3 lg:col-span-5">
          {hasFilters && (
            <Link href="/admin/audit" className="btn-secondary">
              إلغاء الفلتر
            </Link>
          )}
          <button type="submit" className="btn-primary px-6">
            تصفية
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>الوقت</th>
              <th>المستخدم</th>
              <th>العملية</th>
              <th>القسم / الجدول</th>
              <th>ملخص التغيير والتفاصيل</th>
            </tr>
          </thead>
          <tbody>
            {(logs || []).length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center text-slate-500">
                  لا توجد سجلات مطابقة
                </td>
              </tr>
            ) : (
              (logs || []).map((log) => {
                const actionMeta = ACTION_META[log.action] || {
                  label: log.action,
                  cls: "bg-slate-100 text-slate-800",
                };
                const oldObj = (log.old_data as Record<string, any> | null) || null;
                const newObj = (log.new_data as Record<string, any> | null) || null;

                // Build smart readable diff for UPDATE, or key highlights for INSERT/DELETE/Event
                const changedEntries: { key: string; oldVal?: string; newVal?: string }[] = [];

                if (log.action === "UPDATE" && oldObj && newObj) {
                  const keys = Array.from(
                    new Set([...Object.keys(oldObj), ...Object.keys(newObj)])
                  );
                  for (const k of keys) {
                    if (IGNORED_KEYS.has(k)) continue;
                    if (JSON.stringify(oldObj[k]) !== JSON.stringify(newObj[k])) {
                      changedEntries.push({
                        key: k,
                        oldVal: formatFieldValue(k, oldObj[k]),
                        newVal: formatFieldValue(k, newObj[k]),
                      });
                    }
                  }
                } else {
                  const targetObj = newObj || oldObj;
                  if (targetObj) {
                    for (const [k, v] of Object.entries(targetObj)) {
                      if (IGNORED_KEYS.has(k) || v === null || v === "") continue;
                      if (log.action === "DELETE") {
                        changedEntries.push({
                          key: k,
                          oldVal: formatFieldValue(k, v),
                        });
                      } else {
                        changedEntries.push({
                          key: k,
                          newVal: formatFieldValue(k, v),
                        });
                      }
                    }
                  }
                }

                return (
                  <tr key={log.id} className="align-top">
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      {formatDateTime(log.at)}
                    </td>
                    <td className="font-semibold text-slate-900 whitespace-nowrap">
                      {log.actor_id ? profileMap.get(log.actor_id) || "—" : "النظام"}
                    </td>
                    <td className="whitespace-nowrap">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${actionMeta.cls}`}
                      >
                        {actionMeta.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-xs font-medium text-slate-700">
                      {log.table_name
                        ? TABLE_LABELS[log.table_name] || log.table_name
                        : "حدث نظام"}
                    </td>
                    <td className="min-w-[280px] space-y-1.5">
                      {changedEntries.length === 0 ? (
                        <span className="text-xs text-slate-400">
                          لا توجد تغييرات جوهرية
                        </span>
                      ) : (
                        <div className="space-y-1">
                          {changedEntries.slice(0, 6).map((entry) => (
                            <div
                              key={entry.key}
                              className="flex flex-wrap items-center gap-1.5 text-xs"
                            >
                              <span className="font-semibold text-slate-600">
                                {FIELD_LABELS[entry.key] || entry.key}:
                              </span>
                              {entry.oldVal !== undefined && (
                                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800 line-through">
                                  {entry.oldVal}
                                </span>
                              )}
                              {entry.oldVal !== undefined &&
                                entry.newVal !== undefined && (
                                  <span className="text-slate-400">←</span>
                                )}
                              {entry.newVal !== undefined && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800">
                                  {entry.newVal}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {(oldObj || newObj) && (
                        <details className="no-print text-[11px] text-slate-400">
                          <summary className="cursor-pointer hover:text-slate-600">
                            البيانات التقنية الكاملة
                          </summary>
                          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {oldObj && (
                              <pre
                                dir="ltr"
                                className="max-h-32 overflow-auto rounded bg-rose-50 p-2 text-left text-[10px] text-rose-900"
                              >
                                {JSON.stringify(oldObj, null, 2)}
                              </pre>
                            )}
                            {newObj && (
                              <pre
                                dir="ltr"
                                className="max-h-32 overflow-auto rounded bg-emerald-50 p-2 text-left text-[10px] text-emerald-900"
                              >
                                {JSON.stringify(newObj, null, 2)}
                              </pre>
                            )}
                          </div>
                        </details>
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
        basePath="/admin/audit"
        searchParams={params}
      />
    </div>
  );
}
