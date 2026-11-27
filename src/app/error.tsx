"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] p-4">
      <div className="card max-w-md w-full text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 border border-rose-200">
          <AlertTriangle className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-bold text-slate-900">
            حدث خطأ غير متوقع
          </h1>
          <p className="text-sm text-slate-500">
            نعتذر عن هذا العطل المؤقت. يمكنك إعادة المحاولة أو العودة إلى لوحة المتابعة.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button type="button" onClick={() => reset()} className="btn-primary">
            <RotateCcw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
          <Link href="/" className="btn-secondary">
            <Home className="h-4 w-4" />
            <span>الرئيسية</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
