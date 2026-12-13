-- ===========================================================
-- 022_warehouse_entry_role.sql
-- إضافة دور "موظف تحديد المخازن" (warehouse_entry) لربط المخازن
-- بأذون التسليم المسعّرة المسجلة
-- ===========================================================

alter type public.user_role add value if not exists 'warehouse_entry';
