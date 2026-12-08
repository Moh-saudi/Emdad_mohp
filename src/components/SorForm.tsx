"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CascadingCategorySelect, {
  type CategoryNode,
} from "@/components/CascadingCategorySelect";
import CascadingTechnicalBodySelect, {
  type TechnicalBodyNode,
} from "@/components/CascadingTechnicalBodySelect";
import type { SorFormState } from "@/app/(app)/sor/actions";
import { moneyToArabicWords } from "@/lib/format";

interface SorFormProps {
  action: (prevState: SorFormState, formData: FormData) => Promise<SorFormState>;
  technicalBodies: TechnicalBodyNode[];
  categories: CategoryNode[];
  existingSorNumbers?: string[];
  initialData?: {
    id: string;
    sor_number: string;
    technical_body_id: string;
    category_id: string;
    total_amount: number;
    funding_source?: "treasury" | "self_funding";
    payment_type?: "advance" | "after_supply";
    contract_description?: string | null;
    request_date: string | null;
    approved_by_name: string;
    notes: string | null;
  };
  submitLabel: string;
  cancelHref: string;
}

export default function SorForm({
  action,
  technicalBodies,
  categories,
  existingSorNumbers = [],
  initialData,
  submitLabel,
  cancelHref,
}: SorFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    error: null,
  });
  const [sorNumber, setSorNumber] = useState(initialData?.sor_number || "");
  const [remoteDuplicateSor, setRemoteDuplicateSor] = useState(false);
  const [totalAmountInput, setTotalAmountInput] = useState(
    initialData?.total_amount !== undefined ? String(initialData.total_amount) : ""
  );
  const [contractDescription, setContractDescription] = useState(
    initialData?.contract_description || ""
  );
  const [paymentType, setPaymentType] = useState<"advance" | "after_supply">(
    initialData?.payment_type ||
      (initialData?.contract_description ? "advance" : "after_supply")
  );

  useEffect(() => {
    const val = sorNumber.trim();
    if (!val) {
      setRemoteDuplicateSor(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          type: "sor",
          value: val,
        });
        if (initialData?.id) params.set("exclude_id", initialData.id);
        const res = await fetch(`/api/check-duplicate?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        setRemoteDuplicateSor(Boolean(json.exists));
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setRemoteDuplicateSor(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sorNumber, initialData?.id]);

  const existingSorSet = useMemo(
    () => new Set(existingSorNumbers.map((s) => s.trim().toLowerCase())),
    [existingSorNumbers]
  );

  const sorNumberDuplicateError = useMemo(() => {
    const q = sorNumber.trim().toLowerCase();
    if (!q) return null;
    return existingSorSet.has(q) || remoteDuplicateSor
      ? "رقم طلب الإمداد مسجل من قبل"
      : null;
  }, [sorNumber, existingSorSet, remoteDuplicateSor]);

  const parsedAmount = parseFloat(totalAmountInput);
  const amountInWords =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? moneyToArabicWords(Number(parsedAmount.toFixed(2)))
      : "";

  return (
    <form action={formAction} className="card space-y-3.5 p-4">
      {state.error && (
        <div className="alert-error py-2 text-xs" role="alert">
          {state.error}
        </div>
      )}

      {/* Row 1: SOR Number + Amount + Request Date */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="form-label form-label-required mb-1">
            رقم طلب أمر الإمداد
          </label>
          <input
            name="sor_number"
            type="text"
            required
            dir="ltr"
            value={sorNumber}
            onChange={(e) => setSorNumber(e.target.value)}
            className={`input-field text-left font-bold ${
              sorNumberDuplicateError
                ? "border-red-500 focus:border-red-500"
                : ""
            }`}
            placeholder="مثال: 8932731"
          />
          {sorNumberDuplicateError && (
            <p className="mt-0.5 text-[11px] font-bold text-red-700" role="alert">
              {sorNumberDuplicateError}
            </p>
          )}
        </div>

        <div>
          <label className="form-label form-label-required mb-1">
            إجمالي قيمة الطلب (ج.م)
          </label>
          <input
            name="total_amount"
            type="number"
            step="0.01"
            min="0"
            required
            dir="ltr"
            value={totalAmountInput}
            onChange={(e) => setTotalAmountInput(e.target.value)}
            className="input-field text-left font-bold tabular-nums"
            placeholder="0.00"
          />
        </div>

        <div>
          <label className="form-label mb-1">تاريخ الطلب (اختياري)</label>
          <input
            name="request_date"
            type="date"
            dir="ltr"
            defaultValue={initialData?.request_date || ""}
            className="input-field text-left"
          />
        </div>
      </div>

      {/* Row 2: Technical Body + Category side by side */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div>
          <label className="form-label form-label-required mb-1">
            الجهة الفنية
          </label>
          <CascadingTechnicalBodySelect
            bodies={technicalBodies}
            defaultValue={initialData?.technical_body_id || ""}
          />
        </div>

        <div>
          <label className="form-label form-label-required mb-1">الفئة</label>
          <CascadingCategorySelect
            categories={categories}
            defaultValue={initialData?.category_id || ""}
          />
        </div>
      </div>

      {/* Row 3: Funding Source + Payment Type */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div>
          <label className="form-label form-label-required mb-1">
            مصدر التمويل
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold transition hover:border-teal-600 has-checked:border-teal-700 has-checked:bg-teal-50/70">
              <input
                type="radio"
                name="funding_source"
                value="treasury"
                defaultChecked={
                  (initialData?.funding_source || "treasury") === "treasury"
                }
                required
                className="h-3.5 w-3.5 text-teal-700"
              />
              <span>الخزانة العامة</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold transition hover:border-teal-600 has-checked:border-teal-700 has-checked:bg-teal-50/70">
              <input
                type="radio"
                name="funding_source"
                value="self_funding"
                defaultChecked={initialData?.funding_source === "self_funding"}
                required
                className="h-3.5 w-3.5 text-teal-700"
              />
              <span>التمويل الذاتي</span>
            </label>
          </div>
        </div>

        <div>
          <label className="form-label form-label-required mb-1">
            طبيعة السداد (عقد / أمر توريد)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold transition hover:border-slate-400 has-checked:border-slate-700 has-checked:bg-slate-50">
              <input
                type="radio"
                name="payment_type"
                value="after_supply"
                checked={paymentType === "after_supply"}
                onChange={() => setPaymentType("after_supply")}
                className="h-3.5 w-3.5 text-slate-700"
              />
              <span>سداد بعد التوريد</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-violet-200 px-3 py-2 text-xs font-bold text-violet-900 transition hover:border-violet-600 has-checked:border-violet-700 has-checked:bg-violet-50/80">
              <input
                type="radio"
                name="payment_type"
                value="advance"
                checked={paymentType === "advance"}
                onChange={() => setPaymentType("advance")}
                className="h-3.5 w-3.5 text-violet-700"
              />
              <span>عقد — سداد مقدم</span>
            </label>
          </div>
        </div>
      </div>

      {/* Row 4: Contract Description + Approved By + Notes */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="form-label mb-1">رقم أو وصف العقد (إن وجد)</label>
          <input
            name="contract_description"
            type="text"
            value={contractDescription}
            onChange={(e) => {
              const val = e.target.value;
              setContractDescription(val);
              if (val.trim()) setPaymentType("advance");
            }}
            className="input-field"
            placeholder="مثال: T32 / UPA / مناقصة..."
          />
        </div>

        <div>
          <label className="form-label form-label-required mb-1">
            اسم المعتمد على الشراء الموحد
          </label>
          <input
            name="approved_by_name"
            type="text"
            required
            defaultValue={initialData?.approved_by_name || ""}
            className="input-field"
            placeholder="الاسم الكامل للمعتمد..."
          />
        </div>

        <div>
          <label className="form-label mb-1">ملاحظات (اختياري)</label>
          <input
            name="notes"
            type="text"
            defaultValue={initialData?.notes || ""}
            className="input-field"
            placeholder="ملاحظات إضافية..."
          />
        </div>
      </div>

      {initialData && (
        <div>
          <label className="form-label form-label-required mb-1 text-amber-900">
            سبب التعديل
          </label>
          <input
            name="edit_reason"
            type="text"
            required
            minLength={3}
            className="input-field border-amber-300 bg-amber-50/40"
            placeholder="اذكر سبب تعديل بيانات الطلب (إجباري للرقابة)..."
          />
        </div>
      )}

      {/* Compact Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="text-xs text-slate-500">
          {amountInWords ? (
            <span className="font-semibold text-teal-800">{amountInWords}</span>
          ) : (
            <span>عند إدخال وصف عقد يتم تصنيفه تلقائياً كعقد (سداد مقدم)</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link href={cancelHref} className="btn-secondary">
            إلغاء
          </Link>
          <button
            type="submit"
            disabled={isPending || Boolean(sorNumberDuplicateError)}
            className="btn-primary px-6"
          >
            {isPending ? "جاري الحفظ..." : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
