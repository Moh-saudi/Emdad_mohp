"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { normalizeArabicText } from "@/lib/format";
import {
  addCompanyAction,
  toggleCompanyAction,
  updateCompanyAction,
} from "./actions";

export interface CompanyRow {
  id: string;
  name_ar: string;
  tax_number: string | null;
  phone: string | null;
  is_active: boolean;
}

export default function CompaniesClient({
  companies,
  canEdit = false,
}: {
  companies: CompanyRow[];
  canEdit?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(addCompanyAction, {
    error: null,
  });
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [newTax, setNewTax] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const exactDuplicate = useMemo(() => {
    const n = normalizeArabicText(newName);
    const t = newTax.trim().toLowerCase();
    if (!n && !t) return null;
    for (const c of companies) {
      if (n && normalizeArabicText(c.name_ar) === n) {
        return `اسم الشركة "${c.name_ar}" مسجل من قبل ولا يمكن تكراره`;
      }
      if (t && c.tax_number && c.tax_number.trim().toLowerCase() === t) {
        return `السجل الضريبي مسجل لشركة "${c.name_ar}" ولا يمكن تكراره`;
      }
    }
    return null;
  }, [companies, newName, newTax]);

  const similarNames = useMemo(() => {
    const n = normalizeArabicText(newName);
    if (n.length < 3 || exactDuplicate) return [];
    return companies
      .filter((c) => {
        const cn = normalizeArabicText(c.name_ar);
        return cn.includes(n) || n.includes(cn);
      })
      .slice(0, 4);
  }, [companies, newName, exactDuplicate]);
  const [editName, setEditName] = useState("");
  const [editTax, setEditTax] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name_ar.toLowerCase().includes(q) ||
        (c.tax_number && c.tax_number.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q))
    );
  }, [companies, search]);

  const startEdit = (c: CompanyRow) => {
    setEditingId(c.id);
    setEditName(c.name_ar);
    setEditTax(c.tax_number || "");
    setEditPhone(c.phone || "");
    setActionError(null);
  };

  const handleSave = (id: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await updateCompanyAction(id, editName, editTax, editPhone);
      if (res.error) setActionError(res.error);
      else setEditingId(null);
    });
  };

  const handleToggle = (id: string, isActive: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleCompanyAction(id, !isActive);
      if (res.error) setActionError(res.error);
    });
  };

  return (
    <div className="space-y-6">
      {/* Add Company Form */}
      <form
        action={formAction}
        className="card p-5"
      >
        <h2 className="mb-4 text-base font-bold text-slate-900">
          إضافة شركة / مورد جديد
        </h2>
        {state.error && (
          <div className="alert-error mb-4" role="alert">
            {state.error}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              اسم الشركة *
            </label>
            <input
              name="name_ar"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="input-field"
              placeholder="مثال: الشركة المصرية للأدوية"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              السجل الضريبي (اختياري)
            </label>
            <input
              name="tax_number"
              type="text"
              dir="ltr"
              value={newTax}
              onChange={(e) => setNewTax(e.target.value)}
              className="input-field text-left"
              placeholder="123-456-789"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              رقم الهاتف (اختياري)
            </label>
            <input
              name="phone"
              type="text"
              dir="ltr"
              className="input-field text-left"
              placeholder="02xxxxxxx"
            />
          </div>
        </div>
        {exactDuplicate && (
          <div className="alert-error mt-3" role="alert">
            {exactDuplicate}
          </div>
        )}
        {similarNames.length > 0 && (
          <div className="alert-warning mt-3">
            تنبيه: توجد شركات مسجلة بأسماء مشابهة:{" "}
            {similarNames.map((s) => s.name_ar).join(" ، ")}
          </div>
        )}
        <div className="mt-4">
          <button
            type="submit"
            disabled={isPending || Boolean(exactDuplicate)}
            className="btn-primary"
          >
            {isPending ? "جاري الإضافة..." : "إضافة الشركة"}
          </button>
        </div>
      </form>

      {/* Companies Table */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            الشركات المسجلة ({companies.length})
          </h2>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الشركة أو السجل الضريبي..."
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
                <th>اسم الشركة</th>
                <th>السجل الضريبي</th>
                <th>الهاتف</th>
                <th>الحالة</th>
                {canEdit && <th>إجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 5 : 4} className="py-8 text-center text-slate-500">
                    لا توجد شركات مسجلة
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {editingId === c.id ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="input-field py-1"
                        />
                      ) : (
                        <span className="font-semibold text-slate-900">
                          {c.name_ar}
                        </span>
                      )}
                    </td>
                    <td>
                      {editingId === c.id ? (
                        <input
                          type="text"
                          dir="ltr"
                          value={editTax}
                          onChange={(e) => setEditTax(e.target.value)}
                          className="input-field py-1 text-left"
                        />
                      ) : (
                        <span dir="ltr" className="text-xs text-slate-600">
                          {c.tax_number || "—"}
                        </span>
                      )}
                    </td>
                    <td>
                      {editingId === c.id ? (
                        <input
                          type="text"
                          dir="ltr"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="input-field py-1 text-left"
                        />
                      ) : (
                        <span dir="ltr" className="text-xs text-slate-600">
                          {c.phone || "—"}
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          c.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {c.is_active ? "نشطة" : "معطّلة"}
                      </span>
                    </td>
                    {canEdit && (
                      <td>
                        <div className="flex items-center gap-2">
                          {editingId === c.id ? (
                            <>
                              <button
                                type="button"
                                disabled={isMutating}
                                onClick={() => handleSave(c.id)}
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
                                onClick={() => startEdit(c)}
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                تعديل
                              </button>
                              <button
                                type="button"
                                disabled={isMutating}
                                onClick={() => handleToggle(c.id, c.is_active)}
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                {c.is_active ? "تعطيل" : "تفعيل"}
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
