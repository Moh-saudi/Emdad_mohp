-- ================================================================
-- نظام إمداد - الميجريشن 03: دوال المدفوعات وسجل الصلاحيات
-- Emdad System - Migration 03: Payment Functions and RLS
-- ================================================================

-- ----------------------------------------------------------------
-- 01-payment-functions.sql
-- ----------------------------------------------------------------

-- دالة مساعدة: دور المستخدم الحالي
create or replace function public.app_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

-- ================================================================
-- create_payment: القلب النابض للنظام
-- الاختيار الآلي للأذون بأقدمية تاريخ أمر التوريد
-- ================================================================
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
  -- فحص الصلاحية
  if public.app_role() is distinct from 'contracts' then raise exception 'FORBIDDEN'; end if;

  -- فحص المبلغ
  if p_requested is null or p_requested <= 0 then raise exception 'INVALID_AMOUNT'; end if;

  -- فحص المرحلة
  if not exists (select 1 from public.payment_stages where id = p_stage_id and is_active) then
    raise exception 'INVALID_STAGE';
  end if;

  -- قفل لمنع تنافس إنشاء المدفوعات
  perform pg_advisory_xact_lock(hashtext('emdad:create_payment'));

  -- تفعيل وضع النظام الداخلي
  perform set_config('emdad.internal', '1', true);

  -- إنشاء سجل المدفوعة
  insert into public.payments(payment_stage_id, funding_source, requested_amount, created_by)
  values (p_stage_id, p_source, round(p_requested, 2), auth.uid())
  returning id into v_payment_id;

  -- ================================================================
  -- الاختيار الآلي: الأقدم أولاً (oldest-first)
  -- ترتيب: supply_order_date → pdn_date → created_at → id
  -- لا تخطي: أول إذن لا يناسب = نهاية الاختيار
  -- ================================================================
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

  -- لا يمكن إنشاء مدفوعة بدون أذون تناسبها
  if v_running = 0 then raise exception 'NO_PDN_FITS_REQUESTED_AMOUNT'; end if;

  -- تحديث المبلغ المحدد فعلياً
  update public.payments set selected_amount = v_running where id = v_payment_id;

  return v_payment_id;
end $$;

-- ================================================================
-- forward_payment: تحويل المدفوعة للشئون المالية
-- ================================================================
create or replace function public.forward_payment(p_payment_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role() is distinct from 'contracts' then raise exception 'FORBIDDEN'; end if;
  update public.payments
  set status = 'forwarded', forwarded_at = now(), forwarded_by = auth.uid()
  where id = p_payment_id and status = 'draft';
  if not found then raise exception 'PAYMENT_NOT_DRAFT'; end if;
end $$;

-- ================================================================
-- issue_payment_letter: إصدار الخطاب الرسمي
-- ================================================================
create or replace function public.issue_payment_letter(p_payment_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_num bigint;
  v_no  text;
begin
  if public.app_role() is distinct from 'finance_letters' then raise exception 'FORBIDDEN'; end if;

  perform set_config('emdad.internal', '1', true);

  select payment_number into v_num from public.payments
  where id = p_payment_id and status = 'forwarded'
  for update;

  if not found then raise exception 'PAYMENT_NOT_FORWARDED'; end if;

  -- رقم الخطاب: EMD-YYYY-NNNNN
  v_no := 'EMD-' || to_char(now() at time zone 'Africa/Cairo', 'YYYY') || '-'
       || lpad(v_num::text, 5, '0');

  update public.payments
  set status          = 'letter_issued',
      letter_no       = v_no,
      letter_issued_at = now(),
      letter_issued_by = auth.uid()
  where id = p_payment_id;

  -- تحديث حالة الأذون إلى "مدفوع"
  update public.priced_delivery_notes
  set status = 'paid'
  where payment_id = p_payment_id;

  return v_no;
end $$;

-- ================================================================
-- cancel_payment: إلغاء المدفوعة (مع إعادة الأذون إلى "غير مدفوع")
-- ================================================================
create or replace function public.cancel_payment(p_payment_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_status public.payment_status;
begin
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'REASON_REQUIRED'; end if;

  select status into v_status from public.payments where id = p_payment_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  -- من يستطيع الإلغاء؟
  if v_status = 'draft' and public.app_role() = 'contracts' then null;
  elsif v_status = 'forwarded' and public.app_role() in ('finance_letters', 'admin') then null;
  else raise exception 'FORBIDDEN_OR_LOCKED';
  end if;

  perform set_config('emdad.internal', '1', true);

  -- إعادة الأذون إلى "غير مدفوع"
  update public.priced_delivery_notes
  set status = 'unpaid', payment_id = null
  where payment_id = p_payment_id;

  update public.payments
  set status        = 'cancelled',
      cancelled_at  = now(),
      cancelled_by  = auth.uid(),
      cancel_reason = trim(p_reason)
  where id = p_payment_id;
end $$;

-- تسجيل الأحداث غير المرتبطة بصفوف (تسجيل دخول، طباعة خطاب، تصدير)
create or replace function public.log_event(
  p_action  text,
  p_record  uuid    default null,
  p_details jsonb   default null
) returns void
language sql security definer set search_path = public as $$
  insert into public.audit_log(actor_id, action, table_name, record_id, new_data)
  values (auth.uid(), p_action, null, p_record, p_details)
$$;

-- إلغاء صلاحيات الوصول المباشر للدوال المالية
revoke execute on function
  public.create_payment(uuid, numeric, public.funding_source),
  public.forward_payment(uuid),
  public.issue_payment_letter(uuid),
  public.cancel_payment(uuid, text),
  public.log_event(text, uuid, jsonb),
  public.app_role()
from public, anon;

-- منح صلاحية التنفيذ للمستخدمين المصادق عليهم فقط
grant execute on function
  public.create_payment(uuid, numeric, public.funding_source),
  public.forward_payment(uuid),
  public.issue_payment_letter(uuid),
  public.cancel_payment(uuid, text),
  public.log_event(text, uuid, jsonb),
  public.app_role()
to authenticated;

-- ----------------------------------------------------------------
-- 02-rls.sql: سياسات Row Level Security
-- ----------------------------------------------------------------

-- تفعيل RLS على جميع الجداول (رفض بالافتراضي)
do $$
declare t text;
begin
  foreach t in array
    array['technical_bodies','categories','fiscal_years','payment_stages','profiles',
          'supply_order_requests','priced_delivery_notes','payments','audit_log']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- إلغاء كل صلاحيات المستخدمين المجهولين
revoke all on all tables in schema public from anon;

-- الجداول المرجعية: كل مستخدم نشط يقرأ، الأدمين فقط يكتب
do $$
declare t text;
begin
  foreach t in array
    array['technical_bodies','categories','fiscal_years','payment_stages']
  loop
    execute format('create policy %I on public.%I for select to authenticated
      using (public.app_role() is not null)', t || '_read', t);
    execute format('create policy %I on public.%I for insert to authenticated
      with check (public.app_role() = ''admin'')', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated
      using (public.app_role() = ''admin'')
      with check (public.app_role() = ''admin'')', t || '_update', t);
  end loop;
end $$;
-- لا سياسة حذف: الصفوف تُوقف فقط (is_active = false)

-- الملفات الشخصية: المستخدم يقرأ ملفه فقط، الأدمين يقرأ ويعدّل الكل
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.app_role() = 'admin');
create policy profiles_update on public.profiles for update to authenticated
  using (public.app_role() = 'admin')
  with check (public.app_role() = 'admin');

-- SOR: الكل يقرأ، finance_entry ينشئ ويعدّل، لا حذف
create policy sor_read on public.supply_order_requests for select to authenticated
  using (public.app_role() is not null);
create policy sor_insert on public.supply_order_requests for insert to authenticated
  with check (public.app_role() = 'finance_entry' and registered_by = auth.uid());
create policy sor_update on public.supply_order_requests for update to authenticated
  using (public.app_role() = 'finance_entry')
  with check (public.app_role() = 'finance_entry');

-- PDN: الكل يقرأ، contracts ينشئ ويعدّل ويحذف (unpaid فقط)
create policy pdn_read on public.priced_delivery_notes for select to authenticated
  using (public.app_role() is not null);
create policy pdn_insert on public.priced_delivery_notes for insert to authenticated
  with check (public.app_role() = 'contracts' and created_by = auth.uid()
              and status = 'unpaid' and payment_id is null);
create policy pdn_update on public.priced_delivery_notes for update to authenticated
  using (public.app_role() = 'contracts' and status = 'unpaid')
  with check (public.app_role() = 'contracts' and status = 'unpaid' and payment_id is null);
create policy pdn_delete on public.priced_delivery_notes for delete to authenticated
  using (public.app_role() = 'contracts' and status = 'unpaid');

-- المدفوعات: قراءة فقط - كل الكتابة عبر الدوال في section 5
create policy payments_read on public.payments for select to authenticated
  using (public.app_role() is not null);
revoke insert, update, delete on public.payments from authenticated;

-- سجل المراجعة: الأدمين يقرأ فقط، لا أحد يكتب مباشرة (triggers + log_event)
create policy audit_read on public.audit_log for select to authenticated
  using (public.app_role() = 'admin');
revoke insert, update, delete on public.audit_log from authenticated;
