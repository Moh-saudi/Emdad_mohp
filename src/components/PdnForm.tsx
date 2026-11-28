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
  funding_source?: "treasury" | "self_funding";
}

export interface CompanyOption {
  id: string;
  name_ar: string;
}

export interface StorageLocationOption {
  id: string;
  name_ar: string;
  location_type: "main" | "branch";
}

interface PdnFormProps {
  action: (prevState: PdnFormState, formData: FormData) => Promise<PdnFormState>;
  sors: SorOption[];
  categories: CategoryNode[];
  companies: CompanyOption[];
  storageLocations: StorageLocationOption[];
  initialData?: {
    id: string;
    pdn_number: string;
    pdn_date: string;
    supplier_name: string;
    company_id?: string | null;
    sor_id: string;
    category_id: string;
    amount: number;
    supply_order_date: string;
    storage_location?: "main" | "branch" | null;
    storage_location_id?: string | null;
  };
  defaultSorId?: string;
  submitLabel: string;
  cancelHref: string;
}

export default function PdnForm({
  action,
  sors,
  categories,
  companies,
  storageLocations,
  initialData,
  defaultSorId,
  submitLabel,
  cancelHref,
}: PdnFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    error: null,
  });

  const [sorSearch, setSorSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [storageSearch, setStorageSearch] = useState("");
  const [selectedStorageId, setSelectedStorageId] = useState(
    initialData?.storage_location_id || ""
  );
  const [selectedCompanyId, setSelectedCompanyId] = useState(() => {
    if (initialData?.company_id) return initialData.company_id;
    if (initialData?.supplier_name) {
      const matched = companies.find(
        (c) =>
          c.name_ar.trim().toLowerCase() ===
          initialData.supplier_name.trim().toLowerCase()
      );
      if (matched) return matched.id;
    }
    return "";
  });
  const [selectedSorId, setSelectedSorId] = useState(
    initialData?.sor_id || defaultSorId || ""
  );
  const [amountInput, setAmountInput] = useState(
    initialData?.amount !== undefined ? String(initialData.amount) : ""
  );

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) => c.name_ar.toLowerCase().includes(q) || c.id === selectedCompanyId
    );
  }, [companies, companySearch, selectedCompanyId]);

  const filteredStorageLocations = useMemo(() => {
    const q = storageSearch.trim().toLowerCase();
    if (!q) return storageLocations;
    return storageLocations.filter(
      (l) => l.name_ar.toLowerCase().includes(q) || l.id === selectedStorageId
    );
  }, [storageLocations, storageSearch, selectedStorageId]);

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

  const effectiveCategoryId =
    selectedSor?.category_id || initialData?.category_id || "";
  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const resolvedCategoryPath = useMemo(() => {
    if (!effectiveCategoryId) return "";
    const parts: string[] = [];
    let cur = categoryNameMap.get(effectiveCategoryId);
    while (cur) {
      parts.unshift(cur.name_ar);
      cur = cur.parent_id ? categoryNameMap.get(cur.parent_id) : undefined;
    }
    return parts.join(" ← ");
  }, [effectiveCategoryId, categoryNameMap]);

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
            اسم الشركة / المورد *
          </label>
          <div className="space-y-2">
            <input
              type="text"
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              placeholder="ابحث باسم الشركة لتضييق القائمة..."
              className="input-field"
            />
            <select
              name="company_id"
              required
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="input-field"
            >
              <option value="">اختر الشركة المعتمدة...</option>
              {filteredCompanies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_ar}
                </option>
              ))}
            </select>
            {companies.length === 0 && (
              <p className="text-xs text-amber-700">
                لا توجد شركات مضافة بعد — يرجى إضافة الشركات من لوحة الإدارة (الشركات والموردون).
              </p>
            )}
          </div>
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

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            الفئة (مرتبطة بطلب أمر الإمداد تلقائياً)
          </label>
          <input type="hidden" name="category_id" value={effectiveCategoryId} />
          <div className="input-field flex items-center bg-slate-100/80 text-slate-700">
            {resolvedCategoryPath || "اختر طلب أمر الإمداد أولاً لتظهر الفئة تلقائياً"}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            مصدر التمويل (مرتبط بطلب أمر الإمداد)
          </label>
          <div className="input-field flex items-center bg-slate-100/80 text-slate-700">
            {selectedSor?.funding_source === "self_funding"
              ? "التمويل الذاتي"
              : selectedSor
              ? "الخزانة"
              : "اختر طلب أمر الإمداد أولاً"}
          </div>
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
            تاريخ أمر التوريد *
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

        <div className="sm:col-span-2 space-y-2">
          <label className="block text-sm font-semibold text-slate-700">
            مكان التخزين (اختياري)
          </label>
          <input
            type="text"
            value={storageSearch}
            onChange={(e) => setStorageSearch(e.target.value)}
            placeholder="اكتب للبحث عن مكان التخزين (رئيسي / فرعي)..."
            className="input-field"
          />
          <select
            name="storage_location_id"
            value={selectedStorageId}
            onChange={(e) => setSelectedStorageId(e.target.value)}
            className="input-field"
          >
            <option value="">غير محدد</option>
            {filteredStorageLocations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name_ar} ({loc.location_type === "main" ? "رئيسي" : "فرعي"})
              </option>
            ))}
          </select>
        </div>

        {initialData && (
          <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <label className="mb-1.5 block text-sm font-semibold text-amber-900">
              سبب التعديل *
            </label>
            <textarea
              name="edit_reason"
              rows={2}
              required
              minLength={3}
              className="input-field bg-white"
              placeholder="اذكر سبب تعديل بيانات إذن التسليم (إجباري للرقابة)..."
            />
          </div>
        )}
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
