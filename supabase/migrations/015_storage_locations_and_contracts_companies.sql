-- ================================================================
-- نظام إمداد - الميجريشن 15: أماكن التخزين المرجعية وإتاحة الشركات لمسجل الأذون
-- Emdad System - Migration 15: Storage Locations & Contracts Companies Access
-- ================================================================

create table if not exists public.storage_locations (
  id            uuid primary key default gen_random_uuid(),
  name_ar       text not null,
  location_type text not null default 'main' check (location_type in ('main', 'branch')),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists storage_locations_name_ar_ci_unique_idx
  on public.storage_locations (lower(trim(name_ar)));

alter table public.storage_locations enable row level security;

drop policy if exists storage_locations_read on public.storage_locations;
create policy storage_locations_read on public.storage_locations
  for select to authenticated using (true);

drop policy if exists storage_locations_insert on public.storage_locations;
create policy storage_locations_insert on public.storage_locations
  for insert to authenticated
  with check (
    public.app_role()::text in ('admin', 'supervisor', 'contracts')
    or public.has_permission('MANAGE_REFERENCE')
  );

drop policy if exists storage_locations_update on public.storage_locations;
create policy storage_locations_update on public.storage_locations
  for update to authenticated
  using (
    public.app_role()::text in ('admin', 'supervisor', 'contracts')
    or public.has_permission('MANAGE_REFERENCE')
  )
  with check (
    public.app_role()::text in ('admin', 'supervisor', 'contracts')
    or public.has_permission('MANAGE_REFERENCE')
  );

alter table public.priced_delivery_notes
  add column if not exists storage_location_id uuid references public.storage_locations(id),
  add column if not exists storage_location_name text;

-- السماح لمسجل الأذون (contracts) بإضافة وتعديل الشركات والموردين
drop policy if exists companies_insert on public.companies;
create policy companies_insert on public.companies
  for insert to authenticated
  with check (
    public.app_role()::text in ('admin', 'supervisor', 'contracts')
    or public.has_permission('MANAGE_REFERENCE')
  );

drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies
  for update to authenticated
  using (
    public.app_role()::text in ('admin', 'supervisor', 'contracts')
    or public.has_permission('MANAGE_REFERENCE')
  )
  with check (
    public.app_role()::text in ('admin', 'supervisor', 'contracts')
    or public.has_permission('MANAGE_REFERENCE')
  );
