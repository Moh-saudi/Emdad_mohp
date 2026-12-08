import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getExpandedUserScope } from "@/lib/scoping";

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
  const includeZero = sp.get("include_zero") === "1";
  const limitParam = Number(sp.get("limit") || 25);
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 50)
    : 25;

  const supabase = await createClient();

  const [{ data: technicalBodies }, { data: categories }] = await Promise.all([
    supabase.from("technical_bodies").select("id, parent_id, name_ar"),
    supabase.from("categories").select("id, parent_id"),
  ]);

  const scope = getExpandedUserScope(
    user.assignedTechnicalBodyIds,
    user.assignedCategoryIds,
    technicalBodies || [],
    categories || []
  );

  if (
    (scope.hasBodyScope && scope.allowedBodyIds.size === 0) ||
    (scope.hasCategoryScope && scope.allowedCategoryIds.size === 0)
  ) {
    return NextResponse.json({ items: [] });
  }

  let query = supabase
    .from("sor_summary")
    .select(
      "id, sor_number, technical_body_id, total_amount, remaining_amount, category_id, funding_source, request_date, payment_type, contract_description"
    );

  if (!includeZero && !rawQ) {
    query = query.gt("remaining_amount", 0);
  }
  if (scope.hasBodyScope) {
    query = query.in("technical_body_id", Array.from(scope.allowedBodyIds));
  }
  if (scope.hasCategoryScope) {
    query = query.in("category_id", Array.from(scope.allowedCategoryIds));
  }
  if (rawQ) {
    const safeQ = rawQ.replace(/[(),]/g, " ").trim();
    if (safeQ) {
      query = query.or(
        `sor_number.ilike.%${safeQ}%,contract_description.ilike.%${safeQ}%`
      );
    }
  }

  const { data: rows, error } = await query
    .order("remaining_amount", { ascending: false })
    .order("sor_number", { ascending: true })
    .limit(limit);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const bodyMap = new Map(
    (technicalBodies || []).map((b) => [b.id, b.name_ar])
  );

  const items = (rows || []).map((s) => ({
    ...s,
    technical_body_name: bodyMap.get(s.technical_body_id) || "—",
  }));

  return NextResponse.json({ items });
}
