import { TrendingUp, PieChart, Building2, CalendarDays, Layers } from "lucide-react";
import { formatMoney, formatPercent } from "@/lib/format";

interface DailyPdnPoint {
  date: string;
  label: string;
  count: number;
  amount: number;
}

interface AggChartRow {
  name: string;
  count: number;
  total: number;
}

interface BodyChartRow {
  id: string;
  level: string;
  name: string;
  total: number;
  covered: number;
  remaining: number;
  pct: number;
}

interface DashboardChartsProps {
  totalSorValue: number;
  totalPdnRecorded: number;
  unpaidPdnTotal: number;
  amountDraftOrForwarded: number;
  amountPaidIssued: number;
  sorCount: number;
  pdnCount: number;
  treasuryAmount: number;
  selfFundingAmount: number;
  bodyRows: BodyChartRow[];
  dailyPdnSeries?: DailyPdnPoint[];
  companyRows?: AggChartRow[];
  categoryRows?: AggChartRow[];
}

export default function DashboardCharts({
  totalSorValue,
  totalPdnRecorded,
  unpaidPdnTotal,
  amountDraftOrForwarded,
  amountPaidIssued,
  sorCount,
  pdnCount,
  treasuryAmount,
  selfFundingAmount,
  bodyRows,
  dailyPdnSeries = [],
  companyRows = [],
  categoryRows = [],
}: DashboardChartsProps) {
  const pdnCoveragePct =
    totalSorValue > 0 ? Math.min(100, (totalPdnRecorded / totalSorValue) * 100) : 0;
  const inProcessPct =
    totalPdnRecorded > 0
      ? Math.min(100, (amountDraftOrForwarded / totalPdnRecorded) * 100)
      : 0;
  const paidPct =
    totalPdnRecorded > 0
      ? Math.min(100, (amountPaidIssued / totalPdnRecorded) * 100)
      : 0;
  const overallPaidPct =
    totalSorValue > 0 ? Math.min(100, (amountPaidIssued / totalSorValue) * 100) : 0;

  const totalPaymentsAmount = treasuryAmount + selfFundingAmount;
  const treasuryPct =
    totalPaymentsAmount > 0 ? (treasuryAmount / totalPaymentsAmount) * 100 : 0;
  const selfPct =
    totalPaymentsAmount > 0 ? (selfFundingAmount / totalPaymentsAmount) * 100 : 0;

  const topBodies = bodyRows.filter((b) => b.total > 0).slice(0, 6);

  return (
    <div className="space-y-6">
      {/* 1. Pipeline Funnel (4 Stages) */}
      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-teal-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                مخطط تدفق التوريدات والمدفوعات عبر المراحل الأربع
              </h2>
              <p className="text-xs text-slate-500">
                تتبع مسار القيم المالية من طلب أمر الإمداد وحتى إصدار خطاب الصرف
              </p>
            </div>
          </div>

          <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
            نسبة الصرف الفعلي من الإجمالي: {formatPercent(overallPaidPct)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>1. طلبات أوامر الإمداد</span>
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px]">
                {sorCount} طلب
              </span>
            </div>
            <div className="text-lg font-bold text-slate-900">
              {formatMoney(totalSorValue)}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-slate-700" style={{ width: "100%" }} />
            </div>
            <div className="text-[11px] text-slate-500">إجمالي الاعتمادات المسجلة</div>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-sky-900">
              <span>2. أذون التسليم المسعّرة</span>
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] text-sky-800">
                {pdnCount} إذن
              </span>
            </div>
            <div className="text-lg font-bold text-sky-950">
              {formatMoney(totalPdnRecorded)}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full bg-sky-600"
                style={{ width: `${pdnCoveragePct}%` }}
              />
            </div>
            <div className="text-[11px] text-sky-800">
              تغطية {formatPercent(pdnCoveragePct)} من طلبات الإمداد
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900">
              <span>3. قيد السداد والترحيل</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                غير مدفوع: {formatMoney(unpaidPdnTotal)}
              </span>
            </div>
            <div className="text-lg font-bold text-amber-950">
              {formatMoney(amountDraftOrForwarded)}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className="h-full bg-amber-500"
                style={{ width: `${inProcessPct}%` }}
              />
            </div>
            <div className="text-[11px] text-amber-800">
              {formatPercent(inProcessPct)} من إجمالي الأذون
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
              <span>4. منصرف بخطابات رسمية</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-800">
                {formatPercent(paidPct)}
              </span>
            </div>
            <div className="text-lg font-bold text-emerald-950">
              {formatMoney(amountPaidIssued)}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full bg-emerald-600"
                style={{ width: `${paidPct}%` }}
              />
            </div>
            <div className="text-[11px] text-emerald-800">
              مسددة لوزارة المالية نهائياً
            </div>
          </div>
        </div>
      </section>

      {/* 2. Two Visual Charts Side-by-Side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Funding Source Donut + Breakdown */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <PieChart className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              توزيع المدفوعات حسب مصدر التمويل
            </h2>
          </div>

          <div className="flex flex-col items-center gap-6 sm:flex-row">
            {/* CSS Conic Donut Chart */}
            <div
              className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full"
              style={{
                background:
                  totalPaymentsAmount > 0
                    ? `conic-gradient(#0f766e 0% ${treasuryPct}%, #0284c7 ${treasuryPct}% 100%)`
                    : "#e2e8f0",
              }}
            >
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
                <span className="text-[11px] text-slate-500">الإجمالي</span>
                <span className="text-xs font-bold text-slate-900">
                  {totalPaymentsAmount > 0 ? "100%" : "0%"}
                </span>
              </div>
            </div>

            <div className="w-full flex-1 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-teal-700" />
                    <span>الخزانة العامة</span>
                  </span>
                  <span>
                    {formatMoney(treasuryAmount)} ({formatPercent(treasuryPct)})
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-teal-700"
                    style={{ width: `${treasuryPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-sky-600" />
                    <span>التمويل الذاتي</span>
                  </span>
                  <span>
                    {formatMoney(selfFundingAmount)} ({formatPercent(selfPct)})
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-sky-600"
                    style={{ width: `${selfPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Technical Body Coverage Bars */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              نسب تغطية الطلبات لأعلى الجهات الفنية
            </h2>
          </div>

          {topBodies.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              لا توجد طلبات مسجلة لعرض الرسم البياني
            </div>
          ) : (
            <div className="space-y-3">
              {topBodies.map((b) => {
                const pct = Math.min(100, b.pct);
                return (
                  <div key={b.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 truncate">
                        [{b.level}] {b.name}
                      </span>
                      <span className="shrink-0 font-bold text-teal-800">
                        {formatPercent(b.pct)} ({formatMoney(b.total)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-700 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 3. Daily PDN Count + Companies + Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Daily PDNs Count */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-[#0f4c81]" />
              <h2 className="text-base font-bold text-slate-900">
                الأذون المسجلة يومياً (آخر 14 يوماً)
              </h2>
            </div>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0f4c81]">
              {dailyPdnSeries.reduce((s, d) => s + d.count, 0)} إذن
            </span>
          </div>

          <div className="flex h-40 items-end justify-between gap-1.5 pt-4">
            {(() => {
              const maxCnt = Math.max(1, ...dailyPdnSeries.map((d) => d.count));
              return dailyPdnSeries.map((d, idx) => {
                const hPct = d.count === 0 ? 5 : Math.max(12, Math.round((d.count / maxCnt) * 100));
                return (
                  <div
                    key={d.date}
                    title={`${d.label}: ${d.count} إذن — ${formatMoney(d.amount)}`}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-slate-600">
                      {d.count > 0 ? d.count : ""}
                    </span>
                    <div className="flex h-28 w-full items-end">
                      <div
                        style={{ height: `${hPct}%`, animationDelay: `${idx * 30}ms` }}
                        className={`animate-bar-grow w-full rounded-t-md transition-colors ${
                          d.count > 0
                            ? "bg-gradient-to-t from-[#0f4c81] to-sky-400"
                            : "bg-slate-100"
                        }`}
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 -rotate-45 origin-center">
                      {d.label}
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        </section>

        {/* Top Companies */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              توزيع الأذون حسب الشركات
            </h2>
          </div>

          {companyRows.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              لا توجد أذون شركات مسجلة
            </div>
          ) : (
            <div className="space-y-3">
              {(() => {
                const maxCo = Math.max(1, ...companyRows.map((c) => c.total));
                return companyRows.map((c) => {
                  const pct = Math.max(4, Math.round((c.total / maxCo) * 100));
                  return (
                    <div key={c.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 truncate">
                          {c.name} ({c.count})
                        </span>
                        <span className="shrink-0 font-bold text-emerald-700">
                          {formatMoney(c.total)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </section>

        {/* Top Categories */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-amber-700" />
            <h2 className="text-base font-bold text-slate-900">
              توزيع الطلبات حسب الفئات
            </h2>
          </div>

          {categoryRows.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              لا توجد فئات مسجلة
            </div>
          ) : (
            <div className="space-y-3">
              {(() => {
                const maxCat = Math.max(1, ...categoryRows.map((c) => c.total));
                return categoryRows.map((c) => {
                  const pct = Math.max(4, Math.round((c.total / maxCat) * 100));
                  return (
                    <div key={c.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 truncate">
                          {c.name} ({c.count} طلب)
                        </span>
                        <span className="shrink-0 font-bold text-amber-700">
                          {formatMoney(c.total)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
