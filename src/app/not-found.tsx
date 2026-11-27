import Link from "next/link";
import { Home, FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] p-4">
      <div className="card max-w-md w-full text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 border border-teal-200">
          <FileQuestion className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <div className="text-4xl font-bold text-teal-700">404</div>
          <h1 className="text-xl font-bold text-slate-900">
            الصفحة غير موجودة
          </h1>
          <p className="text-sm text-slate-500">
            تعذر العثور على الصفحة المطلوبة أو تم نقلها. يمكنك العودة إلى لوحة المتابعة الرئيسية.
          </p>
        </div>

        <div className="pt-2">
          <Link href="/" className="btn-primary">
            <Home className="h-4 w-4" />
            <span>العودة للرئيسية</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
