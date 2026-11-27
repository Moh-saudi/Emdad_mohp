import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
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

  const { data: stages } = await supabase
    .from("payment_stages")
    .select("id, stage_number, name_ar");

  const stageMap = new Map((stages || []).map((s) => [s.id, s]));

  let query = supabase
    .from("payments")
    .select("*")
    .order("payment_number", { ascending: false });

  const stageId = sp.get("stage_id");
  const source = sp.get("funding_source");
  const status = sp.get("status");

  if (stageId) query = query.eq("payment_stage_id", stageId);
  if (source) query = query.eq("funding_source", source as any);
  if (status) query = query.eq("status", status as any);

  const { data: rows } = await query;

  const sheetData = (rows || []).map((r) => {
    const st = stageMap.get(r.payment_stage_id);
    return {
      "رقم المدفوعة": r.payment_number,
      "مرحلة الصرف": st ? `المرحلة ${st.stage_number} — ${st.name_ar}` : "",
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
