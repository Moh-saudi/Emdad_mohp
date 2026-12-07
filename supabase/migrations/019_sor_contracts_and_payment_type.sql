-- ================================================================
-- نظام إمداد - الميجريشن 19: عقود الإمداد والسداد المقدم وتسهيل استيراد البيانات
-- Emdad System - Migration 19: SOR Contract Info, Payment Type & Optional Request Date
-- ================================================================

alter table public.supply_order_requests
  add column if not exists contract_description text,
  add column if not exists payment_type text not null default 'after_supply'
    check (payment_type in ('advance', 'after_supply')),
  add column if not exists approval_authority text,
  add column if not exists items_count integer;

-- جعل تاريخ الطلب اختيارياً لاستيعاب الطلبات المستوردة بدون تاريخ
alter table public.supply_order_requests
  alter column request_date drop not null;

-- السماح بقيمة 0.00 للطلبات ذات القيمة الصفرية
do $$
declare
  v_constraint text;
begin
  select c.conname into v_constraint
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'supply_order_requests'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%total_amount%0%';

  if v_constraint is not null then
    execute format('alter table public.supply_order_requests drop constraint %I', v_constraint);
  end if;
end $$;

alter table public.supply_order_requests
  add constraint supply_order_requests_total_amount_check check (total_amount >= 0);

create index if not exists sor_payment_type_idx
  on public.supply_order_requests(payment_type);

-- تحديث ملخص طلبات أوامر الإمداد مع الحماية من القسمة على صفر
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
  coalesce(sum(p.amount), 0)::numeric(18,2)                   as covered_amount,
  (s.total_amount - coalesce(sum(p.amount), 0))::numeric(18,2) as remaining_amount,
  case
    when s.total_amount > 0 then round(coalesce(sum(p.amount), 0) / s.total_amount * 100, 2)
    else 0::numeric
  end as coverage_pct,
  s.is_returned,
  s.return_reason,
  s.returned_by,
  s.returned_at,
  s.updated_by,
  s.funding_source,
  s.contract_description,
  s.payment_type,
  s.approval_authority,
  s.items_count
from public.supply_order_requests s
left join public.priced_delivery_notes p on p.sor_id = s.id
group by s.id;
