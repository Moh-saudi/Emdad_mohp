"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText } from "lucide-react";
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
      return "رقم إذن التسليم مسجل من قبل";
    }
    return null;
  }, [pdnNumber, existingPdnSet, remoteDuplicatePdn]);

  const supplyOrderDateError = useMemo(() => {
    if (
      selectedSor?.request_date &&
      supplyOrderDate &&
      supplyOrderDate <= selectedSor.request_date
    ) {
      return `يجب أن يكون بعد تاريخ الطلب (${formatDate(
        selectedSor.request_date
      )})`;
    }
    return null;
  }, [selectedSor, supplyOrderDate]);

  const pdnDateError = useMemo(() => {
    if (supplyOrderDate && pdnDate && pdnDate <= supplyOrderDate) {
      return "يجب أن يكون بعد تاريخ أمر التوريد";
    }
    if (
      !supplyOrderDate &&
      selectedSor?.request_date &&
      pdnDate &&
      pdnDate <= selectedSor.request_date
    ) {
      return `يجب أن يكون بعد تاريخ الطلب (${formatDate(
        selectedSor.request_date
      )})`;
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

      <form key={formKey} action={formAction} className="space-y-3">
        {state.error && (
          <div className="alert-error py-2 text-xs" role="alert">
            {state.error}
          </div>
        )}

        <input type="hidden" name="category_id" value={effectiveCategoryId} />

        {/* Single-screen 2-pane desktop cockpit */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Right 8 cols: All Form Inputs */}
          <div className="card space-y-3.5 p-4 lg:col-span-8">
            {/* Row 1: SOR Searchable Combobox */}
            <div>
              <label className="form-label form-label-required mb-1">
                طلب أمر الإمداد
              </label>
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
                placeholder="اكتب رقم طلب الإمداد (مثال: 8932731) أو وصف العقد للاختيار المباشر..."
                emptyText="لا توجد طلبات إمداد مطابقة"
                isLoading={isSearchingSor}
              />
            </div>

            {/* Row 2: PDN Number + PDN Date + Supply Order Date */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="form-label form-label-required mb-1">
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
                  <p className="mt-0.5 text-[11px] font-bold text-red-700" role="alert">
                    {pdnNumberDuplicateError}
                  </p>
                )}
              </div>

              <div>
                <label className="form-label form-label-required mb-1">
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
                  <p className="mt-0.5 text-[11px] font-bold text-red-700" role="alert">
                    {pdnDateError}
                  </p>
                )}
              </div>

              <div>
                <label className="form-label mb-1">تاريخ أمر التوريد</label>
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
                  <p className="mt-0.5 text-[11px] font-bold text-red-700" role="alert">
                    {supplyOrderDateError}
                  </p>
                )}
              </div>
            </div>

            {/* Row 3: Company + Storage Location */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="form-label form-label-required mb-1">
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
              </div>

              <div>
                <label className="form-label mb-1">المخزن (اختياري)</label>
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

            {/* Row 4: Amount + Edit Reason (if edit) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={initialData ? "" : "sm:col-span-2"}>
                <label className="form-label form-label-required mb-1">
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
                    placeholder="سبب التعديل (إجباري للرقابة)..."
                  />
                </div>
              )}
            </div>

            {/* Action Bar inside the card */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div className="text-xs text-slate-500">
                {exceedsRemaining ? (
                  <span className="font-bold text-red-700">
                    القيمة تتجاوز المتبقي ({formatMoney(effectiveRemaining)})!
                  </span>
                ) : amountInWords ? (
                  <span className="font-semibold text-teal-800">
                    {amountInWords}
                  </span>
                ) : (
                  <span>أكمل الحقول المطلوبة ثم اضغط حفظ</span>
                )}
              </div>

              <div className="flex items-center gap-2">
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
            </div>
          </div>

          {/* Left 4 cols: Live SOR Summary Sidebar */}
          <aside
            className={`card flex flex-col justify-between p-4 lg:col-span-4 ${
              selectedSor?.payment_type === "advance"
                ? "border-violet-200 bg-violet-50/45"
                : "bg-slate-50/60"
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-teal-700" />
                  <span className="text-xs font-bold text-slate-800">
                    ملخص طلب الإمداد المرتبط
                  </span>
                </div>
                {selectedSor && (
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                      selectedSor.payment_type === "advance"
                        ? "border-violet-200 bg-violet-100 text-violet-900"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {selectedSor.payment_type === "advance"
                      ? "عقد • سداد مقدم"
                      : "سداد بعد التوريد"}
                  </span>
                )}
              </div>

              {!selectedSor ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs text-slate-500">
                  اختر طلب أمر الإمداد من حقل البحث لعرض الجهة الفنية والفئة والمتبقي المتاح هنا تلقائياً.
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-teal-200/80 bg-white p-3">
                    <div className="text-[11px] text-slate-500">
                      المتبقي المتاح للتغطية
                    </div>
                    <div className="mt-0.5 text-lg font-bold tabular-nums text-teal-800">
                      {effectiveRemaining !== null
                        ? formatMoney(effectiveRemaining)
                        : "—"}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">رقم الطلب</div>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {selectedSor.sor_number}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">تاريخ الطلب</div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {selectedSor.request_date
                          ? formatDate(selectedSor.request_date)
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">إجمالي الطلب</div>
                      <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                        {selectedSor.total_amount !== undefined
                          ? formatMoney(selectedSor.total_amount)
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">مصدر التمويل</div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {selectedSor.funding_source === "self_funding"
                          ? "التمويل الذاتي"
                          : "الخزانة"}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                    <div className="text-[10px] text-slate-500">الجهة الفنية</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {selectedSor.technical_body_name || "—"}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                    <div className="text-[10px] text-slate-500">الفئة</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {resolvedCategoryPath || "—"}
                    </div>
                  </div>

                  {selectedSor.contract_description && (
                    <div className="rounded-lg border border-violet-200 bg-violet-100/60 p-2.5">
                      <div className="text-[10px] text-violet-700">
                        رقم / وصف العقد
                      </div>
                      <div className="mt-0.5 font-bold text-violet-950">
                        {selectedSor.contract_description}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </form>
    </>
  );
}
