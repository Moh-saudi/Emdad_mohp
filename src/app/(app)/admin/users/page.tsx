import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePagePermission } from "@/lib/auth-server";
import { decryptForAdmin } from "@/lib/crypto";
import UsersClient from "./UsersClient";

export default async function UsersPage() {
  const currentUser = await requirePagePermission("MANAGE_USERS");
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const [
    { data: users },
    { data: authList },
    { data: technicalBodies },
    { data: categories },
    { data: userBodies },
    { data: userCats },
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("full_name"),
    adminClient.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("technical_bodies").select("id, name_ar, body_level").order("name_ar"),
    supabase.from("categories").select("id, parent_id, code, name_ar").order("name_ar"),
    supabase.from("user_technical_bodies").select("user_id, technical_body_id"),
    supabase.from("user_categories").select("user_id, category_id"),
  ]);

  const authEmailMap = new Map(
    (authList?.users || []).map((u) => [u.id, u.email || null])
  );
  const enrichedUsers = (users || []).map((u) => ({
    ...u,
    email: u.email || authEmailMap.get(u.id) || null,
    savedPassword: decryptForAdmin(u.encrypted_password),
  }));

  const bodiesByUser: Record<string, string[]> = {};
  for (const row of userBodies || []) {
    if (!bodiesByUser[row.user_id]) bodiesByUser[row.user_id] = [];
    bodiesByUser[row.user_id].push(row.technical_body_id);
  }

  const catsByUser: Record<string, string[]> = {};
  for (const row of userCats || []) {
    if (!catsByUser[row.user_id]) catsByUser[row.user_id] = [];
    catsByUser[row.user_id].push(row.category_id);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          إدارة المستخدمين والصلاحيات والتسكين
        </h1>
        <p className="text-sm text-slate-500">
          إضافة حسابات الموظفين وتفاصيلهم، وتعيين الأدوار، وتسكينهم على جهات فنية وفئات أصناف محددة
        </p>
      </div>

      <UsersClient
        users={enrichedUsers}
        technicalBodies={technicalBodies || []}
        categories={categories || []}
        bodiesByUser={bodiesByUser}
        catsByUser={catsByUser}
        currentUserId={currentUser.id}
      />
    </div>
  );
}
