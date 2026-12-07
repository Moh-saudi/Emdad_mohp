import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getCurrentUser } from "@/lib/auth-server";

const STATUS_AR: Record<string, string> = {
  draft: "مسودة",
  forwarded: "مرحّلة",
  letter_issued: "صدر الخطاب",
  cancelled: "ملغاة",
};

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const supabase = await createClient();

  const [{ data: stages }, pdnLinks, sors] = await Promise.all([
    supabase.from("payment_stages").select("id, stage_number, name_ar"),
    fetchAllRows((from, to) =>
      supabase
        .from("priced_delivery_notes")
        .select("payment_id, sor_id")
        .not("payment_id", "is", null)
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("supply_order_requests")
        .select("id, payment_type")
        .range(from, to)
    ),
  ]);

  const stageMap = new Map((stages || []).map((s) => [s.id, s]));
  const sorTypeMap = new Map((sors || []).map((s) => [s.id, s.payment_type]));

  const paymentNatureMap = new Map<string, { hasAdvance: boolean; hasAfter: boolean }>();
  for (const link of pdnLinks || []) {
    if (!link.payment_id) continue;
    const pType = sorTypeMap.get(link.sor_id);
    if (!pType) continue;
    const cur = paymentNatureMap.get(link.payment_id) || {
      hasAdvance: false,
      hasAfter: false,
    };
    if (pType === "advance") cur.hasAdvance = true;
    else cur.hasAfter = true;
    paymentNatureMap.set(link.payment_id, cur);
  }

  const stageId = sp.get("stage_id");
  const source = sp.get("funding_source");
  const status = sp.get("status");
  const paymentType = sp.get("payment_type");

  let matchingPaymentIds: string[] | null = null;
  if (paymentType === "advance" || paymentType === "after_supply") {
    matchingPaymentIds = [];
    for (const [pid, flags] of paymentNatureMap.entries()) {
      if (paymentType === "advance" && flags.hasAdvance) matchingPaymentIds.push(pid);
      else if (paymentType === "after_supply" && flags.hasAfter) matchingPaymentIds.push(pid);
    }
  }

  const rows = await fetchAllRows((from, to) => {
    let query = supabase
      .from("payments")
      .select("*")
      .order("payment_number", { ascending: false });

    if (stageId) query = query.eq("payment_stage_id", stageId);
    if (source) query = query.eq("funding_source", source as any);
    if (status) query = query.eq("status", status as any);
    if (matchingPaymentIds !== null) {
      if (matchingPaymentIds.length === 0) {
        query = query.eq("id", "00000000-0000-0000-0000-000000000000");
      } else {
        query = query.in("id", matchingPaymentIds);
      }
    }

    return query.range(from, to);
  });

  const sheetData = (rows || []).map((r) => {
    const st = stageMap.get(r.payment_stage_id);
    const nature = paymentNatureMap.get(r.id);
    const natureLabel =
      nature?.hasAdvance && nature?.hasAfter
        ? "عقود + سداد بعد التوريد"
        : nature?.hasAdvance
        ? "عقود (سداد مقدم)"
        : nature?.hasAfter
        ? "سداد بعد التوريد"
        : "";
    return {
      "رقم المدفوعة": r.payment_number,
      "مرحلة الصرف": st ? `المرحلة ${st.stage_number} — ${st.name_ar}` : "",
      "طبيعة السداد": natureLabel,
      "مصدر التمويل":
        r.funding_source === "treasury" ? "الخزانة" : "التمويل الذاتي",
      "المبلغ المطلوب": Number(r.requested_amount),
      "المبلغ المحدد": Number(r.selected_amount),
      "الحالة": STATUS_AR[r.status] || r.status,
      "رقم الخطاب": r.letter_no || "",
      "تاريخ الإنشاء": r.created_at,
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  ws["!views"] = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, "المدفوعات");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  await supabase.rpc("log_event", {
    p_action: "EXPORT",
    p_details: { entity: "payments", count: sheetData.length },
  });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="emdad-payments.xlsx"',
    },
  });
}
