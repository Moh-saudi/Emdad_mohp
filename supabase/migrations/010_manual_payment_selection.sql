-- ================================================================
-- نظام إمداد - الميجريشن 10: التجميعة اليدوية لأذون التسليم في مدفوعة
-- Emdad System - Migration 10: Manual PDN Selection for Payments
-- ================================================================

alter table public.payments
  add column if not exists selection_mode text not null default 'auto'
    check (selection_mode in ('auto', 'manual')),
  add column if not exists selection_reason text;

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
  if public.app_role() is distinct from 'contracts'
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

grant execute on function public.create_manual_payment(uuid, public.funding_source, uuid[], text) to authenticated;
