import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import StagesClient from "./StagesClient";

export default async function StagesPage() {
  await requirePagePermission("MANAGE_STAGES");
  const supabase = await createClient();

  const [{ data: fiscalYears }, { data: stages }] = await Promise.all([
    supabase.from("fiscal_years").select("*").order("start_date", { ascending: false }),
    supabase
      .from("payment_stages")
      .select("*")
      .order("stage_number", { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          السنوات المالية ومراحل الصرف
        </h1>
        <p className="text-sm text-slate-500">
          تحديد السنوات المالية ومراحل الصرف المعتمدة من وزارة المالية
        </p>
      </div>

      <StagesClient fiscalYears={fiscalYears || []} stages={stages || []} />
    </div>
  );
}
