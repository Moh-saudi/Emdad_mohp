import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import SorForm from "@/components/SorForm";
import BackButton from "@/components/BackButton";
import { updateSorAction } from "../../actions";

export default async function EditSorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePagePermission("EDIT_SOR");
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: sor }, { data: technicalBodies }, { data: categories }, { data: existingSors }] =
    await Promise.all([
      supabase.from("supply_order_requests").select("*").eq("id", id).single(),
      supabase
        .from("technical_bodies")
        .select("id, parent_id, body_level, name_ar, is_active")
        .order("name_ar"),
      supabase
        .from("categories")
        .select("id, parent_id, code, name_ar, is_active")
        .order("name_ar"),
      supabase.from("supply_order_requests").select("id, sor_number"),
    ]);

  if (!sor) notFound();

  const boundAction = updateSorAction.bind(null, id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton fallbackHref={`/sor/${id}`} />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            تعديل طلب أمر الإمداد ({sor.sor_number})
          </h1>
          <p className="text-sm text-slate-500">
            تخضع التعديلات لضوابط قاعدة البيانات (لا يمكن خفض الإجمالي عن الأذون المسجلة)
          </p>
        </div>
      </div>

      <SorForm
        action={boundAction}
        technicalBodies={technicalBodies || []}
        categories={categories || []}
        existingSorNumbers={(existingSors || [])
          .filter((s) => s.id !== id)
          .map((s) => s.sor_number)}
        initialData={sor}
        submitLabel="حفظ التعديلات"
        cancelHref={`/sor/${id}`}
      />
    </div>
  );
}
