import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import CategoriesClient from "./CategoriesClient";

export default async function CategoriesPage() {
  await requirePagePermission("MANAGE_REFERENCE");
  const supabase = await createClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("id, parent_id, code, name_ar, is_active")
    .order("name_ar");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">شجرة الفئات</h1>
        <p className="text-sm text-slate-500">
          إدارة الفئات الرئيسية والفرعية (الأدوية، المستلزمات، اللقاحات)
        </p>
      </div>

      <CategoriesClient categories={categories || []} />
    </div>
  );
}
