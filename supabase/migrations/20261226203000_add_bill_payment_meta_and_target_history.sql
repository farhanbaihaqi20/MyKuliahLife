-- =========================================================================
-- MIGRATION: Add payment metadata to bills & deposit history to savings_targets
-- MyKuliahLife Student Financial OS
-- =========================================================================

DO $$
BEGIN
  -- Bills payment metadata
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bills' AND column_name = 'paid_at'
  ) THEN
    ALTER TABLE public.bills ADD COLUMN paid_at TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bills' AND column_name = 'paid_account_name'
  ) THEN
    ALTER TABLE public.bills ADD COLUMN paid_account_name TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bills' AND column_name = 'paid_amount'
  ) THEN
    ALTER TABLE public.bills ADD COLUMN paid_amount NUMERIC;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bills' AND column_name = 'paid_transaction_id'
  ) THEN
    ALTER TABLE public.bills
      ADD COLUMN paid_transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL;
  END IF;

  -- Savings targets deposit history
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'savings_targets' AND column_name = 'history'
  ) THEN
    ALTER TABLE public.savings_targets
      ADD COLUMN history JSONB NOT NULL DEFAULT '[]'::jsonb;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bills_paid_transaction_id ON public.bills(paid_transaction_id);
