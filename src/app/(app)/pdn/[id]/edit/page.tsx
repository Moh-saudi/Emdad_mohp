import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import { can } from "@/lib/roles";
import PdnForm from "@/components/PdnForm";
import BackButton from "@/components/BackButton";
import { updatePdnAction } from "../../actions";

export default async function EditPdnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePagePermission("EDIT_PDN");
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: pdn },
    { data: initialSors },
    { data: categories },
    { data: companies },
    { data: storageLocations },
    { data: technicalBodies },
  ] = await Promise.all([
    supabase.from("priced_delivery_notes").select("*").eq("id", id).single(),
    supabase
      .from("sor_summary")
      .select(
        "id, sor_number, technical_body_id, total_amount, remaining_amount, category_id, funding_source, request_date, payment_type, contract_description"
      )
      .order("sor_number")
      .limit(25),
    supabase
      .from("categories")
      .select("id, parent_id, code, name_ar, is_active")
      .order("name_ar"),
    supabase
      .from("companies")
      .select("id, name_ar, is_active")
      .order("name_ar"),
    supabase
      .from("storage_locations")
      .select("id, name_ar, location_type, is_active")
      .order("name_ar"),
    supabase.from("technical_bodies").select("id, name_ar"),
  ]);

  if (!pdn) notFound();
  if (pdn.status !== "unpaid") {
    redirect(`/pdn/${id}`);
  }

  const sors = [...(initialSors || [])];
  if (pdn.sor_id && !sors.some((s) => s.id === pdn.sor_id)) {
    const { data: currentSor } = await supabase
      .from("sor_summary")
      .select(
        "id, sor_number, technical_body_id, total_amount, remaining_amount, category_id, funding_source, request_date, payment_type, contract_description"
      )
      .eq("id", pdn.sor_id)
      .maybeSingle();
    if (currentSor) sors.unshift(currentSor);
  }

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const sorOptions = (sors || []).map((s) => ({
    ...s,
    technical_body_name: bodyMap.get(s.technical_body_id) || "—",
  }));

  const boundAction = updatePdnAction.bind(null, id);

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            تعديل إذن التسليم ({pdn.pdn_number})
          </h1>
          <p className="text-xs text-slate-500">
            متاح التعديل فقط قبل ارتباط الإذن بأي مدفوعة
          </p>
        </div>
        <BackButton fallbackHref={`/pdn/${id}`} />
      </div>

      <PdnForm
        action={boundAction}
        sors={sorOptions}
        categories={categories || []}
        companies={(companies || []).filter(
          (c) => c.is_active || c.id === pdn.company_id
        )}
        storageLocations={(storageLocations || []).filter(
          (s) => s.is_active || s.id === pdn.storage_location_id
        )}
        initialData={pdn}
        includeZeroSors
        canExceedUpa={can(user.role, "ALLOW_OVER_UPA_PDN", user.customPermissions)}
        submitLabel="حفظ التعديلات"
        cancelHref={`/pdn/${id}`}
      />
    </div>
  );
}
