"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { normalizeArabicText } from "@/lib/format";
import {
  addStorageLocationAction,
  toggleStorageLocationAction,
  updateStorageLocationAction,
} from "./actions";

export interface StorageLocationRow {
  id: string;
  name_ar: string;
  location_type: "main" | "branch";
  is_active: boolean;
}

export default function StorageLocationsClient({
  locations,
  canEdit = false,
}: {
  locations: StorageLocationRow[];
  canEdit?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    addStorageLocationAction,
    { error: null }
  );
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const exactDuplicate = useMemo(() => {
    const n = normalizeArabicText(newName);
    if (!n) return null;
    const hit = locations.find((l) => normalizeArabicText(l.name_ar) === n);
    return hit ? `مكان التخزين "${hit.name_ar}" مسجل من قبل ولا يمكن تكراره` : null;
  }, [locations, newName]);

  const similarNames = useMemo(() => {
    const n = normalizeArabicText(newName);
    if (n.length < 3 || exactDuplicate) return [];
    return locations
      .filter((l) => {
        const ln = normalizeArabicText(l.name_ar);
        return ln.includes(n) || n.includes(ln);
      })
      .slice(0, 4);
  }, [locations, newName, exactDuplicate]);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<"main" | "branch">("main");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((l) => l.name_ar.toLowerCase().includes(q));
  }, [locations, search]);

  const startEdit = (loc: StorageLocationRow) => {
    setEditingId(loc.id);
    setEditName(loc.name_ar);
    setEditType(loc.location_type);
    setActionError(null);
  };

  const handleSave = (id: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await updateStorageLocationAction(id, editName, editType);
      if (res.error) setActionError(res.error);
      else setEditingId(null);
    });
  };

  const handleToggle = (id: string, isActive: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleStorageLocationAction(id, !isActive);
      if (res.error) setActionError(res.error);
    });
  };

  return (
    <div className="space-y-6">
      <form action={formAction} className="card p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          إضافة مكان تخزين جديد
        </h2>
        {state.error && (
          <div className="alert-error" role="alert">
            {state.error}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              اسم مكان التخزين *
            </label>
            <input
              name="name_ar"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="input-field"
              placeholder="مثال: المخزن الرئيسي بالعباسية"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              النوع *
            </label>
            <select name="location_type" className="input-field" defaultValue="main">
              <option value="main">رئيسي</option>
              <option value="branch">فرعي</option>
            </select>
          </div>
        </div>
        {exactDuplicate && (
          <div className="alert-error" role="alert">
            {exactDuplicate}
          </div>
        )}
        {similarNames.length > 0 && (
          <div className="alert-warning">
            تنبيه: توجد أماكن تخزين مسجلة بأسماء مشابهة:{" "}
            {similarNames.map((s) => s.name_ar).join(" ، ")}
          </div>
        )}
        <div>
          <button
            type="submit"
            disabled={isPending || Boolean(exactDuplicate)}
            className="btn-primary"
          >
            {isPending ? "جاري الإضافة..." : "إضافة مكان التخزين"}
          </button>
        </div>
      </form>

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            أماكن التخزين المسجلة ({locations.length})
          </h2>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم مكان التخزين..."
            className="input-field max-w-xs"
          />
        </div>

        {actionError && (
          <div className="alert-error" role="alert">
            {actionError}
          </div>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>اسم مكان التخزين</th>
                <th>النوع</th>
                <th>الحالة</th>
                {canEdit && <th>إجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 4 : 3} className="py-8 text-center text-slate-500">
                    لا توجد أماكن تخزين مسجلة
                  </td>
                </tr>
              ) : (
                filtered.map((loc) => (
                  <tr key={loc.id}>
                    <td>
                      {editingId === loc.id ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="input-field py-1"
                        />
                      ) : (
                        <span className="font-semibold text-slate-900">
                          {loc.name_ar}
                        </span>
                      )}
                    </td>
                    <td>
                      {editingId === loc.id ? (
                        <select
                          value={editType}
                          onChange={(e) =>
                            setEditType(e.target.value === "branch" ? "branch" : "main")
                          }
                          className="input-field py-1"
                        >
                          <option value="main">رئيسي</option>
                          <option value="branch">فرعي</option>
                        </select>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            loc.location_type === "main"
                              ? "bg-teal-100 text-teal-800"
                              : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {loc.location_type === "main" ? "رئيسي" : "فرعي"}
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          loc.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {loc.is_active ? "نشط" : "معطّل"}
                      </span>
                    </td>
                    {canEdit && (
                      <td>
                        <div className="flex items-center gap-2">
                          {editingId === loc.id ? (
                            <>
                              <button
                                type="button"
                                disabled={isMutating}
                                onClick={() => handleSave(loc.id)}
                                className="btn-primary px-3 py-1 text-xs"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                إلغاء
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(loc)}
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                تعديل
                              </button>
                              <button
                                type="button"
                                disabled={isMutating}
                                onClick={() => handleToggle(loc.id, loc.is_active)}
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                {loc.is_active ? "تعطيل" : "تفعيل"}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
