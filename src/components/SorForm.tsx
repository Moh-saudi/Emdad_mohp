"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import CascadingCategorySelect, {
  type CategoryNode,
} from "@/components/CascadingCategorySelect";
import CascadingTechnicalBodySelect, {
  type TechnicalBodyNode,
} from "@/components/CascadingTechnicalBodySelect";
import DateInputDMY from "@/components/DateInputDMY";
import type { SorFormState } from "@/app/(app)/sor/actions";
import { formatDate, formatMoney, moneyToArabicWords } from "@/lib/format";

export interface RecentSorRow {
  id: string;
  sor_number: string;
  technical_body_name: string;
  category_name: string;
  total_amount: number;
  request_date: string | null;
  payment_type: "advance" | "after_supply";
  contract_description: string | null;
}

interface SorFormProps {
  action: (prevState: SorFormState, formData: FormData) => Promise<SorFormState>;
  technicalBodies: TechnicalBodyNode[];
  categories: CategoryNode[];
  recentSors?: RecentSorRow[];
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
  recentSors,
  existingSorNumbers = [],
  initialData,
  submitLabel,
  cancelHref,
}: SorFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    error: null,
  });
  const [sorNumber, setSorNumber] = useState(initialData?.sor_number || "");
  const [remoteDuplicateSor, setRemoteDuplicateSor] = useState<{
    exists: boolean;
    createdByName?: string | null;
  }>({ exists: false });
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
      setRemoteDuplicateSor({ exists: false });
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
        setRemoteDuplicateSor({
          exists: Boolean(json.exists),
          createdByName: json.createdByName || null,
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setRemoteDuplicateSor({ exists: false });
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
    if (remoteDuplicateSor.exists) {
      const byPart = remoteDuplicateSor.createdByName
        ? ` بواسطة: ${remoteDuplicateSor.createdByName}`
        : "";
      return `رقم طلب الإمداد مسجل من قبل${byPart}`;
    }
    return existingSorSet.has(q) ? "رقم طلب الإمداد مسجل من قبل" : null;
  }, [sorNumber, existingSorSet, remoteDuplicateSor]);

  const parsedAmount = parseFloat(totalAmountInput);
  const amountInWords =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? moneyToArabicWords(Number(parsedAmount.toFixed(2)))
      : "";

  const recentTotalAmount = useMemo(
    () => (recentSors || []).reduce((acc, r) => acc + Number(r.total_amount || 0), 0),
    [recentSors]
  );

  return (
    <div className="space-y-4">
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
          <label className="form-label mb-1">
            تاريخ الطلب — يوم/شهر/سنة (اختياري)
          </label>
          <DateInputDMY
            name="request_date"
            defaultValue={initialData?.request_date || ""}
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

      {/* User-Scoped Today's Recorded SORs Table */}
      {!initialData && recentSors !== undefined && (
        <section className="card overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                طلبات الإمداد التي سجلتها اليوم
              </h2>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold tabular-nums text-teal-800">
                {recentSors.length} طلب
              </span>
              {recentSors.length > 0 && (
                <span className="text-xs font-bold tabular-nums text-slate-700">
                  • الإجمالي: {formatMoney(recentTotalAmount)}
                </span>
              )}
            </div>
            <Link
              href="/sor"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              عرض جميع الطلبات ←
            </Link>
          </div>

          {recentSors.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-slate-500">
              لم تسجل أي طلبات إمداد اليوم بعد — ستظهر هنا فور الحفظ مباشرة (خاصة بحسابك فقط).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-custom text-xs">
                <thead>
                  <tr>
                    <th>رقم الطلب</th>
                    <th>طبيعة السداد</th>
                    <th>الجهة الفنية</th>
                    <th>الفئة</th>
                    <th>التاريخ</th>
                    <th>الإجمالي</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSors.map((r) => (
                    <tr
                      key={r.id}
                      className={
                        r.payment_type === "advance"
                          ? "bg-violet-50/40 hover:bg-violet-50/70"
                          : undefined
                      }
                    >
                      <td className="font-bold text-[#0f4c81]">{r.sor_number}</td>
                      <td>
                        {r.payment_type === "advance" ? (
                          <span className="rounded border border-violet-200 bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-900">
                            عقد • سداد مقدم
                          </span>
                        ) : (
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            سداد بعد التوريد
                          </span>
                        )}
                      </td>
                      <td>{r.technical_body_name}</td>
                      <td>{r.category_name}</td>
                      <td>{r.request_date ? formatDate(r.request_date) : "—"}</td>
                      <td className="font-bold tabular-nums text-slate-900">
                        {formatMoney(r.total_amount)}
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/sor/${r.id}`}
                            className="btn-secondary btn-sm py-1"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>عرض</span>
                          </Link>
                          <Link
                            href={`/sor/${r.id}/edit`}
                            className="btn-secondary btn-sm py-1"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>تعديل</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
