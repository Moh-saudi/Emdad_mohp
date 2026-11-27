-- ================================================================
-- نظام إمداد - الميجريشن 05: الهيكل التنظيمي الهرمي للجهات الفنية
-- Emdad System - Migration 05: Technical Bodies Hierarchy
-- ================================================================

create type public.technical_body_level as enum (
  'sector',        -- قطاع
  'central_admin', -- إدارة مركزية
  'general_admin', -- إدارة عامة
  'admin',         -- إدارة
  'room',          -- غرفة
  'project',       -- مشروع
  'directorate'    -- مديرية
);

alter table public.technical_bodies
  add column if not exists parent_id uuid references public.technical_bodies(id) on delete restrict,
  add column if not exists body_level public.technical_body_level not null default 'sector';

create index if not exists technical_bodies_parent_idx
  on public.technical_bodies(parent_id);
