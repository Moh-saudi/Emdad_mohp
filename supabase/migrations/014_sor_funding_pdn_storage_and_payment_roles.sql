-- ================================================================
-- نظام إمداد - الميجريشن 14: تصنيف التمويل من أمر الإمداد، مكان التخزين، وصلاحيات الشئون المالية
-- Emdad System - Migration 14: SOR Funding Source, PDN Storage Location & Finance Payment Permissions
-- ================================================================

alter table public.supply_order_requests
  add column if not exists funding_source public.funding_source not null default 'treasury';

alter table public.priced_delivery_notes
  add column if not exists storage_location text
    check (storage_location in ('main', 'branch'));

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
  round(coalesce(sum(p.amount), 0) / s.total_amount * 100, 2) as coverage_pct,
  s.is_returned,
  s.return_reason,
  s.returned_by,
  s.returned_at,
  s.updated_by,
  s.funding_source
from public.supply_order_requests s
left join public.priced_delivery_notes p on p.sor_id = s.id
group by s.id;

-- تحديث صلاحية إنشاء وترحيل المدفوعات لتكون لمختص الشئون المالية (finance_letters) ومدير النظام
create or replace function public.create_payment(
  p_stage_id    uuid,
  p_requested   numeric,
  p_source      public.funding_source
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_payment_id uuid;
  v_running    numeric(18,2) := 0;
  r            record;
begin
  if public.app_role()::text not in ('finance_letters', 'admin')
     and not public.has_permission('CREATE_PAYMENT') then
    raise exception 'FORBIDDEN';
  end if;

  if p_requested is null or p_requested <= 0 then raise exception 'INVALID_AMOUNT'; end if;

  if not exists (select 1 from public.payment_stages where id = p_stage_id and is_active) then
    raise exception 'INVALID_STAGE';
  end if;

  perform pg_advisory_xact_lock(hashtext('emdad:create_payment'));
  perform set_config('emdad.internal', '1', true);

  insert into public.payments(payment_stage_id, funding_source, requested_amount, created_by)
  values (p_stage_id, p_source, round(p_requested, 2), auth.uid())
  returning id into v_payment_id;

  for r in
    select id, amount from public.priced_delivery_notes
    where status = 'unpaid'
    order by supply_order_date asc, pdn_date asc, created_at asc, id asc
    for update
  loop
    exit when v_running + r.amount > round(p_requested, 2);
    update public.priced_delivery_notes
    set status = 'in_payment', payment_id = v_payment_id
    where id = r.id;
    v_running := v_running + r.amount;
  end loop;

  if v_running = 0 then raise exception 'NO_PDN_FITS_REQUESTED_AMOUNT'; end if;

  update public.payments set selected_amount = v_running where id = v_payment_id;
  return v_payment_id;
end $$;

create or replace function public.create_manual_payment(
  p_stage_id uuid,
  p_source   public.funding_source,
  p_pdn_ids  uuid[],
  p_reason   text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_payment_id   uuid;
  v_total        numeric(18,2) := 0;
  v_count        integer := 0;
  v_unique_count integer := 0;
  v_reason       text := trim(coalesce(p_reason, ''));
begin
  if public.app_role()::text not in ('finance_letters', 'admin')
     and not public.has_permission('CREATE_PAYMENT') then
    raise exception 'FORBIDDEN';
  end if;

  if length(v_reason) < 3 then
    raise exception 'REASON_REQUIRED';
  end if;

  if p_pdn_ids is null or array_length(p_pdn_ids, 1) is null or array_length(p_pdn_ids, 1) = 0 then
    raise exception 'NO_PDN_SELECTED';
  end if;

  if not exists (select 1 from public.payment_stages where id = p_stage_id and is_active) then
    raise exception 'INVALID_STAGE';
  end if;

  perform pg_advisory_xact_lock(hashtext('emdad:create_payment'));
  perform set_config('emdad.internal', '1', true);

  select count(distinct x) into v_unique_count from unnest(p_pdn_ids) x;

  select count(*), coalesce(sum(amount), 0)
  into v_count, v_total
  from (
    select id, amount
    from public.priced_delivery_notes
    where id = any(p_pdn_ids)
      and status = 'unpaid'
    for update
  ) locked_pdns;

  if v_count <> v_unique_count or v_total <= 0 then
    raise exception 'PDN_NOT_AVAILABLE';
  end if;

  insert into public.payments (
    payment_stage_id,
    funding_source,
    requested_amount,
    selected_amount,
    selection_mode,
    selection_reason,
    created_by
  )
  values (
    p_stage_id,
    p_source,
    v_total,
    v_total,
    'manual',
    v_reason,
    auth.uid()
  )
  returning id into v_payment_id;

  update public.priced_delivery_notes
  set status = 'in_payment',
      payment_id = v_payment_id
  where id = any(p_pdn_ids);

  perform public.log_event(
    'MANUAL_PAYMENT_CREATED',
    v_payment_id::text,
    jsonb_build_object(
      'reason', v_reason,
      'pdn_count', v_count,
      'total_amount', v_total,
      'funding_source', p_source
    )
  );

  return v_payment_id;
end $$;

create or replace function public.forward_payment(p_payment_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role()::text not in ('finance_letters', 'admin')
     and not public.has_permission('FORWARD_PAYMENT')
     and not public.has_permission('CREATE_PAYMENT') then
    raise exception 'FORBIDDEN';
  end if;

  update public.payments
  set status = 'forwarded', forwarded_at = now(), forwarded_by = auth.uid()
  where id = p_payment_id and status = 'draft';
  if not found then raise exception 'PAYMENT_NOT_DRAFT'; end if;
end $$;
