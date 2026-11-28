import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import DeletePdnButton from "./DeletePdnButton";
import ReturnForCorrectionButton from "@/components/ReturnForCorrectionButton";
import BackButton from "@/components/BackButton";
import { returnPdnAction } from "../actions";

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  unpaid: { label: "غير مدفوع", cls: "bg-amber-100 text-amber-800" },
  in_payment: { label: "قيد السداد", cls: "bg-blue-100 text-blue-800" },
  paid: { label: "تم مخاطبة المالية للدفع", cls: "bg-emerald-100 text-emerald-800" },
};

export default async function PdnDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;
  const supabase = await createClient();

  const { data: pdn } = await supabase
    .from("priced_delivery_notes")
    .select("*")
    .eq("id", id)
    .single();

  if (!pdn) notFound();

  const [{ data: sor }, { data: cat }, { data: payment }, { data: profiles }] = await Promise.all([
    supabase
      .from("supply_order_requests")
      .select("id, sor_number")
      .eq("id", pdn.sor_id)
      .single(),
    supabase.from("categories").select("name_ar").eq("id", pdn.category_id).single(),
    pdn.payment_id
      ? supabase
          .from("payments")
          .select("id, payment_number")
          .eq("id", pdn.payment_id)
          .single()
      : Promise.resolve({ data: null }),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));
  const canReturnPdn = user.role === "admin" && pdn.status === "unpaid";
  const boundReturnPdn = returnPdnAction.bind(null, id);

  const badge = STATUS_BADGES[pdn.status] || {
    label: pdn.status,
    cls: "bg-slate-100 text-slate-700",
  };
  const canModify = pdn.status === "unpaid" && can(user.role, "EDIT_PDN");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <BackButton fallbackHref="/pdn" />
          <div>
            <div className="text-xs font-semibold text-slate-500">
              <Link href="/pdn" className="hover:underline">
                أذون التسليم المسعّرة
              </Link>{" "}
              / {pdn.pdn_number}
            </div>
            <div className="mt-1 flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                إذن تسليم رقم {pdn.pdn_number}
              </h1>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${badge.cls}`}
              >
                {badge.label}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canReturnPdn && <ReturnForCorrectionButton onReturn={boundReturnPdn} />}
          {canModify && (
            <>
              <Link href={`/pdn/${id}/edit`} className="btn-secondary">
                <Pencil className="h-4 w-4" />
                <span>تعديل</span>
              </Link>
              <DeletePdnButton pdnId={id} />
            </>
          )}
        </div>
      </div>

      {pdn.is_returned && (
        <div className="alert-warning">
          <div>
            <div className="font-bold">تم إرجاع إذن التسليم للتصحيح</div>
            <div className="mt-1">
              السبب: {pdn.return_reason} — بواسطة:{" "}
              {pdn.returned_by ? profileMap.get(pdn.returned_by) || "مدير النظام" : "مدير النظام"}{" "}
              بتاريخ {formatDateTime(pdn.returned_at)}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <div className="text-xs text-slate-500">قيمة الإذن</div>
          <div className="mt-1 text-xl font-bold text-[#0f4c81]">
            {formatMoney(pdn.amount)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">تاريخ أمر التوريد</div>
          <div className="mt-1 font-semibold">{formatDate(pdn.supply_order_date)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">تاريخ الإذن</div>
          <div className="mt-1 font-semibold">{formatDate(pdn.pdn_date)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">المورد</div>
          <div className="mt-1 font-semibold">{pdn.supplier_name}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">طلب أمر الإمداد</div>
          <div className="mt-1 font-semibold">
            {sor ? (
              <Link href={`/sor/${sor.id}`} className="text-[#0f4c81] hover:underline">
                {sor.sor_number}
              </Link>
            ) : (
              "—"
            )}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">الفئة</div>
          <div className="mt-1 font-semibold">{cat?.name_ar || "—"}</div>
        </div>
        {payment && (
          <div>
            <div className="text-xs text-slate-500">المدفوعة المرتبطة</div>
            <div className="mt-1 font-semibold">
              <Link
                href={`/payments/${payment.id}`}
                className="text-[#0f4c81] hover:underline"
              >
                مدفوعة رقم #{payment.payment_number}
              </Link>
            </div>
          </div>
        )}
        <div>
          <div className="text-xs text-slate-500">مسجَّل بواسطة / تاريخ التسجيل</div>
          <div className="mt-1 text-xs font-semibold text-slate-700">
            {profileMap.get(pdn.created_by) || "—"} — {formatDateTime(pdn.created_at)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">آخر تعديل بواسطة / تاريخ التعديل</div>
          <div className="mt-1 text-xs font-semibold text-slate-700">
            {pdn.updated_by ? profileMap.get(pdn.updated_by) || "—" : "—"} —{" "}
            {formatDateTime(pdn.updated_at)}
          </div>
        </div>
      </div>
    </div>
  );
}
