"use client";

import { useActionState, useState, useTransition } from "react";
import {
  addFiscalYearAction,
  addPaymentStageAction,
  clearDemoDataAction,
  toggleStageAction,
} from "../actions";
import { formatDate } from "@/lib/format";

interface FiscalYear {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
}

interface PaymentStage {
  id: string;
  fiscal_year_id: string;
  stage_number: number;
  name_ar: string;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
}

export default function StagesClient({
  fiscalYears,
  stages,
}: {
  fiscalYears: FiscalYear[];
  stages: PaymentStage[];
}) {
  const [fyState, fyAction, isFyPending] = useActionState(addFiscalYearAction, {
    error: null,
  });
  const [stageState, stageAction, isStagePending] = useActionState(
    addPaymentStageAction,
    { error: null }
  );
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [isToggling, startTransition] = useTransition();

  const fyMap = new Map(fiscalYears.map((fy) => [fy.id, fy.label]));

  const handleToggle = (id: string, isActive: boolean) => {
    setToggleError(null);
    startTransition(async () => {
      const res = await toggleStageAction(id, !isActive);
      if (res.error) setToggleError(res.error);
    });
  };

  return (
    <div className="space-y-8">
      {/* Add Fiscal Year */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">إضافة سنة مالية</h2>
        <form
          action={fyAction}
          className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4"
        >
          <input
            name="label"
            type="text"
            required
            dir="ltr"
            placeholder="مثال: 2026/2027"
            className="input-field text-left"
          />
          <input
            name="start_date"
            type="date"
            required
            dir="ltr"
            className="input-field text-left"
            title="تاريخ البداية"
          />
          <input
            name="end_date"
            type="date"
            required
            dir="ltr"
            className="input-field text-left"
            title="تاريخ النهاية"
          />
          <button type="submit" disabled={isFyPending} className="btn-primary">
            {isFyPending ? "جاري الإضافة..." : "إضافة سنة مالية"}
          </button>
        </form>
        {fyState.error && <div className="alert-error">{fyState.error}</div>}
      </section>

      {/* Add Payment Stage */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">إضافة مرحلة صرف</h2>
        <form
          action={stageAction}
          className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3 lg:grid-cols-6"
        >
          <select name="fiscal_year_id" required className="input-field">
            <option value="">السنة المالية...</option>
            {fiscalYears.map((fy) => (
              <option key={fy.id} value={fy.id}>
                {fy.label}
              </option>
            ))}
          </select>

          <input
            name="stage_number"
            type="number"
            min="1"
            required
            dir="ltr"
            placeholder="رقم المرحلة"
            className="input-field text-left"
          />

          <input
            name="name_ar"
            type="text"
            required
            placeholder="اسم المرحلة..."
            className="input-field"
          />

          <input
            name="start_date"
            type="date"
            dir="ltr"
            className="input-field text-left"
            title="تاريخ البداية (اختياري)"
          />

          <input
            name="end_date"
            type="date"
            dir="ltr"
            className="input-field text-left"
            title="تاريخ النهاية (اختياري)"
          />

          <button type="submit" disabled={isStagePending} className="btn-primary">
            {isStagePending ? "جاري الإضافة..." : "إضافة مرحلة"}
          </button>
        </form>
        {stageState.error && <div className="alert-error">{stageState.error}</div>}
        {toggleError && <div className="alert-error">{toggleError}</div>}
      </section>

      <div className="card flex flex-wrap items-center justify-between gap-3 border-rose-200 bg-rose-50/50 p-4">
        <div className="text-xs text-slate-700">
          <div className="font-bold text-rose-900">تنظيف البيانات التجريبية (TEST-*)</div>
          <div className="text-slate-600">
            يحذف السجلات التجريبية غير المقفلة التي تبدأ بـ TEST- دون المساس بالبيانات الفعلية.
          </div>
        </div>
        <button
          type="button"
          disabled={isToggling}
          onClick={() => {
            if (!confirm("هل تريد حذف البيانات التجريبية (TEST-*)؟")) return;
            setToggleError(null);
            startTransition(async () => {
              const res = await clearDemoDataAction();
              if (res.error) setToggleError(res.error);
            });
          }}
          className="btn-danger btn-sm"
        >
          حذف البيانات التجريبية
        </button>
      </div>

      {/* Stages Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>السنة المالية</th>
              <th>رقم المرحلة</th>
              <th>اسم المرحلة</th>
              <th>تاريخ البداية</th>
              <th>تاريخ النهاية</th>
              <th>الحالة</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            {stages.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-slate-500">
                  لا توجد مراحل صرف مسجلة
                </td>
              </tr>
            ) : (
              stages.map((st) => (
                <tr key={st.id}>
                  <td className="font-semibold">
                    {fyMap.get(st.fiscal_year_id) || "—"}
                  </td>
                  <td>{st.stage_number}</td>
                  <td className="font-semibold">{st.name_ar}</td>
                  <td>{formatDate(st.start_date)}</td>
                  <td>{formatDate(st.end_date)}</td>
                  <td>
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        st.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {st.is_active ? "مفعّلة" : "موقوفة"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggle(st.id, st.is_active)}
                      disabled={isToggling}
                      className="btn-secondary px-3 py-1 text-xs"
                    >
                      {st.is_active ? "إيقاف" : "تفعيل"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
