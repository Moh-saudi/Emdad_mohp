-- ================================================================
-- نظام إمداد - الميجريشن 01: الأنواع والبيانات المرجعية
-- Emdad System - Migration 01: Enums and Reference Tables
-- ================================================================

-- ----------------------------------------------------------------
-- 01-enums.sql
-- ----------------------------------------------------------------

create type public.user_role as enum
  ('admin', 'finance_entry', 'contracts', 'finance_letters', 'viewer');

create type public.funding_source as enum ('treasury', 'self_funding');

create type public.pdn_status as enum ('unpaid', 'in_payment', 'paid');

create type public.payment_status as enum
  ('draft', 'forwarded', 'letter_issued', 'cancelled');

-- ----------------------------------------------------------------
-- 02-reference-tables.sql
-- ----------------------------------------------------------------

-- الجهات الفنية (Central Administrations)
create table public.technical_bodies (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  name_ar    text not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- شجرة الفئات (أدوية / مستلزمات / لقاحات وفروعها)
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references public.categories(id) on delete restrict,
  code       text not null unique,
  name_ar    text not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_parent_idx on public.categories(parent_id);

-- السنوات المالية
create table public.fiscal_years (
  id         uuid primary key default gen_random_uuid(),
  label      text not null unique,  -- e.g. '2026/2027'
  start_date date not null,
  end_date   date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date > start_date)
);

-- مراحل الصرف (Ministry of Finance releases ~4 stages per fiscal year)
create table public.payment_stages (
  id             uuid primary key default gen_random_uuid(),
  fiscal_year_id uuid not null references public.fiscal_years(id) on delete restrict,
  stage_number   smallint not null check (stage_number > 0),
  name_ar        text not null,
  start_date     date,
  end_date       date,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (fiscal_year_id, stage_number)
);

-- ----------------------------------------------------------------
-- 03-profiles.sql
-- ----------------------------------------------------------------
-- One profile per Supabase Auth user. Admin creates users via service role.
create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  full_name        text not null,
  role             public.user_role not null default 'viewer',
  technical_body_id uuid references public.technical_bodies(id),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ----------------------------------------------------------------
-- 04-financial-tables.sql
-- ----------------------------------------------------------------

-- طلبات أوامر الإمداد (SOR = Supply Order Request = طلب أمر الإمداد)
create table public.supply_order_requests (
  id              uuid primary key default gen_random_uuid(),
  sor_number      text not null unique,  -- رقم من نظام الجهاز المركزي للمشتريات
  technical_body_id uuid not null references public.technical_bodies(id),
  category_id     uuid not null references public.categories(id),
  total_amount    numeric(18,2) not null check (total_amount > 0),
  request_date    date not null,
  approved_by_name text not null,  -- المعتمد في نظام الجهاز المركزي
  notes           text,
  registered_by   uuid not null references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index sor_body_idx      on public.supply_order_requests(technical_body_id);
create index sor_category_idx  on public.supply_order_requests(category_id);
create index sor_date_idx      on public.supply_order_requests(request_date);

-- المدفوعات (Payments)
create table public.payments (
  id               uuid primary key default gen_random_uuid(),
  payment_number   bigint generated always as identity unique,
  payment_stage_id uuid not null references public.payment_stages(id),
  funding_source   public.funding_source not null,  -- خزانة أو تمويل ذاتي - لا يختلطان أبداً
  requested_amount numeric(18,2) not null check (requested_amount > 0),
  selected_amount  numeric(18,2) not null default 0 check (selected_amount >= 0),
  status           public.payment_status not null default 'draft',
  created_by       uuid not null references public.profiles(id),
  forwarded_at     timestamptz,
  forwarded_by     uuid references public.profiles(id),
  letter_no        text unique,
  letter_issued_at timestamptz,
  letter_issued_by uuid references public.profiles(id),
  cancelled_at     timestamptz,
  cancelled_by     uuid references public.profiles(id),
  cancel_reason    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (selected_amount <= requested_amount)
);
create index payments_status_idx on public.payments(status);
create index payments_stage_idx  on public.payments(payment_stage_id);

-- أذون التسليم المسعّرة (PDN = Priced Delivery Note = إذن التسليم المسعّر)
create table public.priced_delivery_notes (
  id                uuid primary key default gen_random_uuid(),
  pdn_number        text not null unique,
  pdn_date          date not null,
  supplier_name     text not null,
  sor_id            uuid not null references public.supply_order_requests(id) on delete restrict,
  category_id       uuid not null references public.categories(id),
  amount            numeric(18,2) not null check (amount > 0),
  supply_order_date date not null,  -- تاريخ أمر التوريد - مفتاح الترتيب الوحيد في الاختيار الآلي
  status            public.pdn_status not null default 'unpaid',
  payment_id        uuid references public.payments(id),
  created_by        uuid not null references public.profiles(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((status = 'unpaid') = (payment_id is null))
);
create index pdn_sor_idx      on public.priced_delivery_notes(sor_id);
create index pdn_payment_idx  on public.priced_delivery_notes(payment_id);
-- فهرس الاختيار الآلي (oldest-first)
create index pdn_selection_idx on
  public.priced_delivery_notes(supply_order_date, pdn_date, created_at, id)
  where status = 'unpaid';

-- ----------------------------------------------------------------
-- 05-audit-log.sql
-- ----------------------------------------------------------------
-- سجل مراجعة - مضاف فقط لا يمكن تعديله أو حذفه
create table public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor_id    uuid,  -- null للعمليات الآلية
  action      text not null,  -- INSERT | UPDATE | DELETE | LOGIN | LETTER_PRINTED | EXPORT
  table_name  text,
  record_id   uuid,
  old_data    jsonb,
  new_data    jsonb
);
create index audit_at_idx     on public.audit_log(at desc);
create index audit_record_idx on public.audit_log(table_name, record_id);

-- ----------------------------------------------------------------
-- 06-views.sql
-- ----------------------------------------------------------------
-- ملخص طلبات أوامر الإمداد مع حساب المغطى والمتبقي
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
  coalesce(sum(p.amount), 0)::numeric(18,2)                              as covered_amount,
  (s.total_amount - coalesce(sum(p.amount), 0))::numeric(18,2)           as remaining_amount,
  round(coalesce(sum(p.amount), 0) / s.total_amount * 100, 2)            as coverage_pct
from public.supply_order_requests s
left join public.priced_delivery_notes p on p.sor_id = s.id
group by s.id;
