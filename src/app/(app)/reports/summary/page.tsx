import Link from "next/link";
import { Download, Warehouse, FileText, Receipt, Banknote } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { requireAuth } from "@/lib/auth-server";
import { formatDate, formatMoney, formatMoneyCompact } from "@/lib/format";
import PrintButton from "@/components/PrintButton";

interface SummaryReportProps {
  searchParams: Promise<{
    main_category_id?: string;
    sub_category_id?: string;
    storage_location_id?: string;
    payment_type?: string;
    status?: string;
    from_date?: string;
    to_date?: string;
  }>;
}

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  unpaid: { label: "غير مدفوع", cls: "bg-amber-100 text-amber-800" },
  in_payment: { label: "قيد السداد", cls: "bg-sky-100 text-sky-800" },
  paid: { label: "تم مخاطبة المالية", cls: "bg-emerald-100 text-emerald-800" },
};

export default async function SummaryReportPage({
  searchParams,
}: SummaryReportProps) {
  await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const [{ data: categories }, { data: storageLocations }, sors, pdns] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, parent_id, name_ar")
        .order("name_ar"),
      supabase
        .from("storage_locations")
        .select("id, name_ar, location_type")
        .order("name_ar"),
      fetchAllRows((from, to) =>
        supabase
          .from("supply_order_requests")
          .select("id, sor_number, payment_type, contract_description")
          .range(from, to)
      ),
      fetchAllRows((from, to) => {
        let q = supabase
          .from("priced_delivery_notes")
          .select(
            "id, pdn_number, pdn_date, supplier_name, sor_id, category_id, amount, status, storage_location_id, storage_location_name"
          )
          .order("pdn_date", { ascending: false });

        if (params.status) q = q.eq("status", params.status as any);
        if (params.from_date) q = q.gte("pdn_date", params.from_date);
        if (params.to_date) q = q.lte("pdn_date", params.to_date);
        if (params.storage_location_id === "__none__") {
          q = q.is("storage_location_id", null);
        } else if (params.storage_location_id) {
          q = q.eq("storage_location_id", params.storage_location_id);
        }

        return q.range(from, to);
      }),
    ]);

  const allCats = categories || [];
  const catById = new Map(allCats.map((c) => [c.id, c]));
  const rootCats = allCats.filter((c) => !c.parent_id || !catById.has(c.parent_id));
  const subCats = allCats.filter((c) => c.parent_id && catById.has(c.parent_id));

  const resolveCategoryPair = (catId: string) => {
    const cat = catById.get(catId);
    if (!cat) return { mainId: "", main: "—", subId: "", sub: null as string | null };
    if (cat.parent_id && catById.has(cat.parent_id)) {
      let root = catById.get(cat.parent_id)!;
      while (root.parent_id && catById.has(root.parent_id)) {
        root = catById.get(root.parent_id)!;
      }
      return { mainId: root.id, main: root.name_ar, subId: cat.id, sub: cat.name_ar };
    }
    return { mainId: cat.id, main: cat.name_ar, subId: "", sub: null as string | null };
  };

  const sorMap = new Map((sors || []).map((s) => [s.id, s]));

  const filteredPdns = (pdns || []).filter((p) => {
    const pair = resolveCategoryPair(p.category_id);
    if (params.main_category_id && pair.mainId !== params.main_category_id) {
      return false;
    }
    if (params.sub_category_id && pair.subId !== params.sub_category_id) {
      return false;
    }
    const sor = sorMap.get(p.sor_id);
    if (
      (params.payment_type === "advance" ||
        params.payment_type === "after_supply") &&
      (sor?.payment_type || "after_supply") !== params.payment_type
    ) {
      return false;
    }
    return true;
  });

  // Overall totals
  const totalAmount = filteredPdns.reduce((s, r) => s + Number(r.amount || 0), 0);
  const distinctSorIds = new Set(filteredPdns.map((r) => r.sor_id));

  // Warehouse summary rollup
  interface WarehouseSummaryRow {
    key: string;
    name: string;
    pdnCount: number;
    sorIds: Set<string>;
    totalAmount: number;
  }

  const whMap = new Map<string, WarehouseSummaryRow>();
  for (const r of filteredPdns) {
    const key = r.storage_location_id || "__none__";
    const name = r.storage_location_name || "بدون مخزن محدد";
    const cur = whMap.get(key) || {
      key,
      name,
      pdnCount: 0,
      sorIds: new Set<string>(),
      totalAmount: 0,
    };
    cur.pdnCount += 1;
    cur.sorIds.add(r.sor_id);
    cur.totalAmount += Number(r.amount || 0);
    whMap.set(key, cur);
  }

  const warehouseRows = Array.from(whMap.values()).sort(
    (a, b) => b.totalAmount - a.totalAmount
  );
  const assignedWarehouseCount = warehouseRows.filter(
    (w) => w.key !== "__none__"
  ).length;

  const exportParams = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) exportParams.set(k, v);
  });

  const hasFilters = Boolean(
    params.main_category_id ||
      params.sub_category_id ||
      params.storage_location_id ||
      params.payment_type ||
      params.status ||
      params.from_date ||
      params.to_date
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="stat-icon bg-teal-50 text-teal-700">
            <Warehouse className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              تقرير الأذون والفئات والمخازن
            </h1>
            <p className="text-sm text-slate-500">
              تحليل شامل لأذون التسليم المسعّرة حسب الفئة الرئيسية والفرعية والمخزن وتاريخ الإذن
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <PrintButton label="طباعة التقرير" />
          <a
            href={`/api/export/summary-report?${exportParams.toString()}`}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>تصدير Excel (ملخص + تفاصيل)</span>
          </a>
        </div>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="no-print card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="form-label mb-1">الفئة الرئيسية</label>
          <select
            name="main_category_id"
            defaultValue={params.main_category_id || ""}
            className="input-field"
          >
            <option value="">كل الفئات الرئيسية</option>
            {rootCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_ar}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label mb-1">الفئة الفرعية</label>
          <select
            name="sub_category_id"
            defaultValue={params.sub_category_id || ""}
            className="input-field"
          >
            <option value="">كل الفئات الفرعية</option>
            {subCats.map((c) => {
              const parentName = c.parent_id
                ? catById.get(c.parent_id)?.name_ar
                : "";
              return (
                <option key={c.id} value={c.id}>
                  {c.name_ar} {parentName ? `(${parentName})` : ""}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="form-label mb-1">المخزن</label>
          <select
            name="storage_location_id"
            defaultValue={params.storage_location_id || ""}
            className="input-field"
          >
            <option value="">كل المخازن</option>
            <option value="__none__">بدون مخزن محدد</option>
            {(storageLocations || []).map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name_ar}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label mb-1">طبيعة السداد</label>
          <select
            name="payment_type"
            defaultValue={params.payment_type || ""}
            className="input-field"
          >
            <option value="">الكل (عقود + سداد بعد التوريد)</option>
            <option value="advance">عقود (سداد مقدم)</option>
            <option value="after_supply">سداد بعد التوريد</option>
          </select>
        </div>

        <div>
          <label className="form-label mb-1">حالة الإذن</label>
          <select
            name="status"
            defaultValue={params.status || ""}
            className="input-field"
          >
            <option value="">كل الحالات</option>
            <option value="unpaid">غير مدفوع</option>
            <option value="in_payment">قيد السداد</option>
            <option value="paid">تم مخاطبة المالية</option>
          </select>
        </div>

        <div>
          <label className="form-label mb-1">تاريخ الإذن من</label>
          <input
            name="from_date"
            type="date"
            dir="ltr"
            defaultValue={params.from_date || ""}
            className="input-field text-left"
          />
        </div>

        <div>
          <label className="form-label mb-1">تاريخ الإذن إلى</label>
          <input
            name="to_date"
            type="date"
            dir="ltr"
            defaultValue={params.to_date || ""}
            className="input-field text-left"
          />
        </div>

        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary flex-1">
            عرض التقرير
          </button>
          {hasFilters && (
            <Link href="/reports/summary" className="btn-secondary">
              إلغاء
            </Link>
          )}
        </div>
      </form>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="detail-label">إجمالي القيمة المالية</span>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-lg font-extrabold tabular-nums text-emerald-700">
            {formatMoney(totalAmount)}
          </div>
          <div className="mt-0.5 text-xs font-bold tabular-nums text-teal-700">
            ≈ {formatMoneyCompact(totalAmount)}
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="detail-label">عدد أذون التسليم المسعّرة</span>
            <Receipt className="h-4 w-4 text-[#0f4c81]" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#0f4c81]">
            {filteredPdns.length}
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="detail-label">عدد طلبات الإمداد المرتبطة</span>
            <FileText className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
            {distinctSorIds.size}
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="detail-label">عدد المخازن المسجّل عليها</span>
            <Warehouse className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
            {assignedWarehouseCount}
          </div>
        </div>
      </div>

      {/* Section 1: Warehouses Breakdown Table */}
      <div className="card overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            إجمالي المخازن الحالية (القيمة المالية، عدد الأذون، وعدد طلبات الإمداد)
          </h2>
          <span className="text-xs font-semibold tabular-nums text-slate-500">
            {warehouseRows.length} بند
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="table-custom text-xs">
            <thead>
              <tr>
                <th>#</th>
                <th>اسم المخزن</th>
                <th>عدد الأذون</th>
                <th>عدد طلبات الإمداد</th>
                <th>إجمالي القيمة المالية</th>
                <th>النسبة من الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {warehouseRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    لا توجد بيانات مطابقة
                  </td>
                </tr>
              ) : (
                warehouseRows.map((w, i) => {
                  const pct =
                    totalAmount > 0
                      ? ((w.totalAmount / totalAmount) * 100).toFixed(1)
                      : "0.0";
                  return (
                    <tr key={w.key}>
                      <td className="font-mono text-slate-500">{i + 1}</td>
                      <td>
                        <Link
                          href={`/reports/summary?storage_location_id=${encodeURIComponent(w.key)}`}
                          className={`font-bold hover:underline ${
                            w.key === "__none__"
                              ? "text-amber-800"
                              : "text-[#0f4c81]"
                          }`}
                        >
                          {w.name}
                        </Link>
                      </td>
                      <td className="font-bold tabular-nums text-slate-900">
                        {w.pdnCount}
                      </td>
                      <td className="font-semibold tabular-nums text-slate-800">
                        {w.sorIds.size}
                      </td>
                      <td className="tabular-nums">
                        <div className="font-bold text-slate-900">
                          {formatMoneyCompact(w.totalAmount)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {formatMoney(w.totalAmount)}
                        </div>
                      </td>
                      <td className="font-semibold tabular-nums text-teal-800">
                        {pct}%
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Filtered PDNs Detail Table */}
      <div className="card overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            تفاصيل أذون التسليم المطابقة للفلتر
          </h2>
          <span className="text-xs font-semibold tabular-nums text-slate-500">
            عرض {Math.min(filteredPdns.length, 150)} من أصل {filteredPdns.length} إذن (استخدم تصدير Excel لكافة الصفوف)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="table-custom text-xs">
            <thead>
              <tr>
                <th>رقم الإذن</th>
                <th>تاريخ الإذن</th>
                <th>رقم الطلب</th>
                <th>الفئة الرئيسية</th>
                <th>الفئة الفرعية</th>
                <th>المخزن</th>
                <th>الشركة</th>
                <th>القيمة</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {filteredPdns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    لا توجد أذون مطابقة
                  </td>
                </tr>
              ) : (
                filteredPdns.slice(0, 150).map((r) => {
                  const sor = sorMap.get(r.sor_id);
                  const pair = resolveCategoryPair(r.category_id);
                  const badge = STATUS_BADGES[r.status] || {
                    label: r.status,
                    cls: "bg-slate-100 text-slate-700",
                  };
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link
                          href={`/pdn/${r.id}`}
                          className="font-bold text-[#0f4c81] hover:underline"
                        >
                          {r.pdn_number}
                        </Link>
                      </td>
                      <td>{formatDate(r.pdn_date)}</td>
                      <td>
                        {sor ? (
                          <Link
                            href={`/sor/${sor.id}`}
                            className="font-semibold text-slate-800 hover:underline"
                          >
                            {sor.sor_number}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="font-semibold text-slate-800">{pair.main}</td>
                      <td className="text-teal-800">{pair.sub || "—"}</td>
                      <td className="max-w-[180px] truncate" title={r.storage_location_name || ""}>
                        {r.storage_location_name || "—"}
                      </td>
                      <td>{r.supplier_name}</td>
                      <td className="font-bold tabular-nums text-slate-900">
                        {formatMoney(r.amount)}
                      </td>
                      <td>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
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
      </div>
    </div>
  );
}
