import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/auth-server";
import Pagination from "@/components/Pagination";
import WarehouseAssignClient from "./WarehouseAssignClient";

interface WarehousesPageProps {
  searchParams: Promise<{
    page?: string;
    filter?: string;
    q?: string;
  }>;
}

const PAGE_SIZE = 30;

export default async function AssignWarehousesPage({
  searchParams,
}: WarehousesPageProps) {
  await requirePagePermission("ASSIGN_PDN_WAREHOUSE");
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const activeFilter: "unassigned" | "assigned" | "all" =
    params.filter === "assigned"
      ? "assigned"
      : params.filter === "all"
      ? "all"
      : "unassigned";
  const q = (params.q || "").trim();

  const supabase = await createClient();

  const [
    { data: storageLocations },
    { data: categories },
    { count: allCount },
    { count: unassignedCount },
    { count: assignedCount },
  ] = await Promise.all([
    supabase
      .from("storage_locations")
      .select("id, name_ar, location_type")
      .eq("is_active", true)
      .order("name_ar"),
    supabase.from("categories").select("id, parent_id, name_ar"),
    supabase
      .from("priced_delivery_notes")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("priced_delivery_notes")
      .select("id", { count: "exact", head: true })
      .is("storage_location_id", null),
    supabase
      .from("priced_delivery_notes")
      .select("id", { count: "exact", head: true })
      .not("storage_location_id", "is", null),
  ]);

  let query = supabase
    .from("priced_delivery_notes")
    .select(
      "id, pdn_number, pdn_date, supplier_name, amount, status, sor_id, category_id, storage_location_id, storage_location_name, supply_order_requests(sor_number)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (activeFilter === "unassigned") {
    query = query.is("storage_location_id", null);
  } else if (activeFilter === "assigned") {
    query = query.not("storage_location_id", "is", null);
  }

  if (q) {
    const safeQ = q.replace(/[(),]/g, " ").trim();
    if (safeQ) {
      query = query.or(
        `pdn_number.ilike.%${safeQ}%,supplier_name.ilike.%${safeQ}%`
      );
    }
  }

  const { data: rawRows, count } = await query.range(from, to);

  const catById = new Map((categories || []).map((c) => [c.id, c]));
  const resolveCategoryPair = (catId: string) => {
    const cat = catById.get(catId);
    if (!cat) return { main: "—", sub: null as string | null };
    if (cat.parent_id && catById.has(cat.parent_id)) {
      let root = catById.get(cat.parent_id)!;
      while (root.parent_id && catById.has(root.parent_id)) {
        root = catById.get(root.parent_id)!;
      }
      return { main: root.name_ar, sub: cat.name_ar };
    }
    return { main: cat.name_ar, sub: null as string | null };
  };

  const rows = (rawRows || []).map((r) => {
    const sorRel = (r as any).supply_order_requests;
    const sorInfo = Array.isArray(sorRel) ? sorRel[0] : sorRel;
    const catPair = resolveCategoryPair(r.category_id);
    return {
      id: r.id,
      pdn_number: r.pdn_number,
      pdn_date: r.pdn_date,
      supplier_name: r.supplier_name,
      amount: Number(r.amount),
      status: r.status,
      sor_id: r.sor_id,
      sor_number: sorInfo?.sor_number || "—",
      main_category_name: catPair.main,
      sub_category_name: catPair.sub,
      storage_location_id: r.storage_location_id,
      storage_location_name: r.storage_location_name,
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          تعيين المخازن لأذون التسليم المسعّرة
        </h1>
        <p className="text-sm text-slate-500">
          ابحث برقم إذن التسليم أو الشركة وقم بربط السجل بالمخزن المختص مباشرة
        </p>
      </div>

      <WarehouseAssignClient
        initialRows={rows}
        storageLocations={storageLocations || []}
        counts={{
          all: allCount || 0,
          unassigned: unassignedCount || 0,
          assigned: assignedCount || 0,
        }}
        activeFilter={activeFilter}
        initialQuery={q}
      />

      <Pagination
        page={page}
        totalCount={count || 0}
        pageSize={PAGE_SIZE}
        basePath="/pdn/warehouses"
        searchParams={params}
      />
    </div>
  );
}
