import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { filterTreeWithAncestors, getExpandedUserScope } from "@/lib/scoping";
import SorForm from "@/components/SorForm";
import BackButton from "@/components/BackButton";
import { createSorAction } from "../actions";

export default async function NewSorPage() {
  const user = await requirePagePermission("CREATE_SOR");
  const supabase = await createClient();

  const todayCairoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
  }).format(new Date());
  const todayStartIso = `${todayCairoDate}T00:00:00+02:00`;

  const [{ data: technicalBodies }, { data: categories }, { data: myTodaySors }] =
    await Promise.all([
      supabase
        .from("technical_bodies")
        .select("id, parent_id, body_level, name_ar, is_active")
        .order("name_ar"),
      supabase
        .from("categories")
        .select("id, parent_id, code, name_ar, is_active")
        .order("name_ar"),
      supabase
        .from("supply_order_requests")
        .select(
          "id, sor_number, technical_body_id, category_id, total_amount, request_date, payment_type, contract_description, created_at"
        )
        .eq("registered_by", user.id)
        .gte("created_at", todayStartIso)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  const allBodies = technicalBodies || [];
  const allCats = categories || [];
  const bodyMap = new Map(allBodies.map((b) => [b.id, b.name_ar]));
  const catMap = new Map(allCats.map((c) => [c.id, c.name_ar]));
  const recentSors = (myTodaySors || []).map((s) => ({
    id: s.id,
    sor_number: s.sor_number,
    technical_body_name: bodyMap.get(s.technical_body_id) || "—",
    category_name: catMap.get(s.category_id) || "—",
    total_amount: Number(s.total_amount),
    request_date: s.request_date,
    payment_type: (s.payment_type || "after_supply") as "advance" | "after_supply",
    contract_description: s.contract_description,
  }));
  const scope = getExpandedUserScope(
    user.assignedTechnicalBodyIds,
    user.assignedCategoryIds,
    allBodies,
    allCats
  );

  const scopedBodies = scope.hasBodyScope
    ? filterTreeWithAncestors(allBodies, scope.allowedBodyIds)
    : allBodies;
  const scopedCats = scope.hasCategoryScope
    ? filterTreeWithAncestors(allCats, scope.allowedCategoryIds)
    : allCats;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">تسجيل طلب أمر إمداد جديد</h1>
          <p className="text-xs text-slate-500">
            إدخال بيانات طلب أمر الإمداد المعتمد على نظام الهيئة المصرية للشراء الموحد
          </p>
        </div>
        <BackButton fallbackHref="/sor" />
      </div>

      <SorForm
        action={createSorAction}
        technicalBodies={scopedBodies}
        categories={scopedCats}
        recentSors={recentSors}
        submitLabel="حفظ طلب أمر الإمداد"
        cancelHref="/sor"
      />
    </div>
  );
}
