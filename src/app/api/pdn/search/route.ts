import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";

function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const rawQ = normalizeDigits((sp.get("q") || "").trim());
  const filter = sp.get("filter") || "all"; // unassigned | assigned | all
  const limitParam = Number(sp.get("limit") || 30);
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 50)
    : 30;

  const supabase = await createClient();

  const [{ data: categories }, queryRes] = await Promise.all([
    supabase.from("categories").select("id, parent_id, name_ar"),
    (() => {
      let q = supabase
        .from("priced_delivery_notes")
        .select(
          "id, pdn_number, pdn_date, supplier_name, amount, status, sor_id, category_id, storage_location_id, storage_location_name, supply_order_requests(sor_number)"
        );

      if (filter === "unassigned") {
        q = q.is("storage_location_id", null);
      } else if (filter === "assigned") {
        q = q.not("storage_location_id", "is", null);
      }

      if (rawQ) {
        const safeQ = rawQ.replace(/[(),]/g, " ").trim();
        if (safeQ) {
          q = q.or(
            `pdn_number.ilike.%${safeQ}%,supplier_name.ilike.%${safeQ}%`
          );
        }
      }

      return q.order("created_at", { ascending: false }).limit(limit);
    })(),
  ]);

  if (queryRes.error) {
    return NextResponse.json({ error: queryRes.error.message }, { status: 500 });
  }

  const catById = new Map((categories || []).map((c) => [c.id, c]));
  const resolveCategoryPair = (catId: string) => {
    const cat = catById.get(catId);
    if (!cat) return { main: "—", sub: null as string | null };
    if (cat.parent_id && catById.has(cat.parent_id)) {
      let root = catById.get(cat.parent_id)!;
      while (root.parent_id && catById.has(root.parent_id)) {
        root = catById.get(root.parent_id)!;
      }
      return { main: root.name_ar, sub: cat.name_ar };
    }
    return { main: cat.name_ar, sub: null as string | null };
  };

  const items = (queryRes.data || []).map((r) => {
    const sorRel = (r as any).supply_order_requests;
    const sorInfo = Array.isArray(sorRel) ? sorRel[0] : sorRel;
    const catPair = resolveCategoryPair(r.category_id);
    return {
      id: r.id,
      pdn_number: r.pdn_number,
      pdn_date: r.pdn_date,
      supplier_name: r.supplier_name,
      amount: Number(r.amount),
      status: r.status,
      sor_id: r.sor_id,
      sor_number: sorInfo?.sor_number || "—",
      main_category_name: catPair.main,
      sub_category_name: catPair.sub,
      storage_location_id: r.storage_location_id,
      storage_location_name: r.storage_location_name,
    };
  });

  return NextResponse.json({ items });
}
