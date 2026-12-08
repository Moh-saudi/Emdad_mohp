"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Banknote, ShieldCheck } from "lucide-react";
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
      ? "رقم طلب الإمداد هذا مسجل من قبل ولا يمكن تكراره"
      : null;
  }, [sorNumber, existingSorSet, remoteDuplicateSor]);

  const parsedAmount = parseFloat(totalAmountInput);
  const amountInWords =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? moneyToArabicWords(Number(parsedAmount.toFixed(2)))
      : "";

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <div className="alert-error" role="alert">
          {state.error}
        </div>
      )}

      {/* Section 1: Identity & Classification */}
      <section className="card space-y-4 p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              1. بيانات الطلب والتصنيف التنظيمي
            </h2>
            <p className="text-xs text-slate-500">
              رقم طلب أمر الإمداد والجهة الفنية الطالبة وفئة الأصناف
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="form-label form-label-required mb-1.5">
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
              <p className="mt-1 text-xs font-bold text-red-700" role="alert">
                {sorNumberDuplicateError}
              </p>
            )}
          </div>

          <div>
            <label className="form-label mb-1.5">تاريخ الطلب (اختياري)</label>
            <input
              name="request_date"
              type="date"
              dir="ltr"
              defaultValue={initialData?.request_date || ""}
              className="input-field text-left"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="form-label form-label-required mb-1.5">
              الجهة الفنية (قطاع ← إدارة مركزية ← إدارة عامة ← ...)
            </label>
            <CascadingTechnicalBodySelect
              bodies={technicalBodies}
              defaultValue={initialData?.technical_body_id || ""}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="form-label form-label-required mb-1.5">
              الفئة (رئيسية ← فرعية)
            </label>
            <CascadingCategorySelect
              categories={categories}
              defaultValue={initialData?.category_id || ""}
            />
          </div>
        </div>
      </section>

      {/* Section 2: Financial Value, Funding & Contract */}
      <section className="card space-y-4 p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
            <Banknote className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              2. القيمة المالية والتمويل والعقد
            </h2>
            <p className="text-xs text-slate-500">
              إجمالي القيمة ومصدر التمويل وتحديد ما إذا كان الطلب عقداً (سداد مقدم)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="form-label form-label-required mb-1.5">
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
              className="input-field text-left text-base font-bold tabular-nums"
              placeholder="0.00"
            />
          </div>

          <div>
            <label className="form-label mb-1.5">
              رقم العقد أو وصف العقد (إن وجد)
            </label>
            <input
              name="contract_description"
              type="text"
              value={contractDescription}
              onChange={(e) => {
                const val = e.target.value;
                setContractDescription(val);
                if (val.trim()) {
                  setPaymentType("advance");
                }
              }}
              className="input-field"
              placeholder="مثال: T32 / UPA / مناقصة موحدة..."
            />
          </div>

          {amountInWords && (
            <div className="sm:col-span-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs font-bold text-teal-900">
              القيمة بالحروف: {amountInWords}
            </div>
          )}

          <div>
            <label className="form-label form-label-required mb-1.5">
              مصدر التمويل
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition hover:border-teal-600 has-checked:border-teal-700 has-checked:bg-teal-50/60">
                <input
                  type="radio"
                  name="funding_source"
                  value="treasury"
                  defaultChecked={
                    (initialData?.funding_source || "treasury") === "treasury"
                  }
                  required
                  className="h-4 w-4 text-teal-700"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">الخزانة</div>
                  <div className="text-[11px] text-slate-500">الخزانة العامة</div>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition hover:border-teal-600 has-checked:border-teal-700 has-checked:bg-teal-50/60">
                <input
                  type="radio"
                  name="funding_source"
                  value="self_funding"
                  defaultChecked={initialData?.funding_source === "self_funding"}
                  required
                  className="h-4 w-4 text-teal-700"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    التمويل الذاتي
                  </div>
                  <div className="text-[11px] text-slate-500">موارد ذاتية</div>
                </div>
              </label>
            </div>
          </div>

          <div>
            <label className="form-label form-label-required mb-1.5">
              طبيعة السداد (عقد / أمر توريد)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition hover:border-slate-400 has-checked:border-slate-700 has-checked:bg-slate-50">
                <input
                  type="radio"
                  name="payment_type"
                  value="after_supply"
                  checked={paymentType === "after_supply"}
                  onChange={() => setPaymentType("after_supply")}
                  className="h-4 w-4 text-slate-700"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    سداد بعد التوريد
                  </div>
                  <div className="text-[11px] text-slate-500">طلب إمداد عادي</div>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-violet-200 p-3 transition hover:border-violet-600 has-checked:border-violet-700 has-checked:bg-violet-50/70">
                <input
                  type="radio"
                  name="payment_type"
                  value="advance"
                  checked={paymentType === "advance"}
                  onChange={() => setPaymentType("advance")}
                  className="h-4 w-4 text-violet-700"
                />
                <div>
                  <div className="text-xs font-bold text-violet-900">
                    عقد — سداد مقدم
                  </div>
                  <div className="text-[11px] text-violet-600">مناقصة / عقد موحد</div>
                </div>
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Approval & Notes */}
      <section className="card space-y-4 p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              3. الاعتماد والملاحظات
            </h2>
            <p className="text-xs text-slate-500">
              اسم المعتمد على نظام الشراء الموحد وأي ملاحظات إضافية
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="form-label form-label-required mb-1.5">
              اسم المعتمد على نظام الشراء الموحد
            </label>
            <input
              name="approved_by_name"
              type="text"
              required
              defaultValue={initialData?.approved_by_name || ""}
              className="input-field"
              placeholder="الاسم الكامل للمسؤول المعتمد..."
            />
          </div>

          <div>
            <label className="form-label mb-1.5">ملاحظات (اختياري)</label>
            <textarea
              name="notes"
              rows={2}
              defaultValue={initialData?.notes || ""}
              className="input-field"
              placeholder="أي ملاحظات أو تفاصيل إضافية..."
            />
          </div>

          {initialData && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <label className="form-label mb-1.5 text-amber-900">
                سبب التعديل *
              </label>
              <textarea
                name="edit_reason"
                rows={2}
                required
                minLength={3}
                className="input-field bg-white"
                placeholder="اذكر سبب تعديل بيانات الطلب (إجباري للرقابة)..."
              />
            </div>
          )}
        </div>
      </section>

      <div className="flex items-center justify-end gap-3 pt-1">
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
    </form>
  );
}
