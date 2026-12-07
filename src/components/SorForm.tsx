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

  return (
    <form action={formAction} className="card space-y-6">
      {state.error && (
        <div className="alert-error" role="alert">
          {state.error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">
            رقم طلب أمر الإمداد *
          </label>
          <input
            name="sor_number"
            type="text"
            required
            dir="ltr"
            value={sorNumber}
            onChange={(e) => setSorNumber(e.target.value)}
            className={`input-field text-left ${
              sorNumberDuplicateError ? "border-red-500 focus:border-red-500" : ""
            }`}
            placeholder="مثال: 2026-001"
          />
          {sorNumberDuplicateError && (
            <p className="mt-1 text-xs font-bold text-red-700" role="alert">
              {sorNumberDuplicateError}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">
            الجهة الفنية (التسلسل التنظيمي: قطاع ← إدارة مركزية ← إدارة عامة ← ...) *
          </label>
          <CascadingTechnicalBodySelect
            bodies={technicalBodies}
            defaultValue={initialData?.technical_body_id || ""}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">الفئة *</label>
          <CascadingCategorySelect
            categories={categories}
            defaultValue={initialData?.category_id || ""}
          />
        </div>

        <div>
          <label className="form-label mb-1.5 block">
            إجمالي قيمة الطلب (ج.م) *
          </label>
          <input
            name="total_amount"
            type="number"
            step="0.01"
            min="0"
            required
            dir="ltr"
            defaultValue={initialData?.total_amount ?? ""}
            className="input-field text-left"
            placeholder="0.00"
          />
        </div>

        <div>
          <label className="form-label mb-1.5 block">تاريخ الطلب (اختياري)</label>
          <input
            name="request_date"
            type="date"
            dir="ltr"
            defaultValue={initialData?.request_date || ""}
            className="input-field text-left"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">
            مصدر التمويل *
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-teal-700 has-checked:border-teal-700 has-checked:bg-teal-50/50">
              <input
                type="radio"
                name="funding_source"
                value="treasury"
                defaultChecked={(initialData?.funding_source || "treasury") === "treasury"}
                required
                className="h-4 w-4 text-teal-700"
              />
              <div>
                <div className="text-sm font-bold text-slate-900">الخزانة</div>
                <div className="text-[11px] text-slate-500">تمويل من الخزانة العامة</div>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-teal-700 has-checked:border-teal-700 has-checked:bg-teal-50/50">
              <input
                type="radio"
                name="funding_source"
                value="self_funding"
                defaultChecked={initialData?.funding_source === "self_funding"}
                required
                className="h-4 w-4 text-teal-700"
              />
              <div>
                <div className="text-sm font-bold text-slate-900">التمويل الذاتي</div>
                <div className="text-[11px] text-slate-500">موارد ذاتية للوزارة</div>
              </div>
            </label>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">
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
            placeholder="مثال: T32 / UPA / رقم العقد أو وصف المناقصة الموحدة..."
          />
          <p className="mt-1 text-[11px] text-slate-500">
            عند إدخال رقم أو وصف عقد، يتم تصنيف الطلب تلقائياً كعقد (سداد مقدم) وتمييزه بلون خاص.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">
            طبيعة السداد (عقد / أمر توريد) *
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-slate-400 has-checked:border-slate-700 has-checked:bg-slate-50">
              <input
                type="radio"
                name="payment_type"
                value="after_supply"
                checked={paymentType === "after_supply"}
                onChange={() => setPaymentType("after_supply")}
                className="h-4 w-4 text-slate-700"
              />
              <div>
                <div className="text-sm font-bold text-slate-900">سداد بعد التوريد</div>
                <div className="text-[11px] text-slate-500">طلب إمداد عادي يتم سداده بعد التوريد</div>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-violet-200 p-3 hover:border-violet-600 has-checked:border-violet-700 has-checked:bg-violet-50/70">
              <input
                type="radio"
                name="payment_type"
                value="advance"
                checked={paymentType === "advance"}
                onChange={() => setPaymentType("advance")}
                className="h-4 w-4 text-violet-700"
              />
              <div>
                <div className="text-sm font-bold text-violet-900">عقد — سداد مقدم</div>
                <div className="text-[11px] text-violet-600">يمثل عقداً/مناقصة موحدة ويُميَّز بلون خاص</div>
              </div>
            </label>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">
            اسم المعتمد على نظام الشراء الموحد *
          </label>
          <input
            name="approved_by_name"
            type="text"
            required
            defaultValue={initialData?.approved_by_name || ""}
            className="input-field"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="form-label mb-1.5 block">ملاحظات</label>
          <textarea
            name="notes"
            rows={3}
            defaultValue={initialData?.notes || ""}
            className="input-field"
          />
        </div>

        {initialData && (
          <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <label className="form-label mb-1.5 block text-amber-900">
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

      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
        <button
          type="submit"
          disabled={isPending || Boolean(sorNumberDuplicateError)}
          className="btn-primary"
        >
          {isPending ? "جاري الحفظ..." : submitLabel}
        </button>
        <Link href={cancelHref} className="btn-secondary">
          إلغاء
        </Link>
      </div>
    </form>
  );
}
