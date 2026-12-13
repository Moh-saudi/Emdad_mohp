"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/auth-server";
import { parseSupabaseError } from "@/lib/errors";

export async function changeOwnPasswordAction(
  newPassword: string,
  confirmPassword: string
): Promise<{ error: string | null }> {
  const user = await requireAuth();
  if (user.role !== "admin") {
    return { error: "تغيير كلمة المرور يتم من خلال مدير النظام فقط" };
  }

  if (!newPassword || newPassword.length < 8) {
    return { error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" };
  }
  if (newPassword !== confirmPassword) {
    return { error: "كلمتا المرور غير متطابقتين" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return { error: parseSupabaseError(error) || "تعذر تغيير كلمة المرور" };
  }

  // Clear admin-saved initial password when user sets their own private password
  const adminClient = createAdminClient();
  await adminClient
    .from("profiles")
    .update({ encrypted_password: null })
    .eq("id", user.id);

  await supabase.rpc("log_event", {
    p_action: "PASSWORD_CHANGED",
    p_record: user.id,
    p_details: { self_service: true },
  });

  return { error: null };
}
