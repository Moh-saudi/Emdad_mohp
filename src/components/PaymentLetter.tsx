"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Printer, ArrowRight } from "lucide-react";
import { LETTER_CONSTANTS } from "@/lib/letter-constants";
import { formatDate, formatMoney, moneyToArabicWords } from "@/lib/format";
import { logLetterPrintedAction } from "@/app/(app)/payments/actions";

interface LetterPdnRow {
  id: string;
  pdn_number: string;
  pdn_date: string;
  supplier_name: string;
  sor_number: string;
  technical_body_name: string;
  supply_order_date: string | null;
  amount: number;
}

interface PaymentLetterProps {
  paymentId: string;
  status: string;
  letterNo: string | null;
  cairoDateStr: string;
  selectedAmount: number;
  fundingSource: "treasury" | "self_funding";
  stageNumber: number;
  stageName: string;
  fiscalYearLabel: string;
  pdns: LetterPdnRow[];
}

export default function PaymentLetter({
  paymentId,
  status,
  letterNo,
  cairoDateStr,
  selectedAmount,
  fundingSource,
  stageNumber,
  stageName,
  fiscalYearLabel,
  pdns,
}: PaymentLetterProps) {
  const [isPending, startTransition] = useTransition();
  const isPreview = status !== "letter_issued";

  const handlePrint = () => {
    startTransition(async () => {
      await logLetterPrintedAction(paymentId);
      window.print();
    });
  };

  const subjectText = `طلب سداد مستحقات الهيئة المصرية للشراء الموحد — المرحلة ${stageNumber} (${stageName}) للعام المالي ${fiscalYearLabel}`;

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <Link href={`/payments/${paymentId}`} className="btn-secondary">
          <ArrowRight className="h-4 w-4" />
          <span>العودة للمدفوعة</span>
        </Link>

        <button
          type="button"
          onClick={handlePrint}
          disabled={isPending}
          className="btn-primary"
        >
          <Printer className="h-4 w-4" />
          <span>طباعة خطاب وزارة المالية (A4)</span>
        </button>
      </div>

      <div className="print-letter-page mx-auto max-w-[210mm] rounded-xl border border-slate-300 bg-white p-8 shadow-sm">
        {isPreview && (
          <div className="mb-4 rounded border border-amber-400 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-800">
            {LETTER_CONSTANTS.previewWatermark}
          </div>
        )}

        {/* Header */}
        <header className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/mohp-logo.jpg"
              alt="شعار وزارة الصحة والسكان"
              className="h-14 w-14 object-contain"
            />
            <div>
              <div className="text-lg font-bold text-slate-900">
                {LETTER_CONSTANTS.ministryName}
              </div>
              <div className="text-xs font-semibold text-slate-600">
                بيان خطاب الصرف الموجّه لوزارة المالية
              </div>
            </div>
          </div>

          <div className="text-left text-xs font-semibold text-slate-700">
            <div>{LETTER_CONSTANTS.addresseeTitle}</div>
          </div>
        </header>

        {/* Core 5 Fields Requested */}
        <section className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4 sm:grid-cols-2 text-sm">
          <div>
            <span className="text-xs font-bold text-slate-500">رقم الصادر: </span>
            <span className="font-mono font-bold text-slate-900" dir="ltr">
              {letterNo || LETTER_CONSTANTS.letterNoPending}
            </span>
          </div>

          <div>
            <span className="text-xs font-bold text-slate-500">
              تاريخ صدور الخطاب:{" "}
            </span>
            <span className="font-bold text-slate-900">{cairoDateStr}</span>
          </div>

          <div>
            <span className="text-xs font-bold text-slate-500">نوع التمويل: </span>
            <span className="font-bold text-teal-800">
              {LETTER_CONSTANTS.fundingLabels[fundingSource]}
            </span>
          </div>

          <div>
            <span className="text-xs font-bold text-slate-500">
              القيمة الإجمالية المطلوبة:{" "}
            </span>
            <span className="font-bold text-slate-900">
              {formatMoney(selectedAmount)}
            </span>
          </div>

          <div className="sm:col-span-2 border-t border-slate-200 pt-2">
            <span className="text-xs font-bold text-slate-500">الموضوع: </span>
            <span className="font-bold text-slate-900">{subjectText}</span>
          </div>

          <div className="sm:col-span-2 text-xs font-semibold text-slate-700">
            فقط: ({moneyToArabicWords(selectedAmount)})
          </div>
        </section>

        {/* Schedule Table of Selected PDNs */}
        <section className="mt-6">
          <div className="mb-2 text-xs font-bold text-slate-700">
            جدول أذون التسليم المسعّرة المشمولة بالخطاب ({pdns.length}):
          </div>
          <table className="w-full border-collapse border border-slate-400 text-right text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-2 py-2">م</th>
                <th className="border border-slate-400 px-2 py-2">رقم الإذن</th>
                <th className="border border-slate-400 px-2 py-2">تاريخ الإذن</th>
                <th className="border border-slate-400 px-2 py-2">المورد</th>
                <th className="border border-slate-400 px-2 py-2">رقم طلب الإمداد</th>
                <th className="border border-slate-400 px-2 py-2">الجهة الفنية</th>
                <th className="border border-slate-400 px-2 py-2">تاريخ أمر التوريد</th>
                <th className="border border-slate-400 px-2 py-2">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              {pdns.map((row, idx) => (
                <tr key={row.id}>
                  <td className="border border-slate-400 px-2 py-1.5">{idx + 1}</td>
                  <td className="border border-slate-400 px-2 py-1.5 font-semibold">
                    {row.pdn_number}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {formatDate(row.pdn_date)}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {row.supplier_name}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {row.sor_number}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {row.technical_body_name}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {formatDate(row.supply_order_date)}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 font-semibold">
                    {formatMoney(row.amount)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 font-bold">
                <td colSpan={7} className="border border-slate-400 px-2 py-2 text-left">
                  إجمالي مبلغ الخطاب
                </td>
                <td className="border border-slate-400 px-2 py-2">
                  {formatMoney(selectedAmount)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
