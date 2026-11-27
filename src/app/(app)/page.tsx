import Link from "next/link";
import {
  BarChart3,
  FileText,
  Receipt,
  Clock,
  CreditCard,
  CheckCircle2,
  Download,
  Filter,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { formatMoney, formatPercent } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import {
  getDescendantBodyIds,
  TECHNICAL_BODY_LEVEL_LABELS,
} from "@/lib/org-levels";
import { getExpandedUserScope } from "@/lib/scoping";
import DashboardCharts from "@/components/DashboardCharts";

interface DashboardPageProps {
  searchParams: Promise<{
    fiscal_year_id?: string;
    technical_body_id?: string;
    category_id?: string;
  }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const user = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const [
    { data: fiscalYears },
    { data: technicalBodies },
    { data: categories },
    { data: stages },
  ] = await Promise.all([
    supabase.from("fiscal_years").select("*").order("start_date", { ascending: false }),
    supabase.from("technical_bodies").select("*").order("name_ar"),
    supabase.from("categories").select("*").order("name_ar"),
    supabase.from("payment_stages").select("*, fiscal_years(label)").order("stage_number"),
  ]);

  const selectedFY = params.fiscal_year_id
    ? (fiscalYears || []).find((fy) => fy.id === params.fiscal_year_id)
    : undefined;

  const scope = getExpandedUserScope(
    user.assignedTechnicalBodyIds,
    user.assignedCategoryIds,
    technicalBodies || [],
    categories || []
  );

  let sorQuery = supabase.from("sor_summary").select("*");
  if (selectedFY) {
    sorQuery = sorQuery
      .gte("request_date", selectedFY.start_date)
      .lte("request_date", selectedFY.end_date);
  }
  if (scope.hasBodyScope) {
    sorQuery = sorQuery.in("technical_body_id", Array.from(scope.allowedBodyIds));
  }
  if (scope.hasCategoryScope) {
    sorQuery = sorQuery.in("category_id", Array.from(scope.allowedCategoryIds));
  }
  if (params.technical_body_id) {
    const scopeIds = Array.from(
      getDescendantBodyIds(params.technical_body_id, technicalBodies || [])
    );
    sorQuery = sorQuery.in("technical_body_id", scopeIds);
  }
  if (params.category_id) {
    sorQuery = sorQuery.eq("category_id", params.category_id);
  }
  const { data: sors } = await sorQuery;
  const sorList = sors || [];
  const sorIds = new Set(sorList.map((s) => s.id));

  const { data: allPdns } = await supabase
    .from("priced_delivery_notes")
    .select("id, sor_id, amount, status, payment_id");

  const filteredPdns = (allPdns || []).filter((p) => {
    if (selectedFY || params.technical_body_id || params.category_id) {
      return sorIds.has(p.sor_id);
    }
    return true;
  });

  let payQuery = supabase.from("payments").select("*");
  if (selectedFY) {
    const fyStageIds = (stages || [])
      .filter((st) => st.fiscal_year_id === selectedFY.id)
      .map((st) => st.id);
    if (fyStageIds.length > 0) {
      payQuery = payQuery.in("payment_stage_id", fyStageIds);
    }
  }
  const { data: payments } = await payQuery;
  const paymentList = payments || [];

  // Calculations
  const totalSorValue = sorList.reduce((acc, s) => acc + Number(s.total_amount), 0);
  const totalPdnRecorded = sorList.reduce((acc, s) => acc + Number(s.covered_amount), 0);
  const totalRemaining = sorList.reduce((acc, s) => acc + Number(s.remaining_amount), 0);
  const unpaidPdnTotal = filteredPdns
    .filter((p) => p.status === "unpaid")
    .reduce((acc, p) => acc + Number(p.amount), 0);

  const forwardedPayments = paymentList.filter((p) => p.status === "forwarded");
  const issuedPayments = paymentList.filter((p) => p.status === "letter_issued");

  const amountDraftOrForwarded = paymentList
    .filter((p) => p.status === "draft" || p.status === "forwarded")
    .reduce((acc, p) => acc + Number(p.selected_amount), 0);

  const amountForwarded = forwardedPayments.reduce(
    (acc, p) => acc + Number(p.selected_amount),
    0
  );

  const amountPaidIssued = issuedPayments.reduce(
    (acc, p) => acc + Number(p.selected_amount),
    0
  );

  const treasuryAmount = paymentList
    .filter((p) => p.status !== "cancelled" && p.funding_source === "treasury")
    .reduce((acc, p) => acc + Number(p.selected_amount), 0);

  const selfFundingAmount = paymentList
    .filter((p) => p.status !== "cancelled" && p.funding_source === "self_funding")
    .reduce((acc, p) => acc + Number(p.selected_amount), 0);

  const completeSorCount = sorList.filter((s) => Number(s.coverage_pct) >= 100).length;
  const openSorCount = sorList.length - completeSorCount;

  // Group by technical body (rolled up across child organizational units)
  const sorById = new Map(sorList.map((s) => [s.id, s]));
  const bodyRows = (technicalBodies || []).map((tb) => {
    const scopeIds = getDescendantBodyIds(tb.id, technicalBodies || []);
    const tbSors = sorList.filter((s) => scopeIds.has(s.technical_body_id));
    const tbTotal = tbSors.reduce((a, s) => a + Number(s.total_amount), 0);
    const tbCovered = tbSors.reduce((a, s) => a + Number(s.covered_amount), 0);
    const tbRemaining = tbSors.reduce((a, s) => a + Number(s.remaining_amount), 0);
    const tbPct = tbTotal > 0 ? (tbCovered / tbTotal) * 100 : 0;
    const tbUnpaid = filteredPdns
      .filter((p) => {
        const sor = sorById.get(p.sor_id);
        return p.status === "unpaid" && sor && scopeIds.has(sor.technical_body_id);
      })
      .reduce((a, p) => a + Number(p.amount), 0);

    return {
      id: tb.id,
      level: TECHNICAL_BODY_LEVEL_LABELS[tb.body_level] || tb.body_level,
      name: tb.name_ar,
      count: tbSors.length,
      total: tbTotal,
      covered: tbCovered,
      remaining: tbRemaining,
      pct: tbPct,
      unpaid: tbUnpaid,
    };
  });

  // Group by payment stage and funding source
  const stageSourceMap = new Map<
    string,
    {
      stageName: string;
      fiscalLabel: string;
      source: string;
      count: number;
      requested: number;
      selected: number;
      draft: number;
      forwarded: number;
      issued: number;
      cancelled: number;
    }
  >();

  const stageLookup = new Map((stages || []).map((st) => [st.id, st]));
  for (const p of paymentList) {
    const st = stageLookup.get(p.payment_stage_id);
    const key = `${p.payment_stage_id}:${p.funding_source}`;
    if (!stageSourceMap.has(key)) {
      stageSourceMap.set(key, {
        stageName: st ? `المرحلة ${st.stage_number} — ${st.name_ar}` : "غير محدد",
        fiscalLabel: (st as any)?.fiscal_years?.label || "",
        source: p.funding_source === "treasury" ? "الخزانة" : "التمويل الذاتي",
        count: 0,
        requested: 0,
        selected: 0,
        draft: 0,
        forwarded: 0,
        issued: 0,
        cancelled: 0,
      });
    }
    const row = stageSourceMap.get(key)!;
    row.count += 1;
    row.requested += Number(p.requested_amount);
    row.selected += Number(p.selected_amount);
    if (p.status === "draft") row.draft += 1;
    else if (p.status === "forwarded") row.forwarded += 1;
    else if (p.status === "letter_issued") row.issued += 1;
    else if (p.status === "cancelled") row.cancelled += 1;
  }

  // Role-specific dashboard cards
  const role = user.role;
  const showSorTable = ["admin", "supervisor", "department_manager", "viewer", "finance_entry", "contracts"].includes(role);
  const showPaymentsTable = ["admin", "supervisor", "department_manager", "viewer", "contracts", "finance_letters"].includes(role);

  // Admin-only: Today's logged-in staff & daily operating rate
  let activeTodayCount = 0;
  let totalRecordsToday = 0;
  let staffActivityRows: {
    id: string;
    name: string;
    roleLabel: string;
    department: string;
    loggedInToday: boolean;
    sorToday: number;
    pdnToday: number;
    payToday: number;
    totalToday: number;
  }[] = [];

  if (role === "admin") {
    const cairoToday = new Date().toLocaleDateString("en-CA", {
      timeZone: "Africa/Cairo",
    });
    const todayIso = `${cairoToday}T00:00:00+02:00`;

    const [
      { data: allProfiles },
      { data: todayLogins },
      { data: todaySors },
      { data: todayPdns },
      { data: todayPays },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, role, technical_body_id, is_active")
        .eq("is_active", true)
        .order("full_name"),
      supabase
        .from("audit_log")
        .select("actor_id")
        .eq("action", "LOGIN")
        .gte("at", todayIso),
      supabase
        .from("supply_order_requests")
        .select("registered_by")
        .gte("created_at", todayIso),
      supabase
        .from("priced_delivery_notes")
        .select("created_by")
        .gte("created_at", todayIso),
      supabase
        .from("payments")
        .select("created_by")
        .gte("created_at", todayIso),
    ]);

    const loginSet = new Set(
      (todayLogins || []).map((l) => l.actor_id).filter(Boolean) as string[]
    );
    activeTodayCount = loginSet.size;

    const sorCountByUser = new Map<string, number>();
    for (const s of todaySors || []) {
      sorCountByUser.set(
        s.registered_by,
        (sorCountByUser.get(s.registered_by) || 0) + 1
      );
    }
    const pdnCountByUser = new Map<string, number>();
    for (const p of todayPdns || []) {
      pdnCountByUser.set(
        p.created_by,
        (pdnCountByUser.get(p.created_by) || 0) + 1
      );
    }
    const payCountByUser = new Map<string, number>();
    for (const py of todayPays || []) {
      payCountByUser.set(
        py.created_by,
        (payCountByUser.get(py.created_by) || 0) + 1
      );
    }

    const bodyNameMap = new Map(
      (technicalBodies || []).map((b) => [b.id, b.name_ar])
    );

    staffActivityRows = (allProfiles || []).map((u) => {
      const sorToday = sorCountByUser.get(u.id) || 0;
      const pdnToday = pdnCountByUser.get(u.id) || 0;
      const payToday = payCountByUser.get(u.id) || 0;
      const totalToday = sorToday + pdnToday + payToday;
      return {
        id: u.id,
        name: u.full_name,
        roleLabel: ROLE_LABELS[u.role],
        department: u.technical_body_id
          ? bodyNameMap.get(u.technical_body_id) || "—"
          : "عام",
        loggedInToday: loginSet.has(u.id),
        sorToday,
        pdnToday,
        payToday,
        totalToday,
      };
    });

    totalRecordsToday =
      (todaySors || []).length +
      (todayPdns || []).length +
      (todayPays || []).length;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <div className="stat-icon bg-teal-600 text-white shadow-xs">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              لوحة القيادة والمتابعة — {ROLE_LABELS[role]}
            </h1>
            <p className="text-xs text-slate-500">
              المرصد التحليلي لطلبات أوامر الإمداد وأذون التسليم والمدفوعات
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <span className="text-slate-500">طلبات مكتملة: </span>
            <span className="font-bold text-emerald-700">{completeSorCount}</span>
            <span className="mx-2 text-slate-300">|</span>
            <span className="text-slate-500">مفتوحة: </span>
            <span className="font-bold text-amber-700">{openSorCount}</span>
          </div>

          <a href="/api/export/sor" className="btn-primary btn-sm">
            <Download className="h-3.5 w-3.5" />
            <span>تصدير إكسل</span>
          </a>
        </div>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="no-print card space-y-3 p-4"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
          <Filter className="h-3.5 w-3.5 text-teal-600" />
          <span>فلاتر التحليل الإحصائي الموحد</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="form-label mb-1">السنة المالية (تاريخ الطلب)</label>
            <select
              name="fiscal_year_id"
              defaultValue={params.fiscal_year_id || ""}
              className="input-field"
            >
              <option value="">كل السنوات</option>
              {(fiscalYears || []).map((fy) => (
                <option key={fy.id} value={fy.id}>
                  {fy.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label mb-1">الجهة الفنية</label>
            <select
              name="technical_body_id"
              defaultValue={params.technical_body_id || ""}
              className="input-field"
            >
              <option value="">كل الجهات</option>
              {(technicalBodies || []).map((tb) => (
                <option key={tb.id} value={tb.id}>
                  {tb.name_ar}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label mb-1">الفئة</label>
            <select
              name="category_id"
              defaultValue={params.category_id || ""}
              className="input-field"
            >
              <option value="">كل الفئات</option>
              {(categories || []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name_ar}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button type="submit" className="btn-primary flex-1">
              تطبيق الفلتر
            </button>
            <Link href="/" className="btn-secondary">
              إعادة ضبط
            </Link>
          </div>
        </div>
      </form>

      {/* Role-Specific Stat Cards */}
      {(role === "admin" || role === "supervisor" || role === "department_manager" || role === "viewer") && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="إجمالي قيمة طلبات الإمداد"
            value={formatMoney(totalSorValue)}
            subtitle={`${sorList.length} طلب مسجل`}
            icon={<FileText className="h-5 w-5" />}
            iconClass="bg-slate-100 text-slate-700"
          />
          <StatCard
            title="إجمالي الأذون المسجّلة"
            value={formatMoney(totalPdnRecorded)}
            subtitle={`${filteredPdns.length} إذن تسليم`}
            icon={<Receipt className="h-5 w-5" />}
            iconClass="bg-sky-50 text-sky-700"
          />
          <StatCard
            title="المتبقي للتغطية على الطلبات"
            value={formatMoney(totalRemaining)}
            subtitle="رصيد غير مغطى بأذون"
            icon={<Clock className="h-5 w-5" />}
            iconClass="bg-amber-50 text-amber-700"
          />
          <StatCard
            title="أذون غير مدفوعة (متاحة للصرف)"
            value={formatMoney(unpaidPdnTotal)}
            subtitle="جاهزة للاختيار الآلي"
            icon={<Receipt className="h-5 w-5" />}
            iconClass="bg-rose-50 text-rose-700"
          />
          <StatCard
            title="مبالغ قيد المسودة أو الترحيل"
            value={formatMoney(amountDraftOrForwarded)}
            subtitle="بانتظار إصدار الخطاب"
            icon={<CreditCard className="h-5 w-5" />}
            iconClass="bg-indigo-50 text-indigo-700"
          />
          <StatCard
            title="إجمالي المدفوع (خطابات صادرة)"
            value={formatMoney(amountPaidIssued)}
            subtitle={`${issuedPayments.length} خطاب صادر`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconClass="bg-emerald-50 text-emerald-700"
          />
        </div>
      )}

      {role === "finance_entry" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="إجمالي قيمة طلبات الإمداد"
            value={formatMoney(totalSorValue)}
            subtitle={`${sorList.length} طلب مسجل`}
            icon={<FileText className="h-5 w-5" />}
            iconClass="bg-teal-50 text-teal-700"
          />
          <StatCard
            title="المغطى بأذون التسليم"
            value={formatMoney(totalPdnRecorded)}
            subtitle="قيمة الأذون المسجلة"
            icon={<Receipt className="h-5 w-5" />}
            iconClass="bg-sky-50 text-sky-700"
          />
          <StatCard
            title="المتبقي للتغطية"
            value={formatMoney(totalRemaining)}
            subtitle={`${openSorCount} طلب مفتوح`}
            icon={<Clock className="h-5 w-5" />}
            iconClass="bg-amber-50 text-amber-700"
          />
          <StatCard
            title="الطلبات المكتملة 100%"
            value={String(completeSorCount)}
            subtitle="مغطاة بالكامل"
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconClass="bg-emerald-50 text-emerald-700"
          />
        </div>
      )}

      {role === "contracts" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="أذون غير مدفوعة (متاحة للصرف)"
            value={formatMoney(unpaidPdnTotal)}
            subtitle="جاهزة لإنشاء مدفوعة"
            icon={<Receipt className="h-5 w-5" />}
            iconClass="bg-rose-50 text-rose-700"
          />
          <StatCard
            title="إجمالي الأذون المسجّلة"
            value={formatMoney(totalPdnRecorded)}
            subtitle={`${filteredPdns.length} إذن تسليم`}
            icon={<FileText className="h-5 w-5" />}
            iconClass="bg-sky-50 text-sky-700"
          />
          <StatCard
            title="مدفوعات قيد المسودة أو الترحيل"
            value={formatMoney(amountDraftOrForwarded)}
            subtitle="تنتظر إجراء المالية"
            icon={<CreditCard className="h-5 w-5" />}
            iconClass="bg-amber-50 text-amber-700"
          />
          <StatCard
            title="المتبقي على طلبات الإمداد"
            value={formatMoney(totalRemaining)}
            subtitle={`${openSorCount} طلب متاح للإضافة`}
            icon={<Clock className="h-5 w-5" />}
            iconClass="bg-teal-50 text-teal-700"
          />
        </div>
      )}

      {role === "finance_letters" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="مدفوعات مرحّلة بانتظار الخطاب"
            value={String(forwardedPayments.length)}
            subtitle="جاهزة لإصدار الخطاب الرسمي"
            icon={<Clock className="h-5 w-5" />}
            iconClass="bg-amber-50 text-amber-700"
          />
          <StatCard
            title="قيمة المدفوعات المرحّلة"
            value={formatMoney(amountForwarded)}
            subtitle="بانتظار الاعتماد والطباعة"
            icon={<CreditCard className="h-5 w-5" />}
            iconClass="bg-sky-50 text-sky-700"
          />
          <StatCard
            title="الخطابات الصادرة"
            value={String(issuedPayments.length)}
            subtitle="خطابات معتمدة"
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconClass="bg-emerald-50 text-emerald-700"
          />
          <StatCard
            title="إجمالي المبالغ الصادرة بخطابات"
            value={formatMoney(amountPaidIssued)}
            subtitle="مسددة لوزارة المالية"
            icon={<FileText className="h-5 w-5" />}
            iconClass="bg-teal-50 text-teal-700"
          />
        </div>
      )}

      {/* Visual Charts & 4-Stage Pipeline */}
      <DashboardCharts
        totalSorValue={totalSorValue}
        totalPdnRecorded={totalPdnRecorded}
        unpaidPdnTotal={unpaidPdnTotal}
        amountDraftOrForwarded={amountDraftOrForwarded}
        amountPaidIssued={amountPaidIssued}
        sorCount={sorList.length}
        pdnCount={filteredPdns.length}
        treasuryAmount={treasuryAmount}
        selfFundingAmount={selfFundingAmount}
        bodyRows={bodyRows}
      />

      {/* Table by Technical Body */}
      {showSorTable && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            التوزيع حسب الجهة الفنية
          </h2>
          <div className="table-wrapper">
            <table className="table-custom">
              <thead>
                <tr>
                  <th>الجهة الفنية</th>
                  <th>عدد الطلبات</th>
                  <th>إجمالي الطلبات</th>
                  <th>المسدَّد (الأذون)</th>
                  <th>المتبقي</th>
                  <th>نسبة السداد</th>
                  <th>أذون غير مدفوعة</th>
                </tr>
              </thead>
              <tbody>
                {bodyRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-slate-500">
                      لا توجد جهات فنية مسجلة
                    </td>
                  </tr>
                ) : (
                  bodyRows.map((row) => (
                    <tr key={row.id}>
                      <td className="font-semibold">
                        <span className="ml-2 inline-block rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800 border border-teal-200">
                          {row.level}
                        </span>
                        {row.name}
                      </td>
                      <td>{row.count}</td>
                      <td>{formatMoney(row.total)}</td>
                      <td>{formatMoney(row.covered)}</td>
                      <td>{formatMoney(row.remaining)}</td>
                      <td>{formatPercent(row.pct)}</td>
                      <td className="font-semibold text-rose-700">
                        {formatMoney(row.unpaid)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Table by Payment Stage and Funding Source */}
      {showPaymentsTable && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            المدفوعات حسب مرحلة الصرف ومصدر التمويل
          </h2>
          <div className="table-wrapper">
            <table className="table-custom">
              <thead>
                <tr>
                  <th>مرحلة الصرف</th>
                  <th>السنة المالية</th>
                  <th>مصدر التمويل</th>
                  <th>عدد المدفوعات</th>
                  <th>المبلغ المطلوب</th>
                  <th>المبلغ المحدد</th>
                  <th>مسودة</th>
                  <th>مرحّلة</th>
                  <th>صدر خطاب</th>
                  <th>ملغاة</th>
                </tr>
              </thead>
              <tbody>
                {stageSourceMap.size === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center text-slate-500">
                      لا توجد مدفوعات مسجلة
                    </td>
                  </tr>
                ) : (
                  Array.from(stageSourceMap.entries()).map(([key, row]) => (
                    <tr key={key}>
                      <td className="font-semibold">{row.stageName}</td>
                      <td>{row.fiscalLabel}</td>
                      <td>{row.source}</td>
                      <td>{row.count}</td>
                      <td>{formatMoney(row.requested)}</td>
                      <td>{formatMoney(row.selected)}</td>
                      <td>{row.draft}</td>
                      <td>{row.forwarded}</td>
                      <td className="font-semibold text-emerald-700">{row.issued}</td>
                      <td className="text-slate-500">{row.cancelled}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {/* Admin Daily Staff Operating Rate & Online Today */}
      {role === "admin" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-base font-bold text-slate-900">
              معدل تشغيل الموظفين والمتصلين اليوم
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-800">
                متصلون اليوم: {activeTodayCount} موظف
              </span>
              <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-bold text-teal-800">
                سجلات اليوم: {totalRecordsToday} سجل
              </span>
            </div>
          </div>

          <div className="table-wrapper">
            <table className="table-custom">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>الدور الوظيفي</th>
                  <th>التبعية الإدارية</th>
                  <th>حالة الدخول اليوم</th>
                  <th>طلبات إمداد اليوم</th>
                  <th>أذون تسليم اليوم</th>
                  <th>مدفوعات اليوم</th>
                  <th>إجمالي اليوم</th>
                </tr>
              </thead>
              <tbody>
                {staffActivityRows.map((st) => (
                  <tr key={st.id}>
                    <td className="font-bold text-slate-900">{st.name}</td>
                    <td>{st.roleLabel}</td>
                    <td>{st.department}</td>
                    <td>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          st.loggedInToday
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {st.loggedInToday ? "متصل اليوم" : "لم يدخل اليوم"}
                      </span>
                    </td>
                    <td>{st.sorToday}</td>
                    <td>{st.pdnToday}</td>
                    <td>{st.payToday}</td>
                    <td className="font-bold text-teal-800">{st.totalToday}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon,
  iconClass,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="stat-card flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-500">{title}</div>
        <div className="mt-1.5 text-xl font-bold text-slate-900 truncate">
          {value}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-400">{subtitle}</div>
      </div>
      <div className={`stat-icon ${iconClass}`}>{icon}</div>
    </div>
  );
}
