"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import type { CategoryNode } from "@/components/CascadingCategorySelect";
import type { PdnFormState } from "@/app/(app)/pdn/actions";
import { formatDate, formatMoney, moneyToArabicWords } from "@/lib/format";

export interface SorOption {
  id: string;
  sor_number: string;
  technical_body_name?: string;
  total_amount?: number;
  remaining_amount: number;
  category_id: string;
  funding_source?: "treasury" | "self_funding";
  request_date?: string | null;
  payment_type?: "advance" | "after_supply";
  contract_description?: string | null;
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
  existingPdnNumbers?: string[];
  initialData?: {
    id: string;
    pdn_number: string;
    pdn_date: string;
    supplier_name: string;
    company_id?: string | null;
    sor_id: string;
    category_id: string;
    amount: number;
    supply_order_date: string | null;
    storage_location?: "main" | "branch" | null;
    storage_location_id?: string | null;
  };
  defaultSorId?: string;
  includeZeroSors?: boolean;
  submitLabel: string;
  cancelHref: string;
}

export default function PdnForm({
  action,
  sors,
  categories,
  companies,
  storageLocations,
  existingPdnNumbers = [],
  initialData,
  defaultSorId,
  includeZeroSors = false,
  submitLabel,
  cancelHref,
}: PdnFormProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(action, {
    error: null,
    createdSummary: null,
  });

  const [formKey, setFormKey] = useState(0);
  const [popupData, setPopupData] = useState<PdnFormState["createdSummary"]>(null);
  const [localAddedPdns, setLocalAddedPdns] = useState<string[]>([]);

  const [pdnNumber, setPdnNumber] = useState(initialData?.pdn_number || "");

  const [sorSearch, setSorSearch] = useState("");
  const [remoteSors, setRemoteSors] = useState<SorOption[]>(sors);
  const [isSearchingSor, setIsSearchingSor] = useState(false);
  const [remoteDuplicatePdn, setRemoteDuplicatePdn] = useState(false);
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
  const [selectedSorCache, setSelectedSorCache] = useState<SorOption | null>(
    () => sors.find((s) => s.id === (initialData?.sor_id || defaultSorId || "")) || null
  );
  const [pdnDate, setPdnDate] = useState(initialData?.pdn_date || "");
  const [supplyOrderDate, setSupplyOrderDate] = useState(
    initialData?.supply_order_date || ""
  );
  const [amountInput, setAmountInput] = useState(
    initialData?.amount !== undefined ? String(initialData.amount) : ""
  );

  const resetForNextPdn = () => {
    if (popupData?.pdnNumber) {
      setLocalAddedPdns((prev) => [...prev, popupData.pdnNumber]);
    }
    setPopupData(null);
    setPdnNumber("");
    setSorSearch("");
    setCompanySearch("");
    setStorageSearch("");
    setSelectedStorageId("");
    setSelectedCompanyId("");
    setSelectedSorId(defaultSorId || "");
    setSelectedSorCache(
      sors.find((s) => s.id === (defaultSorId || "")) || null
    );
    setRemoteSors(sors);
    setRemoteDuplicatePdn(false);
    setPdnDate("");
    setSupplyOrderDate("");
    setAmountInput("");
    setFormKey((k) => k + 1);
    router.refresh();
  };

  useEffect(() => {
    if (!state.createdSummary) return;
    setPopupData(state.createdSummary);
    const timer = setTimeout(() => {
      resetForNextPdn();
    }, 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.createdSummary]);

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

  useEffect(() => {
    const q = sorSearch.trim();
    if (!q) {
      setRemoteSors(sors);
      setIsSearchingSor(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingSor(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q,
          include_zero: includeZeroSors ? "1" : "0",
          limit: "30",
        });
        const res = await fetch(`/api/sor/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json.items)) {
          setRemoteSors(json.items);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          // ignore transient network errors
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingSor(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sorSearch, sors, includeZeroSors]);

  useEffect(() => {
    const val = pdnNumber.trim();
    if (!val) {
      setRemoteDuplicatePdn(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          type: "pdn",
          value: val,
        });
        if (initialData?.id) params.set("exclude_id", initialData.id);
        const res = await fetch(`/api/check-duplicate?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        setRemoteDuplicatePdn(Boolean(json.exists));
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setRemoteDuplicatePdn(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pdnNumber, initialData?.id]);

  const filteredSors = useMemo(() => {
    if (!selectedSorCache) return remoteSors;
    if (remoteSors.some((s) => s.id === selectedSorCache.id)) return remoteSors;
    return [selectedSorCache, ...remoteSors];
  }, [remoteSors, selectedSorCache]);

  const selectedSor = useMemo(
    () =>
      filteredSors.find((s) => s.id === selectedSorId) ||
      (selectedSorCache?.id === selectedSorId ? selectedSorCache : undefined),
    [filteredSors, selectedSorId, selectedSorCache]
  );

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
  const validPositiveAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const amountInWords = validPositiveAmount
    ? moneyToArabicWords(Number(parsedAmount.toFixed(2)))
    : "";
  const exceedsRemaining =
    effectiveRemaining !== null &&
    validPositiveAmount &&
    parsedAmount > effectiveRemaining;

  const existingPdnSet = useMemo(() => {
    const s = new Set<string>();
    for (const n of existingPdnNumbers) s.add(n.trim().toLowerCase());
    for (const n of localAddedPdns) s.add(n.trim().toLowerCase());
    return s;
  }, [existingPdnNumbers, localAddedPdns]);

  const pdnNumberDuplicateError = useMemo(() => {
    const q = pdnNumber.trim().toLowerCase();
    if (!q) return null;
    if (existingPdnSet.has(q) || remoteDuplicatePdn) {
      return "رقم إذن التسليم هذا مسجل من قبل ولا يمكن تكراره";
    }
    return null;
  }, [pdnNumber, existingPdnSet, remoteDuplicatePdn]);

  const supplyOrderDateError = useMemo(() => {
    if (selectedSor?.request_date && supplyOrderDate && supplyOrderDate <= selectedSor.request_date) {
      return `تاريخ أمر التوريد يجب أن يكون بعد تاريخ طلب الإمداد (${formatDate(
        selectedSor.request_date
      )}) ولا يصح أن يكون في نفس اليوم`;
    }
    return null;
  }, [selectedSor, supplyOrderDate]);

  const pdnDateError = useMemo(() => {
    if (supplyOrderDate && pdnDate && pdnDate <= supplyOrderDate) {
      return "تاريخ إذن التسليم يجب أن يكون بعد تاريخ أمر التوريد ولا يصح أن يكون في نفس اليوم";
    }
    if (!supplyOrderDate && selectedSor?.request_date && pdnDate && pdnDate <= selectedSor.request_date) {
      return `تاريخ إذن التسليم يجب أن يكون بعد تاريخ طلب الإمداد (${formatDate(
        selectedSor.request_date
      )}) ولا يصح أن يكون في نفس اليوم`;
    }
    return null;
  }, [selectedSor, pdnDate, supplyOrderDate]);

  return (
    <>
      {popupData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="animate-fade-up w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              تم حفظ إذن التسليم بنجاح
            </h3>
            <p className="text-sm leading-relaxed text-slate-700">
              تم إضافة إذن رقم{" "}
              <span className="font-bold text-[#0f4c81]">{popupData.pdnNumber}</span>{" "}
              من شركة{" "}
              <span className="font-bold text-slate-900">{popupData.supplierName}</span>{" "}
              بإجمالي{" "}
              <span className="font-bold text-emerald-700">
                {formatMoney(popupData.amount)}
              </span>
            </p>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900">
              {popupData.amountInWords}
            </div>
            <div className="text-[11px] text-slate-400">
              سيتم الانتقال تلقائياً لتسجيل إذن جديد خلال 3 ثوانٍ...
            </div>
            <button
              type="button"
              onClick={resetForNextPdn}
              className="btn-primary w-full"
            >
              تسجيل إذن جديد الآن
            </button>
          </div>
        </div>
      )}

      <form key={formKey} action={formAction} className="card space-y-5">
        {state.error && (
          <div className="alert-error" role="alert">
            {state.error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* 1. رقم الإذن */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              رقم إذن التسليم المسعّر *
            </label>
            <input
              name="pdn_number"
              type="text"
              required
              dir="ltr"
              value={pdnNumber}
              onChange={(e) => setPdnNumber(e.target.value)}
              className={`input-field text-left ${
                pdnNumberDuplicateError ? "border-red-500 focus:border-red-500" : ""
              }`}
              placeholder="مثال: 2026-001"
            />
            {pdnNumberDuplicateError && (
              <p className="mt-1 text-xs font-bold text-red-700" role="alert">
                {pdnNumberDuplicateError}
              </p>
            )}
          </div>

          {/* 2. تاريخ الإذن */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              تاريخ إذن التسليم *
            </label>
            <input
              name="pdn_date"
              type="date"
              required
              dir="ltr"
              value={pdnDate}
              onChange={(e) => setPdnDate(e.target.value)}
              className={`input-field text-left ${
                pdnDateError ? "border-red-500 focus:border-red-500" : ""
              }`}
            />
            {pdnDateError && (
              <p className="mt-1 text-xs font-bold text-red-700" role="alert">
                {pdnDateError}
              </p>
            )}
          </div>

          {/* 3. تاريخ أمر التوريد */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              تاريخ أمر التوريد
            </label>
            <input
              name="supply_order_date"
              type="date"
              dir="ltr"
              value={supplyOrderDate}
              onChange={(e) => setSupplyOrderDate(e.target.value)}
              className={`input-field text-left ${
                supplyOrderDateError ? "border-red-500 focus:border-red-500" : ""
              }`}
            />
            {supplyOrderDateError && (
              <p className="mt-1 text-xs font-bold text-red-700" role="alert">
                {supplyOrderDateError}
              </p>
            )}
          </div>

          {/* 4. المخزن */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700">
              المخزن
            </label>
            <input
              type="text"
              value={storageSearch}
              onChange={(e) => setStorageSearch(e.target.value)}
              placeholder="ابحث عن المخزن..."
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

          {/* 5. رقم طلب الإمداد + بياناته التلقائية */}
          <div className="sm:col-span-2 space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
            <label className="block text-sm font-semibold text-slate-800">
              رقم طلب أمر الإمداد *
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="relative">
                <input
                  type="text"
                  value={sorSearch}
                  onChange={(e) => setSorSearch(e.target.value)}
                  placeholder="ابحث برقم طلب الإمداد أو وصف العقد..."
                  className="input-field bg-white"
                />
                {isSearchingSor && (
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-teal-700">
                    جاري البحث...
                  </span>
                )}
              </div>
              <select
                name="sor_id"
                required
                value={selectedSorId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSorId(id);
                  const found = filteredSors.find((s) => s.id === id) || null;
                  setSelectedSorCache(found);
                }}
                className="input-field bg-white"
              >
                <option value="">اختر طلب أمر الإمداد...</option>
                {filteredSors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sor_number}
                    {s.payment_type === "advance" ? " [عقد • سداد مقدم]" : ""} — المتبقي:{" "}
                    {formatMoney(s.remaining_amount)}
                  </option>
                ))}
              </select>
            </div>

            <input type="hidden" name="category_id" value={effectiveCategoryId} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="detail-cell bg-white">
                <div className="detail-label">جهة الطلب (تلقائي)</div>
                <div className="detail-value text-xs">
                  {selectedSor?.technical_body_name || "—"}
                </div>
              </div>
              <div className="detail-cell bg-white">
                <div className="detail-label">الفئة (تلقائي)</div>
                <div className="detail-value text-xs">
                  {resolvedCategoryPath || "—"}
                </div>
              </div>
              <div className="detail-cell bg-white">
                <div className="detail-label">مصدر التمويل (تلقائي)</div>
                <div className="detail-value text-xs">
                  {selectedSor?.funding_source === "self_funding"
                    ? "التمويل الذاتي"
                    : selectedSor
                    ? "الخزانة"
                    : "—"}
                </div>
              </div>
              <div className="detail-cell bg-white">
                <div className="detail-label">تاريخ طلب الإمداد</div>
                <div className="detail-value text-xs">
                  {selectedSor?.request_date ? formatDate(selectedSor.request_date) : "—"}
                </div>
              </div>
              <div className="detail-cell bg-white">
                <div className="detail-label">إجمالي قيمة طلب الإمداد</div>
                <div className="detail-value text-xs text-slate-900">
                  {selectedSor?.total_amount !== undefined
                    ? formatMoney(selectedSor.total_amount)
                    : "—"}
                </div>
              </div>
              <div className="detail-cell bg-white">
                <div className="detail-label">المتبقي على استكمال قيمة الطلب</div>
                <div className="detail-value text-xs text-[#0f4c81]">
                  {effectiveRemaining !== null ? formatMoney(effectiveRemaining) : "—"}
                </div>
              </div>
              {selectedSor && (
                <div
                  className={`detail-cell sm:col-span-2 lg:col-span-3 ${
                    selectedSor.payment_type === "advance"
                      ? "border-violet-300 bg-violet-50/70"
                      : "bg-white"
                  }`}
                >
                  <div className="detail-label">طبيعة السداد والعقد (تلقائي)</div>
                  <div className="detail-value text-xs">
                    {selectedSor.payment_type === "advance" ? (
                      <span className="font-bold text-violet-900">
                        عقد — سداد مقدم
                        {selectedSor.contract_description
                          ? ` (${selectedSor.contract_description})`
                          : ""}
                      </span>
                    ) : (
                      "سداد بعد التوريد"
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 6. اسم الشركة */}
          <div className="sm:col-span-2 space-y-2">
            <label className="block text-sm font-semibold text-slate-700">
              اسم الشركة / المورد *
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
            </div>
            {companies.length === 0 && (
              <p className="text-xs text-amber-700">
                لا توجد شركات مضافة بعد — يرجى إضافة الشركات من شاشة الشركات والموردين.
              </p>
            )}
          </div>

          {/* 7. قيمة الإذن + التفقيط العربي المباشر */}
          <div className="sm:col-span-2 space-y-2">
            <label className="block text-sm font-semibold text-slate-700">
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
              className={`input-field text-left text-base font-bold ${
                exceedsRemaining ? "border-red-500 focus:border-red-500" : ""
              }`}
              placeholder="0.00"
            />
            {amountInWords && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs font-bold text-teal-900">
                القيمة بالحروف: {amountInWords}
              </div>
            )}
            {exceedsRemaining && (
              <div className="text-xs font-bold text-red-700">
                تنبيه: القيمة المدخلة تتجاوز المتبقي على استكمال قيمة الطلب ({formatMoney(effectiveRemaining)})!
              </div>
            )}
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
            disabled={
              isPending ||
              exceedsRemaining ||
              Boolean(pdnNumberDuplicateError) ||
              Boolean(pdnDateError) ||
              Boolean(supplyOrderDateError)
            }
            className="btn-primary"
          >
            {isPending ? "جاري الحفظ..." : submitLabel}
          </button>
          <Link href={cancelHref} className="btn-secondary">
            إلغاء
          </Link>
        </div>
      </form>
    </>
  );
}
