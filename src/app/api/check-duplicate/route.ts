import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth-server";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const type = sp.get("type");
  const value = (sp.get("value") || "").trim();
  const excludeId = (sp.get("exclude_id") || "").trim();

  if (!value || (type !== "sor" && type !== "pdn")) {
    return NextResponse.json({ exists: false });
  }

  const escaped = value.replace(/[%_\\]/g, "\\$&");
  const supabase = await createClient();
  const adminClient = createAdminClient();

  if (type === "sor") {
    let query = supabase
      .from("supply_order_requests")
      .select("id, registered_by, created_at")
      .ilike("sor_number", escaped)
      .limit(1);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data } = await query;
    const match = data && data[0];
    if (!match) {
      return NextResponse.json({ exists: false });
    }

    let createdByName: string | null = null;
    if (match.registered_by) {
      const { data: prof } = await adminClient
        .from("profiles")
        .select("full_name")
        .eq("id", match.registered_by)
        .maybeSingle();
      createdByName = prof?.full_name || null;
    }

    return NextResponse.json({
      exists: true,
      createdByName,
      createdAt: match.created_at,
    });
  }

  let query = supabase
    .from("priced_delivery_notes")
    .select("id, created_by, pdn_date, created_at, supplier_name")
    .ilike("pdn_number", escaped)
    .limit(1);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data } = await query;
  const match = data && data[0];
  if (!match) {
    return NextResponse.json({ exists: false });
  }

  let createdByName: string | null = null;
  if (match.created_by) {
    const { data: prof } = await adminClient
      .from("profiles")
      .select("full_name")
      .eq("id", match.created_by)
      .maybeSingle();
    createdByName = prof?.full_name || null;
  }

  return NextResponse.json({
    exists: true,
    createdByName,
    pdnDate: match.pdn_date,
    supplierName: match.supplier_name,
    createdAt: match.created_at,
  });
}
