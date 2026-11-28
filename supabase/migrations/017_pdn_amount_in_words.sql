-- ================================================================
-- نظام إمداد - الميجريشن 17: حفظ تفقيط قيمة إذن التسليم باللغة العربية
-- Emdad System - Migration 17: Save PDN Amount in Arabic Words
-- ================================================================

alter table public.priced_delivery_notes
  add column if not exists amount_in_words text;
