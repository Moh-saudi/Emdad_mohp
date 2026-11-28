import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { filterTreeWithAncestors, getExpandedUserScope } from "@/lib/scoping";
import SorForm from "@/components/SorForm";
import BackButton from "@/components/BackButton";
import { createSorAction } from "../actions";

export default async function NewSorPage() {
  const user = await requirePagePermission("CREATE_SOR");
  const supabase = await createClient();

  const [{ data: technicalBodies }, { data: categories }, { data: existingSors }] =
    await Promise.all([
      supabase
        .from("technical_bodies")
        .select("id, parent_id, body_level, name_ar, is_active")
        .order("name_ar"),
      supabase
        .from("categories")
        .select("id, parent_id, code, name_ar, is_active")
        .order("name_ar"),
      supabase.from("supply_order_requests").select("sor_number"),
    ]);

  const allBodies = technicalBodies || [];
  const allCats = categories || [];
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
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton fallbackHref="/sor" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">تسجيل طلب أمر إمداد جديد</h1>
          <p className="text-sm text-slate-500">
            إدخال بيانات طلب أمر الإمداد المعتمد على نظام الهيئة المصرية للشراء الموحد
          </p>
        </div>
      </div>

      <SorForm
        action={createSorAction}
        technicalBodies={scopedBodies}
        categories={scopedCats}
        existingSorNumbers={(existingSors || []).map((s) => s.sor_number)}
        submitLabel="حفظ طلب أمر الإمداد"
        cancelHref="/sor"
      />
    </div>
  );
}
