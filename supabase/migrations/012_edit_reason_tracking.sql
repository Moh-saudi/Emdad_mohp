-- ================================================================
-- نظام إمداد - الميجريشن 12: تسجيل سبب التعديل على الطلبات والأذون
-- Emdad System - Migration 12: Edit Reason Tracking on SOR and PDN
-- ================================================================

alter table public.supply_order_requests
  add column if not exists edit_reason text;

alter table public.priced_delivery_notes
  add column if not exists edit_reason text;
