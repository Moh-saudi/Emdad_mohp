"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Receipt, Building2 } from "lucide-react";
import type { CategoryNode } from "@/components/CascadingCategorySelect";
import type { PdnFormState } from "@/app/(app)/pdn/actions";
import SearchableCombobox, {
  type ComboboxOption,
} from "@/components/SearchableCombobox";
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
    () =>
      sors.find((s) => s.id === (initialData?.sor_id || defaultSorId || "")) ||
      null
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
          // ignore transient errors
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingSor(false);
        }
      }
    }, 220);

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

  const toSorComboboxOption = (s: SorOption): ComboboxOption<SorOption> => ({
    id: s.id,
    label: s.sor_number,
    badge: s.payment_type === "advance" ? "عقد • سداد مقدم" : "سداد بعد التوريد",
    badgeVariant: s.payment_type === "advance" ? "violet" : "slate",
    subtitle: [s.technical_body_name, s.contract_description]
      .filter(Boolean)
      .join(" — "),
    meta: `المتبقي: ${formatMoney(s.remaining_amount)}`,
    data: s,
  });

  const sorComboboxOptions = useMemo(() => {
    const list = remoteSors.map(toSorComboboxOption);
    if (
      selectedSorCache &&
      !list.some((o) => o.id === selectedSorCache.id) &&
      !sorSearch.trim()
    ) {
      list.unshift(toSorComboboxOption(selectedSorCache));
    }
    return list;
  }, [remoteSors, selectedSorCache, sorSearch]);

  const selectedSor = useMemo(
    () =>
      remoteSors.find((s) => s.id === selectedSorId) ||
      (selectedSorCache?.id === selectedSorId ? selectedSorCache : undefined),
    [remoteSors, selectedSorId, selectedSorCache]
  );

  const selectedSorOption = useMemo(
    () => (selectedSor ? toSorComboboxOption(selectedSor) : null),
    [selectedSor]
  );

  const companyOptions = useMemo<ComboboxOption<CompanyOption>[]>(() => {
    const q = companySearch.trim().toLowerCase();
    return companies
      .filter((c) => !q || c.name_ar.toLowerCase().includes(q))
      .slice(0, 50)
      .map((c) => ({
        id: c.id,
        label: c.name_ar,
        data: c,
      }));
  }, [companies, companySearch]);

  const selectedCompanyOption = useMemo<ComboboxOption<CompanyOption> | null>(() => {
    const c = companies.find((x) => x.id === selectedCompanyId);
    return c ? { id: c.id, label: c.name_ar, data: c } : null;
  }, [companies, selectedCompanyId]);

  const storageOptions = useMemo<ComboboxOption<StorageLocationOption>[]>(() => {
    const q = storageSearch.trim().toLowerCase();
    return storageLocations
      .filter((l) => !q || l.name_ar.toLowerCase().includes(q))
      .map((l) => ({
        id: l.id,
        label: l.name_ar,
        badge: l.location_type === "main" ? "رئيسي" : "فرعي",
        badgeVariant: l.location_type === "main" ? "teal" : "slate",
        data: l,
      }));
  }, [storageLocations, storageSearch]);

  const selectedStorageOption = useMemo<
    ComboboxOption<StorageLocationOption> | null
  >(() => {
    const l = storageLocations.find((x) => x.id === selectedStorageId);
    return l
      ? {
          id: l.id,
          label: l.name_ar,
          badge: l.location_type === "main" ? "رئيسي" : "فرعي",
          badgeVariant: l.location_type === "main" ? "teal" : "slate",
          data: l,
        }
      : null;
  }, [storageLocations, selectedStorageId]);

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
    if (
      selectedSor?.request_date &&
      supplyOrderDate &&
      supplyOrderDate <= selectedSor.request_date
    ) {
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
    if (
      !supplyOrderDate &&
      selectedSor?.request_date &&
      pdnDate &&
      pdnDate <= selectedSor.request_date
    ) {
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
          <div className="animate-fade-up w-full max-w-md space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl">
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

      <form key={formKey} action={formAction} className="space-y-5">
        {state.error && (
          <div className="alert-error" role="alert">
            {state.error}
          </div>
        )}

        {/* Section 1: Supply Order Request (Instant Direct Search) */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1. ربط طلب أمر الإمداد *
              </h2>
              <p className="text-xs text-slate-500">
                اكتب رقم الطلب أو وصف العقد وستظهر النتائج فوراً للاختيار المباشر
              </p>
            </div>
          </div>

          <SearchableCombobox
            name="sor_id"
            required
            value={selectedSorId}
            selectedOption={selectedSorOption}
            options={sorComboboxOptions}
            searchValue={sorSearch}
            onSearchChange={setSorSearch}
            onSelect={(opt) => {
              if (!opt) {
                setSelectedSorId("");
                setSelectedSorCache(null);
              } else {
                setSelectedSorId(opt.id);
                setSelectedSorCache(opt.data || null);
                setSorSearch("");
              }
            }}
            placeholder="اكتب رقم طلب الإمداد (مثال: 8932731) أو وصف العقد..."
            emptyText="لا توجد طلبات إمداد مطابقة (تأكد من وجود قيمة متبقية)"
            isLoading={isSearchingSor}
          />

          <input type="hidden" name="category_id" value={effectiveCategoryId} />

          {selectedSor && (
            <div
              className={`rounded-xl border p-4 ${
                selectedSor.payment_type === "advance"
                  ? "border-violet-200 bg-violet-50/45"
                  : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">
                    بيانات الطلب المرتبط:
                  </span>
                  {selectedSor.payment_type === "advance" ? (
                    <span className="rounded-md border border-violet-200 bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-900">
                      عقد — سداد مقدم
                      {selectedSor.contract_description
                        ? ` (${selectedSor.contract_description})`
                        : ""}
                    </span>
                  ) : (
                    <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      سداد بعد التوريد
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold tabular-nums text-teal-800">
                  المتبقي المتاح:{" "}
                  {effectiveRemaining !== null
                    ? formatMoney(effectiveRemaining)
                    : "—"}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-[11px] text-slate-500">الجهة الفنية</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {selectedSor.technical_body_name || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">الفئة</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {resolvedCategoryPath || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">مصدر التمويل</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {selectedSor.funding_source === "self_funding"
                      ? "التمويل الذاتي"
                      : "الخزانة"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">
                    تاريخ الطلب / الإجمالي
                  </div>
                  <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                    {selectedSor.request_date
                      ? formatDate(selectedSor.request_date)
                      : "—"}{" "}
                    •{" "}
                    {selectedSor.total_amount !== undefined
                      ? formatMoney(selectedSor.total_amount)
                      : "—"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Delivery Note Details & Dates */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Receipt className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2. بيانات إذن التسليم والتواريخ
              </h2>
              <p className="text-xs text-slate-500">
                رقم الإذن والتواريخ المرتبطة بأمر التوريد ومكان التخزين
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="form-label form-label-required mb-1.5">
                رقم إذن التسليم المسعّر
              </label>
              <input
                name="pdn_number"
                type="text"
                required
                dir="ltr"
                value={pdnNumber}
                onChange={(e) => setPdnNumber(e.target.value)}
                className={`input-field text-left ${
                  pdnNumberDuplicateError
                    ? "border-red-500 focus:border-red-500"
                    : ""
                }`}
                placeholder="مثال: 2026-001"
              />
              {pdnNumberDuplicateError && (
                <p className="mt-1 text-xs font-bold text-red-700" role="alert">
                  {pdnNumberDuplicateError}
                </p>
              )}
            </div>

            <div>
              <label className="form-label form-label-required mb-1.5">
                تاريخ إذن التسليم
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

            <div>
              <label className="form-label mb-1.5">تاريخ أمر التوريد</label>
              <input
                name="supply_order_date"
                type="date"
                dir="ltr"
                value={supplyOrderDate}
                onChange={(e) => setSupplyOrderDate(e.target.value)}
                className={`input-field text-left ${
                  supplyOrderDateError
                    ? "border-red-500 focus:border-red-500"
                    : ""
                }`}
              />
              {supplyOrderDateError && (
                <p className="mt-1 text-xs font-bold text-red-700" role="alert">
                  {supplyOrderDateError}
                </p>
              )}
            </div>

            <div>
              <label className="form-label mb-1.5">المخزن (اختياري)</label>
              <SearchableCombobox
                name="storage_location_id"
                value={selectedStorageId}
                selectedOption={selectedStorageOption}
                options={storageOptions}
                searchValue={storageSearch}
                onSearchChange={setStorageSearch}
                onSelect={(opt) => {
                  setSelectedStorageId(opt ? opt.id : "");
                  setStorageSearch("");
                }}
                placeholder="ابحث واختر المخزن..."
                emptyText="لا توجد مخازن مطابقة"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Supplier & Financial Amount */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                3. الشركة الموردة وقيمة الإذن
              </h2>
              <p className="text-xs text-slate-500">
                اختر الشركة المعتمدة وأدخل قيمة الإذن المسعّر بالجنيه المصري
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="form-label form-label-required mb-1.5">
                اسم الشركة / المورد
              </label>
              <SearchableCombobox
                name="company_id"
                required
                value={selectedCompanyId}
                selectedOption={selectedCompanyOption}
                options={companyOptions}
                searchValue={companySearch}
                onSearchChange={setCompanySearch}
                onSelect={(opt) => {
                  setSelectedCompanyId(opt ? opt.id : "");
                  setCompanySearch("");
                }}
                placeholder="اكتب اسم الشركة للاختيار المباشر..."
                emptyText="لا توجد شركة مطابقة"
              />
              {companies.length === 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  لا توجد شركات مضافة بعد — يرجى إضافة الشركات من شاشة الشركات والموردين.
                </p>
              )}
            </div>

            <div>
              <label className="form-label form-label-required mb-1.5">
                قيمة الإذن (ج.م)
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
                className={`input-field text-left text-base font-bold tabular-nums ${
                  exceedsRemaining ? "border-red-500 focus:border-red-500" : ""
                }`}
                placeholder="0.00"
              />
            </div>

            {amountInWords && (
              <div className="sm:col-span-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs font-bold text-teal-900">
                القيمة بالحروف: {amountInWords}
              </div>
            )}
            {exceedsRemaining && (
              <div className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
                تنبيه: القيمة المدخلة تتجاوز المتبقي على استكمال قيمة الطلب (
                {formatMoney(effectiveRemaining)})!
              </div>
            )}
          </div>

          {initialData && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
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
        </section>

        <div className="flex items-center justify-end gap-3 pt-1">
          <Link href={cancelHref} className="btn-secondary">
            إلغاء
          </Link>
          <button
            type="submit"
            disabled={
              isPending ||
              exceedsRemaining ||
              Boolean(pdnNumberDuplicateError) ||
              Boolean(pdnDateError) ||
              Boolean(supplyOrderDateError)
            }
            className="btn-primary px-6"
          >
            {isPending ? "جاري الحفظ..." : submitLabel}
          </button>
        </div>
      </form>
    </>
  );
}
