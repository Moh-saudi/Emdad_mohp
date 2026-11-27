-- ================================================================
-- نظام إمداد - الميجريشن 02: الدوال الآلية (Triggers + Functions)
-- Emdad System - Migration 02: Triggers and Database Functions
-- ================================================================

-- ----------------------------------------------------------------
-- 01-generic-triggers.sql
-- ----------------------------------------------------------------

-- دالة تحديث updated_at تلقائياً
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array
    array['technical_bodies','categories','fiscal_years','payment_stages',
          'profiles','supply_order_requests','priced_delivery_notes','payments']
  loop
    execute format('create trigger trg_updated_at before update on public.%I
      for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- دالة تسجيل المراجعة
create or replace function public.log_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.audit_log(actor_id, action, table_name, record_id, old_data, new_data)
    values (auth.uid(), tg_op, tg_table_name, old.id, to_jsonb(old), null);
    return old;
  elsif tg_op = 'UPDATE' then
    insert into public.audit_log(actor_id, action, table_name, record_id, old_data, new_data)
    values (auth.uid(), tg_op, tg_table_name, new.id, to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into public.audit_log(actor_id, action, table_name, record_id, old_data, new_data)
    values (auth.uid(), tg_op, tg_table_name, new.id, null, to_jsonb(new));
    return new;
  end if;
end $$;

do $$
declare t text;
begin
  foreach t in array
    array['technical_bodies','categories','fiscal_years','payment_stages',
          'profiles','supply_order_requests','priced_delivery_notes','payments']
  loop
    execute format('create trigger trg_audit after insert or update or delete
      on public.%I for each row execute function public.log_audit()', t);
  end loop;
end $$;

-- ----------------------------------------------------------------
-- 02-integrity-triggers.sql
-- ----------------------------------------------------------------

-- إذن التسليم لا يمكن أن يتجاوز إجمالي طلب الإمداد
create or replace function public.enforce_pdn_within_sor_total() returns trigger
language plpgsql as $$
declare v_total numeric(18,2); v_other numeric(18,2);
begin
  select total_amount into v_total
  from public.supply_order_requests where id = new.sor_id for update;  -- يمنع التعامل المتزامن على نفس SOR

  select coalesce(sum(amount), 0) into v_other
  from public.priced_delivery_notes where sor_id = new.sor_id and id <> new.id;

  if v_other + new.amount > v_total then
    raise exception 'PDN_EXCEEDS_SOR_TOTAL'
      using detail = format('remaining=%s attempted=%s', v_total - v_other, new.amount);
  end if;
  return new;
end $$;

create trigger trg_pdn_within_sor_total
  before insert or update of amount, sor_id on public.priced_delivery_notes
  for each row execute function public.enforce_pdn_within_sor_total();

-- حماية أذون التسليم المرتبطة بمدفوعة
-- تحوّل emdad.internal=1 تتيح للدوال المالية تعديل الحالة فقط
create or replace function public.guard_pdn_changes() returns trigger
language plpgsql as $$
begin
  if current_setting('emdad.internal', true) = '1' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'DELETE' then
    if old.status <> 'unpaid' then raise exception 'PDN_LOCKED'; end if;
    return old;
  end if;
  if old.status <> 'unpaid' then raise exception 'PDN_LOCKED'; end if;
  if new.status is distinct from old.status or new.payment_id is distinct from old.payment_id then
    raise exception 'PDN_STATUS_MANAGED_BY_SYSTEM';
  end if;
  return new;
end $$;

create trigger trg_guard_pdn_changes
  before update or delete on public.priced_delivery_notes
  for each row execute function public.guard_pdn_changes();

-- حماية طلبات أوامر الإمداد من التخفيض أو تغيير الرقم
create or replace function public.guard_sor_update() returns trigger
language plpgsql as $$
declare v_covered numeric(18,2);
begin
  select coalesce(sum(amount), 0) into v_covered
  from public.priced_delivery_notes where sor_id = new.id;

  if new.total_amount < v_covered then
    raise exception 'SOR_TOTAL_BELOW_COVERED' using detail = format('covered=%s', v_covered);
  end if;

  if v_covered > 0 and new.sor_number is distinct from old.sor_number then
    raise exception 'SOR_NUMBER_LOCKED';
  end if;
  return new;
end $$;

create trigger trg_guard_sor_update
  before update on public.supply_order_requests
  for each row execute function public.guard_sor_update();
