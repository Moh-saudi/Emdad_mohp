import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const supabase = await createClient();

  const [{ data: technicalBodies }, { data: categories }, { data: profiles }] =
    await Promise.all([
      supabase.from("technical_bodies").select("id, name_ar"),
      supabase.from("categories").select("id, name_ar"),
      supabase.from("profiles").select("id, full_name"),
    ]);

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const catMap = new Map((categories || []).map((c) => [c.id, c.name_ar]));
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));

  let query = supabase
    .from("sor_summary")
    .select("*")
    .order("request_date", { ascending: false });

  const search = sp.get("search");
  const tbId = sp.get("technical_body_id");
  const catId = sp.get("category_id");
  const fromDate = sp.get("from_date");
  const toDate = sp.get("to_date");
  const status = sp.get("status");

  if (search) query = query.ilike("sor_number", `%${search.trim()}%`);
  if (tbId) query = query.eq("technical_body_id", tbId);
  if (catId) query = query.eq("category_id", catId);
  if (fromDate) query = query.gte("request_date", fromDate);
  if (toDate) query = query.lte("request_date", toDate);
  if (status === "complete") query = query.gte("coverage_pct", 100);
  else if (status === "open") query = query.lt("coverage_pct", 100);

  const { data: rows } = await query;

  const sheetData = (rows || []).map((r) => ({
    "رقم الطلب": r.sor_number,
    "الجهة الفنية": bodyMap.get(r.technical_body_id) || "",
    "الفئة": catMap.get(r.category_id) || "",
    "تاريخ الطلب": r.request_date,
    "الإجمالي": Number(r.total_amount),
    "المسدَّد": Number(r.covered_amount),
    "المتبقي": Number(r.remaining_amount),
    "نسبة السداد %": Number(r.coverage_pct),
    "المسجِّل": profileMap.get(r.registered_by) || "",
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  ws["!views"] = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, "طلبات الإمداد");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  await supabase.rpc("log_event", {
    p_action: "EXPORT",
    p_details: { entity: "sor", count: sheetData.length },
  });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="emdad-sor.xlsx"',
    },
  });
}
