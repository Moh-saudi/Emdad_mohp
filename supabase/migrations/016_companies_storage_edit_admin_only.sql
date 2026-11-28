-- ================================================================
-- نظام إمداد - الميجريشن 16: قصر تعديل الشركات وأماكن التخزين على مدير النظام فقط
-- Emdad System - Migration 16: Admin-Only Update on Companies & Storage Locations
-- ================================================================

drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies
  for update to authenticated
  using (public.app_role()::text = 'admin')
  with check (public.app_role()::text = 'admin');

drop policy if exists storage_locations_update on public.storage_locations;
create policy storage_locations_update on public.storage_locations
  for update to authenticated
  using (public.app_role()::text = 'admin')
  with check (public.app_role()::text = 'admin');
