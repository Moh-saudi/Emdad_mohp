import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import CompaniesClient from "./CompaniesClient";

export default async function CompaniesPage() {
  const user = await requirePagePermission("MANAGE_COMPANIES_STORAGE");
  const supabase = await createClient();

  const { data: companies } = await supabase
    .from("companies")
    .select("id, name_ar, tax_number, phone, is_active")
    .order("name_ar");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">الشركات والموردون</h1>
        <p className="text-sm text-slate-500">
          إدارة أسماء الشركات المعتمدة للاختيار المباشر عند تسجيل أذون التسليم المسعّرة
        </p>
      </div>

      <CompaniesClient companies={companies || []} canEdit={user.role === "admin"} />
    </div>
  );
}
