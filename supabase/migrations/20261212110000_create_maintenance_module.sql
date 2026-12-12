-- =========================================================================
-- MIGRATION: Vehicle Maintenance & Oil Change Tracker
-- Tables: maintenance_schedules & maintenance_logs
-- MyKuliahLife Student Personal OS
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.maintenance_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  component_key TEXT NOT NULL,
  label TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'fluid',
  interval_km INT NOT NULL DEFAULT 2000 CHECK (interval_km >= 0),
  interval_months INT NOT NULL DEFAULT 2 CHECK (interval_months >= 0),
  last_service_km INT,
  last_service_date DATE,
  last_brand TEXT DEFAULT '',
  estimated_cost NUMERIC(15, 2) DEFAULT 0,
  tip TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, component_key)
);

CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  odometer INT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_cost NUMERIC(15, 2) NOT NULL DEFAULT 0,
  workshop_name TEXT DEFAULT '',
  oil_brand TEXT DEFAULT '',
  note TEXT DEFAULT '',
  account_name TEXT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security (RLS)
ALTER TABLE public.maintenance_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Users manage own maintenance_schedules" ON public.maintenance_schedules;
  CREATE POLICY "Users manage own maintenance_schedules" ON public.maintenance_schedules
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users manage own maintenance_logs" ON public.maintenance_logs;
  CREATE POLICY "Users manage own maintenance_logs" ON public.maintenance_logs
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_maintenance_schedules_user ON public.maintenance_schedules(user_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_user_date ON public.maintenance_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_tx ON public.maintenance_logs(transaction_id);
