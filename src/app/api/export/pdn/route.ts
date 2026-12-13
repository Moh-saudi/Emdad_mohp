import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getCurrentUser } from "@/lib/auth-server";

const STATUS_AR: Record<string, string> = {
  unpaid: "غير مدفوع",
  in_payment: "قيد السداد",
  paid: "تم مخاطبة المالية للدفع",
};

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const supabase = await createClient();

  const [{ data: bodies }, { data: cats }, sors, payments] =
    await Promise.all([
      supabase.from("technical_bodies").select("id, name_ar"),
      supabase.from("categories").select("id, parent_id, name_ar"),
      fetchAllRows((from, to) =>
        supabase
          .from("supply_order_requests")
          .select("id, sor_number, technical_body_id, payment_type, contract_description")
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabase.from("payments").select("id, payment_number").range(from, to)
      ),
    ]);

  const bodyMap = new Map((bodies || []).map((b) => [b.id, b.name_ar]));
  const catById = new Map((cats || []).map((c) => [c.id, c]));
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
  const sorMap = new Map((sors || []).map((s) => [s.id, s]));
  const payMap = new Map((payments || []).map((p) => [p.id, p.payment_number]));

  const status = sp.get("status");
  const paymentType = sp.get("payment_type");
  const tbId = sp.get("technical_body_id");
  const supplier = sp.get("supplier");
  const sorNumber = sp.get("sor_number");
  const fromDate = sp.get("from_date");
  const toDate = sp.get("to_date");

  let matchingSorIds: string[] | null = null;
  if (tbId || sorNumber || paymentType) {
    matchingSorIds = (sors || [])
      .filter((s) => {
        if (tbId && s.technical_body_id !== tbId) return false;
        if (
          sorNumber &&
          !s.sor_number.toLowerCase().includes(sorNumber.trim().toLowerCase())
        )
          return false;
        if (
          (paymentType === "advance" || paymentType === "after_supply") &&
          s.payment_type !== paymentType
        )
          return false;
        return true;
      })
      .map((s) => s.id);
  }

  const rows = await fetchAllRows((from, to) => {
    let query = supabase
      .from("priced_delivery_notes")
      .select("*")
      .order("supply_order_date", { ascending: true });

    if (status) query = query.eq("status", status as any);
    if (supplier) query = query.ilike("supplier_name", `%${supplier.trim()}%`);
    if (fromDate) query = query.gte("supply_order_date", fromDate);
    if (toDate) query = query.lte("supply_order_date", toDate);
    if (matchingSorIds !== null) {
      if (matchingSorIds.length === 0) {
        query = query.eq("id", "00000000-0000-0000-0000-000000000000");
      } else {
        query = query.in("sor_id", matchingSorIds);
      }
    }

    return query.range(from, to);
  });

  const sheetData = (rows || []).map((r) => {
    const sor = sorMap.get(r.sor_id);
    const catPair = resolveCategoryPair(r.category_id);
    return {
      "رقم الإذن": r.pdn_number,
      "تاريخ الإذن": r.pdn_date,
      "المورد": r.supplier_name,
      "رقم طلب الإمداد": sor?.sor_number || "",
      "طبيعة السداد": sor
        ? sor.payment_type === "advance"
          ? "سداد مقدم (عقد)"
          : "سداد بعد التوريد"
        : "",
      "رقم / وصف العقد": sor?.contract_description || "",
      "الجهة الفنية": sor ? bodyMap.get(sor.technical_body_id) || "" : "",
      "الفئة الرئيسية": catPair.main,
      "الفئة الفرعية": catPair.sub,
      "المخزن": r.storage_location_name || "",
      "تاريخ أمر التوريد": r.supply_order_date,
      "القيمة": Number(r.amount),
      "حالة التجاوز عن الطلب": (r as any).exceeds_sor_with_upa
        ? "تجاوز قيمة الطلب + 7% هيئة الشراء"
        : (r as any).exceeds_sor_base
        ? "ضمن هامش 7% رسوم هيئة الشراء"
        : "ضمن القيمة الأساسية",
      "قيمة التجاوز فوق 7%": Number((r as any).overage_amount || 0),
      "الحالة": STATUS_AR[r.status] || r.status,
      "رقم المدفوعة": r.payment_id ? payMap.get(r.payment_id) || "" : "",
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  ws["!views"] = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, "أذون التسليم");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  await supabase.rpc("log_event", {
    p_action: "EXPORT",
    p_details: { entity: "pdn", count: sheetData.length },
  });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="emdad-pdn.xlsx"',
    },
  });
}
