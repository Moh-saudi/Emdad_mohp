import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import TechnicalBodiesClient from "./TechnicalBodiesClient";

export default async function TechnicalBodiesPage() {
  await requirePagePermission("MANAGE_REFERENCE");
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("technical_bodies")
    .select("*")
    .order("name_ar");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">إدارة الجهات الفنية</h1>
        <p className="text-sm text-slate-500">
          الإدارات المركزية والجهات الطالبة لأوامر الإمداد
        </p>
      </div>

      <TechnicalBodiesClient rows={rows || []} />
    </div>
  );
}
