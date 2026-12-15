"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import {
  UserPlus,
  Search,
  Zap,
  X,
  SlidersHorizontal,
  Pencil,
  MessageCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  createUserAction,
  toggleUserActiveAction,
  updateUserDetailsAction,
  updateUserRoleAction,
  updateUserScopeAction,
} from "../actions";
import {
  CUSTOM_PERMISSION_OPTIONS,
  ROLE_LABELS,
  type UserRole,
} from "@/lib/roles";
import {
  TECHNICAL_BODY_LEVEL_LABELS,
  type TechnicalBodyLevel,
} from "@/lib/org-levels";
import CategoryScopePicker, {
  type ScopeCategoryNode,
} from "@/components/CategoryScopePicker";

interface UserRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  national_id: string | null;
  role: UserRole;
  technical_body_id: string | null;
  custom_permissions?: string[];
  savedPassword?: string | null;
  is_active: boolean;
  created_at?: string;
}

interface TechnicalBody {
  id: string;
  name_ar: string;
  body_level: TechnicalBodyLevel;
}

interface CategoryItem extends ScopeCategoryNode {
  id: string;
  parent_id: string | null;
  code?: string | null;
  name_ar: string;
}

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let pwd = "";
  for (let i = 0; i < 12; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pwd;
}

function buildWhatsAppUrl(params: {
  phone: string | null;
  fullName: string;
  email: string;
  password: string;
}): string | null {
  if (!params.phone) return null;
  let digits = params.phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("01")) {
    digits = "2" + digits;
  } else if (digits.startsWith("+")) {
    digits = digits.slice(1);
  }
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://emdad-pi.vercel.app";
  const loginUrl = `${siteUrl.replace(/\/$/, "")}/login`;

  const message = [
    `مرحباً ${params.fullName}،`,
    `تم إعداد بيانات دخولك على المنظومة الموازية لمتابعة طلبات الإمداد (إمداد) — وزارة الصحة والسكان:`,
    `رابط الدخول: ${loginUrl}`,
    `البريد الإلكتروني: ${params.email}`,
    `كلمة المرور: ${params.password}`,
    `يرجى الحفاظ على سرية بيانات الدخول.`,
  ].join("\n");

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export default function UsersClient({
  users,
  technicalBodies,
  categories,
  bodiesByUser,
  catsByUser,
  currentUserId,
}: {
  users: UserRow[];
  technicalBodies: TechnicalBody[];
  categories: CategoryItem[];
  bodiesByUser: Record<string, string[]>;
  catsByUser: Record<string, string[]>;
  currentUserId: string;
}) {
  const [state, formAction, isPending] = useActionState(createUserAction, {
    error: null,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [addFullName, setAddFullName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [addCatIds, setAddCatIds] = useState<string[]>([]);
  const [sendWaOnAdd, setSendWaOnAdd] = useState(true);

  const [viewUser, setViewUser] = useState<UserRow | null>(null);
  const [showSavedPwd, setShowSavedPwd] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editBodyIds, setEditBodyIds] = useState<string[]>([]);
  const [editCatIds, setEditCatIds] = useState<string[]>([]);
  const [editTab, setEditTab] = useState<"basic" | "scope">("basic");
  const [addTab, setAddTab] = useState<"basic" | "scope">("basic");
  const [sendWaOnEdit, setSendWaOnEdit] = useState(true);
  const [editSuccessMsg, setEditSuccessMsg] = useState<string | null>(null);
  const [lastUpdatedCreds, setLastUpdatedCreds] = useState<{
    fullName: string;
    email: string;
    password: string;
    phone: string | null;
  } | null>(null);

  const [scopeUser, setScopeUser] = useState<UserRow | null>(null);
  const [selectedScopeBodies, setSelectedScopeBodies] = useState<string[]>([]);
  const [selectedScopeCats, setSelectedScopeCats] = useState<string[]>([]);
  const [passwordVal, setPasswordVal] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const bodyMap = new Map(technicalBodies.map((b) => [b.id, b.name_ar]));
  const catMap = new Map(categories.map((c) => [c.id, c.name_ar]));

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.phone || "").includes(q) ||
        (u.national_id || "").includes(q)
      );
    });
  }, [users, searchQuery, statusFilter]);

  const handleRoleChange = (userId: string, role: UserRole) => {
    setActionError(null);
    startTransition(async () => {
      const res = await updateUserRoleAction(userId, role);
      if (res.error) setActionError(res.error);
    });
  };

  const handleToggleActive = (userId: string, currentActive: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleUserActiveAction(userId, !currentActive);
      if (res.error) setActionError(res.error);
    });
  };

  const openScopeModal = (u: UserRow) => {
    const initialBodies = bodiesByUser[u.id] || [];
    const initialCats = catsByUser[u.id] || [];
    setSelectedScopeBodies(initialBodies);
    setSelectedScopeCats(initialCats);
    setScopeUser(u);
  };

  const handleSaveScope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scopeUser) return;
    setActionError(null);
    startTransition(async () => {
      const res = await updateUserScopeAction(
        scopeUser.id,
        selectedScopeBodies,
        selectedScopeCats
      );
      if (res.error) setActionError(res.error);
      else setScopeUser(null);
    });
  };

  const handleEditSubmit = (
    e: React.FormEvent<HTMLFormElement>,
    forceWhatsApp = false
  ) => {
    e.preventDefault();
    if (!viewUser) return;
    setActionError(null);
    setEditSuccessMsg(null);
    const fd = new FormData(e.currentTarget);
    const newPwd = String(fd.get("new_password") || "").trim();
    const newFullName = String(fd.get("full_name") || "").trim();
    const newEmail = String(fd.get("email") || "").trim() || viewUser.email || "";
    const newPhone = String(fd.get("phone") || "").trim() || null;

    if (forceWhatsApp && !newPhone) {
      setActionError("يرجى إدخال رقم الهاتف أولاً لإرسال رسالة واتساب");
      return;
    }

    startTransition(async () => {
      const res = await updateUserDetailsAction(viewUser.id, fd);
      if (res.error) {
        setActionError(res.error);
      } else {
        setEditMode(false);
        setEditSuccessMsg("تم حفظ بيانات المستخدم بنجاح");
        const effectivePwd = newPwd || viewUser.savedPassword || "";
        if (effectivePwd && newEmail) {
          const creds = {
            fullName: newFullName || viewUser.full_name,
            email: newEmail,
            password: effectivePwd,
            phone: newPhone,
          };
          setLastUpdatedCreds(creds);
          if (forceWhatsApp || (newPwd && sendWaOnEdit)) {
            const url = buildWhatsAppUrl(creds);
            if (url) window.open(url, "_blank", "noopener,noreferrer");
          }
        }
        setEditPassword("");
      }
    });
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const createdWaUrl = state.createdCredentials
    ? buildWhatsAppUrl(state.createdCredentials)
    : null;

  const updatedWaUrl = lastUpdatedCreds
    ? buildWhatsAppUrl(lastUpdatedCreds)
    : null;

  const activeCount = useMemo(
    () => users.filter((u) => u.is_active).length,
    [users]
  );
  const inactiveCount = users.length - activeCount;

  return (
    <div className="space-y-5">
      {/* Segmented Status Tabs + Search + Add Button Bar */}
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: "all", label: "الكل", count: users.length },
                { id: "active", label: "نشط", count: activeCount },
                { id: "inactive", label: "معطل", count: inactiveCount },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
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
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setPasswordVal(generateStrongPassword());
              setAddCatIds([]);
              setAddTab("basic");
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <UserPlus className="h-4 w-4" />
            <span>إضافة مستخدم جديد</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، البريد الإلكتروني، رقم الهاتف، أو الرقم القومي..."
            style={{ paddingRight: "2.4rem" }}
            className="input-field"
          />
        </div>
      </div>

      {state.createdCredentials && (
        <div className="alert-success flex-wrap items-center justify-between">
          <div>
            تم إنشاء حساب <strong>{state.createdCredentials.fullName}</strong> بنجاح (
            <span dir="ltr">{state.createdCredentials.email}</span>).
          </div>
          {createdWaUrl && (
            <a
              href={createdWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-success btn-sm"
            >
              <MessageCircle className="h-4 w-4" />
              <span>إرسال بيانات الدخول عبر واتساب</span>
            </a>
          )}
        </div>
      )}

      {actionError && !modalOpen && !viewUser && !scopeUser && (
        <div className="alert-error">{actionError}</div>
      )}

      {/* Users Table */}
      <div className="table-wrapper">
        <table className="table-custom">
          <thead>
            <tr>
              <th>المستخدم (اضغط للعرض والتعديل)</th>
              <th>رقم الهاتف</th>
              <th>التبعية الإدارية</th>
              <th>نطاق الجهات والفئات</th>
              <th>الدور والصلاحية</th>
              <th>الحالة</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-slate-500">
                  لا يوجد مستخدمون مطابقون
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const isSelf = u.id === currentUserId;
                const uBodies = bodiesByUser[u.id] || [];
                const uCats = catsByUser[u.id] || [];

                return (
                  <tr key={u.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => {
                          setViewUser(u);
                          setEditMode(false);
                          setEditSuccessMsg(null);
                          setLastUpdatedCreds(null);
                        }}
                        className="text-right font-bold text-teal-800 hover:underline"
                      >
                        {u.full_name}
                        {isSelf && (
                          <span className="mr-2 text-xs text-slate-500">(أنت)</span>
                        )}
                      </button>
                      {u.email && (
                        <div className="text-xs text-slate-500" dir="ltr">
                          {u.email}
                        </div>
                      )}
                    </td>
                    <td dir="ltr" className="text-right font-mono text-xs">
                      {u.phone || "—"}
                    </td>
                    <td className="font-semibold text-slate-800">
                      {u.technical_body_id
                        ? bodyMap.get(u.technical_body_id) || "—"
                        : "—"}
                    </td>
                    <td>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[11px] text-slate-500">الجهات:</span>
                          {uBodies.length === 0 ? (
                            <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800">
                              الكل
                            </span>
                          ) : (
                            <>
                              {uBodies.slice(0, 1).map((id) => (
                                <span
                                  key={id}
                                  className="max-w-[170px] truncate rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-800"
                                  title={bodyMap.get(id) || ""}
                                >
                                  {bodyMap.get(id)}
                                </span>
                              ))}
                              {uBodies.length > 1 && (
                                <span
                                  title={uBodies
                                    .map((id) => bodyMap.get(id))
                                    .filter(Boolean)
                                    .join("، ")}
                                  className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-700"
                                >
                                  +{uBodies.length - 1}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[11px] text-slate-500">الفئات:</span>
                          {uCats.length === 0 ? (
                            <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800">
                              الكل
                            </span>
                          ) : (
                            <>
                              {uCats.slice(0, 2).map((id) => (
                                <span
                                  key={id}
                                  className="max-w-[130px] truncate rounded-md border border-teal-200 bg-teal-50/70 px-1.5 py-0.5 text-[11px] font-semibold text-teal-900"
                                  title={catMap.get(id) || ""}
                                >
                                  {catMap.get(id)}
                                </span>
                              ))}
                              {uCats.length > 2 && (
                                <span
                                  title={uCats
                                    .map((id) => catMap.get(id))
                                    .filter(Boolean)
                                    .join("، ")}
                                  className="rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-teal-900"
                                >
                                  +{uCats.length - 2} أخرى
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <select
                        value={u.role}
                        disabled={isSelf || isMutating}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as UserRole)
                        }
                        className="input-field min-w-[185px] py-1.5 text-xs"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {u.is_active ? "نشط" : "معطل"}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setViewUser(u);
                            setEditMode(false);
                            setEditSuccessMsg(null);
                            setLastUpdatedCreds(null);
                          }}
                          className="btn-secondary btn-sm"
                          title="عرض وتعديل البيانات"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>عرض</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openScopeModal(u)}
                          className="btn-secondary btn-sm"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          <span>التسكين</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || isMutating}
                          onClick={() => handleToggleActive(u.id, u.is_active)}
                          className="btn-secondary btn-sm"
                        >
                          {u.is_active ? "تعطيل" : "تفعيل"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* View / Edit User Modal */}
      {viewUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6 backdrop-blur-[2px]">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <span>
                  {editMode
                    ? `تعديل بيانات: ${viewUser.full_name}`
                    : `ملف الموظف: ${viewUser.full_name}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewUser(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editMode ? (
              <>
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                  {actionError && (
                    <div className="alert-error" role="alert">
                      {actionError}
                    </div>
                  )}
                  {editSuccessMsg && (
                    <div className="alert-success flex-wrap items-center justify-between">
                      <span>{editSuccessMsg}</span>
                      {updatedWaUrl && (
                        <a
                          href={updatedWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-success btn-sm"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>إرسال كلمة المرور الجديدة عبر واتساب</span>
                        </a>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <div className="text-xs text-slate-500">الاسم الكامل</div>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {viewUser.full_name}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">البريد الإلكتروني</div>
                      <div className="mt-0.5 font-mono text-xs" dir="ltr">
                        {viewUser.email || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">رقم الهاتف</div>
                      <div className="mt-0.5 font-mono text-xs" dir="ltr">
                        {viewUser.phone || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">الرقم القومي</div>
                      <div className="mt-0.5 font-mono text-xs" dir="ltr">
                        {viewUser.national_id || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">الدور والصلاحية</div>
                      <div className="mt-0.5 font-semibold text-teal-800">
                        {ROLE_LABELS[viewUser.role]}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">
                        التبعية الإدارية (الإدارة التابع لها)
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {viewUser.technical_body_id
                          ? bodyMap.get(viewUser.technical_body_id) || "—"
                          : "غير محدد"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">
                        الجهات الفنية المسكّن عليها
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {(bodiesByUser[viewUser.id] || []).length === 0 ? (
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                            كل الجهات متاحة
                          </span>
                        ) : (
                          (bodiesByUser[viewUser.id] || []).map((id) => (
                            <span
                              key={id}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-800"
                            >
                              {bodyMap.get(id) || id}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">
                        الفئات التي يعمل عليها
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {(catsByUser[viewUser.id] || []).length === 0 ? (
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                            كل الفئات متاحة
                          </span>
                        ) : (
                          (catsByUser[viewUser.id] || []).map((id) => (
                            <span
                              key={id}
                              className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-900"
                            >
                              {catMap.get(id) || id}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-500">
                            كلمة المرور المسجلة (للاطلاع الإداري فقط)
                          </div>
                          <div className="mt-1 font-mono text-sm font-bold text-slate-900" dir="ltr">
                            {viewUser.savedPassword
                              ? showSavedPwd
                                ? viewUser.savedPassword
                                : "••••••••••••"
                              : "غير محفوظة (تم تغييرها بواسطة المستخدم أو قبل التفعيل)"}
                          </div>
                        </div>
                        {viewUser.savedPassword && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowSavedPwd((s) => !s)}
                              className="btn-secondary btn-sm"
                            >
                              {showSavedPwd ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                              <span>{showSavedPwd ? "إخفاء" : "إظهار"}</span>
                            </button>
                            {viewUser.phone && viewUser.email && (
                              <a
                                href={
                                  buildWhatsAppUrl({
                                    phone: viewUser.phone,
                                    fullName: viewUser.full_name,
                                    email: viewUser.email,
                                    password: viewUser.savedPassword,
                                  }) || "#"
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-success btn-sm"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>إرسال واتساب</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
                  <button
                    type="button"
                    onClick={() => setViewUser(null)}
                    className="btn-secondary"
                  >
                    إغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMode(true);
                      setEditTab("basic");
                      setEditFullName(viewUser.full_name);
                      setEditEmail(viewUser.email || "");
                      setEditPhone(viewUser.phone || "");
                      setEditPassword("");
                      setEditBodyIds(bodiesByUser[viewUser.id] || []);
                      setEditCatIds(catsByUser[viewUser.id] || []);
                    }}
                    className="btn-primary"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>تعديل البيانات / تغيير كلمة المرور</span>
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={handleEditSubmit}
                className="flex min-h-0 flex-1 flex-col"
              >
                <input type="hidden" name="has_scope_fields" value="1" />

                {/* Modal Tabs */}
                <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-6 py-2.5">
                  <button
                    type="button"
                    onClick={() => setEditTab("basic")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      editTab === "basic"
                        ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    البيانات الأساسية والدور
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTab("scope")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      editTab === "scope"
                        ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>نطاق العمل (الجهات والفئات)</span>
                    <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] tabular-nums text-teal-800">
                      {editBodyIds.length === 0 && editCatIds.length === 0
                        ? "الكل"
                        : `${editBodyIds.length} جهة • ${editCatIds.length} فئة`}
                    </span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5">
                  {actionError && (
                    <div className="alert-error mb-4" role="alert">
                      {actionError}
                    </div>
                  )}

                  <div
                    className={
                      editTab === "basic"
                        ? "grid grid-cols-1 gap-4 sm:grid-cols-2"
                        : "hidden"
                    }
                  >
                    <div>
                      <label className="form-label form-label-required mb-1">
                        الاسم الكامل
                      </label>
                      <input
                        name="full_name"
                        type="text"
                        required
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="form-label form-label-required mb-1">
                        البريد الإلكتروني (للدخول)
                      </label>
                      <input
                        name="email"
                        type="email"
                        required
                        dir="ltr"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="input-field text-left"
                      />
                    </div>
                    <div>
                      <label className="form-label mb-1">رقم الهاتف</label>
                      <input
                        name="phone"
                        type="tel"
                        dir="ltr"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="input-field text-left font-mono"
                      />
                    </div>
                    <div>
                      <label className="form-label mb-1">
                        الرقم القومي (14 رقماً)
                      </label>
                      <input
                        name="national_id"
                        type="text"
                        maxLength={14}
                        pattern="\d{14}"
                        dir="ltr"
                        defaultValue={viewUser.national_id || ""}
                        className="input-field text-left font-mono"
                      />
                    </div>
                    <div>
                      <label className="form-label mb-1">
                        التبعية الإدارية (الإدارة التابع لها)
                      </label>
                      <select
                        name="technical_body_id"
                        defaultValue={viewUser.technical_body_id || ""}
                        className="input-field"
                      >
                        <option value="">— غير محدد —</option>
                        {technicalBodies.map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            [{TECHNICAL_BODY_LEVEL_LABELS[tb.body_level]}]{" "}
                            {tb.name_ar}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label mb-1">الدور والصلاحية</label>
                      <select
                        name="role"
                        defaultValue={viewUser.role}
                        disabled={viewUser.id === currentUserId}
                        className="input-field"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="form-label">
                          كلمة مرور جديدة (اتركه فارغاً للإبقاء)
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditPassword(generateStrongPassword())}
                          className="inline-flex items-center gap-1 text-xs font-bold text-teal-700"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          <span>توليد</span>
                        </button>
                      </div>
                      <input
                        name="new_password"
                        type="text"
                        dir="ltr"
                        minLength={8}
                        value={editPassword}
                        onChange={(e) => setEditPassword(e.target.value)}
                        placeholder="اختياري (8 أحرف فأكثر)"
                        className="input-field text-left font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="form-label mb-1.5">
                        صلاحيات تفصيلية إضافية (اختياري)
                      </label>
                      <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-300 p-3 text-xs sm:grid-cols-2">
                        {CUSTOM_PERMISSION_OPTIONS.map((opt) => (
                          <label
                            key={opt.key}
                            className="flex cursor-pointer items-center gap-2"
                          >
                            <input
                              type="checkbox"
                              name="custom_permissions"
                              value={opt.key}
                              defaultChecked={(
                                viewUser.custom_permissions || []
                              ).includes(opt.key)}
                              className="h-4 w-4 rounded text-teal-700"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div
                    className={editTab === "scope" ? "space-y-5" : "hidden"}
                  >
                    <div>
                      <label className="form-label mb-1.5">
                        فئات الأصناف التي يعمل عليها (اتركه فارغاً للكل)
                      </label>
                      <CategoryScopePicker
                        categories={categories}
                        selectedIds={editCatIds}
                        onChange={setEditCatIds}
                        inputName="category_ids"
                        maxHeightClass="max-h-52"
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="form-label mb-0">
                          الجهات الفنية المسكّن عليها (اتركه فارغاً لإتاحة كل الجهات)
                        </label>
                        {editBodyIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setEditBodyIds([])}
                            className="text-[11px] font-bold text-red-600 hover:underline"
                          >
                            مسح التحديد (إتاحة الكل)
                          </button>
                        )}
                      </div>
                      <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3 text-xs">
                        {technicalBodies.map((tb) => (
                          <label key={tb.id} className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              name="technical_body_ids"
                              value={tb.id}
                              checked={editBodyIds.includes(tb.id)}
                              onChange={() =>
                                toggleItem(editBodyIds, setEditBodyIds, tb.id)
                              }
                              className="h-4 w-4 rounded text-teal-700"
                            />
                            <span>
                              [{TECHNICAL_BODY_LEVEL_LABELS[tb.body_level]}] {tb.name_ar}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={sendWaOnEdit}
                        onChange={(e) => setSendWaOnEdit(e.target.checked)}
                        className="h-4 w-4 rounded text-teal-700"
                      />
                      <span>إرسال بيانات الدخول عبر واتساب عند تغيير كلمة المرور</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={(e) => {
                          const form = e.currentTarget.closest("form");
                          if (form) {
                            handleEditSubmit(
                              {
                                preventDefault: () => {},
                                currentTarget: form,
                              } as React.FormEvent<HTMLFormElement>,
                              true
                            );
                          }
                        }}
                        className="btn-success"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>حفظ وإرسال واتساب</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="btn-secondary"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={isMutating}
                        className="btn-primary"
                      >
                        {isMutating ? "جاري الحفظ..." : "حفظ التعديلات"}
                      </button>
                    </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6 backdrop-blur-[2px]">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <UserPlus className="h-5 w-5 text-teal-700" />
                <span>إضافة مستخدم جديد</span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form action={formAction} className="flex min-h-0 flex-1 flex-col">
              {/* Add Modal Tabs */}
              <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-6 py-2.5">
                <button
                  type="button"
                  onClick={() => setAddTab("basic")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    addTab === "basic"
                      ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  البيانات الأساسية والدور
                </button>
                <button
                  type="button"
                  onClick={() => setAddTab("scope")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    addTab === "scope"
                      ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>نطاق العمل (الجهات والفئات)</span>
                  <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] tabular-nums text-teal-800">
                    {addCatIds.length === 0 ? "الكل" : `${addCatIds.length} فئة`}
                  </span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                {(state.error || actionError) && (
                  <div className="alert-error mb-4" role="alert">
                    {state.error || actionError}
                  </div>
                )}

                <div
                  className={
                    addTab === "basic"
                      ? "grid grid-cols-1 gap-4 sm:grid-cols-2"
                      : "hidden"
                  }
                >
                <div>
                  <label className="form-label form-label-required mb-1">
                    الاسم الكامل
                  </label>
                  <input
                    name="full_name"
                    type="text"
                    required
                    value={addFullName}
                    onChange={(e) => setAddFullName(e.target.value)}
                    placeholder="د. محمد أحمد علي"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="form-label form-label-required mb-1">
                    البريد الإلكتروني
                  </label>
                  <input
                    name="email"
                    type="email"
                    required
                    dir="ltr"
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                    placeholder="name@mohp.gov.eg"
                    className="input-field text-left"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="form-label form-label-required">
                      كلمة المرور الأولية
                    </label>
                    <button
                      type="button"
                      onClick={() => setPasswordVal(generateStrongPassword())}
                      className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-800"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>توليد تلقائي</span>
                    </button>
                  </div>
                  <input
                    name="password"
                    type="text"
                    required
                    minLength={8}
                    dir="ltr"
                    value={passwordVal}
                    onChange={(e) => setPasswordVal(e.target.value)}
                    className="input-field text-left font-mono"
                  />
                </div>

                <div>
                  <label className="form-label form-label-required mb-1">
                    الدور والصلاحية
                  </label>
                  <select name="role" required defaultValue="viewer" className="input-field">
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label mb-1">
                    التبعية الإدارية (الإدارة التابع لها)
                  </label>
                  <select name="technical_body_id" className="input-field">
                    <option value="">— اختر الإدارة —</option>
                    {technicalBodies.map((tb) => (
                      <option key={tb.id} value={tb.id}>
                        [{TECHNICAL_BODY_LEVEL_LABELS[tb.body_level]}]{" "}
                        {tb.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label form-label-required mb-1">
                    رقم الهاتف (للواتساب)
                  </label>
                  <input
                    name="phone"
                    type="tel"
                    required
                    dir="ltr"
                    value={addPhone}
                    onChange={(e) => setAddPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="input-field text-left font-mono"
                  />
                </div>

                <div>
                  <label className="form-label mb-1">الرقم القومي (14 رقماً)</label>
                  <input
                    name="national_id"
                    type="text"
                    maxLength={14}
                    pattern="\d{14}"
                    dir="ltr"
                    placeholder="2XXXXXXXXXXXXX"
                    className="input-field text-left font-mono"
                  />
                </div>

                  <div className="sm:col-span-2">
                    <label className="form-label mb-1">
                      صلاحيات تفصيلية إضافية (اختياري)
                    </label>
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-300 p-2.5 text-xs sm:grid-cols-2">
                    {CUSTOM_PERMISSION_OPTIONS.map((opt) => (
                      <label key={opt.key} className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          name="custom_permissions"
                          value={opt.key}
                          className="h-4 w-4 rounded text-teal-700"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

                <div className={addTab === "scope" ? "space-y-5" : "hidden"}>
                  <div>
                    <label className="form-label mb-1.5">
                      فئات الأصناف التي يعمل عليها (اختياري — اتركه فارغاً للكل)
                    </label>
                    <CategoryScopePicker
                      categories={categories}
                      selectedIds={addCatIds}
                      onChange={setAddCatIds}
                      inputName="category_ids"
                      maxHeightClass="max-h-52"
                    />
                  </div>

                  <div>
                    <label className="form-label mb-1.5">
                      تسكين الجهات الفنية (اختياري — اتركه فارغاً للكل)
                    </label>
                    <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3 text-xs">
                      {technicalBodies.map((tb) => (
                        <label key={tb.id} className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            name="technical_body_ids"
                            value={tb.id}
                            className="h-4 w-4 rounded text-teal-700"
                          />
                          <span>
                            [{TECHNICAL_BODY_LEVEL_LABELS[tb.body_level]}] {tb.name_ar}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={sendWaOnAdd}
                    onChange={(e) => setSendWaOnAdd(e.target.checked)}
                    className="h-4 w-4 rounded text-teal-700"
                  />
                  <span>إرسال واتساب فور الحفظ</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="btn-secondary"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="btn-primary"
                  >
                    {isPending ? "جاري الإنشاء..." : "إنشاء الحساب"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Scope Modal */}
      {scopeUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveScope}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  تسكين الجهات والفئات: {scopeUser.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  ترك القائمة فارغة يمنح المستخدم صلاحية الاطلاع على جميع الجهات أو الفئات
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setScopeUser(null);
                }}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {actionError && (
                <div className="alert-error" role="alert">
                  {actionError}
                </div>
              )}

              <div>
                <div className="form-label mb-1.5">فئات الأصناف المسكّن عليها</div>
                <CategoryScopePicker
                  categories={categories}
                  selectedIds={selectedScopeCats}
                  onChange={setSelectedScopeCats}
                  inputName=""
                  maxHeightClass="max-h-52"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="form-label mb-0">
                    الجهات الفنية المسكّن عليها (اتركه فارغاً لإتاحة كل الجهات)
                  </div>
                  {selectedScopeBodies.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedScopeBodies([])}
                      className="text-[11px] font-bold text-red-600 hover:underline"
                    >
                      مسح التحديد (إتاحة الكل)
                    </button>
                  )}
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3 text-xs">
                  {technicalBodies.map((tb) => (
                    <label key={tb.id} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedScopeBodies.includes(tb.id)}
                        onChange={() =>
                          toggleItem(selectedScopeBodies, setSelectedScopeBodies, tb.id)
                        }
                        className="h-4 w-4 rounded text-teal-700"
                      />
                      <span>
                        [{TECHNICAL_BODY_LEVEL_LABELS[tb.body_level]}] {tb.name_ar}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setScopeUser(null)}
                className="btn-secondary"
              >
                إلغاء
              </button>
              <button type="submit" disabled={isMutating} className="btn-primary">
                {isMutating ? "جاري الحفظ..." : "حفظ التسكين"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
