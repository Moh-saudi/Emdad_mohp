import { TrendingUp, PieChart, Building2 } from "lucide-react";
import { formatMoney, formatPercent } from "@/lib/format";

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
                        {formatPercent(b.pct)} ({formatMoney(b.covered)})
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
    </div>
  );
}
