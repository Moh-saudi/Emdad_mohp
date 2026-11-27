"use client";

import { useActionState, useState, useTransition } from "react";
import {
  addCategoryAction,
  renameCategoryAction,
  toggleCategoryAction,
} from "../actions";
import type { CategoryNode } from "@/components/CascadingCategorySelect";

export default function CategoriesClient({
  categories,
}: {
  categories: CategoryNode[];
}) {
  const [state, formAction, isPending] = useActionState(addCategoryAction, {
    error: null,
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const handleRename = (id: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await renameCategoryAction(id, editingName);
      if (res.error) setActionError(res.error);
      else setEditingId(null);
    });
  };

  const handleToggle = (id: string, isActive: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleCategoryAction(id, !isActive);
      if (res.error) setActionError(res.error);
    });
  };

  const renderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = categories.filter((c) => c.parent_id === parentId);
    if (children.length === 0) return null;

    return (
      <ul className={depth > 0 ? "mr-6 border-r border-slate-200 pr-4" : "space-y-2"}>
        {children.map((node) => (
          <li key={node.id} className="my-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-slate-500" dir="ltr">
                  {node.code}
                </span>
                {editingId === node.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="input-field py-1"
                    />
                    <button
                      type="button"
                      onClick={() => handleRename(node.id)}
                      disabled={isMutating}
                      className="btn-primary px-2.5 py-1 text-xs"
                    >
                      حفظ
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="btn-secondary px-2.5 py-1 text-xs"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <span className="font-semibold text-slate-900">{node.name_ar}</span>
                )}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    node.is_active
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {node.is_active ? "مفعّلة" : "موقوفة"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(node.id);
                    setEditingName(node.name_ar);
                  }}
                  className="btn-secondary px-2.5 py-1 text-xs"
                >
                  إعادة تسمية
                </button>
                <button
                  type="button"
                  onClick={() => handleToggle(node.id, node.is_active)}
                  disabled={isMutating}
                  className="btn-secondary px-2.5 py-1 text-xs"
                >
                  {node.is_active ? "إيقاف" : "تفعيل"}
                </button>
              </div>
            </div>
            {renderTree(node.id, depth + 1)}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="space-y-6">
      <form
        action={formAction}
        className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3"
      >
        <select name="parent_id" className="input-field">
          <option value="">فئة رئيسية (جذر)</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              تحت: {c.name_ar}
            </option>
          ))}
        </select>

        <input
          name="name_ar"
          type="text"
          required
          placeholder="اسم الفئة بالعربية..."
          className="input-field"
        />

        <button type="submit" disabled={isPending} className="btn-primary">
          {isPending ? "جاري الإضافة..." : "إضافة فئة"}
        </button>
      </form>

      {(state.error || actionError) && (
        <div className="alert-error">{state.error || actionError}</div>
      )}

      <div>{renderTree(null)}</div>
    </div>
  );
}
