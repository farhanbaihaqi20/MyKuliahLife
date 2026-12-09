-- =========================================================================
-- MIGRATION: SehatKu v2.0 — Standalone Wellness & Clinical Companion
-- Menambahkan kolom JSONB opsional pada public.user_wellness
-- 100% backward-compatible dengan data pengguna sebelumnya.
-- =========================================================================

ALTER TABLE public.user_wellness
  ADD COLUMN IF NOT EXISTS daily_habits JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS habit_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS symptom_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS focus_breath_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS wellness_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;
