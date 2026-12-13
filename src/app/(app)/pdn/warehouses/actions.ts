"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireActionPermission } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";

export interface AssignWarehouseResult {
  error: string | null;
  storageLocationId?: string | null;
  storageLocationName?: string | null;
  storageLocationType?: "main" | "branch" | null;
}

export async function assignPdnWarehouseAction(
  pdnId: string,
  storageLocationId: string | null
): Promise<AssignWarehouseResult> {
  let user;
  try {
    user = await requireActionPermission("ASSIGN_PDN_WAREHOUSE");
  } catch (e: any) {
    return { error: parseSupabaseError(e) };
  }

  const adminClient = createAdminClient();
  const supabase = await createClient();

  let locName: string | null = null;
  let locType: "main" | "branch" | null = null;

  if (storageLocationId) {
    const { data: loc } = await adminClient
      .from("storage_locations")
      .select("id, name_ar, location_type")
      .eq("id", storageLocationId)
      .single();

    if (!loc) {
      return { error: "المخزن المختار غير موجود" };
    }
    locName = loc.name_ar;
    locType = loc.location_type;
  }

  const { error } = await adminClient
    .from("priced_delivery_notes")
    .update({
      storage_location_id: storageLocationId || null,
      storage_location_name: locName,
      storage_location: locType,
    })
    .eq("id", pdnId);

  if (error) {
    return { error: parseSupabaseError(error) };
  }

  await supabase.rpc("log_event", {
    p_action: "ASSIGN_WAREHOUSE",
    p_record: pdnId,
    p_details: {
      storage_location_id: storageLocationId || null,
      storage_location_name: locName,
      assigned_by: user.id,
    },
  });

  revalidatePath("/pdn/warehouses");
  revalidatePath("/pdn");
  revalidatePath("/reports/summary");

  return {
    error: null,
    storageLocationId: storageLocationId || null,
    storageLocationName: locName,
    storageLocationType: locType,
  };
}
