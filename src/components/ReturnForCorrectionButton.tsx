"use client";

import { useState, useTransition } from "react";
import { RotateCcw, X } from "lucide-react";

interface ReturnForCorrectionButtonProps {
  onReturn: (reason: string) => Promise<{ error: string | null }>;
  label?: string;
}

export default function ReturnForCorrectionButton({
  onReturn,
  label = "إرجاع للموظف للتصحيح",
}: ReturnForCorrectionButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError("يرجى كتابة سبب الإرجاع (3 أحرف على الأقل)");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await onReturn(reason.trim());
      if (res.error) {
        setError(res.error);
      } else {
        setOpen(false);
        setReason("");
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-secondary text-amber-800 border-amber-300 hover:bg-amber-50"
      >
        <RotateCcw className="h-4 w-4" />
        <span>{label}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                إرجاع السجل للموظف للتصحيح
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              سيظهر سبب الإرجاع للموظف المختص ليقوم بتصحيح البيانات، وسيتم توثيق العملية وتاريخها واسم القائم بها في سجل المراجعة.
            </p>

            {error && <div className="alert-error">{error}</div>}

            <div>
              <label className="form-label form-label-required mb-1">
                سبب الإرجاع / الملاحظات المطلوب تصحيحها
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={3}
                rows={3}
                className="input-field"
                placeholder="اكتب الخطأ المطلوب تصحيحه..."
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-secondary"
              >
                إلغاء
              </button>
              <button type="submit" disabled={isPending} className="btn-primary">
                {isPending ? "جاري الإرجاع..." : "تأكيد الإرجاع"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
