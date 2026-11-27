"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import {
  addTechnicalBodyAction,
  toggleTechnicalBodyAction,
  updateTechnicalBodyAction,
  updateTechnicalBodyParentAction,
} from "../actions";
import {
  TECHNICAL_BODY_LEVELS,
  TECHNICAL_BODY_LEVEL_LABELS,
  type TechnicalBodyLevel,
} from "@/lib/org-levels";

interface TechnicalBody {
  id: string;
  parent_id: string | null;
  body_level: TechnicalBodyLevel;
  code: string;
  name_ar: string;
  is_active: boolean;
}

const ALLOWED_PARENT_LEVELS: Record<TechnicalBodyLevel, TechnicalBodyLevel[]> = {
  sector: [],
  central_admin: ["sector"],
  general_admin: ["central_admin", "sector"],
  admin: ["general_admin", "central_admin"],
  room: ["admin", "general_admin", "central_admin"],
  project: ["admin", "general_admin", "central_admin", "sector"],
  directorate: ["sector", "central_admin", "general_admin", "admin"],
};

export default function TechnicalBodiesClient({
  rows,
}: {
  rows: TechnicalBody[];
}) {
  const [state, formAction, isPending] = useActionState(addTechnicalBodyAction, {
    error: null,
  });
  const [selectedLevel, setSelectedLevel] = useState<TechnicalBodyLevel>("sector");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [movingParentId, setMovingParentId] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const allowedParentOptions = useMemo(() => {
    const allowed = ALLOWED_PARENT_LEVELS[selectedLevel] || [];
    if (allowed.length === 0) return [];
    return rows.filter((r) => allowed.includes(r.body_level));
  }, [rows, selectedLevel]);

  const handleSaveName = (id: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await updateTechnicalBodyAction(id, editingName);
      if (res.error) setActionError(res.error);
      else setEditingId(null);
    });
  };

  const handleSaveParent = (id: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await updateTechnicalBodyParentAction(
        id,
        movingParentId || null
      );
      if (res.error) setActionError(res.error);
      else setMovingId(null);
    });
  };

  const handleToggle = (id: string, currentActive: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleTechnicalBodyAction(id, !currentActive);
      if (res.error) setActionError(res.error);
    });
  };

  const renderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = rows.filter((b) => b.parent_id === parentId);
    if (children.length === 0) return null;

    return (
      <ul
        className={
          depth > 0 ? "mr-6 border-r-2 border-teal-200 pr-4" : "space-y-2"
        }
      >
        {children.map((row) => {
          const validParentsForRow = rows.filter(
            (r) =>
              r.id !== row.id &&
              (ALLOWED_PARENT_LEVELS[row.body_level] || []).includes(r.body_level)
          );

          return (
            <li key={row.id} className="my-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                    {TECHNICAL_BODY_LEVEL_LABELS[row.body_level] || row.body_level}
                  </span>

                  {editingId === row.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="input-field py-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveName(row.id)}
                        disabled={isMutating}
                        className="btn-primary btn-sm"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="btn-secondary btn-sm"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <span className="font-bold text-slate-900">{row.name_ar}</span>
                  )}

                  {movingId === row.id && (
                    <div className="flex items-center gap-2">
                      <select
                        value={movingParentId}
                        onChange={(e) => setMovingParentId(e.target.value)}
                        className="input-field py-1 text-xs"
                      >
                        <option value="">اختر الجهة الأعلى...</option>
                        {validParentsForRow.map((p) => (
                          <option key={p.id} value={p.id}>
                            [{TECHNICAL_BODY_LEVEL_LABELS[p.body_level]}]{" "}
                            {p.name_ar}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSaveParent(row.id)}
                        disabled={isMutating}
                        className="btn-primary btn-sm"
                      >
                        نقل
                      </button>
                      <button
                        type="button"
                        onClick={() => setMovingId(null)}
                        className="btn-secondary btn-sm"
                      >
                        إلغاء
                      </button>
                    </div>
                  )}

                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      row.is_active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {row.is_active ? "مفعّلة" : "موقوفة"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {row.body_level !== "sector" && validParentsForRow.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMovingId(row.id);
                        setMovingParentId(row.parent_id || "");
                      }}
                      className="btn-secondary btn-sm"
                    >
                      تحديد التبعية
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(row.id);
                      setEditingName(row.name_ar);
                    }}
                    className="btn-secondary btn-sm"
                  >
                    تعديل الاسم
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggle(row.id, row.is_active)}
                    disabled={isMutating}
                    className="btn-secondary btn-sm"
                  >
                    {row.is_active ? "إيقاف" : "تفعيل"}
                  </button>
                </div>
              </div>
              {renderTree(row.id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  const isSector = selectedLevel === "sector";

  return (
    <div className="space-y-6">
      <form
        action={formAction}
        className="card grid grid-cols-1 gap-4 p-5 md:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="form-label mb-1">المستوى الإداري *</label>
          <select
            name="body_level"
            required
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value as TechnicalBodyLevel)}
            className="input-field"
          >
            {TECHNICAL_BODY_LEVELS.map((lvl) => (
              <option key={lvl.value} value={lvl.value}>
                {lvl.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label mb-1">
            يتبع لجهة أعلى {isSector ? "(أعلى مستوى)" : "*"}
          </label>
          {isSector ? (
            <input
              type="text"
              disabled
              value="أعلى مستوى (القطاع)"
              className="input-field"
            />
          ) : (
            <select
              name="parent_id"
              required
              className="input-field"
              defaultValue=""
            >
              <option value="">
                {allowedParentOptions.length === 0
                  ? "أضف المستوى الأعلى أولاً..."
                  : "اختر الجهة الأعلى..."}
              </option>
              {allowedParentOptions.map((r) => (
                <option key={r.id} value={r.id}>
                  [{TECHNICAL_BODY_LEVEL_LABELS[r.body_level] || r.body_level}]{" "}
                  {r.name_ar}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="form-label mb-1">اسم الجهة الفنية بالعربية *</label>
          <input
            name="name_ar"
            type="text"
            required
            placeholder="مثال: قطاع الطب العلاجي..."
            className="input-field"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isPending || (!isSector && allowedParentOptions.length === 0)}
            className="btn-primary w-full"
          >
            {isPending ? "جاري الإضافة..." : "إضافة جهة فنية"}
          </button>
        </div>
      </form>

      {(state.error || actionError) && (
        <div className="alert-error">{state.error || actionError}</div>
      )}

      {rows.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">
          لا توجد جهات فنية مسجلة
        </div>
      ) : (
        <div>{renderTree(null)}</div>
      )}
    </div>
  );
}
