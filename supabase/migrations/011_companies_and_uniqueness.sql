-- ================================================================
-- نظام إمداد - الميجريشن 11: إدارة الشركات ومنع تكرار الأرقام (غير حساس لحالة الأحرف)
-- Emdad System - Migration 11: Companies Table & Case-Insensitive Uniqueness
-- ================================================================

create table if not exists public.companies (
  id          uuid primary key default gen_random_uuid(),
  name_ar     text not null,
  tax_number  text,
  phone       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists companies_name_ar_ci_unique_idx
  on public.companies (lower(trim(name_ar)));

alter table public.companies enable row level security;

drop policy if exists companies_read on public.companies;
create policy companies_read on public.companies
  for select to authenticated using (true);

drop policy if exists companies_insert on public.companies;
create policy companies_insert on public.companies
  for insert to authenticated
  with check (
    public.app_role()::text in ('admin', 'supervisor')
    or public.has_permission('MANAGE_REFERENCE')
  );

drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies
  for update to authenticated
  using (
    public.app_role()::text in ('admin', 'supervisor')
    or public.has_permission('MANAGE_REFERENCE')
  )
  with check (
    public.app_role()::text in ('admin', 'supervisor')
    or public.has_permission('MANAGE_REFERENCE')
  );

alter table public.priced_delivery_notes
  add column if not exists company_id uuid references public.companies(id);

create index if not exists pdn_company_idx
  on public.priced_delivery_notes(company_id);

-- ترحيل أسماء الموردين الحالية إلى جدول الشركات وربطها تلقائياً
insert into public.companies (name_ar)
select distinct trim(supplier_name)
from public.priced_delivery_notes
where trim(coalesce(supplier_name, '')) <> ''
on conflict (lower(trim(name_ar))) do nothing;

alter table public.priced_delivery_notes disable trigger trg_guard_pdn_changes;

update public.priced_delivery_notes pdn
set company_id = c.id
from public.companies c
where pdn.company_id is null
  and lower(trim(pdn.supplier_name)) = lower(trim(c.name_ar));

alter table public.priced_delivery_notes enable trigger trg_guard_pdn_changes;

-- منع تكرار رقم طلب الإمداد ورقم الإذن المسعّر (غير حساس لحالة الأحرف والمسافات)
create unique index if not exists sor_number_ci_unique_idx
  on public.supply_order_requests (lower(trim(sor_number)));

create unique index if not exists pdn_number_ci_unique_idx
  on public.priced_delivery_notes (lower(trim(pdn_number)));
