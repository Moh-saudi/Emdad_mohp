"use client";

import { useActionState } from "react";
import Link from "next/link";
import { createPaymentAction } from "../actions";
import { formatMoney } from "@/lib/format";

interface StageOption {
  id: string;
  stage_number: number;
  name_ar: string;
  fiscal_label: string;
}

interface CreatePaymentFormProps {
  stages: StageOption[];
  totalUnpaidPdns: number;
}

export default function CreatePaymentForm({
  stages,
  totalUnpaidPdns,
}: CreatePaymentFormProps) {
  const [state, formAction, isPending] = useActionState(createPaymentAction, {
    error: null,
  });

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      {state.error && (
        <div className="alert-error" role="alert">
          {state.error}
        </div>
      )}

      {/* Read-only hint with total unpaid PDNs */}
      <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        إجمالي أذون التسليم غير المدفوعة المتاحة حالياً للصرف:{" "}
        <span className="font-bold">{formatMoney(totalUnpaidPdns)}</span>
        <p className="mt-1 text-xs text-sky-700">
          يختار النظام الأذون آلياً بأقدمية تاريخ أمر التوريد دون أي تدخل يدوي.
        </p>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
          مرحلة الصرف *
        </label>
        <select name="payment_stage_id" required className="input-field">
          <option value="">اختر مرحلة الصرف...</option>
          {stages.map((st) => (
            <option key={st.id} value={st.id}>
              {st.fiscal_label} — المرحلة {st.stage_number}: {st.name_ar}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          مصدر التمويل * (لا يجوز الخلط في مدفوعة واحدة)
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 hover:border-[#0f4c81] has-checked:border-[#0f4c81] has-checked:bg-sky-50">
            <input
              type="radio"
              name="funding_source"
              value="treasury"
              required
              className="h-4 w-4 text-[#0f4c81]"
            />
            <div>
              <div className="font-bold text-slate-900">الخزانة</div>
              <div className="text-xs text-slate-500">تمويل من الخزانة العامة</div>
            </div>
          </label>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 hover:border-[#0f4c81] has-checked:border-[#0f4c81] has-checked:bg-sky-50">
            <input
              type="radio"
              name="funding_source"
              value="self_funding"
              required
              className="h-4 w-4 text-[#0f4c81]"
            />
            <div>
              <div className="font-bold text-slate-900">التمويل الذاتي</div>
              <div className="text-xs text-slate-500">موارد ذاتية للوزارة</div>
            </div>
          </label>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
          المبلغ المطلوب صرفه (ج.م) *
        </label>
        <input
          name="requested_amount"
          type="number"
          step="0.01"
          min="0.01"
          required
          dir="ltr"
          className="input-field text-left text-lg font-bold"
          placeholder="0.00"
        />
      </div>

      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
        <button type="submit" disabled={isPending} className="btn-primary">
          {isPending ? "جاري الاختيار الآلي وإنشاء المدفوعة..." : "إنشاء المدفوعة"}
        </button>
        <Link href="/payments" className="btn-secondary">
          إلغاء
        </Link>
      </div>
    </form>
  );
}
