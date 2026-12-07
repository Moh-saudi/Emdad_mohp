-- ================================================================
-- نظام إمداد - الميجريشن 20: فهارس الأداء والبحث السريع (+10,000 سجل)
-- Emdad System - Migration 20: Scale Indexes & pg_trgm Search
-- ================================================================

create extension if not exists pg_trgm;

-- فهارس البحث النصي السريع (ILIKE '%...%') على طلبات الإمداد وأذون التسليم
create index if not exists sor_number_trgm_idx
  on public.supply_order_requests using gin (sor_number gin_trgm_ops);

create index if not exists sor_contract_desc_trgm_idx
  on public.supply_order_requests using gin (contract_description gin_trgm_ops)
  where contract_description is not null;

create index if not exists sor_approved_by_trgm_idx
  on public.supply_order_requests using gin (approved_by_name gin_trgm_ops);

create index if not exists pdn_number_trgm_idx
  on public.priced_delivery_notes using gin (pdn_number gin_trgm_ops);

create index if not exists pdn_supplier_trgm_idx
  on public.priced_delivery_notes using gin (supplier_name gin_trgm_ops);

-- فهرس مركب لتسريع الفرز والتصفية في صفحة طلبات الإمداد
create index if not exists sor_payment_type_sort_idx
  on public.supply_order_requests (payment_type, request_date desc nulls last, created_at desc);
