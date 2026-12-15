"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileText, Eye, Pencil, Pin, X } from "lucide-react";
import type { CategoryNode } from "@/components/CascadingCategorySelect";
import type { PdnFormState } from "@/app/(app)/pdn/actions";
import SearchableCombobox, {
  type ComboboxOption,
} from "@/components/SearchableCombobox";
import DateInputDMY from "@/components/DateInputDMY";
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

export interface RecentPdnRow {
  id: string;
  pdn_number: string;
  pdn_date: string;
  supply_order_date: string | null;
  supplier_name: string;
  amount: number;
  status: string;
  sor_id: string;
  sor_number: string;
  payment_type: "advance" | "after_supply";
  exceeds_sor_base?: boolean;
  exceeds_sor_with_upa?: boolean;
}

interface PdnFormProps {
  action: (prevState: PdnFormState, formData: FormData) => Promise<PdnFormState>;
  sors: SorOption[];
  categories: CategoryNode[];
  companies: CompanyOption[];
  storageLocations: StorageLocationOption[];
  recentPdns?: RecentPdnRow[];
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
  canExceedUpa?: boolean;
  submitLabel: string;
  cancelHref: string;
}

export default function PdnForm({
  action,
  sors,
  categories,
  companies,
  storageLocations,
  recentPdns,
  existingPdnNumbers = [],
  initialData,
  defaultSorId,
  includeZeroSors = false,
  canExceedUpa = false,
  submitLabel,
  cancelHref,
}: PdnFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    error: null,
    createdSummary: null,
  });

  const pdnNumberRef = useRef<HTMLInputElement>(null);
  const [formKey, setFormKey] = useState(0);
  const [lastSavedToast, setLastSavedToast] =
    useState<PdnFormState["createdSummary"]>(null);
  const [keepSorOnSave, setKeepSorOnSave] = useState(true);
  const [localAddedPdns, setLocalAddedPdns] = useState<string[]>([]);
  const [liveRecentPdns, setLiveRecentPdns] = useState<RecentPdnRow[]>(
    recentPdns || []
  );

  const [pdnNumber, setPdnNumber] = useState(initialData?.pdn_number || "");

  const [sorSearch, setSorSearch] = useState("");
  const [remoteSors, setRemoteSors] = useState<SorOption[]>(sors);
  const [isSearchingSor, setIsSearchingSor] = useState(false);
  const [sorOutOfScopeCount, setSorOutOfScopeCount] = useState(0);
  const [remoteDuplicatePdn, setRemoteDuplicatePdn] = useState<{
    exists: boolean;
    createdByName?: string | null;
    pdnDate?: string | null;
  }>({ exists: false });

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

  useEffect(() => {
    if (!state.createdSummary) return;
    const summary = state.createdSummary;
    setLastSavedToast(summary);
    setLocalAddedPdns((prev) => [...prev, summary.pdnNumber]);
    setLiveRecentPdns((prev) => {
      if (prev.some((r) => r.id === summary.id)) return prev;
      return [
        {
          id: summary.id,
          pdn_number: summary.pdnNumber,
          pdn_date: summary.pdnDate,
          supply_order_date: summary.supplyOrderDate,
          supplier_name: summary.supplierName,
          amount: summary.amount,
          status: "unpaid",
          sor_id: summary.sorId,
          sor_number: summary.sorNumber,
          payment_type: summary.paymentType,
          exceeds_sor_base: summary.exceedsSorBase,
          exceeds_sor_with_upa: summary.exceedsSorWithUpa,
        },
        ...prev,
      ];
    });

    // Update pinned SOR remaining balance immediately if keeping the same SOR
    if (keepSorOnSave && selectedSorCache) {
      const nextRem = Number(
        (
          Number(selectedSorCache.remaining_amount) - Number(summary.amount)
        ).toFixed(2)
      );
      const updatedSor = { ...selectedSorCache, remaining_amount: nextRem };
      setSelectedSorCache(updatedSor);
      setRemoteSors((prev) =>
        prev.map((item) => (item.id === updatedSor.id ? updatedSor : item))
      );
    } else {
      setSelectedSorId(defaultSorId || "");
      setSelectedSorCache(
        sors.find((s) => s.id === (defaultSorId || "")) || null
      );
      setRemoteSors(sors);
      setSorSearch("");
    }

    setPdnNumber("");
    setCompanySearch("");
    setStorageSearch("");
    setSelectedStorageId("");
    setSelectedCompanyId("");
    setRemoteDuplicatePdn({ exists: false });
    setPdnDate("");
    setSupplyOrderDate("");
    setAmountInput("");
    setFormKey((k) => k + 1);

    setTimeout(() => {
      pdnNumberRef.current?.focus();
    }, 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.createdSummary]);

  useEffect(() => {
    const q = sorSearch.trim();
    if (!q) {
      setRemoteSors(sors);
      setIsSearchingSor(false);
      setSorOutOfScopeCount(0);
      return;
    }

    const controller = new AbortController();
    setIsSearchingSor(true);
    setSorOutOfScopeCount(0);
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
          setSorOutOfScopeCount(Number(json.outOfScopeCount || 0));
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
      setRemoteDuplicatePdn({ exists: false });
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
        setRemoteDuplicatePdn({
          exists: Boolean(json.exists),
          createdByName: json.createdByName || null,
          pdnDate: json.pdnDate || null,
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setRemoteDuplicatePdn({ exists: false });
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

  const baseTotal = selectedSor ? Number(selectedSor.total_amount || 0) : 0;
  const upaFeeAmount = Number((baseTotal * 0.07).toFixed(2));
  const totalWithUpa = Number((baseTotal * 1.07).toFixed(2));
  const effectiveRemainingWithUpa =
    effectiveRemaining !== null
      ? Number((effectiveRemaining + upaFeeAmount).toFixed(2))
      : null;

  const parsedAmount = parseFloat(amountInput);
  const validPositiveAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const amountInWords = validPositiveAmount
    ? moneyToArabicWords(Number(parsedAmount.toFixed(2)))
    : "";
  const exceedsBase =
    effectiveRemaining !== null &&
    validPositiveAmount &&
    parsedAmount > effectiveRemaining;
  const exceedsWithUpa =
    effectiveRemainingWithUpa !== null &&
    validPositiveAmount &&
    parsedAmount > effectiveRemainingWithUpa;
  const overageBeyondUpa =
    exceedsWithUpa && effectiveRemainingWithUpa !== null
      ? Number((parsedAmount - effectiveRemainingWithUpa).toFixed(2))
      : 0;

  const existingPdnSet = useMemo(() => {
    const s = new Set<string>();
    for (const n of existingPdnNumbers) s.add(n.trim().toLowerCase());
    for (const n of localAddedPdns) s.add(n.trim().toLowerCase());
    return s;
  }, [existingPdnNumbers, localAddedPdns]);

  const pdnNumberDuplicateError = useMemo(() => {
    const q = pdnNumber.trim().toLowerCase();
    if (!q) return null;
    if (remoteDuplicatePdn.exists) {
      const byPart = remoteDuplicatePdn.createdByName
        ? ` بواسطة: ${remoteDuplicatePdn.createdByName}`
        : "";
      const datePart = remoteDuplicatePdn.pdnDate
        ? ` (${formatDate(remoteDuplicatePdn.pdnDate)})`
        : "";
      return `مكرر — مسجل من قبل${byPart}${datePart}`;
    }
    if (existingPdnSet.has(q)) {
      return "مكرر — مسجل من قبل في هذه الجلسة";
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

  const remainingAfterThisPdn =
    effectiveRemainingWithUpa !== null && validPositiveAmount
      ? Number((effectiveRemainingWithUpa - parsedAmount).toFixed(2))
      : null;

  const recentTotalAmount = useMemo(
    () => liveRecentPdns.reduce((acc, r) => acc + Number(r.amount || 0), 0),
    [liveRecentPdns]
  );

  return (
    <div className="space-y-4">
      {lastSavedToast && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          <div className="flex flex-wrap items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="font-bold">تم حفظ الإذن رقم {lastSavedToast.pdnNumber}</span>
            <span>— {lastSavedToast.supplierName}</span>
            <span className="font-bold tabular-nums text-emerald-800">
              ({formatMoney(lastSavedToast.amount)})
            </span>
            <span className="hidden text-emerald-700 sm:inline">
              • {lastSavedToast.amountInWords}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLastSavedToast(null)}
            className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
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
                emptyText={
                  sorOutOfScopeCount > 0
                    ? "هذا الطلب موجود بالمنظومة ولكنه يتبع جهة فنية أو فئة خارج نطاق العمل المسكّن على حسابك — راجع مدير النظام لتعديل النطاق"
                    : "لا توجد طلبات إمداد مطابقة"
                }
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
                  ref={pdnNumberRef}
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
                  تاريخ إذن التسليم (يوم/شهر/سنة)
                </label>
                <DateInputDMY
                  name="pdn_date"
                  required
                  value={pdnDate}
                  onChange={setPdnDate}
                  hasError={Boolean(pdnDateError)}
                />
                {pdnDateError && (
                  <p className="mt-0.5 text-[11px] font-bold text-red-700" role="alert">
                    {pdnDateError}
                  </p>
                )}
              </div>

              <div>
                <label className="form-label mb-1">
                  تاريخ أمر التوريد (يوم/شهر/سنة)
                </label>
                <DateInputDMY
                  name="supply_order_date"
                  value={supplyOrderDate}
                  onChange={setSupplyOrderDate}
                  hasError={Boolean(supplyOrderDateError)}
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
                    exceedsWithUpa
                      ? "border-rose-500 bg-rose-50/40 focus:border-rose-600"
                      : exceedsBase
                      ? "border-amber-500 bg-amber-50/40 focus:border-amber-600"
                      : ""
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
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {!initialData && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:border-teal-500">
                    <input
                      type="checkbox"
                      checked={keepSorOnSave}
                      onChange={(e) => setKeepSorOnSave(e.target.checked)}
                      className="h-3.5 w-3.5 rounded text-teal-700"
                    />
                    <Pin className="h-3.5 w-3.5 text-teal-700" />
                    <span>تثبيت نفس طلب الإمداد للإذن التالي</span>
                  </label>
                )}
                {exceedsWithUpa && !canExceedUpa ? (
                  <span className="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 font-bold text-red-800">
                    مرفوض: القيمة تتجاوز قيمة الطلب + 7% هيئة الشراء بمقدار{" "}
                    {formatMoney(overageBeyondUpa)} (يتطلب صلاحية التجاوز من مدير النظام)
                  </span>
                ) : exceedsWithUpa && canExceedUpa ? (
                  <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-bold text-rose-800">
                    تجاوز قيمة الطلب + 7% هيئة الشراء بمقدار {formatMoney(overageBeyondUpa)} (مسموح بصلاحية التجاوز وسيُميَّز الإذن)
                  </span>
                ) : exceedsBase ? (
                  <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-900">
                    تجاوز القيمة الأساسية ضمن هامش 7% رسوم هيئة الشراء (سيُحفظ مع التمييز)
                  </span>
                ) : amountInWords ? (
                  <span className="font-semibold text-teal-800">
                    {amountInWords}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <Link href={cancelHref} className="btn-secondary">
                  إلغاء
                </Link>
                <button
                  type="submit"
                  disabled={
                    isPending ||
                    (exceedsWithUpa && !canExceedUpa) ||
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        المتبقي المتاح (شامل 7% هيئة الشراء)
                      </span>
                      {remainingAfterThisPdn !== null && (
                        <span
                          className={`text-[11px] font-bold tabular-nums ${
                            remainingAfterThisPdn < 0
                              ? "text-rose-700"
                              : "text-emerald-700"
                          }`}
                        >
                          بعد الإذن: {formatMoney(remainingAfterThisPdn)}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-0.5 text-lg font-bold tabular-nums ${
                        effectiveRemainingWithUpa !== null && effectiveRemainingWithUpa < 0
                          ? "text-rose-700"
                          : "text-teal-800"
                      }`}
                    >
                      {effectiveRemainingWithUpa !== null
                        ? formatMoney(effectiveRemainingWithUpa)
                        : "—"}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
                      <span>
                        المتبقي الأساسي:{" "}
                        <strong className="tabular-nums text-slate-700">
                          {effectiveRemaining !== null
                            ? formatMoney(effectiveRemaining)
                            : "—"}
                        </strong>
                      </span>
                      <span>
                        رسوم 7%:{" "}
                        <strong className="tabular-nums text-teal-800">
                          {formatMoney(upaFeeAmount)}
                        </strong>
                      </span>
                    </div>
                    {effectiveRemainingWithUpa !== null && effectiveRemainingWithUpa <= 0 && (
                      <div className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800">
                        {canExceedUpa
                          ? "متبقي الطلب + 7% مستنفد — يمكنك إكمال التسجيل بصلاحية التجاوز وسيتم تمييز الإذن."
                          : "متبقي الطلب + 7% مستنفد — التسجيل فوق هذا الحد يتطلب صلاحية التجاوز من مدير النظام."}
                      </div>
                    )}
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
                      <div className="text-[10px] text-slate-500">
                        إجمالي الطلب الأساسي
                      </div>
                      <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                        {formatMoney(baseTotal)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-teal-200/70 bg-teal-50/40 p-2.5">
                      <div className="text-[10px] text-teal-800">
                        الإجمالي شامل 7% هيئة
                      </div>
                      <div className="mt-0.5 font-bold tabular-nums text-teal-950">
                        {formatMoney(totalWithUpa)}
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

      {/* User-Scoped Today's Recorded PDNs Table */}
      {!initialData && recentPdns !== undefined && (
        <section className="card overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                أذون التسليم التي سجلتها اليوم
              </h2>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold tabular-nums text-teal-800">
                {liveRecentPdns.length} إذن
              </span>
              {liveRecentPdns.length > 0 && (
                <span className="text-xs font-bold tabular-nums text-slate-700">
                  • الإجمالي: {formatMoney(recentTotalAmount)}
                </span>
              )}
            </div>
            <Link
              href="/pdn"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              عرض جميع الأذون ←
            </Link>
          </div>

          {liveRecentPdns.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-slate-500">
              لم تسجل أي أذون تسليم اليوم بعد — ستظهر هنا فور الحفظ مباشرة (خاصة بحسابك فقط).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-custom text-xs">
                <thead>
                  <tr>
                    <th>رقم الإذن</th>
                    <th>رقم طلب الإمداد</th>
                    <th>الشركة / المورد</th>
                    <th>تاريخ الإذن</th>
                    <th>تاريخ أمر التوريد</th>
                    <th>القيمة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {liveRecentPdns.map((r) => (
                    <tr
                      key={r.id}
                      className={
                        r.payment_type === "advance"
                          ? "bg-violet-50/40 hover:bg-violet-50/70"
                          : undefined
                      }
                    >
                      <td className="font-bold text-[#0f4c81]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{r.pdn_number}</span>
                          {r.exceeds_sor_with_upa ? (
                            <span className="rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-900">
                              تجاوز الطلب + 7%
                            </span>
                          ) : r.exceeds_sor_base ? (
                            <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              ضمن هامش 7%
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/sor/${r.sor_id}`}
                            className="font-semibold text-slate-800 hover:underline"
                          >
                            {r.sor_number}
                          </Link>
                          {r.payment_type === "advance" && (
                            <span className="rounded border border-violet-200 bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-900">
                              عقد
                            </span>
                          )}
                        </div>
                      </td>
                      <td>{r.supplier_name}</td>
                      <td>{formatDate(r.pdn_date)}</td>
                      <td>
                        {r.supply_order_date ? formatDate(r.supply_order_date) : "—"}
                      </td>
                      <td className="font-bold tabular-nums text-slate-900">
                        {formatMoney(r.amount)}
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/pdn/${r.id}`}
                            className="btn-secondary btn-sm py-1"
                            title="عرض التفاصيل"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>عرض</span>
                          </Link>
                          {r.status === "unpaid" && (
                            <Link
                              href={`/pdn/${r.id}/edit`}
                              className="btn-secondary btn-sm py-1"
                              title="تعديل"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>تعديل</span>
                            </Link>
                          )}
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
