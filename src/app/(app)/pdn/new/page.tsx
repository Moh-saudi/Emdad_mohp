import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { can } from "@/lib/roles";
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

  const todayCairoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
  }).format(new Date());
  const todayStartIso = `${todayCairoDate}T00:00:00+02:00`;

  const [
    { data: initialSors },
    { data: requestedSor },
    { data: technicalBodies },
    { data: categories },
    { data: companies },
    { data: storageLocations },
    { data: myTodayPdns },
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
    supabase
      .from("priced_delivery_notes")
      .select(
        "*, supply_order_requests(sor_number, payment_type)"
      )
      .eq("created_by", user.id)
      .gte("created_at", todayStartIso)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const recentPdns = (myTodayPdns || []).map((p) => {
    const sorRel = (p as any).supply_order_requests;
    const sorInfo = Array.isArray(sorRel) ? sorRel[0] : sorRel;
    return {
      id: p.id,
      pdn_number: p.pdn_number,
      pdn_date: p.pdn_date,
      supply_order_date: p.supply_order_date,
      supplier_name: p.supplier_name,
      amount: Number(p.amount),
      status: p.status,
      sor_id: p.sor_id,
      sor_number: sorInfo?.sor_number || "—",
      payment_type: (sorInfo?.payment_type || "after_supply") as
        | "advance"
        | "after_supply",
      exceeds_sor_base: Boolean((p as any).exceeds_sor_base),
      exceeds_sor_with_upa: Boolean((p as any).exceeds_sor_with_upa),
    };
  });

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
    <div className="mx-auto max-w-6xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">تسجيل إذن تسليم مسعّر جديد</h1>
          <p className="text-xs text-slate-500">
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
        recentPdns={recentPdns}
        defaultSorId={sor_id}
        canExceedUpa={can(user.role, "ALLOW_OVER_UPA_PDN", user.customPermissions)}
        submitLabel="حفظ إذن التسليم"
        cancelHref="/pdn"
      />
    </div>
  );
}
