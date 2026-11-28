-- ================================================================
-- نظام إمداد - الميجريشن 18: جعل تاريخ أمر التوريد اختيارياً على إذن التسليم
-- Emdad System - Migration 18: Make supply_order_date Optional on PDN
-- ================================================================

alter table public.priced_delivery_notes
  alter column supply_order_date drop not null;
