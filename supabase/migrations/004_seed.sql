-- ================================================================
-- نظام إمداد - الميجريشن 04: البيانات الأولية
-- Emdad System - Migration 04: Seed Data
-- ================================================================

-- الفئات الجذرية الثلاث
insert into public.categories (code, name_ar) values
  ('MED', 'أدوية'),
  ('SUP', 'مستلزمات طبية'),
  ('VAC', 'لقاحات')
on conflict (code) do nothing;

-- السنة المالية الحالية
insert into public.fiscal_years (label, start_date, end_date) values
  ('2026/2027', '2026-07-01', '2027-06-30')
on conflict (label) do nothing;
