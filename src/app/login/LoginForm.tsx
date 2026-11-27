"use client";

import { useActionState, useEffect, useState } from "react";
import { Eye, EyeOff, Mail, ShieldCheck } from "lucide-react";
import { loginAction } from "./actions";

const REMEMBER_EMAIL_KEY = "emdad_remembered_email";

export default function LoginForm({
  fiscalYearLabel,
}: {
  fiscalYearLabel: string;
}) {
  const [state, formAction, isPending] = useActionState(loginAction, {
    error: null,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (saved) {
        setEmail(saved);
        setRememberMe(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = () => {
    try {
      if (rememberMe && email.trim()) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl md:grid-cols-2">
        {/* Right Panel (RTL first): Branding & Expressive Background Image */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-slate-900 p-8 text-white">
          <img
            src="/login-bg.jpg"
            alt="منظومة إمداد وزارة الصحة والسكان"
            className="absolute inset-0 h-full w-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-slate-950/35" />

          <div className="relative z-10 flex flex-col items-start gap-4">
            <span className="inline-flex items-center rounded-full border border-white/30 bg-slate-950/55 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
              جمهورية مصر العربية • وزارة الصحة والسكان
            </span>

            <img
              src="/mohp-logo.jpg"
              alt="شعار وزارة الصحة والسكان"
              className="h-20 w-20 rounded-2xl border-2 border-white/40 bg-white p-1.5 shadow-lg object-contain"
            />
          </div>

          <div className="relative z-10 my-8 space-y-3">
            <h1 className="text-2xl font-bold leading-snug text-white drop-shadow-sm sm:text-3xl">
              وزارة الصحة والسكان
            </h1>
            <p className="text-sm font-medium leading-relaxed text-slate-100 drop-shadow-xs">
              المنظومة الموازية لمتابعة طلبات الإمداد وأذون التسليم المسعرة والمدفوعات
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between text-xs font-semibold text-white">
            <span className="rounded-lg bg-slate-950/50 px-3 py-1.5 backdrop-blur-xs">
              العام المالي {fiscalYearLabel}
            </span>
          </div>
        </div>

        {/* Left Panel: Login Form */}
        <div className="flex flex-col justify-between p-8 sm:p-10">
          <div>
            <div className="mb-6 flex items-center justify-between">
              <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                بوابة الدخول الموحدة
              </span>
              <span className="text-xs font-medium text-slate-600">
                نظام رسمي مؤمّن
              </span>
            </div>

            <h2 className="text-2xl font-bold text-slate-900">
              تسجيل الدخول للمنظومة
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              أدخل البريد الإلكتروني وكلمة المرور المسجلة بسجلات الوزارة
            </p>

            {state.error && (
              <div className="alert-error mt-5" role="alert">
                {state.error}
              </div>
            )}

            <form action={formAction} onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label htmlFor="email" className="form-label mb-1.5 block">
                  البريد الإلكتروني المعتمد
                </label>
                <div className="relative">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@mohp.gov.eg"
                    style={{ paddingRight: "2.5rem" }}
                    className="input-field text-left"
                  />
                  <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="form-label mb-1.5 block">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    dir="ltr"
                    style={{ paddingRight: "2.5rem" }}
                    className="input-field text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900"
                    tabIndex={-1}
                    aria-label={
                      showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded text-teal-700"
                  />
                  <span>تذكرني على هذا الجهاز</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="btn-primary w-full py-2.5 text-sm font-bold"
              >
                {isPending ? "جاري التحقق والدخول..." : "دخول المنظومة"}
              </button>
            </form>
          </div>

          <div className="mt-8 space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-start gap-2.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <p className="leading-relaxed">
                <strong className="text-slate-800">
                  منظومة حكومية رسمية مشفرة:
                </strong>{" "}
                الدخول مقصور على السادة الموظفين المصرح لهم رسمياً، وكافة العمليات مسجلة ومراقبة أمنياً.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
