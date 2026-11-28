import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import PdnForm from "@/components/PdnForm";
import BackButton from "@/components/BackButton";
import { updatePdnAction } from "../../actions";

export default async function EditPdnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePagePermission("EDIT_PDN");
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: pdn },
    { data: sors },
    { data: categories },
    { data: companies },
    { data: storageLocations },
    { data: existingPdns },
    { data: technicalBodies },
  ] = await Promise.all([
    supabase.from("priced_delivery_notes").select("*").eq("id", id).single(),
    supabase
      .from("sor_summary")
      .select("id, sor_number, technical_body_id, total_amount, remaining_amount, category_id, funding_source, request_date")
      .order("sor_number"),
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
    supabase.from("priced_delivery_notes").select("id, pdn_number"),
    supabase.from("technical_bodies").select("id, name_ar"),
  ]);

  if (!pdn) notFound();
  if (pdn.status !== "unpaid") {
    redirect(`/pdn/${id}`);
  }

  const bodyMap = new Map((technicalBodies || []).map((b) => [b.id, b.name_ar]));
  const sorOptions = (sors || []).map((s) => ({
    ...s,
    technical_body_name: bodyMap.get(s.technical_body_id) || "—",
  }));

  const boundAction = updatePdnAction.bind(null, id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton fallbackHref={`/pdn/${id}`} />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            تعديل إذن التسليم ({pdn.pdn_number})
          </h1>
          <p className="text-sm text-slate-500">
            متاح التعديل فقط قبل ارتباط الإذن بأي مدفوعة
          </p>
        </div>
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
        existingPdnNumbers={(existingPdns || [])
          .filter((p) => p.id !== id)
          .map((p) => p.pdn_number)}
        initialData={pdn}
        submitLabel="حفظ التعديلات"
        cancelHref={`/pdn/${id}`}
      />
    </div>
  );
}
