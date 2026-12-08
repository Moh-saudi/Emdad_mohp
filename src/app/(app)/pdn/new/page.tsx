import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { filterTreeWithAncestors, getExpandedUserScope } from "@/lib/scoping";
import PdnForm from "@/components/PdnForm";
import BackButton from "@/components/BackButton";
import { createPdnAction } from "../actions";

export default async function NewPdnPage({
  searchParams,
}: {
  searchParams: Promise<{ sor_id?: string }>;
}) {
  const user = await requirePagePermission("CREATE_PDN");
  const { sor_id } = await searchParams;
  const supabase = await createClient();

  const [
    { data: initialSors },
    { data: requestedSor },
    { data: technicalBodies },
    { data: categories },
    { data: companies },
    { data: storageLocations },
  ] = await Promise.all([
    supabase
      .from("sor_summary")
      .select(
        "id, sor_number, technical_body_id, total_amount, remaining_amount, category_id, funding_source, request_date, payment_type, contract_description"
      )
      .gt("remaining_amount", 0)
      .order("sor_number")
      .limit(25),
    sor_id
      ? supabase
          .from("sor_summary")
          .select(
            "id, sor_number, technical_body_id, total_amount, remaining_amount, category_id, funding_source, request_date, payment_type, contract_description"
          )
          .eq("id", sor_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("technical_bodies")
      .select("id, parent_id, name_ar")
      .order("name_ar"),
    supabase
      .from("categories")
      .select("id, parent_id, code, name_ar, is_active")
      .order("name_ar"),
    supabase
      .from("companies")
      .select("id, name_ar")
      .eq("is_active", true)
      .order("name_ar"),
    supabase
      .from("storage_locations")
      .select("id, name_ar, location_type")
      .eq("is_active", true)
      .order("name_ar"),
  ]);

  const sors = [...(initialSors || [])];
  if (requestedSor && !sors.some((s) => s.id === requestedSor.id)) {
    sors.unshift(requestedSor);
  }

  const allCats = categories || [];
  const scope = getExpandedUserScope(
    user.assignedTechnicalBodyIds,
    user.assignedCategoryIds,
    technicalBodies || [],
    allCats
  );

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const scopedSors = (sors || [])
    .filter((s) => {
      if (scope.hasBodyScope && !scope.allowedBodyIds.has(s.technical_body_id)) {
        return false;
      }
      if (scope.hasCategoryScope && !scope.allowedCategoryIds.has(s.category_id)) {
        return false;
      }
      return true;
    })
    .map((s) => ({
      ...s,
      technical_body_name: bodyMap.get(s.technical_body_id) || "—",
    }));

  const scopedCats = scope.hasCategoryScope
    ? filterTreeWithAncestors(allCats, scope.allowedCategoryIds)
    : allCats;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">تسجيل إذن تسليم مسعّر جديد</h1>
          <p className="text-sm text-slate-500">
            ابحث مباشرة عن طلب أمر الإمداد وأكمل بيانات إذن التسليم والشركة الموردة
          </p>
        </div>
        <BackButton fallbackHref="/pdn" />
      </div>

      <PdnForm
        action={createPdnAction}
        sors={scopedSors}
        categories={scopedCats}
        companies={companies || []}
        storageLocations={storageLocations || []}
        defaultSorId={sor_id}
        submitLabel="حفظ إذن التسليم"
        cancelHref="/pdn"
      />
    </div>
  );
}
