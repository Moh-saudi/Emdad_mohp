import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import StorageLocationsClient from "./StorageLocationsClient";

export default async function StorageLocationsPage() {
  const user = await requirePagePermission("MANAGE_COMPANIES_STORAGE");
  const supabase = await createClient();

  const { data: locations } = await supabase
    .from("storage_locations")
    .select("id, name_ar, location_type, is_active")
    .order("name_ar");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">أماكن التخزين</h1>
        <p className="text-sm text-slate-500">
          إدارة المخازن الرئيسية والفرعية للاختيار التلقائي عند تسجيل أذون التسليم المسعّرة (بدون تكرار)
        </p>
      </div>

      <StorageLocationsClient locations={locations || []} canEdit={user.role === "admin"} />
    </div>
  );
}
