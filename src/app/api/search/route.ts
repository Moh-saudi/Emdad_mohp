import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDate, formatMoney } from "@/lib/format";

export interface InstantSearchItem {
  type: "sor" | "pdn" | "payment";
  typeLabel: string;
  id: string;
  numberLabel: string;
  statusLabel: string;
  statusCls: string;
  dateLabel: string;
  primaryInfo: string;
  secondaryInfo: string;
  href: string;
  editHref?: string;
}

const PDN_STATUS_MAP: Record<string, { label: string; cls: string }> = {
  unpaid: { label: "غير مدفوع", cls: "bg-amber-100 text-amber-800" },
  in_payment: { label: "قيد السداد", cls: "bg-blue-100 text-blue-800" },
  paid: {
    label: "تم مخاطبة المالية للدفع",
    cls: "bg-emerald-100 text-emerald-800",
  },
};

const PAYMENT_STATUS_MAP: Record<string, { label: string; cls: string }> = {
  draft: { label: "مسودة", cls: "bg-slate-100 text-slate-800" },
  forwarded: { label: "مرحّلة للشئون المالية", cls: "bg-blue-100 text-blue-800" },
  letter_issued: { label: "صدر الخطاب", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "ملغاة", cls: "bg-red-100 text-red-800" },
};

function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ results: [] }, { status: 401 });
  }

  const q = normalizeDigits((request.nextUrl.searchParams.get("q") || "").trim());
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const safeQ = q.replace(/[%_,()]/g, "");
  const supabase = await createClient();

  const canEditSor = can(user.role, "EDIT_SOR", user.customPermissions);
  const canEditPdn = can(user.role, "EDIT_PDN", user.customPermissions);

  const numericQ = q.replace(/^#/, "").trim();
  const isNumeric = /^\d+$/.test(numericQ);

  const [sorRes, pdnRes, payRes] = await Promise.all([
    supabase
      .from("supply_order_requests")
      .select(
        "id, sor_number, total_amount, request_date, approved_by_name, payment_type, contract_description, technical_bodies(name_ar), categories(name_ar)"
      )
      .or(
        `sor_number.ilike.%${safeQ}%,contract_description.ilike.%${safeQ}%,approved_by_name.ilike.%${safeQ}%`
      )
      .order("request_date", { ascending: false, nullsFirst: false })
      .limit(8),
    supabase
      .from("priced_delivery_notes")
      .select(
        "id, pdn_number, pdn_date, supplier_name, amount, status, supply_order_requests(sor_number)"
      )
      .or(`pdn_number.ilike.%${safeQ}%,supplier_name.ilike.%${safeQ}%`)
      .order("pdn_date", { ascending: false })
      .limit(5),
    isNumeric
      ? supabase
          .from("payments")
          .select("id, payment_number, funding_source, selected_amount, status, created_at")
          .eq("payment_number", Number(numericQ))
          .limit(3)
      : supabase
          .from("payments")
          .select("id, payment_number, funding_source, selected_amount, status, created_at, letter_no")
          .ilike("letter_no", `%${safeQ}%`)
          .limit(3),
  ]);

  const results: InstantSearchItem[] = [];

  for (const s of sorRes.data || []) {
    const isContract = s.payment_type === "advance";
    results.push({
      type: "sor",
      typeLabel: isContract ? "عقد • سداد مقدم" : "طلب إمداد",
      id: s.id,
      numberLabel: s.sor_number,
      statusLabel: (s as any).categories?.name_ar || "طلب إمداد",
      statusCls: isContract
        ? "bg-violet-100 text-violet-900"
        : "bg-purple-100 text-purple-800",
      dateLabel: formatDate(s.request_date),
      primaryInfo: `الجهة الفنية: ${(s as any).technical_bodies?.name_ar || "—"}`,
      secondaryInfo: `القيمة: ${formatMoney(s.total_amount)}${
        s.contract_description ? ` — ${s.contract_description}` : ""
      }`,
      href: `/sor/${s.id}`,
      editHref: canEditSor ? `/sor/${s.id}/edit` : undefined,
    });
  }

  for (const p of pdnRes.data || []) {
    const st = PDN_STATUS_MAP[p.status] || {
      label: p.status,
      cls: "bg-slate-100 text-slate-700",
    };
    results.push({
      type: "pdn",
      typeLabel: "إذن تسليم",
      id: p.id,
      numberLabel: p.pdn_number,
      statusLabel: st.label,
      statusCls: st.cls,
      dateLabel: formatDate(p.pdn_date),
      primaryInfo: `الشركة / المورد: ${p.supplier_name}`,
      secondaryInfo: `القيمة: ${formatMoney(p.amount)} — طلب: ${(p as any).supply_order_requests?.sor_number || "—"}`,
      href: `/pdn/${p.id}`,
      editHref: canEditPdn && p.status === "unpaid" ? `/pdn/${p.id}/edit` : undefined,
    });
  }

  for (const pay of payRes.data || []) {
    const st = PAYMENT_STATUS_MAP[pay.status] || {
      label: pay.status,
      cls: "bg-slate-100 text-slate-700",
    };
    results.push({
      type: "payment",
      typeLabel: "مدفوعة",
      id: pay.id,
      numberLabel: `#${pay.payment_number}`,
      statusLabel: st.label,
      statusCls: st.cls,
      dateLabel: formatDate(pay.created_at),
      primaryInfo: `مصدر التمويل: ${pay.funding_source === "treasury" ? "الخزانة" : "التمويل الذاتي"}`,
      secondaryInfo: `المبلغ المحدد: ${formatMoney(pay.selected_amount)}`,
      href: `/payments/${pay.id}`,
    });
  }

  return NextResponse.json({ results });
}
