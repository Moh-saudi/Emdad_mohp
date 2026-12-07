import Link from "next/link";
import { Download, Building2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { requireAuth } from "@/lib/auth-server";
import { formatDate, formatMoney } from "@/lib/format";
import PrintButton from "@/components/PrintButton";

interface CompaniesReportProps {
  searchParams: Promise<{
    company?: string;
    from_date?: string;
    to_date?: string;
    payment_type?: string;
  }>;
}

export default async function CompaniesReportPage({
  searchParams,
}: CompaniesReportProps) {
  await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const [pdns, sors] = await Promise.all([
    fetchAllRows((from, to) => {
      let query = supabase
        .from("priced_delivery_notes")
        .select(
          "id, sor_id, pdn_number, supplier_name, amount, supply_order_date, pdn_date, status, storage_location"
        )
        .order("supply_order_date", { ascending: true });

      if (params.company) {
        query = query.ilike("supplier_name", `%${params.company.trim()}%`);
      }
      if (params.from_date) {
        query = query.gte("supply_order_date", params.from_date);
      }
      if (params.to_date) {
        query = query.lte("supply_order_date", params.to_date);
      }

      return query.range(from, to);
    }),
    fetchAllRows((from, to) =>
      supabase
        .from("supply_order_requests")
        .select("id, payment_type")
        .range(from, to)
    ),
  ]);

  const sorTypeMap = new Map((sors || []).map((s) => [s.id, s.payment_type]));

  interface CompanySummary {
    name: string;
    count: number;
    totalAmount: number;
    advanceAmount: number;
    afterSupplyAmount: number;
    unpaidAmount: number;
    inPaymentAmount: number;
    paidAmount: number;
    firstSupplyDate: string | null;
    lastSupplyDate: string | null;
  }

  const map = new Map<string, CompanySummary>();
  for (const r of pdns || []) {
    const pType = sorTypeMap.get(r.sor_id) || "after_supply";
    if (
      (params.payment_type === "advance" ||
        params.payment_type === "after_supply") &&
      pType !== params.payment_type
    ) {
      continue;
    }

    const name = r.supplier_name || "غير محدد";
    const cur = map.get(name) || {
      name,
      count: 0,
      totalAmount: 0,
      advanceAmount: 0,
      afterSupplyAmount: 0,
      unpaidAmount: 0,
      inPaymentAmount: 0,
      paidAmount: 0,
      firstSupplyDate: r.supply_order_date,
      lastSupplyDate: r.supply_order_date,
    };
    const amt = Number(r.amount || 0);
    cur.count += 1;
    cur.totalAmount += amt;
    if (pType === "advance") cur.advanceAmount += amt;
    else cur.afterSupplyAmount += amt;
    if (r.status === "unpaid") cur.unpaidAmount += amt;
    else if (r.status === "in_payment") cur.inPaymentAmount += amt;
    else if (r.status === "paid") cur.paidAmount += amt;
    if (r.supply_order_date) {
      if (!cur.firstSupplyDate || r.supply_order_date < cur.firstSupplyDate) {
        cur.firstSupplyDate = r.supply_order_date;
      }
      if (!cur.lastSupplyDate || r.supply_order_date > cur.lastSupplyDate) {
        cur.lastSupplyDate = r.supply_order_date;
      }
    }
    map.set(name, cur);
  }

  const rows = Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
  const grandTotal = rows.reduce((s, r) => s + r.totalAmount, 0);
  const grandAdvance = rows.reduce((s, r) => s + r.advanceAmount, 0);
  const grandAfter = rows.reduce((s, r) => s + r.afterSupplyAmount, 0);
  const grandCount = rows.reduce((s, r) => s + r.count, 0);

  const exportParams = new URLSearchParams();
  if (params.company) exportParams.set("company", params.company);
  if (params.from_date) exportParams.set("from_date", params.from_date);
  if (params.to_date) exportParams.set("to_date", params.to_date);
  if (params.payment_type) exportParams.set("payment_type", params.payment_type);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="stat-icon bg-teal-50 text-teal-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              تقرير الشركات وتواريخ التوريد وإجمالي الأذون
            </h1>
            <p className="text-sm text-slate-500">
              تجميع أذون التسليم المسعّرة حسب كل شركة مع تواريخ التوريد والموقف المالي
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <PrintButton />
          <a
            href={`/api/export/companies-report?${exportParams.toString()}`}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>تصدير Excel</span>
          </a>
        </div>
      </div>

      <form
        method="GET"
        className="no-print card p-4 grid grid-cols-1 gap-3 sm:grid-cols-5"
      >
        <input
          name="company"
          type="text"
          defaultValue={params.company || ""}
          placeholder="اسم الشركة..."
          className="input-field"
        />
        <select
          name="payment_type"
          defaultValue={params.payment_type || ""}
          className="input-field"
        >
          <option value="">كل أنواع السداد</option>
          <option value="advance">عقود (سداد مقدم)</option>
          <option value="after_supply">سداد بعد التوريد</option>
        </select>
        <input
          name="from_date"
          type="date"
          dir="ltr"
          defaultValue={params.from_date || ""}
          className="input-field text-left"
          title="تاريخ التوريد من"
        />
        <input
          name="to_date"
          type="date"
          dir="ltr"
          defaultValue={params.to_date || ""}
          className="input-field text-left"
          title="تاريخ التوريد إلى"
        />
        <div className="flex items-center gap-2">
          <button type="submit" className="btn-primary flex-1">
            عرض التقرير
          </button>
          {(params.company || params.payment_type || params.from_date || params.to_date) && (
            <Link href="/reports/companies" className="btn-secondary">
              إلغاء
            </Link>
          )}
        </div>
      </form>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="stat-card">
          <div className="detail-label">عدد الشركات</div>
          <div className="mt-1 text-lg font-bold text-slate-900">{rows.length}</div>
        </div>
        <div className="stat-card">
          <div className="detail-label">إجمالي عدد الأذون</div>
          <div className="mt-1 text-lg font-bold text-[#0f4c81]">{grandCount}</div>
        </div>
        <div className="stat-card">
          <div className="detail-label">إجمالي قيمة أذون الشركات</div>
          <div className="mt-1 text-lg font-bold text-emerald-700">
            {formatMoney(grandTotal)}
          </div>
        </div>
        <div className="stat-card border-violet-200 bg-violet-50/40">
          <div className="detail-label text-violet-800">عقود (سداد مقدم)</div>
          <div className="mt-1 text-lg font-bold text-violet-900">
            {formatMoney(grandAdvance)}
          </div>
        </div>
        <div className="stat-card">
          <div className="detail-label">سداد بعد التوريد</div>
          <div className="mt-1 text-lg font-bold text-slate-700">
            {formatMoney(grandAfter)}
          </div>
        </div>
      </div>

      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>#</th>
              <th>اسم الشركة</th>
              <th>عدد الأذون</th>
              <th>أول تاريخ توريد</th>
              <th>آخر تاريخ توريد</th>
              <th>إجمالي الأذون</th>
              <th>عقود (سداد مقدم)</th>
              <th>سداد بعد التوريد</th>
              <th>غير مدفوع</th>
              <th>قيد السداد</th>
              <th>تم مخاطبة المالية</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={11} className="text-center text-slate-500">
                  لا توجد بيانات مطابقة
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={r.name}>
                  <td className="font-mono text-xs text-slate-500">{i + 1}</td>
                  <td>
                    <Link
                      href={`/pdn?supplier=${encodeURIComponent(r.name)}`}
                      className="font-bold text-[#0f4c81] hover:underline"
                    >
                      {r.name}
                    </Link>
                  </td>
                  <td className="font-semibold">{r.count}</td>
                  <td>{formatDate(r.firstSupplyDate)}</td>
                  <td>{formatDate(r.lastSupplyDate)}</td>
                  <td className="font-bold text-slate-900">{formatMoney(r.totalAmount)}</td>
                  <td className="font-semibold text-violet-800">{formatMoney(r.advanceAmount)}</td>
                  <td className="text-slate-700">{formatMoney(r.afterSupplyAmount)}</td>
                  <td className="text-amber-700">{formatMoney(r.unpaidAmount)}</td>
                  <td className="text-blue-700">{formatMoney(r.inPaymentAmount)}</td>
                  <td className="text-emerald-700">{formatMoney(r.paidAmount)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
