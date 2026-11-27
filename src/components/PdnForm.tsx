"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import CascadingCategorySelect, {
  type CategoryNode,
} from "@/components/CascadingCategorySelect";
import type { PdnFormState } from "@/app/(app)/pdn/actions";
import { formatMoney } from "@/lib/format";

export interface SorOption {
  id: string;
  sor_number: string;
  remaining_amount: number;
  category_id: string;
}

interface PdnFormProps {
  action: (prevState: PdnFormState, formData: FormData) => Promise<PdnFormState>;
  sors: SorOption[];
  categories: CategoryNode[];
  initialData?: {
    id: string;
    pdn_number: string;
    pdn_date: string;
    supplier_name: string;
    sor_id: string;
    category_id: string;
    amount: number;
    supply_order_date: string;
  };
  defaultSorId?: string;
  submitLabel: string;
  cancelHref: string;
}

export default function PdnForm({
  action,
  sors,
  categories,
  initialData,
  defaultSorId,
  submitLabel,
  cancelHref,
}: PdnFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    error: null,
  });

  const [sorSearch, setSorSearch] = useState("");
  const [selectedSorId, setSelectedSorId] = useState(
    initialData?.sor_id || defaultSorId || ""
  );
  const [amountInput, setAmountInput] = useState(
    initialData?.amount !== undefined ? String(initialData.amount) : ""
  );

  const filteredSors = useMemo(() => {
    const q = sorSearch.trim().toLowerCase();
    if (!q) return sors;
    return sors.filter(
      (s) => s.sor_number.toLowerCase().includes(q) || s.id === selectedSorId
    );
  }, [sors, sorSearch, selectedSorId]);

  const selectedSor = useMemo(
    () => sors.find((s) => s.id === selectedSorId),
    [sors, selectedSorId]
  );

  // When editing an existing PDN on the same SOR, available remaining includes its own current amount
  const effectiveRemaining = useMemo(() => {
    if (!selectedSor) return null;
    const base = Number(selectedSor.remaining_amount);
    if (initialData && initialData.sor_id === selectedSor.id) {
      return base + Number(initialData.amount);
    }
    return base;
  }, [selectedSor, initialData]);

  const parsedAmount = parseFloat(amountInput);
  const exceedsRemaining =
    effectiveRemaining !== null &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > effectiveRemaining;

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

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            رقم إذن التسليم المسعّر *
          </label>
          <input
            name="pdn_number"
            type="text"
            required
            dir="ltr"
            defaultValue={initialData?.pdn_number || ""}
            className="input-field text-left"
            placeholder="مثال: PDN-2026-001"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            تاريخ إذن التسليم *
          </label>
          <input
            name="pdn_date"
            type="date"
            required
            dir="ltr"
            defaultValue={initialData?.pdn_date || ""}
            className="input-field text-left"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            اسم المورد *
          </label>
          <input
            name="supplier_name"
            type="text"
            required
            defaultValue={initialData?.supplier_name || ""}
            className="input-field"
          />
        </div>

        <div className="sm:col-span-2 space-y-2">
          <label className="block text-sm font-semibold text-slate-700">
            طلب أمر الإمداد (SOR) *
          </label>
          <input
            type="text"
            value={sorSearch}
            onChange={(e) => setSorSearch(e.target.value)}
            placeholder="ابحث برقم طلب أمر الإمداد..."
            className="input-field"
          />
          <select
            name="sor_id"
            required
            value={selectedSorId}
            onChange={(e) => setSelectedSorId(e.target.value)}
            className="input-field"
          >
            <option value="">اختر طلب أمر الإمداد...</option>
            {filteredSors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.sor_number} — المتبقي: {formatMoney(s.remaining_amount)}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            الفئة *
          </label>
          <CascadingCategorySelect
            categories={categories}
            defaultValue={initialData?.category_id || selectedSor?.category_id || ""}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            قيمة الإذن (ج.م) *
          </label>
          <input
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            dir="ltr"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className={`input-field text-left ${
              exceedsRemaining ? "border-red-500 focus:border-red-500" : ""
            }`}
            placeholder="0.00"
          />
          {effectiveRemaining !== null && (
            <div
              className={`mt-1.5 text-xs font-semibold ${
                exceedsRemaining ? "text-red-700" : "text-slate-600"
              }`}
            >
              المتبقي المتاح على الطلب: {formatMoney(effectiveRemaining)}
              {exceedsRemaining && " — القيمة المدخلة تتجاوز المتبقي!"}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            تاريخ أمر التوريد * (مفتاح الترتيب في الصرف)
          </label>
          <input
            name="supply_order_date"
            type="date"
            required
            dir="ltr"
            defaultValue={initialData?.supply_order_date || ""}
            className="input-field text-left"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
        <button
          type="submit"
          disabled={isPending || exceedsRemaining}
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
