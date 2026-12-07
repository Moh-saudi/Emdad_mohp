import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getCurrentUser } from "@/lib/auth-server";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const company = sp.get("company")?.trim() || "";
  const fromDate = sp.get("from_date")?.trim() || "";
  const toDate = sp.get("to_date")?.trim() || "";
  const paymentType = sp.get("payment_type")?.trim() || "";

  const supabase = await createClient();
  const [pdns, sors] = await Promise.all([
    fetchAllRows((from, to) => {
      let query = supabase
        .from("priced_delivery_notes")
        .select("sor_id, supplier_name, amount, supply_order_date, status")
        .order("supply_order_date", { ascending: true });

      if (company) query = query.ilike("supplier_name", `%${company}%`);
      if (fromDate) query = query.gte("supply_order_date", fromDate);
      if (toDate) query = query.lte("supply_order_date", toDate);

      return query.range(from, to);
    }),
    fetchAllRows((from, to) =>
      supabase.from("supply_order_requests").select("id, payment_type").range(from, to)
    ),
  ]);

  const sorTypeMap = new Map((sors || []).map((s) => [s.id, s.payment_type]));

  const map = new Map<
    string,
    {
      name: string;
      count: number;
      totalAmount: number;
      advanceAmount: number;
      afterSupplyAmount: number;
      unpaidAmount: number;
      inPaymentAmount: number;
      paidAmount: number;
      firstSupplyDate: string | null;
      lastSupplyDate: string | null;
    }
  >();

  for (const r of pdns || []) {
    const pType = sorTypeMap.get(r.sor_id) || "after_supply";
    if (
      (paymentType === "advance" || paymentType === "after_supply") &&
      pType !== paymentType
    ) {
      continue;
    }

    const name = r.supplier_name || "غير محدد";
    const cur = map.get(name) || {
      name,
      count: 0,
      totalAmount: 0,
      advanceAmount: 0,
      afterSupplyAmount: 0,
      unpaidAmount: 0,
      inPaymentAmount: 0,
      paidAmount: 0,
      firstSupplyDate: r.supply_order_date,
      lastSupplyDate: r.supply_order_date,
    };
    const amt = Number(r.amount || 0);
    cur.count += 1;
    cur.totalAmount += amt;
    if (pType === "advance") cur.advanceAmount += amt;
    else cur.afterSupplyAmount += amt;
    if (r.status === "unpaid") cur.unpaidAmount += amt;
    else if (r.status === "in_payment") cur.inPaymentAmount += amt;
    else if (r.status === "paid") cur.paidAmount += amt;
    if (r.supply_order_date) {
      if (!cur.firstSupplyDate || r.supply_order_date < cur.firstSupplyDate) {
        cur.firstSupplyDate = r.supply_order_date;
      }
      if (!cur.lastSupplyDate || r.supply_order_date > cur.lastSupplyDate) {
        cur.lastSupplyDate = r.supply_order_date;
      }
    }
    map.set(name, cur);
  }

  const rows = Array.from(map.values())
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .map((r, i) => ({
      "#": i + 1,
      "اسم الشركة": r.name,
      "عدد الأذون": r.count,
      "أول تاريخ توريد": r.firstSupplyDate,
      "آخر تاريخ توريد": r.lastSupplyDate,
      "إجمالي الأذون": r.totalAmount,
      "عقود (سداد مقدم)": r.advanceAmount,
      "سداد بعد التوريد": r.afterSupplyAmount,
      "غير مدفوع": r.unpaidAmount,
      "قيد السداد": r.inPaymentAmount,
      "تم مخاطبة المالية": r.paidAmount,
    }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "تقرير الشركات");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buf, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="companies-report.xlsx"',
    },
  });
}
