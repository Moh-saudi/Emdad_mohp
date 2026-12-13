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

  const [{ data: sor }, { data: allCategories }, { data: payment }, { data: profiles }] = await Promise.all([
    supabase
      .from("supply_order_requests")
      .select("id, sor_number")
      .eq("id", pdn.sor_id)
      .single(),
    supabase.from("categories").select("id, parent_id, name_ar"),
    pdn.payment_id
      ? supabase
          .from("payments")
          .select("id, payment_number")
          .eq("id", pdn.payment_id)
          .single()
      : Promise.resolve({ data: null }),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const catById = new Map((allCategories || []).map((c) => [c.id, c]));
  const currentCat = catById.get(pdn.category_id);
  let mainCatName = currentCat?.name_ar || "—";
  let subCatName: string | null = null;
  if (currentCat?.parent_id && catById.has(currentCat.parent_id)) {
    let root = catById.get(currentCat.parent_id)!;
    while (root.parent_id && catById.has(root.parent_id)) {
      root = catById.get(root.parent_id)!;
    }
    mainCatName = root.name_ar;
    subCatName = currentCat.name_ar;
  }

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

      <div className="card space-y-4">
        {/* المجموعة 1: البيانات المالية والتواريخ */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="detail-cell">
            <div className="detail-label">قيمة الإذن</div>
            <div className="mt-1 text-base font-bold text-[#0f4c81]">
              {formatMoney(pdn.amount)}
            </div>
            {pdn.amount_in_words && (
              <div className="mt-1 text-[11px] font-semibold text-slate-600">
                {pdn.amount_in_words}
              </div>
            )}
          </div>
          <div className="detail-cell">
            <div className="detail-label">تاريخ أمر التوريد (الدور)</div>
            <div className="detail-value">{formatDate(pdn.supply_order_date)}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">تاريخ الإذن</div>
            <div className="detail-value">{formatDate(pdn.pdn_date)}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">الفئة الرئيسية</div>
            <div className="detail-value">{mainCatName}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">الفئة الفرعية</div>
            <div className="detail-value">{subCatName || mainCatName}</div>
          </div>
        </div>

        {/* المجموعة 2: الشركة ومكان التخزين والارتباط */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="detail-cell">
            <div className="detail-label">الشركة / المورد</div>
            <div className="detail-value">{pdn.supplier_name}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">مكان التخزين</div>
            <div className="detail-value">
              {pdn.storage_location_name
                ? `${pdn.storage_location_name} (${
                    pdn.storage_location === "main" ? "رئيسي" : "فرعي"
                  })`
                : pdn.storage_location === "main"
                ? "رئيسي"
                : pdn.storage_location === "branch"
                ? "فرعي"
                : "غير محدد"}
            </div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">طلب أمر الإمداد المرتبط</div>
            <div className="detail-value">
              {sor ? (
                <Link href={`/sor/${sor.id}`} className="text-[#0f4c81] hover:underline">
                  {sor.sor_number}
                </Link>
              ) : (
                "—"
              )}
            </div>
          </div>
          <div className="detail-cell">
            <div className="detail-label">المدفوعة المرتبطة</div>
            <div className="detail-value">
              {payment ? (
                <Link
                  href={`/payments/${payment.id}`}
                  className="text-[#0f4c81] hover:underline"
                >
                  مدفوعة رقم #{payment.payment_number}
                </Link>
              ) : (
                <span className="text-slate-400">غير مدرج في مدفوعة بعد</span>
              )}
            </div>
          </div>
        </div>

        {/* شريط التتبع الرقابي */}
        <div className="detail-audit-strip">
          <div>
            <span className="text-slate-500">مسجَّل بواسطة: </span>
            <span className="font-semibold text-slate-800">
              {profileMap.get(pdn.created_by) || "—"}
            </span>
            <span className="mx-1.5 text-slate-300">|</span>
            <span>{formatDateTime(pdn.created_at)}</span>
          </div>
          <div>
            <span className="text-slate-500">آخر تعديل: </span>
            {pdn.updated_by ? (
              <>
                <span className="font-semibold text-amber-800">
                  {profileMap.get(pdn.updated_by) || "—"}
                </span>
                <span className="mx-1.5 text-slate-300">|</span>
                <span>{formatDateTime(pdn.updated_at)}</span>
                {pdn.edit_reason && (
                  <span className="mr-2 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                    السبب: {pdn.edit_reason}
                  </span>
                )}
              </>
            ) : (
              <span className="text-slate-400">لم يُعدّل بعد</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
