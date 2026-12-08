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
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { requireAuth } from "@/lib/auth-server";
import { formatMoney, formatPercent } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import {
  getDescendantBodyIds,
  TECHNICAL_BODY_LEVEL_LABELS,
} from "@/lib/org-levels";
import { getExpandedUserScope } from "@/lib/scoping";
import DashboardCharts from "@/components/DashboardCharts";
import LiveStaffPerformancePanel from "@/components/LiveStaffPerformancePanel";
import AnimatedBentoDashboard, {
  type BentoKpiItem,
  type DonutSegment,
  type MonthlyPoint,
} from "@/components/AnimatedBentoDashboard";

interface DashboardPageProps {
  searchParams: Promise<{
    fiscal_year_id?: string;
    technical_body_id?: string;
    category_id?: string;
    company?: string;
    payment_type?: string;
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
    { data: companies },
  ] = await Promise.all([
    supabase.from("fiscal_years").select("*").order("start_date", { ascending: false }),
    supabase.from("technical_bodies").select("*").order("name_ar"),
    supabase.from("categories").select("*").order("name_ar"),
    supabase.from("payment_stages").select("*, fiscal_years(label)").order("stage_number"),
    supabase.from("companies").select("id, name_ar").order("name_ar"),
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

  const sors = await fetchAllRows((from, to) => {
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
    if (params.payment_type === "advance" || params.payment_type === "after_supply") {
      sorQuery = sorQuery.eq("payment_type", params.payment_type);
    }
    return sorQuery.range(from, to);
  });
  const sorList = sors || [];
  const sorIds = new Set(sorList.map((s) => s.id));

  const allPdns = await fetchAllRows((from, to) =>
    supabase
      .from("priced_delivery_notes")
      .select(
        "id, sor_id, category_id, supplier_name, amount, status, payment_id, pdn_date, created_at"
      )
      .range(from, to)
  );

  const filteredPdns = (allPdns || []).filter((p) => {
    if (
      selectedFY ||
      params.technical_body_id ||
      params.category_id ||
      params.payment_type
    ) {
      if (!sorIds.has(p.sor_id)) return false;
    }
    if (params.company && p.supplier_name !== params.company) {
      return false;
    }
    return true;
  });

  const payments = await fetchAllRows((from, to) => {
    let payQuery = supabase.from("payments").select("*");
    if (selectedFY) {
      const fyStageIds = (stages || [])
        .filter((st) => st.fiscal_year_id === selectedFY.id)
        .map((st) => st.id);
      if (fyStageIds.length > 0) {
        payQuery = payQuery.in("payment_stage_id", fyStageIds);
      }
    }
    return payQuery.range(from, to);
  });
  const paymentList = payments || [];

  const contractSors = sorList.filter((s) => s.payment_type === "advance");
  const afterSupplySors = sorList.filter((s) => s.payment_type !== "advance");
  const contractStats = {
    count: contractSors.length,
    total: contractSors.reduce((acc, s) => acc + Number(s.total_amount), 0),
    covered: contractSors.reduce((acc, s) => acc + Number(s.covered_amount), 0),
    remaining: contractSors.reduce((acc, s) => acc + Number(s.remaining_amount), 0),
  };
  const afterSupplyStats = {
    count: afterSupplySors.length,
    total: afterSupplySors.reduce((acc, s) => acc + Number(s.total_amount), 0),
    covered: afterSupplySors.reduce((acc, s) => acc + Number(s.covered_amount), 0),
    remaining: afterSupplySors.reduce((acc, s) => acc + Number(s.remaining_amount), 0),
  };

  // Calculations
  const totalSorValue = sorList.reduce((acc, s) => acc + Number(s.total_amount), 0);
  const totalPdnRecorded = sorList.reduce((acc, s) => acc + Number(s.covered_amount), 0);
  const totalRemaining = sorList.reduce((acc, s) => acc + Number(s.remaining_amount), 0);
  const unpaidPdnTotal = filteredPdns
    .filter((p) => p.status === "unpaid")
    .reduce((acc, p) => acc + Number(p.amount), 0);

  const draftPayments = paymentList.filter((p) => p.status === "draft");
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

  // Build 12-month time series for AnimatedBentoDashboard
  const ARABIC_MONTHS = [
    "يناير",
    "فبراير",
    "مارس",
    "أبريل",
    "مايو",
    "يونيو",
    "يوليو",
    "أغسطس",
    "سبتمبر",
    "أكتوبر",
    "نوفمبر",
    "ديسمبر",
  ];
  const nowDate = new Date();
  const monthBuckets = new Map<string, MonthlyPoint>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthBuckets.set(key, {
      key,
      label: ARABIC_MONTHS[d.getMonth()],
      sorAmount: 0,
      sorCount: 0,
      pdnAmount: 0,
      pdnCount: 0,
      paidAmount: 0,
      paidCount: 0,
      count: 0,
    });
  }
  for (const s of sorList) {
    const k = String(s.request_date || "").slice(0, 7);
    const b = monthBuckets.get(k);
    if (b) {
      b.sorAmount += Number(s.total_amount || 0);
      b.sorCount += 1;
      b.count += 1;
    }
  }
  for (const p of filteredPdns) {
    const k = String(p.pdn_date || "").slice(0, 7);
    const b = monthBuckets.get(k);
    if (b) {
      b.pdnAmount += Number(p.amount || 0);
      b.pdnCount += 1;
      if (p.status === "paid") {
        b.paidAmount += Number(p.amount || 0);
        b.paidCount += 1;
      }
    }
  }
  const monthlySeries = Array.from(monthBuckets.values());

  const donutSegments: DonutSegment[] = [
    {
      id: "paid",
      label: "تم مخاطبة المالية",
      amount: amountPaidIssued,
      color: "#10b981",
      dotCls: "bg-emerald-500",
    },
    {
      id: "in_progress",
      label: "قيد السداد / الترحيل",
      amount: amountDraftOrForwarded,
      color: "#0ea5e9",
      dotCls: "bg-sky-500",
    },
    {
      id: "unpaid",
      label: "أذون غير مدفوعة",
      amount: unpaidPdnTotal,
      color: "#f59e0b",
      dotCls: "bg-amber-500",
    },
    {
      id: "uncovered",
      label: "متبقي على الطلبات",
      amount: totalRemaining,
      color: "#94a3b8",
      dotCls: "bg-slate-400",
    },
  ];

  const overallCoveragePct =
    totalSorValue > 0 ? Math.min(100, (totalPdnRecorded / totalSorValue) * 100) : 0;

  const bentoKpis: BentoKpiItem[] = [
    {
      id: "sor_total",
      title: "إجمالي قيمة طلبات الإمداد",
      numericValue: totalSorValue,
      isMoney: true,
      subtitle: `${sorList.length} طلب إمداد مسجل`,
      badgeText: `${completeSorCount} مكتمل`,
      badgeCls: "bg-emerald-100 text-emerald-800",
      iconName: "file",
      iconCls: "bg-slate-100 text-slate-700",
      href: "/sor",
    },
    {
      id: "pdn_total",
      title: "إجمالي الأذون المسجّلة",
      numericValue: totalPdnRecorded,
      isMoney: true,
      subtitle: `${filteredPdns.length} إذن تسليم مسعّر`,
      badgeText: `${formatPercent(overallCoveragePct)} تغطية`,
      badgeCls: "bg-sky-100 text-sky-800",
      iconName: "receipt",
      iconCls: "bg-sky-50 text-sky-700",
      href: "/pdn",
    },
    {
      id: "sor_remaining",
      title: "المتبقي للتغطية على الطلبات",
      numericValue: totalRemaining,
      isMoney: true,
      subtitle: `${openSorCount} طلب مفتوح للتسعير`,
      badgeText: openSorCount > 0 ? "قيد التغطية" : "مغطى",
      badgeCls: "bg-amber-100 text-amber-800",
      iconName: "clock",
      iconCls: "bg-amber-50 text-amber-700",
      href: "/sor?status=open",
    },
    {
      id: "pdn_unpaid",
      title: "أذون غير مدفوعة (عليها الدور)",
      numericValue: unpaidPdnTotal,
      isMoney: true,
      subtitle: "متاحة للاختيار الآلي أو اليدوي",
      badgeText: "جاهزة للصرف",
      badgeCls: "bg-rose-100 text-rose-800",
      iconName: "layers",
      iconCls: "bg-rose-50 text-rose-700",
      href: "/pdn?status=unpaid",
    },
    {
      id: "pay_in_process",
      title: "مدفوعات قيد المسودة والترحيل",
      numericValue: amountDraftOrForwarded,
      isMoney: true,
      subtitle: `${draftPayments.length} مسودة • ${forwardedPayments.length} مرحّلة`,
      badgeText: "قيد الإجراء",
      badgeCls: "bg-indigo-100 text-indigo-800",
      iconName: "card",
      iconCls: "bg-indigo-50 text-indigo-700",
      href: "/payments",
    },
    {
      id: "pay_issued",
      title: "تم مخاطبة المالية للدفع",
      numericValue: amountPaidIssued,
      isMoney: true,
      subtitle: `${issuedPayments.length} خطاب صرف صادر`,
      badgeText: "صادر",
      badgeCls: "bg-emerald-100 text-emerald-800",
      iconName: "check",
      iconCls: "bg-emerald-50 text-emerald-700",
      href: "/payments?status=letter_issued",
    },
    {
      id: "treasury_share",
      title: "منصرف الخزانة العامة",
      numericValue: treasuryAmount,
      isMoney: true,
      subtitle: "مدفوعات ممولة من الخزانة",
      iconName: "trend",
      iconCls: "bg-teal-50 text-teal-700",
      href: "/payments",
    },
    {
      id: "self_funding_share",
      title: "منصرف التمويل الذاتي",
      numericValue: selfFundingAmount,
      isMoney: true,
      subtitle: "مدفوعات من الموارد الذاتية",
      iconName: "activity",
      iconCls: "bg-purple-50 text-purple-700",
      href: "/payments",
    },
  ];

  // Daily PDN registration series (last 14 days)
  const dailyMap = new Map<string, { date: string; label: string; count: number; amount: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
      count: 0,
      amount: 0,
    });
  }
  for (const p of filteredPdns) {
    const dayKey = String(p.created_at || p.pdn_date || "").slice(0, 10);
    const bucket = dailyMap.get(dayKey);
    if (bucket) {
      bucket.count += 1;
      bucket.amount += Number(p.amount || 0);
    }
  }
  const dailyPdnSeries = Array.from(dailyMap.values());

  // Companies breakdown
  const companyAgg = new Map<string, { name: string; count: number; total: number }>();
  for (const p of filteredPdns) {
    const cName = p.supplier_name || "غير محدد";
    const cur = companyAgg.get(cName) || { name: cName, count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(p.amount || 0);
    companyAgg.set(cName, cur);
  }
  const companyChartRows = Array.from(companyAgg.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  // Categories breakdown (detailed)
  const catNameById = new Map((categories || []).map((c) => [c.id, c.name_ar]));
  const catAgg = new Map<string, { name: string; count: number; total: number }>();
  for (const s of sorList) {
    const cName = catNameById.get(s.category_id) || "غير محدد";
    const cur = catAgg.get(cName) || { name: cName, count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(s.total_amount || 0);
    catAgg.set(cName, cur);
  }
  const categoryChartRows = Array.from(catAgg.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  // Major (root) categories rolled up by amounts
  const categoryById = new Map((categories || []).map((c) => [c.id, c]));
  const getRootCategory = (catId: string | null | undefined) => {
    let cur = catId ? categoryById.get(catId) : undefined;
    const seen = new Set<string>();
    while (cur?.parent_id && !seen.has(cur.id)) {
      seen.add(cur.id);
      const parent = categoryById.get(cur.parent_id);
      if (!parent) break;
      cur = parent;
    }
    return cur;
  };

  const majorCatAgg = new Map<
    string,
    {
      id: string;
      name: string;
      count: number;
      sorAmount: number;
      pdnAmount: number;
      remainingAmount: number;
    }
  >();

  for (const s of sorList) {
    const rootCat = getRootCategory(s.category_id);
    const id = rootCat?.id || "uncategorized";
    const name = rootCat?.name_ar || "غير محدد";
    const cur = majorCatAgg.get(id) || {
      id,
      name,
      count: 0,
      sorAmount: 0,
      pdnAmount: 0,
      remainingAmount: 0,
    };
    cur.count += 1;
    cur.sorAmount += Number(s.total_amount || 0);
    cur.pdnAmount += Number(s.covered_amount || 0);
    cur.remainingAmount += Number(s.remaining_amount || 0);
    majorCatAgg.set(id, cur);
  }
  const majorCategoryRows = Array.from(majorCatAgg.values()).sort(
    (a, b) => b.sorAmount - a.sorAmount
  );

  const todayFormatted = new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(nowDate);

  const primaryAction =
    role === "finance_entry"
      ? { href: "/sor/new", label: "تسجيل طلب إمداد" }
      : role === "contracts"
      ? { href: "/pdn/new", label: "تسجيل إذن تسليم" }
      : role === "finance_letters"
      ? { href: "/payments", label: "مراجعة الخطابات" }
      : role === "admin"
      ? { href: "/admin/users", label: "إدارة المستخدمين" }
      : { href: "/pdn?status=unpaid", label: "الأذون التي عليها الدور" };

  const secondaryAction =
    role === "admin"
      ? { href: "/admin/audit", label: "سجل الحركات الرقابي" }
      : { href: "/payments", label: "المدفوعات والخطابات" };

  return (
    <div className="space-y-6">
      <AnimatedBentoDashboard
        userName={user.fullName}
        roleLabel={ROLE_LABELS[role]}
        todayLabel={todayFormatted}
        attentionText={`${openSorCount} طلبات مفتوحة للتغطية • ${forwardedPayments.length} مدفوعات بانتظار الخطاب • ${completeSorCount} طلبات مكتملة`}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
        monthlySeries={monthlySeries}
        donutSegments={donutSegments}
        donutTitle="توزيع الموقف المالي"
        donutSubtitle="نسبة كل مرحلة من إجمالي المنظومة"
        donutCenterLabel="الإجمالي"
        majorCategories={majorCategoryRows}
        kpis={bentoKpis}
        afterHero={<LiveStaffPerformancePanel />}
      />

      {/* Filters */}
      <form
        method="GET"
        className="no-print card space-y-3 p-4"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
          <Filter className="h-3.5 w-3.5 text-teal-600" />
          <span>فلاتر التحليل الإحصائي الموحد</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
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

          <div>
            <label className="form-label mb-1">الشركة</label>
            <select
              name="company"
              defaultValue={params.company || ""}
              className="input-field"
            >
              <option value="">كل الشركات</option>
              {(companies || []).map((co) => (
                <option key={co.id} value={co.name_ar}>
                  {co.name_ar}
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
              <option value="">الكل (عقود + سداد)</option>
              <option value="advance">عقود (سداد مقدم)</option>
              <option value="after_supply">سداد بعد التوريد</option>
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

      {/* Contracts vs Regular Supply Comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link
          href="/sor?payment_type=advance"
          className="card border-violet-200 bg-violet-50/45 p-4 transition hover:border-violet-300 hover:bg-violet-50/75"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-violet-700">عقود • سداد مقدم</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-violet-950">
                {formatMoney(contractStats.total)}
              </div>
            </div>
            <span className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-violet-900">
              {contractStats.count} عقد
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-violet-200/70 pt-2.5 text-xs">
            <div>
              <span className="text-violet-700">المسدَّد: </span>
              <span className="font-bold tabular-nums text-emerald-700">
                {formatMoney(contractStats.covered)}
              </span>
            </div>
            <div>
              <span className="text-violet-700">المتبقي: </span>
              <span className="font-bold tabular-nums text-violet-950">
                {formatMoney(contractStats.remaining)}
              </span>
            </div>
          </div>
        </Link>

        <Link
          href="/sor?payment_type=after_supply"
          className="card border-slate-200 bg-white p-4 transition hover:border-teal-300 hover:bg-slate-50/60"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-600">طلبات سداد بعد التوريد</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                {formatMoney(afterSupplyStats.total)}
              </div>
            </div>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">
              {afterSupplyStats.count} طلب
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
            <div>
              <span className="text-slate-500">المسدَّد: </span>
              <span className="font-bold tabular-nums text-emerald-700">
                {formatMoney(afterSupplyStats.covered)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">المتبقي: </span>
              <span className="font-bold tabular-nums text-slate-900">
                {formatMoney(afterSupplyStats.remaining)}
              </span>
            </div>
          </div>
        </Link>
      </div>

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
        dailyPdnSeries={dailyPdnSeries}
        companyRows={companyChartRows}
        categoryRows={categoryChartRows}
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
            خطابات الصرف الموجهة للمالية حسب المرحلة ومصدر التمويل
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
