"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, RefreshCw, Users, Award, TrendingUp } from "lucide-react";
import type {
  StaffPerformancePayload,
  StaffPerformanceRow,
} from "@/app/api/dashboard/staff-performance/route";
import { formatMoney } from "@/lib/format";

type PeriodKey = "today" | "week" | "month" | "total";

const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: "اليوم",
  week: "آخر 7 أيام",
  month: "هذا الشهر",
  total: "الإجمالي",
};

function getRowCount(row: StaffPerformanceRow, period: PeriodKey): number {
  if (period === "today") return row.todayCount;
  if (period === "week") return row.weekCount;
  if (period === "month") return row.monthCount;
  return row.totalCount;
}

function getRowAmount(row: StaffPerformanceRow, period: PeriodKey): number {
  if (period === "today") return row.todayAmount;
  if (period === "week") return row.weekAmount;
  if (period === "month") return row.monthAmount;
  return row.totalAmount;
}

export default function LiveStaffPerformancePanel() {
  const router = useRouter();
  const [data, setData] = useState<StaffPerformancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState<PeriodKey>("today");

  const fetchPerformance = useCallback(
    async (isManual = false, refreshWholeDashboard = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch("/api/dashboard/staff-performance", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json: StaffPerformancePayload = await res.json();
        setData(json);
        if (refreshWholeDashboard) {
          router.refresh();
        }
      } catch {
        // ignore transient network error
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    fetchPerformance(false, false);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchPerformance(false, false);
      }
    }, 120000);
    return () => clearInterval(interval);
  }, [fetchPerformance]);

  const sortedChartRows = useMemo(() => {
    if (!data?.staffRows) return [];
    return [...data.staffRows].sort(
      (a, b) => getRowCount(b, period) - getRowCount(a, period)
    );
  }, [data?.staffRows, period]);

  const periodTotal = useMemo(() => {
    if (!data) return 0;
    if (period === "today") return data.systemSummary.totalTodayCount;
    if (period === "week") return data.systemSummary.totalWeekCount;
    if (period === "month") return data.systemSummary.totalMonthCount;
    return data.systemSummary.totalAllTimeCount;
  }, [data, period]);

  const maxChartCount = useMemo(() => {
    if (sortedChartRows.length === 0) return 1;
    return Math.max(1, getRowCount(sortedChartRows[0], period));
  }, [sortedChartRows, period]);

  const updatedTimeLabel = useMemo(() => {
    if (!data?.updatedAt) return "";
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        timeZone: "Africa/Cairo",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(data.updatedAt));
    } catch {
      return "";
    }
  }, [data?.updatedAt]);

  if (loading && !data) {
    return (
      <div className="card animate-pulse p-5">
        <div className="h-5 w-56 rounded bg-slate-200" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="h-20 rounded-xl bg-slate-100" />
          <div className="h-20 rounded-xl bg-slate-100" />
          <div className="h-20 rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { myStats, systemSummary, isAdmin } = data;
  const activeRatePct =
    systemSummary.totalStaff > 0
      ? Math.round(
          (systemSummary.activeStaffToday / systemSummary.totalStaff) * 100
        )
      : 0;

  return (
    <section className="space-y-4">
      {/* Personal Today Progress Card (Visible to ALL Users) */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                معدل التسجيل اليومي — {myStats.fullName}
              </h2>
              <p className="text-xs text-slate-500">
                نسبة تسجيلك اليوم من إجمالي معاملات المنظومة (تحديث تلقائي كل دقيقتين)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>مباشر {updatedTimeLabel ? `• ${updatedTimeLabel}` : ""}</span>
            </span>
            <button
              type="button"
              onClick={() => fetchPerformance(true, true)}
              disabled={refreshing}
              className="btn-secondary btn-sm py-1"
              title="تحديث البيانات الآن"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Today Share Visual Bar */}
          <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-teal-800">
                  تسجيلاتك اليوم من الإجمالي
                </span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold tabular-nums text-teal-950">
                    {myStats.todayCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    من أصل{" "}
                    <strong className="tabular-nums text-slate-800">
                      {systemSummary.totalTodayCount}
                    </strong>{" "}
                    سجل اليوم
                  </span>
                </div>
              </div>
              <div className="rounded-lg bg-white px-2.5 py-1 text-sm font-extrabold tabular-nums text-teal-800 ring-1 ring-teal-200">
                {myStats.todaySharePct}%
              </div>
            </div>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-teal-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.max(myStats.todayCount > 0 ? 4 : 0, myStats.todaySharePct))}%`,
                }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                أذون اليوم: <strong className="tabular-nums">{myStats.todayPdn}</strong>
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                طلبات اليوم: <strong className="tabular-nums">{myStats.todaySor}</strong>
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                مدفوعات اليوم: <strong className="tabular-nums">{myStats.todayPay}</strong>
              </span>
              {myStats.todayAmount > 0 && (
                <span className="mr-auto font-bold tabular-nums text-teal-900">
                  قيمة اليوم: {formatMoney(myStats.todayAmount)}
                </span>
              )}
            </div>
          </div>

          {/* Personal Period Counters */}
          <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-500">
                آخر 7 أيام
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                {myStats.weekCount}
              </div>
              <div className="mt-0.5 truncate text-[10px] tabular-nums text-slate-500">
                {formatMoney(myStats.weekAmount)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-500">
                هذا الشهر
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                {myStats.monthCount}
              </div>
              <div className="mt-0.5 truncate text-[10px] tabular-nums text-slate-500">
                {formatMoney(myStats.monthAmount)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-500">
                الإجمالي الكلي
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-teal-800">
                {myStats.totalCount}
              </div>
              <div className="mt-0.5 truncate text-[10px] tabular-nums text-slate-500">
                {formatMoney(myStats.totalAmount)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Admin-Only Live Staff Chart & Performance Table */}
      {isAdmin && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Live Auto-Updating Bar Chart */}
          <div className="card space-y-4 p-4 sm:p-5 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-teal-700" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    معدل تشغيل وإنجاز المستخدمين
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    النشطون اليوم:{" "}
                    <strong className="tabular-nums text-emerald-700">
                      {systemSummary.activeStaffToday} / {systemSummary.totalStaff}
                    </strong>{" "}
                    ({activeRatePct}%)
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
                {(["today", "week", "month", "total"] as PeriodKey[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPeriod(k)}
                    className={`rounded-md px-2 py-1 font-bold transition ${
                      period === k
                        ? "bg-white text-teal-800 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {PERIOD_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-80 space-y-2.5 overflow-y-auto pl-1">
              {sortedChartRows.map((row, idx) => {
                const count = getRowCount(row, period);
                const barPct =
                  count > 0 ? Math.max(6, Math.round((count / maxChartCount) * 100)) : 0;
                const sharePct =
                  periodTotal > 0 ? ((count / periodTotal) * 100).toFixed(1) : "0.0";
                return (
                  <div key={row.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            row.activeToday ? "bg-emerald-500" : "bg-slate-300"
                          }`}
                          title={row.activeToday ? "نشط اليوم" : "غير نشط اليوم"}
                        />
                        <span className="truncate font-bold text-slate-800">
                          {row.fullName}
                        </span>
                        {idx === 0 && count > 0 && (
                          <Award className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        )}
                      </div>
                      <div className="shrink-0 tabular-nums text-[11px]">
                        <strong className="text-slate-900">{count}</strong>
                        <span className="mr-1 text-slate-400">({sharePct}%)</span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          idx === 0 && count > 0
                            ? "bg-teal-600"
                            : count > 0
                            ? "bg-sky-500"
                            : "bg-slate-200"
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Admin Staff Performance Table (Day / Week / Month / Total) */}
          <div className="card overflow-hidden p-0 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  جدول معدل إنجاز الموظفين (اليوم / الأسبوع / الشهر / الإجمالي)
                </h3>
              </div>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold tabular-nums text-teal-800">
                إجمالي اليوم: {systemSummary.totalTodayCount} سجل
              </span>
            </div>

            <div className="max-h-96 overflow-auto">
              <table className="table-custom text-xs">
                <thead>
                  <tr>
                    <th>الموظف</th>
                    <th>الحالة اليوم</th>
                    <th>اليوم</th>
                    <th>نسبة اليوم</th>
                    <th>آخر 7 أيام</th>
                    <th>هذا الشهر</th>
                    <th>الإجمالي</th>
                    <th>قيمة ({PERIOD_LABELS[period]})</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedChartRows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <div className="font-bold text-slate-900">
                          {row.fullName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {row.roleLabel}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.activeToday
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              row.activeToday ? "bg-emerald-600" : "bg-slate-400"
                            }`}
                          />
                          {row.activeToday ? "نشط" : "—"}
                        </span>
                      </td>
                      <td className="font-bold tabular-nums text-teal-800">
                        {row.todayCount}
                        {row.todayCount > 0 && (
                          <div className="text-[10px] font-normal text-slate-500">
                            {row.todayPdn > 0 ? `${row.todayPdn} إذن` : ""}
                            {row.todaySor > 0
                              ? `${row.todayPdn > 0 ? " • " : ""}${row.todaySor} طلب`
                              : ""}
                            {row.todayPay > 0
                              ? `${row.todayPdn + row.todaySor > 0 ? " • " : ""}${row.todayPay} مدفوعة`
                              : ""}
                          </div>
                        )}
                      </td>
                      <td className="tabular-nums font-semibold text-slate-700">
                        {row.todaySharePct}%
                      </td>
                      <td className="tabular-nums font-semibold text-slate-800">
                        {row.weekCount}
                      </td>
                      <td className="tabular-nums font-semibold text-slate-800">
                        {row.monthCount}
                      </td>
                      <td className="tabular-nums font-bold text-slate-900">
                        {row.totalCount}
                      </td>
                      <td className="tabular-nums font-semibold text-slate-700">
                        {formatMoney(getRowAmount(row, period))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
