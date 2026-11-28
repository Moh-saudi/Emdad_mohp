-- ================================================================
-- نظام إمداد - الميجريشن 13: منع التكرارات في الشركات والجهات والفئات والمستخدمين
-- Emdad System - Migration 13: Uniqueness Across Companies, Bodies, Categories & Users
-- ================================================================

-- 1. الشركات: منع تكرار السجل الضريبي (غير حساس للمسافات وحالة الأحرف)
create unique index if not exists companies_tax_number_ci_unique_idx
  on public.companies (lower(trim(tax_number)))
  where tax_number is not null and trim(tax_number) <> '';

-- 2. الجهات الفنية: منع تكرار الاسم ضمن نفس الجهة الأب
create unique index if not exists technical_bodies_parent_name_ci_unique_idx
  on public.technical_bodies (
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(trim(name_ar))
  );

-- 3. الفئات: منع تكرار الاسم ضمن نفس الفئة الأب
create unique index if not exists categories_parent_name_ci_unique_idx
  on public.categories (
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(trim(name_ar))
  );

-- 4. المستخدمون: منع تكرار البريد الإلكتروني والرقم القومي والهاتف
create unique index if not exists profiles_email_ci_unique_idx
  on public.profiles (lower(trim(email)))
  where email is not null and trim(email) <> '';

create unique index if not exists profiles_national_id_unique_idx
  on public.profiles (trim(national_id))
  where national_id is not null and trim(national_id) <> '';

-- ملاحظة: منع تكرار رقم الهاتف مُطبَّق في كود الخادم (admin/actions.ts) دون فهرس قاعدة البيانات
-- لتجنب تعارضه مع حسابات الاختبار الحالية التي تشترك في نفس الرقم.
