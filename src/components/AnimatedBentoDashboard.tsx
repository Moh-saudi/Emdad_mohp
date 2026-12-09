"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  FileText,
  Receipt,
  Clock,
  CreditCard,
  CheckCircle2,
  TrendingUp,
  Layers,
  Activity,
  Plus,
  Download,
  ArrowUpLeft,
} from "lucide-react";
import { formatMoney, formatMoneyCompact, formatPercent } from "@/lib/format";

export interface MonthlyPoint {
  key: string;
  label: string;
  sorAmount: number;
  sorCount: number;
  pdnAmount: number;
  pdnCount: number;
  paidAmount: number;
  paidCount: number;
  count: number;
}

export interface DonutSegment {
  id: string;
  label: string;
  amount: number;
  color: string;
  dotCls: string;
}

export interface MajorCategoryItem {
  id: string;
  name: string;
  count: number;
  sorAmount: number;
  pdnAmount: number;
  remainingAmount: number;
}

export interface BentoKpiItem {
  id: string;
  title: string;
  numericValue: number;
  isMoney?: boolean;
  isPercent?: boolean;
  subtitle: string;
  badgeText?: string;
  badgeCls?: string;
  iconName:
    | "file"
    | "receipt"
    | "clock"
    | "card"
    | "check"
    | "trend"
    | "layers"
    | "activity";
  iconCls: string;
  href?: string;
}

interface AnimatedBentoDashboardProps {
  userName: string;
  roleLabel: string;
  todayLabel: string;
  attentionText: string;
  primaryAction?: { href: string; label: string };
  secondaryAction?: { href: string; label: string };
  monthlySeries: MonthlyPoint[];
  donutSegments: DonutSegment[];
  donutTitle: string;
  donutSubtitle: string;
  donutCenterLabel: string;
  majorCategories: MajorCategoryItem[];
  kpis: BentoKpiItem[];
  afterHero?: ReactNode;
}

function CountUpValue({
  value,
  isMoney,
  isPercent,
}: {
  value: number;
  isMoney?: boolean;
  isPercent?: boolean;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    const totalFrames = 24;
    const start = performance.now();
    const duration = 550;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  if (isMoney) return <>{formatMoney(display)}</>;
  if (isPercent) return <>{formatPercent(display)}</>;
  return <>{Math.round(display).toLocaleString("en-US")}</>;
}

function KpiIcon({ name }: { name: BentoKpiItem["iconName"] }) {
  switch (name) {
    case "file":
      return <FileText className="h-4 w-4" />;
    case "receipt":
      return <Receipt className="h-4 w-4" />;
    case "clock":
      return <Clock className="h-4 w-4" />;
    case "card":
      return <CreditCard className="h-4 w-4" />;
    case "check":
      return <CheckCircle2 className="h-4 w-4" />;
    case "trend":
      return <TrendingUp className="h-4 w-4" />;
    case "layers":
      return <Layers className="h-4 w-4" />;
    case "activity":
      return <Activity className="h-4 w-4" />;
  }
}

export default function AnimatedBentoDashboard({
  userName,
  roleLabel,
  todayLabel,
  attentionText,
  primaryAction,
  secondaryAction,
  monthlySeries,
  donutSegments,
  donutTitle,
  donutSubtitle,
  donutCenterLabel,
  majorCategories,
  kpis,
  afterHero,
}: AnimatedBentoDashboardProps) {
  const [range, setRange] = useState<3 | 6 | 12>(6);
  const [metric, setMetric] = useState<"sorAmount" | "pdnAmount" | "paidAmount">(
    "pdnAmount"
  );
  const [catMetric, setCatMetric] = useState<
    "sorAmount" | "pdnAmount" | "remainingAmount"
  >("sorAmount");
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);
  const [activeDonutId, setActiveDonutId] = useState<string | null>(null);

  const visibleBars = useMemo(
    () => monthlySeries.slice(-range),
    [monthlySeries, range]
  );

  const maxBarValue = useMemo(() => {
    const vals = visibleBars.map((b) => b[metric]);
    return Math.max(1, ...vals);
  }, [visibleBars, metric]);

  const countKey =
    metric === "sorAmount"
      ? "sorCount"
      : metric === "pdnAmount"
      ? "pdnCount"
      : "paidCount";

  const maxBarCount = useMemo(() => {
    const cnts = visibleBars.map((b) => b[countKey]);
    return Math.max(1, ...cnts);
  }, [visibleBars, countKey]);

  const barPeriodTotal = useMemo(
    () => visibleBars.reduce((sum, b) => sum + b[metric], 0),
    [visibleBars, metric]
  );

  const barPeriodCount = useMemo(
    () => visibleBars.reduce((sum, b) => sum + b[countKey], 0),
    [visibleBars, countKey]
  );

  const donutTotal = useMemo(
    () => donutSegments.reduce((sum, s) => sum + s.amount, 0),
    [donutSegments]
  );

  return (
    <div className="space-y-6">
      {/* Executive Greeting Hero */}
      <div className="animate-fade-up relative overflow-hidden rounded-3xl border border-teal-900/10 bg-gradient-to-l from-[#0b3b59] via-[#0f4c81] to-[#0d9488] p-6 text-white shadow-lg">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 right-1/3 h-52 w-52 rounded-full bg-teal-300/15 blur-2xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-xs">
              <span>{roleLabel}</span>
              <span className="opacity-60">•</span>
              <span>{todayLabel}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              أهلاً بك، {userName}
            </h1>
            <p className="text-xs text-sky-100/90 sm:text-sm">{attentionText}</p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            {secondaryAction && (
              <Link
                href={secondaryAction.href}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25 sm:text-sm"
              >
                <Activity className="h-4 w-4" />
                <span>{secondaryAction.label}</span>
              </Link>
            )}
            <a
              href="/api/export/sor"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>تصدير Excel</span>
            </a>
            {primaryAction && (
              <Link
                href={primaryAction.href}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-[#0f4c81] shadow-sm transition hover:bg-sky-50 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>{primaryAction.label}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {afterHero}

      {/* Top Bento Row: Bar Chart (2 cols) + Donut Chart (1 col) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Animated Bar Chart Card */}
        <section
          className="animate-fade-up rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-sm lg:col-span-2"
          style={{ animationDelay: "60ms" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                حركة التوريدات والمدفوعات الشهرية
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                الإجمالي خلال الفترة المختارة:{" "}
                <span className="font-bold text-[#0f4c81]">
                  {formatMoney(barPeriodTotal)}
                </span>{" "}
                <span className="text-slate-400">({barPeriodCount} سجل)</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                {(
                  [
                    { key: "sorAmount", label: "الطلبات" },
                    { key: "pdnAmount", label: "الأذون" },
                    { key: "paidAmount", label: "مخاطبة المالية للدفع" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMetric(m.key)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition ${
                      metric === m.key
                        ? "bg-white text-[#0f4c81] shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                {([3, 6, 12] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition ${
                      range === r
                        ? "bg-slate-900 text-white shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {r} أشهر
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0f4c81]" />
              <span>القيمة المالية (أعمدة)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-600 ring-2 ring-teal-200" />
              <span>العدد (خط الاتجاه)</span>
            </div>
          </div>

          {/* Combo Bar + Line Canvas */}
          <div className="relative mt-4 flex h-52 items-end justify-between gap-2 sm:gap-3">
            {/* Count Trend Line Overlay (RTL-aligned) */}
            <svg
              viewBox="0 0 1000 160"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-6 h-40 w-full overflow-visible"
            >
              <polyline
                fill="none"
                stroke="#0d9488"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                points={visibleBars
                  .map((bar, idx) => {
                    const cnt = bar[countKey];
                    const cPct = cnt === 0 ? 8 : 14 + (cnt / maxBarCount) * 72;
                    const x = 1000 - ((idx + 0.5) / visibleBars.length) * 1000;
                    const y = 160 - (cPct / 100) * 160;
                    return `${x},${y}`;
                  })
                  .join(" ")}
              />
            </svg>

            {visibleBars.map((bar, idx) => {
              const val = bar[metric];
              const cnt = bar[countKey];
              const pct = Math.max(4, Math.round((val / maxBarValue) * 100));
              const cPct = cnt === 0 ? 8 : 14 + (cnt / maxBarCount) * 72;
              const isLast = idx === visibleBars.length - 1;
              const isHovered = hoveredBar === bar.key;

              return (
                <div
                  key={`${bar.key}-${metric}-${range}`}
                  onMouseEnter={() => setHoveredBar(bar.key)}
                  onMouseLeave={() => setHoveredBar(null)}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  {/* Hover Tooltip */}
                  <div
                    className={`pointer-events-none absolute -top-2 z-20 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white shadow-md transition-all duration-150 ${
                      isHovered
                        ? "translate-y-0 opacity-100"
                        : "translate-y-1 opacity-0"
                    }`}
                  >
                    {formatMoney(val)} • {cnt} سجل
                  </div>

                  <div className="relative flex h-40 w-full items-end justify-center">
                    {/* Value Bar */}
                    <div
                      style={{
                        height: `${val === 0 ? 4 : pct}%`,
                        animationDelay: `${idx * 55}ms`,
                      }}
                      className={`animate-bar-grow w-full max-w-[44px] rounded-t-xl transition-colors duration-200 ${
                        isLast || isHovered
                          ? "bg-gradient-to-t from-[#0f4c81] to-[#0ea5e9] shadow-sm"
                          : "bg-sky-200/80 group-hover:bg-sky-400"
                      }`}
                    />

                    {/* Count Line Node */}
                    <div
                      style={{ bottom: `${cPct}%` }}
                      className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 translate-y-1/2 flex flex-col items-center"
                    >
                      <span
                        className={`h-3 w-3 rounded-full border-2 border-white shadow-xs transition-transform ${
                          cnt > 0 ? "bg-teal-600" : "bg-slate-300"
                        } ${isHovered ? "scale-125" : ""}`}
                      />
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-semibold ${
                      isLast ? "text-[#0f4c81]" : "text-slate-500"
                    }`}
                  >
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Financial Breakdown Card (Stacked Bar + Horizontal Stage Bars) */}
        <section
          className="animate-fade-up flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-sm"
          style={{ animationDelay: "120ms" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">{donutTitle}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{donutSubtitle}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-1.5 text-left border border-slate-100">
              <div className="text-[10px] font-semibold text-slate-500">
                {donutCenterLabel}
              </div>
              <div className="text-sm font-extrabold text-[#0f4c81] tabular-nums">
                {formatMoney(donutTotal)}
              </div>
            </div>
          </div>

          {/* Stacked Proportion Bar */}
          <div className="space-y-1.5">
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 p-0.5 gap-0.5">
              {donutTotal > 0 &&
                donutSegments.map((seg) => {
                  const pct = (seg.amount / donutTotal) * 100;
                  if (seg.amount <= 0) return null;
                  const isFocused =
                    activeDonutId === null || activeDonutId === seg.id;

                  return (
                    <div
                      key={seg.id}
                      onMouseEnter={() => setActiveDonutId(seg.id)}
                      onMouseLeave={() => setActiveDonutId(null)}
                      style={{
                        width: `${pct}%`,
                        minWidth: "6px",
                        backgroundColor: seg.color,
                        opacity: isFocused ? 1 : 0.3,
                      }}
                      title={`${seg.label}: ${formatMoney(seg.amount)} (${pct.toFixed(1)}%)`}
                      className="h-full cursor-pointer rounded-full transition-all duration-300"
                    />
                  );
                })}
            </div>
          </div>

          {/* Detailed Stage Rows */}
          <div className="flex flex-col gap-2.5">
            {donutSegments.map((seg) => {
              const pct = donutTotal > 0 ? (seg.amount / donutTotal) * 100 : 0;
              const isActive = activeDonutId === seg.id;
              const isDimmed = activeDonutId !== null && !isActive;

              return (
                <button
                  key={seg.id}
                  type="button"
                  onMouseEnter={() => setActiveDonutId(seg.id)}
                  onMouseLeave={() => setActiveDonutId(null)}
                  onClick={() =>
                    setActiveDonutId((prev) => (prev === seg.id ? null : seg.id))
                  }
                  className={`group flex w-full cursor-pointer flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 text-right transition-all ${
                    isActive
                      ? "border-slate-300 bg-slate-50/90 shadow-xs"
                      : "border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50/60"
                  } ${isDimmed ? "opacity-60" : "opacity-100"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.dotCls}`}
                      />
                      <span className="truncate text-xs font-semibold text-slate-700">
                        {seg.label}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
                      {pct.toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${seg.amount > 0 ? Math.max(pct, 2.5) : 0}%`,
                          backgroundColor: seg.color,
                        }}
                      />
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-slate-900 tabular-nums">
                      {formatMoney(seg.amount)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Major Categories Breakdown Chart */}
      <section
        className="animate-fade-up rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-sm"
        style={{ animationDelay: "140ms" }}
      >
        {(() => {
          const sortedCats = [...majorCategories].sort(
            (a, b) => b[catMetric] - a[catMetric]
          );
          const totalCatVal = sortedCats.reduce(
            (sum, c) => sum + c[catMetric],
            0
          );
          const maxCatVal = Math.max(1, ...sortedCats.map((c) => c[catMetric]));
          const barGrad =
            catMetric === "sorAmount"
              ? "from-[#0f4c81] to-[#0d9488]"
              : catMetric === "pdnAmount"
              ? "from-teal-600 to-emerald-500"
              : "from-amber-500 to-orange-400";

          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0f4c81]/10 text-[#0f4c81]">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      توزيع المبالغ حسب الفئات الكبرى
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      تجميع الفئات الفرعية تحت الفئة الرئيسية • الإجمالي:{" "}
                      <span className="font-bold text-[#0f4c81] tabular-nums">
                        {formatMoney(totalCatVal)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                  {(
                    [
                      { key: "sorAmount", label: "إجمالي الطلبات" },
                      { key: "pdnAmount", label: "الأذون المسجّلة" },
                      { key: "remainingAmount", label: "المتبقي" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setCatMetric(m.key)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition ${
                        catMetric === m.key
                          ? "bg-white text-[#0f4c81] shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {sortedCats.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  لا توجد بيانات للفئات الكبرى ضمن الفلتر المحدد
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {sortedCats.map((cat) => {
                    const val = cat[catMetric];
                    const sharePct =
                      totalCatVal > 0 ? (val / totalCatVal) * 100 : 0;
                    const barWidth =
                      val > 0 ? Math.max(4, (val / maxCatVal) * 100) : 0;
                    const coveragePct =
                      cat.sorAmount > 0
                        ? Math.min(100, (cat.pdnAmount / cat.sorAmount) * 100)
                        : 0;

                    return (
                      <Link
                        key={cat.id}
                        href={
                          cat.id !== "uncategorized"
                            ? `/sor?category_id=${cat.id}`
                            : "/sor"
                        }
                        className="group flex flex-col gap-2 rounded-2xl border border-slate-100 bg-slate-50/40 p-3.5 transition-all hover:border-slate-200 hover:bg-white hover:shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="truncate text-sm font-bold text-slate-900 group-hover:text-[#0f4c81]">
                              {cat.name}
                            </span>
                            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {cat.count} طلب
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-[#0f4c81] tabular-nums">
                              {sharePct.toFixed(1)}%
                            </span>
                            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                              {formatMoney(val)}
                            </span>
                          </div>
                        </div>

                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full bg-gradient-to-l ${barGrad} transition-all duration-500`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            تغطية الأذون:{" "}
                            <strong className="text-teal-700 tabular-nums">
                              {coveragePct.toFixed(1)}%
                            </strong>
                          </span>
                          <span className="tabular-nums">
                            متبقي: {formatMoney(cat.remainingAmount)}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* Bottom Bento KPI Grid (8 Animated Cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const cardBody = (
            <div
              className="kpi-bento-card animate-fade-up flex h-full flex-col justify-between gap-4"
              style={{ animationDelay: `${160 + idx * 55}ms` }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`stat-icon h-9 w-9 rounded-xl ${kpi.iconCls}`}>
                  <KpiIcon name={kpi.iconName} />
                </div>
                {kpi.badgeText && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      kpi.badgeCls || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {kpi.badgeText}
                  </span>
                )}
              </div>

              <div>
                <div className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl tabular-nums">
                  <CountUpValue
                    value={kpi.numericValue}
                    isMoney={kpi.isMoney}
                    isPercent={kpi.isPercent}
                  />
                </div>
                {kpi.isMoney && Math.abs(kpi.numericValue) >= 1000 && (
                  <div className="mt-0.5 text-xs font-bold tabular-nums text-teal-700">
                    ≈ {formatMoneyCompact(kpi.numericValue)}
                  </div>
                )}
                <div className="mt-1 flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-700">
                    {kpi.title}
                  </span>
                  {kpi.href && (
                    <ArrowUpLeft className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {kpi.subtitle}
                </div>
              </div>
            </div>
          );

          return kpi.href ? (
            <Link key={kpi.id} href={kpi.href} className="block h-full">
              {cardBody}
            </Link>
          ) : (
            <div key={kpi.id} className="h-full">
              {cardBody}
            </div>
          );
        })}
      </div>
    </div>
  );
}
