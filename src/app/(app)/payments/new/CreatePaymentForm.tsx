"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { createPaymentAction } from "../actions";
import { formatDate, formatMoney } from "@/lib/format";

interface StageOption {
  id: string;
  stage_number: number;
  name_ar: string;
  fiscal_label: string;
}

export interface UnpaidPdnOption {
  id: string;
  queue_order: number;
  pdn_number: string;
  pdn_date: string;
  supply_order_date: string;
  supplier_name: string;
  amount: number;
  sor_number: string;
  technical_body_name: string;
}

interface CreatePaymentFormProps {
  stages: StageOption[];
  totalUnpaidPdns: number;
  unpaidPdns: UnpaidPdnOption[];
}

export default function CreatePaymentForm({
  stages,
  totalUnpaidPdns,
  unpaidPdns,
}: CreatePaymentFormProps) {
  const [state, formAction, isPending] = useActionState(createPaymentAction, {
    error: null,
  });
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const filteredPdns = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return unpaidPdns;
    return unpaidPdns.filter(
      (p) =>
        p.pdn_number.toLowerCase().includes(q) ||
        p.sor_number.toLowerCase().includes(q) ||
        p.supplier_name.toLowerCase().includes(q) ||
        p.technical_body_name.toLowerCase().includes(q)
    );
  }, [unpaidPdns, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedTotal = useMemo(
    () =>
      unpaidPdns
        .filter((p) => selectedSet.has(p.id))
        .reduce((sum, p) => sum + p.amount, 0),
    [unpaidPdns, selectedSet]
  );

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAllFiltered() {
    const filteredIds = filteredPdns.map((p) => p.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <input type="hidden" name="selection_mode" value={mode} />
      {mode === "manual" &&
        selectedIds.map((id) => (
          <input key={id} type="hidden" name="pdn_ids" value={id} />
        ))}

      {state.error && (
        <div className="alert-error" role="alert">
          {state.error}
        </div>
      )}

      {/* Read-only hint with total unpaid PDNs */}
      <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        إجمالي أذون التسليم غير المدفوعة المتاحة حالياً للصرف:{" "}
        <span className="font-bold">{formatMoney(totalUnpaidPdns)}</span>{" "}
        <span className="text-xs text-sky-700">({unpaidPdns.length} إذن)</span>
      </div>

      {/* Mode Selector */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          طريقة اختيار الأذون *
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("auto")}
            className={`cursor-pointer rounded-xl border p-4 text-right transition ${
              mode === "auto"
                ? "border-[#0f4c81] bg-sky-50 ring-1 ring-[#0f4c81]"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="font-bold text-slate-900">
              الاختيار الآلي حسب الدور (الافتراضي)
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              يختار النظام الأذون الأقدم حسب تاريخ أمر التوريد ضمن المبلغ المطلوب
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`cursor-pointer rounded-xl border p-4 text-right transition ${
              mode === "manual"
                ? "border-amber-600 bg-amber-50 ring-1 ring-amber-600"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="font-bold text-slate-900">
              تجميعة يدوية لأذون محددة (استثناء)
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              تحديد أذون بعينها لمخاطبة المالية بها بشكل مستقل مع تسجيل السبب
            </div>
          </button>
        </div>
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

      {mode === "auto" ? (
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
      ) : (
        <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                اختر الأذون المطلوب تجميعها ({selectedIds.length} مختار)
              </h3>
              <p className="text-xs text-slate-500">
                الإجمالي المختار:{" "}
                <span className="font-bold text-[#0f4c81]">
                  {formatMoney(selectedTotal)}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllFiltered}
                className="btn-secondary px-2.5 py-1 text-xs"
              >
                تحديد الظاهر
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="btn-secondary px-2.5 py-1 text-xs"
                >
                  إلغاء التحديد
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الإذن أو رقم الطلب أو المورد أو الجهة..."
            className="input-field bg-white"
          />

          <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-right text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-2.5">اختيار</th>
                  <th className="p-2.5">الدور</th>
                  <th className="p-2.5">رقم الإذن</th>
                  <th className="p-2.5">تاريخ أمر التوريد</th>
                  <th className="p-2.5">رقم الطلب</th>
                  <th className="p-2.5">الجهة الفنية</th>
                  <th className="p-2.5">المورد</th>
                  <th className="p-2.5">القيمة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPdns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-4 text-center text-slate-500">
                      لا توجد أذون غير مدفوعة مطابقة
                    </td>
                  </tr>
                ) : (
                  filteredPdns.map((p) => {
                    const checked = selectedSet.has(p.id);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => toggleId(p.id)}
                        className={`cursor-pointer hover:bg-slate-50 ${
                          checked ? "bg-amber-50/70" : ""
                        }`}
                      >
                        <td className="p-2.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleId(p.id)}
                            className="h-4 w-4 rounded text-[#0f4c81]"
                          />
                        </td>
                        <td className="p-2.5 font-semibold text-slate-500">
                          #{p.queue_order}
                        </td>
                        <td className="p-2.5 font-bold text-[#0f4c81]">
                          {p.pdn_number}
                        </td>
                        <td className="p-2.5">{formatDate(p.supply_order_date)}</td>
                        <td className="p-2.5">{p.sor_number}</td>
                        <td className="p-2.5">{p.technical_body_name}</td>
                        <td className="p-2.5">{p.supplier_name}</td>
                        <td className="p-2.5 font-bold">
                          {formatMoney(p.amount)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              سبب التجميعة الخاصة / الملاحظات الرقابية *
            </label>
            <textarea
              name="selection_reason"
              required
              minLength={3}
              rows={2}
              className="input-field bg-white"
              placeholder="مثال: بناءً على توجيه السلطة المختصة لمخاطبة المالية بهذه الأذون على وجه السرعة..."
            />
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
        <button
          type="submit"
          disabled={isPending || (mode === "manual" && selectedIds.length === 0)}
          className="btn-primary"
        >
          {isPending
            ? mode === "manual"
              ? "جاري إنشاء التجميعة اليدوية..."
              : "جاري الاختيار الآلي وإنشاء المدفوعة..."
            : mode === "manual"
            ? `إنشاء المدفوعة (${selectedIds.length} إذن — ${formatMoney(selectedTotal)})`
            : "إنشاء المدفوعة"}
        </button>
        <Link href="/payments" className="btn-secondary">
          إلغاء
        </Link>
      </div>
    </form>
  );
}
