import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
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
      supabase.from("categories").select("id, parent_id, name_ar"),
      supabase.from("profiles").select("id, full_name"),
    ]);

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const catById = new Map((categories || []).map((c) => [c.id, c]));
  const resolveCategoryPair = (catId: string) => {
    const cat = catById.get(catId);
    if (!cat) return { main: "", sub: "" };
    if (cat.parent_id && catById.has(cat.parent_id)) {
      let root = catById.get(cat.parent_id)!;
      while (root.parent_id && catById.has(root.parent_id)) {
        root = catById.get(root.parent_id)!;
      }
      return { main: root.name_ar, sub: cat.name_ar };
    }
    return { main: cat.name_ar, sub: "" };
  };
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));

  const search = sp.get("search");
  const tbId = sp.get("technical_body_id");
  const catId = sp.get("category_id");
  const fromDate = sp.get("from_date");
  const toDate = sp.get("to_date");
  const status = sp.get("status");
  const paymentType = sp.get("payment_type");

  const rows = await fetchAllRows((from, to) => {
    let query = supabase
      .from("sor_summary")
      .select("*")
      .order("request_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (search) {
      const q = search.trim();
      query = query.or(`sor_number.ilike.%${q}%,contract_description.ilike.%${q}%`);
    }
    if (tbId) query = query.eq("technical_body_id", tbId);
    if (catId) query = query.eq("category_id", catId);
    if (fromDate) query = query.gte("request_date", fromDate);
    if (toDate) query = query.lte("request_date", toDate);
    if (status === "complete") query = query.gte("coverage_pct", 100);
    else if (status === "open") query = query.lt("coverage_pct", 100);
    if (paymentType === "advance" || paymentType === "after_supply") {
      query = query.eq("payment_type", paymentType);
    }

    return query.range(from, to);
  });

  const sheetData = (rows || []).map((r) => {
    const catPair = resolveCategoryPair(r.category_id);
    return {
    "رقم الطلب": r.sor_number,
    "الجهة الفنية": bodyMap.get(r.technical_body_id) || "",
    "الفئة الرئيسية": catPair.main,
    "الفئة الفرعية": catPair.sub,
    "طبيعة السداد": r.payment_type === "advance" ? "سداد مقدم (عقد)" : "سداد بعد التوريد",
    "رقم / وصف العقد": r.contract_description || "",
    "جهة التصديق": r.approval_authority || "",
    "تاريخ الطلب": r.request_date || "",
    "الإجمالي": Number(r.total_amount),
    "رسوم هيئة الشراء 7%": Number((Number(r.total_amount) * 0.07).toFixed(2)),
    "الإجمالي شامل 7%": Number((Number(r.total_amount) * 1.07).toFixed(2)),
    "المسدَّد": Number(r.covered_amount),
    "المتبقي الأساسي": Number(r.remaining_amount),
    "المتبقي شامل 7%": Number(
      (Number(r.total_amount) * 1.07 - Number(r.covered_amount)).toFixed(2)
    ),
    "حالة التجاوز":
      Number(r.covered_amount) > Number((Number(r.total_amount) * 1.07).toFixed(2))
        ? "تجاوز الطلب + 7%"
        : Number(r.covered_amount) > Number(r.total_amount)
        ? "ضمن هامش 7%"
        : "طبيعي",
    "نسبة السداد %": Number(r.coverage_pct),
    "المسجِّل": profileMap.get(r.registered_by) || "",
    };
  });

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
