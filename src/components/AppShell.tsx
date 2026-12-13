"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Receipt,
  CreditCard,
  Building2,
  FolderTree,
  CalendarRange,
  Users,
  ShieldAlert,
  LogOut,
  Search,
  ChevronDown,
  ShieldCheck,
  PlusCircle,
  User,
  Menu,
  X,
  KeyRound,
} from "lucide-react";
import { ROLE_LABELS, type PermissionKey, type UserRole } from "@/lib/roles";
import { logoutAction } from "@/app/login/actions";
import { changeOwnPasswordAction } from "@/app/(app)/profile/actions";

interface AppShellProps {
  user: {
    fullName: string;
    email: string;
    role: UserRole;
    customPermissions: string[];
  };
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  customPerm?: PermissionKey;
}

const MAIN_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "لوحة القيادة والمتابعة",
    icon: LayoutDashboard,
    roles: ["admin", "supervisor", "department_manager", "finance_entry", "contracts", "finance_letters", "warehouse_entry", "viewer"],
  },
  {
    href: "/sor",
    label: "طلبات أوامر الإمداد",
    icon: FileText,
    roles: ["admin", "supervisor", "department_manager", "finance_entry", "contracts", "finance_letters", "viewer"],
  },
  {
    href: "/sor/new",
    label: "تسجيل طلب إمداد",
    icon: PlusCircle,
    roles: ["finance_entry"],
    customPerm: "CREATE_SOR",
  },
  {
    href: "/pdn",
    label: "أذون التسليم المسعّرة",
    icon: Receipt,
    roles: ["admin", "supervisor", "department_manager", "finance_entry", "contracts", "finance_letters", "viewer"],
  },
  {
    href: "/pdn/new",
    label: "تسجيل إذن تسليم",
    icon: PlusCircle,
    roles: ["contracts"],
    customPerm: "CREATE_PDN",
  },
  {
    href: "/pdn/warehouses",
    label: "تعيين المخازن للأذون",
    icon: Building2,
    roles: ["admin", "supervisor", "warehouse_entry"],
    customPerm: "ASSIGN_PDN_WAREHOUSE",
  },
  {
    href: "/payments",
    label: "المدفوعات وخطابات الصرف",
    icon: CreditCard,
    roles: ["admin", "supervisor", "department_manager", "finance_entry", "contracts", "finance_letters", "viewer"],
  },
  {
    href: "/payments/new",
    label: "إنشاء مدفوعة جديدة",
    icon: PlusCircle,
    roles: ["finance_letters", "admin"],
    customPerm: "CREATE_PAYMENT",
  },
  {
    href: "/reports/summary",
    label: "تقرير الأذون والفئات والمخازن",
    icon: FileText,
    roles: ["admin", "supervisor", "department_manager", "finance_entry", "contracts", "finance_letters", "viewer"],
  },
  {
    href: "/reports/companies",
    label: "تقرير الشركات والتوريدات",
    icon: Building2,
    roles: ["admin", "supervisor", "department_manager", "finance_entry", "contracts", "finance_letters", "viewer"],
  },
];

const ADMIN_ITEMS: NavItem[] = [
  {
    href: "/admin/technical-bodies",
    label: "الجهات الفنية",
    icon: Building2,
    roles: ["admin", "supervisor"],
    customPerm: "MANAGE_REFERENCE",
  },
  {
    href: "/admin/categories",
    label: "شجرة الفئات",
    icon: FolderTree,
    roles: ["admin", "supervisor"],
    customPerm: "MANAGE_REFERENCE",
  },
  {
    href: "/admin/companies",
    label: "الشركات والموردون",
    icon: Building2,
    roles: ["admin", "supervisor"],
    customPerm: "MANAGE_REFERENCE",
  },
  {
    href: "/admin/storage-locations",
    label: "أماكن التخزين",
    icon: Building2,
    roles: ["admin", "supervisor"],
    customPerm: "MANAGE_REFERENCE",
  },
  {
    href: "/admin/stages",
    label: "السنوات ومراحل الصرف",
    icon: CalendarRange,
    roles: ["admin"],
  },
  {
    href: "/admin/users",
    label: "إدارة المستخدمين",
    icon: Users,
    roles: ["admin"],
  },
  {
    href: "/admin/audit",
    label: "سجل الحركات الرقابي",
    icon: ShieldAlert,
    roles: ["admin"],
    customPerm: "VIEW_AUDIT_LOG",
  },
];

export default function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [isSavingPwd, setIsSavingPwd] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLFormElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || []);
          setSearchOpen(true);
        }
      } finally {
        setIsSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isActiveLink = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.endsWith("/new")) return pathname === href;
    return pathname === href || (pathname.startsWith(href + "/") && !pathname.endsWith("/new"));
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);
    if (searchResults.length > 0) {
      router.push(searchResults[0].href);
      return;
    }
    if (q.toUpperCase().startsWith("PDN")) {
      router.push(`/pdn`);
    } else {
      router.push(`/sor?search=${encodeURIComponent(q)}`);
    }
  };

  const initials = user.fullName.trim().charAt(0) || "م";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ledger-paper)]">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs px-4 sm:px-6 shadow-xs">
        {/* Right: Mobile Menu Button + Logo & Ministry Identity */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
            aria-label="القائمة الرئيسية"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/mohp-logo.jpg"
              alt="شعار وزارة الصحة والسكان"
              className="h-11 w-11 rounded-full border border-slate-200 object-contain bg-white p-0.5"
            />
            <div className="hidden sm:block">
              <div className="text-[11px] font-medium text-slate-500">
                جمهورية مصر العربية • وزارة الصحة والسكان
              </div>
              <div className="text-sm font-bold leading-tight text-slate-900">
                المنظومة الموازية لمتابعة طلبات الإمداد وأذون التسليم المسعرة والمدفوعات
              </div>
            </div>
          </Link>
        </div>

        {/* Center: Global Search */}
        <form
          ref={searchWrapRef}
          onSubmit={handleGlobalSearch}
          className="relative hidden max-w-md flex-1 md:block"
        >
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => {
              if (searchQuery.trim() && searchResults.length > 0) setSearchOpen(true);
            }}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث فوري برقم الطلب أو الإذن أو الشركة أو المدفوعة..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-16 text-xs text-slate-800 placeholder-slate-400 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-100"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchResults([]);
                setSearchOpen(false);
              }}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              Ctrl K
            </kbd>
          )}

          {searchOpen && (
            <div className="absolute right-0 top-12 z-50 w-[460px] max-w-[90vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="font-bold text-slate-800">
                  نتائج البحث الفوري ({searchResults.length})
                </span>
                <span className="text-[11px] text-slate-400">
                  {isSearching ? "جاري البحث..." : "اختر السجل أو اضغط Enter"}
                </span>
              </div>

              <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    لا توجد نتائج مطابقة لـ &quot;{searchQuery}&quot;
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <div
                      key={`${item.type}-${item.id}`}
                      className="space-y-2 p-3.5 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900 text-xs">
                            {item.typeLabel} {item.numberLabel}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.statusCls}`}
                          >
                            {item.statusLabel}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {item.dateLabel}
                        </span>
                      </div>

                      <div className="text-xs text-slate-700">{item.primaryInfo}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.secondaryInfo}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Link
                          href={item.href}
                          onClick={() => setSearchOpen(false)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          عرض ملف السجل
                        </Link>
                        {item.editHref && (
                          <Link
                            href={item.editHref}
                            onClick={() => setSearchOpen(false)}
                            className="rounded-lg bg-[#0f4c81] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0b3a63]"
                          >
                            تعديل السجل
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </form>

        {/* Left: System Badge + Profile Dropdown */}
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
            <span>منظومة إمداد</span>
          </div>

          <div className="relative" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-right transition-colors hover:border-teal-300 hover:bg-slate-50"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
                {initials}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-bold text-slate-900 leading-tight">
                  {user.fullName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {ROLE_LABELS[user.role]}
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {profileOpen && (
              <div className="absolute left-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-50">
                <div className="border-b border-slate-100 pb-3">
                  <div className="text-sm font-bold text-slate-900">
                    {user.fullName}
                  </div>
                  <div className="text-xs font-semibold text-teal-700">
                    {ROLE_LABELS[user.role]}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <User className="h-3 w-3" />
                    <span dir="ltr">{user.email}</span>
                  </div>
                </div>

                <div className="space-y-1 pt-2">
                  {user.role === "admin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setPwdError(null);
                        setPwdSuccess(null);
                        setNewPwd("");
                        setConfirmPwd("");
                        setPwdModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <KeyRound className="h-4 w-4 text-teal-700" />
                      <span>تغيير كلمة المرور</span>
                    </button>
                  )}

                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Right Sidebar (always visible on md+, drawer on mobile) */}
        <aside
          className={`no-print w-64 shrink-0 flex-col border-l border-slate-200/80 bg-white md:bg-[var(--ledger-paper)] ${
            mobileMenuOpen
              ? "fixed inset-y-16 right-0 z-40 flex shadow-xl md:static md:shadow-none"
              : "hidden md:flex"
          }`}
        >
          <nav className="flex-1 space-y-1 p-3">
            <div className="px-3 pb-1.5 pt-2 text-[11px] font-bold text-slate-400">
              المهام والعمليات
            </div>
            {MAIN_ITEMS.filter(
              (item) =>
                item.roles.includes(user.role) ||
                (item.customPerm && user.customPermissions.includes(item.customPerm))
            ).map(
              (item) => {
                const Icon = item.icon;
                const active = isActiveLink(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-teal-50 text-teal-700 border-r-4 border-teal-600"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-teal-600" : "text-slate-400"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              }
            )}

            {ADMIN_ITEMS.some(
              (item) =>
                item.roles.includes(user.role) ||
                (item.customPerm && user.customPermissions.includes(item.customPerm))
            ) && (
              <>
                <div className="px-3 pb-1.5 pt-5 text-[11px] font-bold text-slate-400">
                  القيادة والرقابة المركزية
                </div>
                {ADMIN_ITEMS.filter(
                  (item) =>
                    item.roles.includes(user.role) ||
                    (item.customPerm && user.customPermissions.includes(item.customPerm))
                ).map((item) => {
                  const Icon = item.icon;
                  const active = isActiveLink(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-teal-50 text-teal-700 border-r-4 border-teal-600"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-teal-600" : "text-slate-400"
                        }`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </>
            )}
          </nav>

          <div className="border-t border-slate-100 p-4 text-[11px] text-slate-400">
            منظومة إمداد • وزارة الصحة والسكان
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6">{children}</main>
      </div>

      {/* Self-Service Change Password Modal (Admin only) */}
      {pwdModalOpen && user.role === "admin" && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwdError(null);
              setPwdSuccess(null);
              setIsSavingPwd(true);
              const res = await changeOwnPasswordAction(newPwd, confirmPwd);
              setIsSavingPwd(false);
              if (res.error) {
                setPwdError(res.error);
              } else {
                setPwdSuccess("تم تغيير كلمة المرور بنجاح");
                setNewPwd("");
                setConfirmPwd("");
              }
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <KeyRound className="h-5 w-5 text-teal-700" />
                <span>تغيير كلمة المرور الخاصة بي</span>
              </div>
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pwdError && <div className="alert-error">{pwdError}</div>}
            {pwdSuccess && <div className="alert-success">{pwdSuccess}</div>}

            <div>
              <label className="form-label form-label-required mb-1">
                كلمة المرور الجديدة (8 أحرف فأكثر)
              </label>
              <input
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="input-field text-left"
              />
            </div>

            <div>
              <label className="form-label form-label-required mb-1">
                تأكيد كلمة المرور الجديدة
              </label>
              <input
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className="input-field text-left"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="btn-secondary"
              >
                إغلاق
              </button>
              <button
                type="submit"
                disabled={isSavingPwd}
                className="btn-primary"
              >
                {isSavingPwd ? "جاري الحفظ..." : "حفظ كلمة المرور"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
