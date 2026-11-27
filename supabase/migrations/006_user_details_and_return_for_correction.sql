-- ================================================================
-- نظام إمداد - الميجريشن 06: تفاصيل الموظف وإرجاع البيانات للتصحيح
-- Emdad System - Migration 06: User Details & Return for Correction
-- ================================================================

-- 1. إضافة تفاصيل الموظف في جدول profiles
alter table public.profiles
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists national_id text;

-- 2. إضافة حقول الإرجاع للتصحيح وتتبّع المعدِّل في SOR و PDN
alter table public.supply_order_requests
  add column if not exists is_returned boolean not null default false,
  add column if not exists return_reason text,
  add column if not exists returned_by uuid references public.profiles(id),
  add column if not exists returned_at timestamptz,
  add column if not exists updated_by uuid references public.profiles(id);

alter table public.priced_delivery_notes
  add column if not exists is_returned boolean not null default false,
  add column if not exists return_reason text,
  add column if not exists returned_by uuid references public.profiles(id),
  add column if not exists returned_at timestamptz,
  add column if not exists updated_by uuid references public.profiles(id);

-- تحديث view ملخص طلبات أوامر الإمداد ليشمل حقول الإرجاع والتعديل
create or replace view public.sor_summary with (security_invoker = true) as
select
  s.id,
  s.sor_number,
  s.technical_body_id,
  s.category_id,
  s.total_amount,
  s.request_date,
  s.registered_by,
  s.notes,
  s.approved_by_name,
  s.created_at,
  s.updated_at,
  coalesce(sum(p.amount), 0)::numeric(18,2)                    as covered_amount,
  (s.total_amount - coalesce(sum(p.amount), 0))::numeric(18,2) as remaining_amount,
  round(coalesce(sum(p.amount), 0) / s.total_amount * 100, 2)  as coverage_pct,
  s.is_returned,
  s.return_reason,
  s.returned_by,
  s.returned_at,
  s.updated_by
from public.supply_order_requests s
left join public.priced_delivery_notes p on p.sor_id = s.id
group by s.id;

-- 3. دوال الإرجاع للتصحيح (مخصصة لمدير النظام فقط طالما لم تنتقل للمرحلة التالية)
create or replace function public.return_sor_for_correction(
  p_sor_id uuid,
  p_reason text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role() is distinct from 'admin' then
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
  if public.app_role() is distinct from 'admin' then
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

revoke execute on function
  public.return_sor_for_correction(uuid, text),
  public.return_pdn_for_correction(uuid, text)
from public, anon;

grant execute on function
  public.return_sor_for_correction(uuid, text),
  public.return_pdn_for_correction(uuid, text)
to authenticated;
