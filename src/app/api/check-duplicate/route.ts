import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

  if (type === "sor") {
    let query = supabase
      .from("supply_order_requests")
      .select("id")
      .ilike("sor_number", escaped)
      .limit(1);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data } = await query;
    return NextResponse.json({ exists: Boolean(data && data.length > 0) });
  }

  let query = supabase
    .from("priced_delivery_notes")
    .select("id")
    .ilike("pdn_number", escaped)
    .limit(1);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data } = await query;
  return NextResponse.json({ exists: Boolean(data && data.length > 0) });
}
