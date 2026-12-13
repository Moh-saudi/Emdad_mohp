import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getCurrentUser } from "@/lib/auth-server";

const STATUS_AR: Record<string, string> = {
  unpaid: "غير مدفوع",
  in_payment: "قيد السداد",
  paid: "تم مخاطبة المالية",
};

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const mainCatId = sp.get("main_category_id") || "";
  const subCatId = sp.get("sub_category_id") || "";
  const storageId = sp.get("storage_location_id") || "";
  const paymentType = sp.get("payment_type") || "";
  const status = sp.get("status") || "";
  const fromDate = sp.get("from_date") || "";
  const toDate = sp.get("to_date") || "";

  const supabase = await createClient();

  const [{ data: categories }, sors, pdns] = await Promise.all([
    supabase.from("categories").select("id, parent_id, name_ar"),
    fetchAllRows((from, to) =>
      supabase
        .from("supply_order_requests")
        .select("id, sor_number, payment_type, contract_description")
        .range(from, to)
    ),
    fetchAllRows((from, to) => {
      let q = supabase
        .from("priced_delivery_notes")
        .select(
          "id, pdn_number, pdn_date, supplier_name, sor_id, category_id, amount, status, storage_location_id, storage_location_name"
        )
        .order("pdn_date", { ascending: false });

      if (status) q = q.eq("status", status as any);
      if (fromDate) q = q.gte("pdn_date", fromDate);
      if (toDate) q = q.lte("pdn_date", toDate);
      if (storageId === "__none__") q = q.is("storage_location_id", null);
      else if (storageId) q = q.eq("storage_location_id", storageId);

      return q.range(from, to);
    }),
  ]);

  const catById = new Map((categories || []).map((c) => [c.id, c]));
  const resolveCategoryPair = (catId: string) => {
    const cat = catById.get(catId);
    if (!cat) return { mainId: "", main: "", subId: "", sub: "" };
    if (cat.parent_id && catById.has(cat.parent_id)) {
      let root = catById.get(cat.parent_id)!;
      while (root.parent_id && catById.has(root.parent_id)) {
        root = catById.get(root.parent_id)!;
      }
      return { mainId: root.id, main: root.name_ar, subId: cat.id, sub: cat.name_ar };
    }
    return { mainId: cat.id, main: cat.name_ar, subId: "", sub: "" };
  };

  const sorMap = new Map((sors || []).map((s) => [s.id, s]));

  const filtered = (pdns || []).filter((p) => {
    const pair = resolveCategoryPair(p.category_id);
    if (mainCatId && pair.mainId !== mainCatId) return false;
    if (subCatId && pair.subId !== subCatId) return false;
    const sor = sorMap.get(p.sor_id);
    if (
      (paymentType === "advance" || paymentType === "after_supply") &&
      (sor?.payment_type || "after_supply") !== paymentType
    ) {
      return false;
    }
    return true;
  });

  const whMap = new Map<
    string,
    { name: string; pdnCount: number; sorIds: Set<string>; totalAmount: number }
  >();
  for (const r of filtered) {
    const key = r.storage_location_id || "__none__";
    const name = r.storage_location_name || "بدون مخزن محدد";
    const cur = whMap.get(key) || {
      name,
      pdnCount: 0,
      sorIds: new Set<string>(),
      totalAmount: 0,
    };
    cur.pdnCount += 1;
    cur.sorIds.add(r.sor_id);
    cur.totalAmount += Number(r.amount || 0);
    whMap.set(key, cur);
  }

  const whSheetData = Array.from(whMap.values())
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .map((w, i) => ({
      "#": i + 1,
      "اسم المخزن": w.name,
      "عدد الأذون": w.pdnCount,
      "عدد طلبات الإمداد": w.sorIds.size,
      "إجمالي القيمة المالية": Number(w.totalAmount.toFixed(2)),
    }));

  const detailSheetData = filtered.map((r) => {
    const sor = sorMap.get(r.sor_id);
    const pair = resolveCategoryPair(r.category_id);
    return {
      "رقم الإذن": r.pdn_number,
      "تاريخ الإذن": r.pdn_date,
      "رقم طلب الإمداد": sor?.sor_number || "",
      "طبيعة السداد":
        sor?.payment_type === "advance" ? "عقد (سداد مقدم)" : "سداد بعد التوريد",
      "الفئة الرئيسية": pair.main,
      "الفئة الفرعية": pair.sub,
      "المخزن": r.storage_location_name || "بدون مخزن محدد",
      "الشركة": r.supplier_name,
      "القيمة": Number(r.amount),
      "الحالة": STATUS_AR[r.status] || r.status,
    };
  });

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.json_to_sheet(whSheetData);
  ws1["!views"] = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws1, "ملخص المخازن");

  const ws2 = XLSX.utils.json_to_sheet(detailSheetData);
  ws2["!views"] = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws2, "تفاصيل الأذون");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="emdad-warehouses-report.xlsx"',
    },
  });
}
