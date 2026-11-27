-- ================================================================
-- نظام إمداد - الميجريشن 07: دور المشرف وتسكين الجهات والفئات المتعددة
-- Emdad System - Migration 07: Supervisor Role & User Scoping
-- ================================================================

-- 1. إضافة دور المشرف (supervisor)
alter type public.user_role add value if not exists 'supervisor';

-- 2. جداول تسكين الموظف/المدير على جهات فنية متعددة وفئات أصناف متعددة
create table if not exists public.user_technical_bodies (
  user_id           uuid not null references public.profiles(id) on delete cascade,
  technical_body_id uuid not null references public.technical_bodies(id) on delete cascade,
  created_at        timestamptz not null default now(),
  primary key (user_id, technical_body_id)
);

create table if not exists public.user_categories (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, category_id)
);

alter table public.user_technical_bodies enable row level security;
alter table public.user_categories enable row level security;

drop policy if exists user_tb_read on public.user_technical_bodies;
drop policy if exists user_tb_insert on public.user_technical_bodies;
drop policy if exists user_tb_delete on public.user_technical_bodies;

create policy user_tb_read on public.user_technical_bodies for select to authenticated
  using (user_id = auth.uid() or public.app_role()::text = 'admin');
create policy user_tb_insert on public.user_technical_bodies for insert to authenticated
  with check (public.app_role()::text = 'admin');
create policy user_tb_delete on public.user_technical_bodies for delete to authenticated
  using (public.app_role()::text = 'admin');

drop policy if exists user_cat_read on public.user_categories;
drop policy if exists user_cat_insert on public.user_categories;
drop policy if exists user_cat_delete on public.user_categories;

create policy user_cat_read on public.user_categories for select to authenticated
  using (user_id = auth.uid() or public.app_role()::text = 'admin');
create policy user_cat_insert on public.user_categories for insert to authenticated
  with check (public.app_role()::text = 'admin');
create policy user_cat_delete on public.user_categories for delete to authenticated
  using (public.app_role()::text = 'admin');

-- 3. منح المشرف صلاحية إضافة وتعديل الجهات الفنية والفئات (دون إدارة المستخدمين أو السجل الرقابي)
drop policy if exists technical_bodies_insert on public.technical_bodies;
drop policy if exists technical_bodies_update on public.technical_bodies;
create policy technical_bodies_insert on public.technical_bodies for insert to authenticated
  with check (public.app_role()::text in ('admin', 'supervisor'));
create policy technical_bodies_update on public.technical_bodies for update to authenticated
  using (public.app_role()::text in ('admin', 'supervisor'))
  with check (public.app_role()::text in ('admin', 'supervisor'));

drop policy if exists categories_insert on public.categories;
drop policy if exists categories_update on public.categories;
create policy categories_insert on public.categories for insert to authenticated
  with check (public.app_role()::text in ('admin', 'supervisor'));
create policy categories_update on public.categories for update to authenticated
  using (public.app_role()::text in ('admin', 'supervisor'))
  with check (public.app_role()::text in ('admin', 'supervisor'));

-- 4. السماح للمشرف أيضاً بإرجاع السجلات للتصحيح طالما لم تنتقل للمرحلة التالية
create or replace function public.return_sor_for_correction(
  p_sor_id uuid,
  p_reason text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role()::text not in ('admin', 'supervisor') then
    raise exception 'FORBIDDEN';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'REASON_REQUIRED';
  end if;
  if not exists (select 1 from public.supply_order_requests where id = p_sor_id) then
    raise exception 'NOT_FOUND';
  end if;
  if exists (select 1 from public.priced_delivery_notes where sor_id = p_sor_id) then
    raise exception 'FORBIDDEN_OR_LOCKED';
  end if;

  update public.supply_order_requests
  set is_returned   = true,
      return_reason = trim(p_reason),
      returned_by   = auth.uid(),
      returned_at   = now(),
      updated_by    = auth.uid()
  where id = p_sor_id;
end $$;

create or replace function public.return_pdn_for_correction(
  p_pdn_id uuid,
  p_reason text
) returns void
language plpgsql security definer set search_path = public as $$
declare v_status public.pdn_status;
begin
  if public.app_role()::text not in ('admin', 'supervisor') then
    raise exception 'FORBIDDEN';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'REASON_REQUIRED';
  end if;

  select status into v_status from public.priced_delivery_notes where id = p_pdn_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_status <> 'unpaid' then
    raise exception 'PDN_LOCKED';
  end if;

  update public.priced_delivery_notes
  set is_returned   = true,
      return_reason = trim(p_reason),
      returned_by   = auth.uid(),
      returned_at   = now(),
      updated_by    = auth.uid()
  where id = p_pdn_id;
end $$;
