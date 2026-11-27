-- ================================================================
-- نظام إمداد - الميجريشن 09: دور مدير الجهة والصلاحيات التفصيلية المخصصة
-- Emdad System - Migration 09: Department Manager & Custom Permissions
-- ================================================================

alter type public.user_role add value if not exists 'department_manager';

alter table public.profiles
  add column if not exists custom_permissions text[] not null default '{}';

create or replace function public.has_permission(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and is_active = true
      and (role::text = 'admin' or p_perm = any(custom_permissions))
  )
$$;

grant execute on function public.has_permission(text) to authenticated;

-- السماح لمن يملك صلاحية MANAGE_REFERENCE بإدارة الجهات والفئات
drop policy if exists technical_bodies_insert on public.technical_bodies;
drop policy if exists technical_bodies_update on public.technical_bodies;
create policy technical_bodies_insert on public.technical_bodies for insert to authenticated
  with check (public.app_role()::text in ('admin', 'supervisor') or public.has_permission('MANAGE_REFERENCE'));
create policy technical_bodies_update on public.technical_bodies for update to authenticated
  using (public.app_role()::text in ('admin', 'supervisor') or public.has_permission('MANAGE_REFERENCE'))
  with check (public.app_role()::text in ('admin', 'supervisor') or public.has_permission('MANAGE_REFERENCE'));

drop policy if exists categories_insert on public.categories;
drop policy if exists categories_update on public.categories;
create policy categories_insert on public.categories for insert to authenticated
  with check (public.app_role()::text in ('admin', 'supervisor') or public.has_permission('MANAGE_REFERENCE'));
create policy categories_update on public.categories for update to authenticated
  using (public.app_role()::text in ('admin', 'supervisor') or public.has_permission('MANAGE_REFERENCE'))
  with check (public.app_role()::text in ('admin', 'supervisor') or public.has_permission('MANAGE_REFERENCE'));

-- السماح لمن يملك صلاحية VIEW_AUDIT_LOG بقراءة سجل المراجعة
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated
  using (public.app_role()::text = 'admin' or public.has_permission('VIEW_AUDIT_LOG'));
