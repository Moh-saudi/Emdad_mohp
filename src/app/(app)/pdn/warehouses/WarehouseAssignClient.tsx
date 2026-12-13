"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, X, Warehouse } from "lucide-react";
import SearchableCombobox, {
  type ComboboxOption,
} from "@/components/SearchableCombobox";
import { formatDate, formatMoney } from "@/lib/format";
import { assignPdnWarehouseAction } from "./actions";

export interface WarehousePdnRow {
  id: string;
  pdn_number: string;
  pdn_date: string;
  supplier_name: string;
  amount: number;
  status: string;
  sor_id: string;
  sor_number: string;
  main_category_name: string;
  sub_category_name: string | null;
  storage_location_id: string | null;
  storage_location_name: string | null;
}

export interface StorageLocOption {
  id: string;
  name_ar: string;
  location_type: "main" | "branch";
}

export default function WarehouseAssignClient({
  initialRows,
  storageLocations,
  counts,
  activeFilter,
  initialQuery,
}: {
  initialRows: WarehousePdnRow[];
  storageLocations: StorageLocOption[];
  counts: { all: number; unassigned: number; assigned: number };
  activeFilter: "unassigned" | "assigned" | "all";
  initialQuery: string;
}) {
  const [rows, setRows] = useState<WarehousePdnRow[]>(initialRows);
  const [pdnSearch, setPdnSearch] = useState(initialQuery);
  const [remotePdns, setRemotePdns] = useState<WarehousePdnRow[]>(initialRows);
  const [isSearchingPdn, setIsSearchingPdn] = useState(false);

  const [editingRow, setEditingRow] = useState<WarehousePdnRow | null>(null);
  const [selectedLocId, setSelectedLocId] = useState<string>("");
  const [locSearch, setLocSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setRows(initialRows);
    if (!pdnSearch.trim()) {
      setRemotePdns(initialRows);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRows]);

  // Live instant search across ALL 10,000+ PDNs via /api/pdn/search
  useEffect(() => {
    const q = pdnSearch.trim();
    if (!q) {
      setRemotePdns(initialRows);
      setIsSearchingPdn(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingPdn(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q,
          filter: "all", // Always search ALL records so employee never misses a PDN
          limit: "30",
        });
        const res = await fetch(`/api/pdn/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json.items)) {
          setRemotePdns(json.items);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          // ignore transient errors
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingPdn(false);
        }
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pdnSearch, initialRows]);

  const pdnComboboxOptions = useMemo<ComboboxOption<WarehousePdnRow>[]>(() => {
    return remotePdns.map((r) => ({
      id: r.id,
      label: r.pdn_number,
      badge: r.storage_location_name ? "مرتبط بمخزن" : "بدون مخزن",
      badgeVariant: r.storage_location_name ? "teal" : "slate",
      subtitle: [
        r.supplier_name,
        `طلب: ${r.sor_number}`,
        r.storage_location_name || undefined,
      ]
        .filter(Boolean)
        .join(" — "),
      meta: formatMoney(r.amount),
      data: r,
    }));
  }, [remotePdns]);

  const locOptions = useMemo<ComboboxOption<StorageLocOption>[]>(() => {
    const q = locSearch.trim().toLowerCase();
    return storageLocations
      .filter((l) => !q || l.name_ar.toLowerCase().includes(q))
      .map((l) => ({
        id: l.id,
        label: l.name_ar,
        badge: l.location_type === "main" ? "رئيسي" : "فرعي",
        badgeVariant: l.location_type === "main" ? "teal" : "slate",
        data: l,
      }));
  }, [storageLocations, locSearch]);

  const selectedLocOption = useMemo<ComboboxOption<StorageLocOption> | null>(() => {
    const l = storageLocations.find((x) => x.id === selectedLocId);
    return l
      ? {
          id: l.id,
          label: l.name_ar,
          badge: l.location_type === "main" ? "رئيسي" : "فرعي",
          badgeVariant: l.location_type === "main" ? "teal" : "slate",
          data: l,
        }
      : null;
  }, [storageLocations, selectedLocId]);

  const openAssignModal = (row: WarehousePdnRow) => {
    setEditingRow(row);
    setSelectedLocId(row.storage_location_id || "");
    setLocSearch("");
    setErrorMsg(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await assignPdnWarehouseAction(
        editingRow.id,
        selectedLocId || null
      );
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      const patchRow = (r: WarehousePdnRow) =>
        r.id === editingRow.id
          ? {
              ...r,
              storage_location_id: res.storageLocationId ?? null,
              storage_location_name: res.storageLocationName ?? null,
            }
          : r;

      setRows((prev) => prev.map(patchRow));
      setRemotePdns((prev) => prev.map(patchRow));
      setSuccessMsg(
        `تم تحديث المخزن للإذن رقم ${editingRow.pdn_number} بنجاح${
          res.storageLocationName ? ` (${res.storageLocationName})` : ""
        }`
      );
      setEditingRow(null);
    });
  };

  const displayedRows = pdnSearch.trim() ? remotePdns : rows;

  return (
    <div className="space-y-4">
      {/* Filter Tabs + Live Instant Search Combobox */}
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                {
                  id: "unassigned",
                  label: "بدون مخزن (بحاجة لتعيين)",
                  count: counts.unassigned,
                  href: "/pdn/warehouses?filter=unassigned",
                },
                {
                  id: "assigned",
                  label: "تم تعيين مخزن",
                  count: counts.assigned,
                  href: "/pdn/warehouses?filter=assigned",
                },
                {
                  id: "all",
                  label: "الكل",
                  count: counts.all,
                  href: "/pdn/warehouses?filter=all",
                },
              ] as const
            ).map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  onClick={() => setPdnSearch("")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active
                        ? "bg-teal-50 text-teal-800"
                        : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          <label className="form-label mb-1">
            بحث فوري في جميع السجلات برقم إذن التسليم أو اسم الشركة (اختر السجل لفتح نافذة المخزن مباشرة)
          </label>
          <SearchableCombobox
            value=""
            selectedOption={null}
            options={pdnComboboxOptions}
            searchValue={pdnSearch}
            onSearchChange={setPdnSearch}
            onSelect={(opt) => {
              if (opt?.data) {
                openAssignModal(opt.data);
              }
            }}
            placeholder="اكتب رقم إذن التسليم (مثال: 12033681) أو اسم الشركة..."
            emptyText="لا توجد أذون مطابقة للبحث"
            isLoading={isSearchingPdn}
          />
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="rounded p-0.5 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Results Table */}
      <div className="table-wrapper">
        <table className="table-custom text-xs">
          <thead>
            <tr>
              <th>رقم الإذن</th>
              <th>تاريخ الإذن</th>
              <th>رقم طلب الإمداد</th>
              <th>الفئة الرئيسية / الفرعية</th>
              <th>الشركة / المورد</th>
              <th>القيمة</th>
              <th>المخزن الحالي</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            {displayedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  {isSearchingPdn
                    ? "جاري البحث في جميع السجلات..."
                    : "لا توجد أذون مطابقة لمعايير البحث"}
                </td>
              </tr>
            ) : (
              displayedRows.map((r) => (
                <tr key={r.id}>
                  <td className="font-bold text-[#0f4c81]">{r.pdn_number}</td>
                  <td>{formatDate(r.pdn_date)}</td>
                  <td className="font-semibold text-slate-800">{r.sor_number}</td>
                  <td>
                    <div className="font-semibold text-slate-800">
                      {r.main_category_name}
                    </div>
                    {r.sub_category_name && (
                      <div className="text-[11px] text-teal-700">
                        ↳ {r.sub_category_name}
                      </div>
                    )}
                  </td>
                  <td>{r.supplier_name}</td>
                  <td className="font-bold tabular-nums text-slate-900">
                    {formatMoney(r.amount)}
                  </td>
                  <td>
                    {r.storage_location_name ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
                        <Building2 className="h-3 w-3 shrink-0" />
                        <span
                          className="max-w-[220px] truncate"
                          title={r.storage_location_name}
                        >
                          {r.storage_location_name}
                        </span>
                      </span>
                    ) : (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        غير محدد
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => openAssignModal(r)}
                      className="btn-primary btn-sm whitespace-nowrap"
                    >
                      <Warehouse className="h-3.5 w-3.5" />
                      <span>
                        {r.storage_location_name ? "تغيير المخزن" : "اختيار المخزن"}
                      </span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Assign Warehouse Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  تعيين المخزن للإذن رقم {editingRow.pdn_number}
                </h3>
                <p className="text-xs text-slate-500">
                  الشركة: {editingRow.supplier_name} • القيمة:{" "}
                  {formatMoney(editingRow.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              {errorMsg && (
                <div className="alert-error text-xs" role="alert">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="form-label mb-1.5">
                  اختر المخزن (ابحث بالاسم مباشرة)
                </label>
                <SearchableCombobox
                  value={selectedLocId}
                  selectedOption={selectedLocOption}
                  options={locOptions}
                  searchValue={locSearch}
                  onSearchChange={setLocSearch}
                  onSelect={(opt) => {
                    setSelectedLocId(opt ? opt.id : "");
                    setLocSearch("");
                  }}
                  placeholder="اكتب اسم المخزن (مثل: عباسية، حلوان، بني سويف...)..."
                  emptyText="لا يوجد مخزن مطابق"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="btn-secondary"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="btn-primary px-6"
              >
                {isPending ? "جاري الحفظ..." : "حفظ المخزن"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
