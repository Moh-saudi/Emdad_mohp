"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, Search, Check, X, SlidersHorizontal } from "lucide-react";

export interface ScopeCategoryNode {
  id: string;
  parent_id: string | null;
  code?: string | null;
  name_ar: string;
}

interface CategoryScopePickerProps {
  categories: ScopeCategoryNode[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  inputName?: string;
  maxHeightClass?: string;
}

export default function CategoryScopePicker({
  categories,
  selectedIds,
  onChange,
  inputName = "category_ids",
  maxHeightClass = "max-h-52",
}: CategoryScopePickerProps) {
  const [search, setSearch] = useState("");
  const [expandedRoots, setExpandedRoots] = useState<Set<string>>(new Set());

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const { roots, childrenByParent, catById, hasSelectedSubcategory } = useMemo(() => {
    const byId = new Map<string, ScopeCategoryNode>();
    for (const c of categories) byId.set(c.id, c);

    const children = new Map<string, ScopeCategoryNode[]>();
    const rootNodes: ScopeCategoryNode[] = [];
    const rootIdSet = new Set<string>();

    for (const c of categories) {
      if (!c.parent_id || !byId.has(c.parent_id)) {
        rootNodes.push(c);
        rootIdSet.add(c.id);
      } else {
        const list = children.get(c.parent_id) || [];
        list.push(c);
        children.set(c.parent_id, list);
      }
    }

    rootNodes.sort((a, b) => a.name_ar.localeCompare(b.name_ar, "ar"));
    for (const list of children.values()) {
      list.sort((a, b) => a.name_ar.localeCompare(b.name_ar, "ar"));
    }

    const subSelected = selectedIds.some((id) => !rootIdSet.has(id));

    return {
      roots: rootNodes,
      childrenByParent: children,
      catById: byId,
      hasSelectedSubcategory: subSelected,
    };
  }, [categories, selectedIds]);

  const [showSubTree, setShowSubTree] = useState(hasSelectedSubcategory);

  const getDescendants = (rootId: string): ScopeCategoryNode[] => {
    const result: ScopeCategoryNode[] = [];
    const queue = [...(childrenByParent.get(rootId) || [])];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      result.push(cur);
      const sub = childrenByParent.get(cur.id);
      if (sub && sub.length > 0) queue.push(...sub);
    }
    return result;
  };

  const toggleCategory = (id: string) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const toggleExpand = (rootId: string) => {
    setExpandedRoots((prev) => {
      const next = new Set(prev);
      if (next.has(rootId)) next.delete(rootId);
      else next.add(rootId);
      return next;
    });
  };

  const q = search.trim().toLowerCase();

  const filteredRoots = useMemo(() => {
    if (!q) return roots;
    return roots.filter((r) => {
      if (r.name_ar.toLowerCase().includes(q)) return true;
      return getDescendants(r.id).some((d) =>
        d.name_ar.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roots, childrenByParent, q]);

  return (
    <div className="space-y-3">
      {inputName &&
        selectedIds.map((id) => (
          <input key={id} type="hidden" name={inputName} value={id} />
        ))}

      {/* Main Categories Quick-Select */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            الفئات الرئيسية{" "}
            <span className="font-normal text-slate-500">
              (اختيار الفئة يشمل كافة فئاتها الفرعية تلقائياً)
            </span>
          </span>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              <X className="h-3.5 w-3.5" />
              <span>مسح التحديد (إتاحة الكل)</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {roots.map((root) => {
            const isSelected = selectedSet.has(root.id);
            const childCount = getDescendants(root.id).length;
            return (
              <button
                key={root.id}
                type="button"
                onClick={() => toggleCategory(root.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-800"
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span>{root.name_ar}</span>
                {childCount > 0 && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] tabular-nums ${
                      isSelected
                        ? "bg-teal-600 text-teal-50"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {childCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subcategory Granular Tree Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowSubTree((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
          <span>
            {showSubTree ? "إخفاء الفئات الفرعية" : "تخصيص فئات فرعية محددة"}
          </span>
        </button>

        <div className="text-xs text-slate-500">
          {selectedIds.length === 0 ? (
            <span>
              النطاق: <strong className="text-teal-700">كل الفئات متاحة</strong>
            </span>
          ) : (
            <span>
              المحدد:{" "}
              <strong className="text-slate-800">
                {selectedIds
                  .map((id) => catById.get(id)?.name_ar)
                  .filter(Boolean)
                  .join("، ")}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Subcategories Tree */}
      {showSubTree && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="relative border-b border-slate-100 p-2.5">
            <Search className="pointer-events-none absolute right-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الفئة الرئيسية أو الفرعية..."
              style={{ paddingRight: "2.1rem" }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 text-xs text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div
            className={`${maxHeightClass} divide-y divide-slate-100 overflow-y-auto p-2 text-xs`}
          >
            {filteredRoots.length === 0 ? (
              <div className="py-4 text-center text-slate-500">
                لا توجد فئات مطابقة للبحث
              </div>
            ) : (
              filteredRoots.map((root) => {
                const allDescendants = getDescendants(root.id);
                const visibleDescendants = q
                  ? allDescendants.filter(
                      (d) =>
                        d.name_ar.toLowerCase().includes(q) ||
                        root.name_ar.toLowerCase().includes(q)
                    )
                  : allDescendants;
                const isRootSelected = selectedSet.has(root.id);
                const selectedSubCount = allDescendants.filter((d) =>
                  selectedSet.has(d.id)
                ).length;
                const isExpanded = Boolean(q) || expandedRoots.has(root.id);

                return (
                  <div key={root.id} className="py-1.5">
                    <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-slate-50">
                      <label className="flex flex-1 cursor-pointer items-center gap-2 font-semibold text-slate-900">
                        <input
                          type="checkbox"
                          checked={isRootSelected}
                          onChange={() => toggleCategory(root.id)}
                          className="h-4 w-4 rounded text-teal-700"
                        />
                        <span>{root.name_ar}</span>
                        {selectedSubCount > 0 && !isRootSelected && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                            {selectedSubCount} فرعية
                          </span>
                        )}
                      </label>

                      {allDescendants.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(root.id)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200/60"
                        >
                          <span>
                            {isExpanded
                              ? "إخفاء"
                              : `عرض الفرعيات (${allDescendants.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronLeft className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && visibleDescendants.length > 0 && (
                      <div className="mt-1 mr-6 space-y-1 border-r-2 border-slate-200 pr-3">
                        {visibleDescendants.map((sub) => {
                          const isSubSelected = selectedSet.has(sub.id);
                          return (
                            <label
                              key={sub.id}
                              className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-slate-700 hover:bg-slate-50"
                            >
                              <input
                                type="checkbox"
                                checked={isSubSelected || isRootSelected}
                                disabled={isRootSelected}
                                onChange={() => toggleCategory(sub.id)}
                                className="h-3.5 w-3.5 rounded text-teal-700 disabled:opacity-60"
                              />
                              <span
                                className={
                                  isRootSelected
                                    ? "text-slate-400"
                                    : isSubSelected
                                    ? "font-semibold text-teal-800"
                                    : undefined
                                }
                              >
                                {sub.name_ar}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
