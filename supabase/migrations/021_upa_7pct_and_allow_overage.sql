-- ===========================================================
-- 021_upa_7pct_and_allow_overage.sql
-- إضافة رسوم هيئة الشراء الموحد (7%) على طلبات الإمداد
-- السماح بتسجيل أذون التسليم في جميع الحالات مع تمييز التجاوز
-- ===========================================================

-- 1. إضافة أعمدة تمييز التجاوز على جدول أذون التسليم المسعّرة
alter table public.priced_delivery_notes
  add column if not exists exceeds_sor_base boolean not null default false,
  add column if not exists exceeds_sor_with_upa boolean not null default false,
  add column if not exists overage_amount numeric(18,2) not null default 0;

create index if not exists pdn_exceeds_sor_with_upa_idx
  on public.priced_delivery_notes (exceeds_sor_with_upa)
  where exceeds_sor_with_upa = true;

create index if not exists pdn_exceeds_sor_base_idx
  on public.priced_delivery_notes (exceeds_sor_base)
  where exceeds_sor_base = true;

-- 2. تعديل دالة التحقق لتسجيل التجاوز بدلاً من منع الحفظ (SECURITY DEFINER لقراءة وقفل SOR بدون تعارض مع RLS)
create or replace function public.enforce_pdn_within_sor_total() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total numeric(18,2);
  v_total_with_upa numeric(18,2);
  v_other numeric(18,2);
  v_new_covered numeric(18,2);
begin
  select coalesce(total_amount, 0) into v_total
  from public.supply_order_requests where id = new.sor_id for update;

  v_total := coalesce(v_total, 0);

  select coalesce(sum(amount), 0) into v_other
  from public.priced_delivery_notes where sor_id = new.sor_id and id <> new.id;

  v_total_with_upa := round(v_total * 1.07, 2);
  v_new_covered := coalesce(v_other, 0) + coalesce(new.amount, 0);

  new.exceeds_sor_base := (v_new_covered > v_total);
  new.exceeds_sor_with_upa := (v_new_covered > v_total_with_upa);
  new.overage_amount := greatest(0::numeric(18,2), round(v_new_covered - v_total_with_upa, 2));

  return new;
end $$;

-- 3. تخفيف قيد تعديل طلب الإمداد ليسمح بوجود أذون متجاوزة للأساسي/7%
create or replace function public.guard_sor_update() returns trigger
language plpgsql as $$
declare v_covered numeric(18,2);
begin
  select coalesce(sum(amount), 0) into v_covered
  from public.priced_delivery_notes where sor_id = new.id;

  if v_covered > 0 and new.sor_number is distinct from old.sor_number then
    raise exception 'SOR_NUMBER_LOCKED';
  end if;
  return new;
end $$;

-- 4. تحديث عرض sor_summary ليشمل رسوم هيئة الشراء (7%) ومؤشرات التجاوز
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
  coalesce(sum(p.amount), 0)::numeric(18,2)                                      as covered_amount,
  (s.total_amount - coalesce(sum(p.amount), 0))::numeric(18,2)                   as remaining_amount,
  case
    when s.total_amount > 0 then round(coalesce(sum(p.amount), 0) / s.total_amount * 100, 2)
    else 0::numeric
  end                                                                             as coverage_pct,
  s.is_returned,
  s.return_reason,
  s.returned_by,
  s.returned_at,
  s.updated_by,
  s.funding_source,
  s.contract_description,
  s.payment_type,
  s.approval_authority,
  s.items_count,
  round(s.total_amount * 0.07, 2)::numeric(18,2)                                  as upa_fee_amount,
  round(s.total_amount * 1.07, 2)::numeric(18,2)                                  as total_with_upa,
  (round(s.total_amount * 1.07, 2) - coalesce(sum(p.amount), 0))::numeric(18,2)  as remaining_with_upa,
  (coalesce(sum(p.amount), 0) > s.total_amount)                                   as is_over_base,
  (coalesce(sum(p.amount), 0) > round(s.total_amount * 1.07, 2))                  as is_over_upa
from public.supply_order_requests s
left join public.priced_delivery_notes p on p.sor_id = s.id
group by s.id;
