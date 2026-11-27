"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Send, FileCheck, XCircle, Printer } from "lucide-react";
import {
  cancelPaymentAction,
  forwardPaymentAction,
  issueLetterAction,
} from "../actions";
import type { UserRole } from "@/lib/roles";
import type { PaymentStatus } from "@/types/database";

interface PaymentActionsProps {
  paymentId: string;
  status: PaymentStatus;
  role: UserRole;
}

export default function PaymentActions({
  paymentId,
  status,
  role,
}: PaymentActionsProps) {
  const [error, setError] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleForward = () => {
    if (!confirm("هل تريد ترحيل هذه المدفوعة إلى الشئون المالية؟")) return;
    setError(null);
    startTransition(async () => {
      const res = await forwardPaymentAction(paymentId);
      if (res.error) setError(res.error);
    });
  };

  const handleIssueLetter = () => {
    if (
      !confirm(
        "هل تريد إصدار الخطاب الرسمي لهذه المدفوعة؟ سيتم إقفال الأذون المرتبطة كمدفوعة نهائياً."
      )
    )
      return;
    setError(null);
    startTransition(async () => {
      const res = await issueLetterAction(paymentId);
      if (res.error) setError(res.error);
    });
  };

  const handleCancelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cancelReason.trim().length < 3) {
      setError("سبب الإلغاء مطلوب (3 أحرف على الأقل)");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await cancelPaymentAction(paymentId, cancelReason);
      if (res.error) {
        setError(res.error);
      } else {
        setShowCancelModal(false);
        setCancelReason("");
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {status === "draft" && role === "contracts" && (
          <>
            <button
              type="button"
              onClick={handleForward}
              disabled={isPending}
              className="btn-primary"
            >
              <Send className="h-4 w-4" />
              <span>ترحيل للشئون المالية</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              disabled={isPending}
              className="btn-danger"
            >
              <XCircle className="h-4 w-4" />
              <span>إلغاء المدفوعة</span>
            </button>
          </>
        )}

        {status === "forwarded" && (
          <>
            {role === "finance_letters" && (
              <button
                type="button"
                onClick={handleIssueLetter}
                disabled={isPending}
                className="btn-primary"
              >
                <FileCheck className="h-4 w-4" />
                <span>إصدار الخطاب الرسمي</span>
              </button>
            )}
            {(role === "finance_letters" || role === "contracts" || role === "admin") && (
              <Link href={`/payments/${paymentId}/letter`} className="btn-secondary">
                <Printer className="h-4 w-4" />
                <span>معاينة الخطاب</span>
              </Link>
            )}
            {(role === "finance_letters" || role === "admin") && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                disabled={isPending}
                className="btn-danger"
              >
                <XCircle className="h-4 w-4" />
                <span>إلغاء المدفوعة</span>
              </button>
            )}
          </>
        )}

        {status === "letter_issued" && (
          <Link href={`/payments/${paymentId}/letter`} className="btn-primary">
            <Printer className="h-4 w-4" />
            <span>طباعة الخطاب الرسمي</span>
          </Link>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCancelSubmit}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">تأكيد إلغاء المدفوعة</h3>
            <p className="text-sm text-slate-600">
              سيتم فك ارتباط جميع أذون التسليم وإعادتها إلى حالة &quot;غير مدفوع&quot;.
            </p>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                سبب الإلغاء *
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
                minLength={3}
                rows={3}
                className="input-field"
                placeholder="اكتب سبب الإلغاء..."
              />
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" disabled={isPending} className="btn-danger">
                {isPending ? "جاري الإلغاء..." : "تأكيد الإلغاء"}
              </button>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="btn-secondary"
              >
                تراجع
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
