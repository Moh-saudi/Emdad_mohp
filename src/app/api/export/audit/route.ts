import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import { formatDateTime } from "@/lib/format";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "VIEW_AUDIT_LOG", user.customPermissions)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const actorId = sp.get("actor_id") || "";
  const tableName = sp.get("table_name") || "";
  const action = sp.get("action") || "";
  const fromDate = sp.get("from_date") || "";
  const toDate = sp.get("to_date") || "";

  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name");
  const profileMap = new Map((profiles || []).map((p) => [p.id, p.full_name]));

  let query = supabase
    .from("audit_log")
    .select("*")
    .order("at", { ascending: false })
    .limit(1000);

  if (actorId) query = query.eq("actor_id", actorId);
  if (tableName) query = query.eq("table_name", tableName);
  if (action) query = query.eq("action", action);
  if (fromDate) query = query.gte("at", `${fromDate}T00:00:00Z`);
  if (toDate) query = query.lte("at", `${toDate}T23:59:59Z`);

  const { data: logs } = await query;

  const rows = (logs || []).map((l) => ({
    "الوقت": formatDateTime(l.at),
    "المستخدم": l.actor_id ? profileMap.get(l.actor_id) || l.actor_id : "النظام",
    "العملية": l.action,
    "الجدول": l.table_name || "—",
    "القيمة السابقة": l.old_data ? JSON.stringify(l.old_data) : "—",
    "القيمة الجديدة": l.new_data ? JSON.stringify(l.new_data) : "—",
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "سجل الحركات الرقابي");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buf, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="audit-log.xlsx"',
    },
  });
}
