-- =========================================================================
-- MIGRATION: Account IDs, Safe Archive, Ambiguous Backfill & Atomic Tx RPCs
-- MyKuliahLife Student Financial & Academic OS
-- Backward-compatible: preserves all legacy account_name / to_account_name columns
-- and does NOT delete or overwrite existing user data.
-- =========================================================================

-- 1. ADD archived_at TO accounts (soft-archive for wallets with history)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'accounts' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE public.accounts ADD COLUMN archived_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_accounts_user_archived ON public.accounts(user_id, archived_at);

-- 2. ADD to_account_id & account_id INDEXES TO transactions
-- (account_id already exists in initial schema as UUID REFERENCES public.accounts(id) ON DELETE SET NULL)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'to_account_id'
  ) THEN
    ALTER TABLE public.transactions
      ADD COLUMN to_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON public.transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_to_account_id ON public.transactions(to_account_id);

-- 3. ADD OPTIONAL account_id / paid_account_id TO LINKED MODULE TABLES
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'debts' AND column_name = 'account_id') THEN
    ALTER TABLE public.debts ADD COLUMN account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'fuel_logs' AND column_name = 'account_id') THEN
    ALTER TABLE public.fuel_logs ADD COLUMN account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'maintenance_logs' AND column_name = 'account_id') THEN
    ALTER TABLE public.maintenance_logs ADD COLUMN account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'doctor_visits' AND column_name = 'account_id') THEN
    ALTER TABLE public.doctor_visits ADD COLUMN account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'medications' AND column_name = 'account_id') THEN
    ALTER TABLE public.medications ADD COLUMN account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'bills' AND column_name = 'paid_account_id') THEN
    ALTER TABLE public.bills ADD COLUMN paid_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_debts_account_id ON public.debts(account_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_account_id ON public.fuel_logs(account_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_account_id ON public.maintenance_logs(account_id);
CREATE INDEX IF NOT EXISTS idx_doctor_visits_account_id ON public.doctor_visits(account_id);
CREATE INDEX IF NOT EXISTS idx_medications_account_id ON public.medications(account_id);
CREATE INDEX IF NOT EXISTS idx_bills_paid_account_id ON public.bills(paid_account_id);

-- 4. SAFE NON-AMBIGUOUS BACKFILL (only when exact 1 account matches user_id + lower(btrim(name)))
DO $$
DECLARE
  v_ambiguous_tx INT := 0;
  v_ambiguous_to INT := 0;
BEGIN
  -- transactions.account_id
  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.transactions t
  SET account_id = ua.account_id
  FROM unique_accounts ua
  WHERE t.account_id IS NULL
    AND t.account_name IS NOT NULL
    AND t.user_id = ua.user_id
    AND lower(btrim(t.account_name)) = ua.norm_name;

  -- transactions.to_account_id (for transfers)
  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.transactions t
  SET to_account_id = ua.account_id
  FROM unique_accounts ua
  WHERE t.type = 'transfer'
    AND t.to_account_id IS NULL
    AND t.to_account_name IS NOT NULL
    AND t.user_id = ua.user_id
    AND lower(btrim(t.to_account_name)) = ua.norm_name;

  -- Count remaining ambiguous / unmatched transactions
  SELECT COUNT(*) INTO v_ambiguous_tx
  FROM public.transactions
  WHERE account_id IS NULL;

  SELECT COUNT(*) INTO v_ambiguous_to
  FROM public.transactions
  WHERE type = 'transfer' AND to_account_id IS NULL;

  IF v_ambiguous_tx > 0 OR v_ambiguous_to > 0 THEN
    RAISE NOTICE 'Backfill notice: % transactions still have NULL account_id and % transfers still have NULL to_account_id (ambiguous or deleted wallet). Users will be prompted in UI to pick the wallet before editing/deleting balance.', v_ambiguous_tx, v_ambiguous_to;
  END IF;

  -- Backfill linked tables unambiguously
  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.debts d
  SET account_id = ua.account_id
  FROM unique_accounts ua
  WHERE d.account_id IS NULL AND d.account_name IS NOT NULL
    AND d.user_id = ua.user_id AND lower(btrim(d.account_name)) = ua.norm_name;

  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.fuel_logs fl
  SET account_id = ua.account_id
  FROM unique_accounts ua
  WHERE fl.account_id IS NULL AND fl.account_name IS NOT NULL
    AND fl.user_id = ua.user_id AND lower(btrim(fl.account_name)) = ua.norm_name;

  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.maintenance_logs ml
  SET account_id = ua.account_id
  FROM unique_accounts ua
  WHERE ml.account_id IS NULL AND ml.account_name IS NOT NULL
    AND ml.user_id = ua.user_id AND lower(btrim(ml.account_name)) = ua.norm_name;

  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.doctor_visits dv
  SET account_id = ua.account_id
  FROM unique_accounts ua
  WHERE dv.account_id IS NULL AND dv.account_name IS NOT NULL
    AND dv.user_id = ua.user_id AND lower(btrim(dv.account_name)) = ua.norm_name;

  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.medications m
  SET account_id = ua.account_id
  FROM unique_accounts ua
  WHERE m.account_id IS NULL AND m.account_name IS NOT NULL
    AND m.user_id = ua.user_id AND lower(btrim(m.account_name)) = ua.norm_name;

  WITH unique_accounts AS (
    SELECT user_id, lower(btrim(name)) AS norm_name, MIN(id::text)::uuid AS account_id
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) = 1
  )
  UPDATE public.bills b
  SET paid_account_id = ua.account_id
  FROM unique_accounts ua
  WHERE b.paid_account_id IS NULL AND b.paid_account_name IS NOT NULL
    AND b.user_id = ua.user_id AND lower(btrim(b.paid_account_name)) = ua.norm_name;
END $$;

-- 5. UNIQUE WALLET NAME INDEX ACROSS ALL ACCOUNTS (INCLUDING ARCHIVED)
-- Safely skipped with NOTICE if existing duplicate names are present in production.
DO $$
DECLARE
  v_dup_groups INT := 0;
BEGIN
  SELECT COUNT(*) INTO v_dup_groups
  FROM (
    SELECT user_id, lower(btrim(name))
    FROM public.accounts
    GROUP BY user_id, lower(btrim(name))
    HAVING COUNT(*) > 1
  ) d;

  IF v_dup_groups = 0 THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_user_lower_name_all
      ON public.accounts (user_id, lower(btrim(name)));
  ELSE
    RAISE NOTICE 'Skipped uq_accounts_user_lower_name_all: found % duplicate account name group(s). Rename existing duplicates first, then run: CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_user_lower_name_all ON public.accounts (user_id, lower(btrim(name)));', v_dup_groups;
  END IF;
END $$;

-- =========================================================================
-- 6. ATOMIC TRANSACTION RPC FUNCTIONS (SINGLE DB TRANSACTION, DELTA BALANCE)
-- Deadlock prevention: always lock account rows in ORDER BY id ASC FOR UPDATE
-- Idempotency: verify existing row ownership & payload match, never double-apply delta
-- =========================================================================

-- 6.1 CREATE TRANSACTION (atomic + strict idempotency)
CREATE OR REPLACE FUNCTION public.rpc_create_transaction(
  p_id UUID,
  p_type TEXT,
  p_amount NUMERIC,
  p_category TEXT,
  p_account_id UUID,
  p_to_account_id UUID DEFAULT NULL,
  p_merchant TEXT DEFAULT '-',
  p_note TEXT DEFAULT '',
  p_icon TEXT DEFAULT '💸',
  p_date DATE DEFAULT CURRENT_DATE,
  p_debt_id UUID DEFAULT NULL
)
RETURNS public.transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_existing public.transactions%ROWTYPE;
  v_src_name TEXT;
  v_dst_name TEXT;
  v_norm_to_id UUID;
  v_lock_id UUID;
  v_src_delta NUMERIC := 0;
  v_dst_delta NUMERIC := 0;
  v_inserted public.transactions%ROWTYPE;
  v_debt_owner UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login diperlukan.' USING ERRCODE = '42501';
  END IF;

  IF p_id IS NULL THEN
    RAISE EXCEPTION 'ID transaksi wajib diisi.' USING ERRCODE = '22023';
  END IF;

  IF p_type NOT IN ('expense', 'income', 'transfer', 'debt_out', 'debt_in') THEN
    RAISE EXCEPTION 'Tipe transaksi tidak valid: %', p_type USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal transaksi harus lebih dari 0.' USING ERRCODE = '22023';
  END IF;

  IF p_account_id IS NULL THEN
    RAISE EXCEPTION 'Dompet sumber wajib dipilih.' USING ERRCODE = '22023';
  END IF;

  IF p_type = 'transfer' THEN
    v_norm_to_id := p_to_account_id;
    IF v_norm_to_id IS NULL OR v_norm_to_id = p_account_id THEN
      RAISE EXCEPTION 'Dompet tujuan transfer harus berbeda dan wajib dipilih.' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_norm_to_id := NULL;
  END IF;

  IF p_debt_id IS NOT NULL THEN
    SELECT user_id INTO v_debt_owner FROM public.debts WHERE id = p_debt_id;
    IF v_debt_owner IS NULL OR v_debt_owner <> v_uid THEN
      RAISE EXCEPTION 'Utang/piutang tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Check existing row first (strict idempotency)
  SELECT * INTO v_existing FROM public.transactions WHERE id = p_id FOR UPDATE;
  IF FOUND THEN
    IF v_existing.user_id <> v_uid THEN
      RAISE EXCEPTION 'Konflik ID transaksi: bukan milik pengguna ini.' USING ERRCODE = '42501';
    END IF;
    IF v_existing.type IS DISTINCT FROM p_type
       OR v_existing.amount IS DISTINCT FROM p_amount
       OR v_existing.account_id IS DISTINCT FROM p_account_id
       OR v_existing.to_account_id IS DISTINCT FROM v_norm_to_id
       OR v_existing.category IS DISTINCT FROM p_category
       OR v_existing.date IS DISTINCT FROM p_date
       OR v_existing.debt_id IS DISTINCT FROM p_debt_id THEN
      RAISE EXCEPTION 'Konflik idempotency: ID transaksi % sudah ada dengan isi berbeda.', p_id USING ERRCODE = '23505';
    END IF;
    RETURN v_existing;
  END IF;

  -- Lock account rows in consistent sorted UUID order to prevent deadlocks
  FOR v_lock_id IN
    SELECT DISTINCT acc_id
    FROM unnest(ARRAY[p_account_id, v_norm_to_id]) AS acc_id
    WHERE acc_id IS NOT NULL
    ORDER BY acc_id ASC
  LOOP
    PERFORM 1 FROM public.accounts WHERE id = v_lock_id AND user_id = v_uid FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Dompet % tidak ditemukan atau bukan milik Anda.', v_lock_id USING ERRCODE = '42501';
    END IF;
  END LOOP;

  SELECT name INTO v_src_name FROM public.accounts WHERE id = p_account_id AND user_id = v_uid;
  IF v_norm_to_id IS NOT NULL THEN
    SELECT name INTO v_dst_name FROM public.accounts WHERE id = v_norm_to_id AND user_id = v_uid;
  END IF;

  INSERT INTO public.transactions (
    id, user_id, account_id, to_account_id, account_name, to_account_name,
    type, amount, category, merchant, note, icon, date, debt_id
  )
  VALUES (
    p_id, v_uid, p_account_id, v_norm_to_id, v_src_name, v_dst_name,
    p_type, p_amount, COALESCE(NULLIF(btrim(p_category), ''), 'Lainnya'),
    COALESCE(p_merchant, '-'), COALESCE(p_note, ''), COALESCE(p_icon, '💸'),
    COALESCE(p_date, CURRENT_DATE), p_debt_id
  )
  ON CONFLICT (id) DO NOTHING
  RETURNING * INTO v_inserted;

  -- Concurrent duplicate race check
  IF NOT FOUND THEN
    SELECT * INTO v_existing FROM public.transactions WHERE id = p_id;
    IF v_existing.user_id <> v_uid THEN
      RAISE EXCEPTION 'Konflik ID transaksi: bukan milik pengguna ini.' USING ERRCODE = '42501';
    END IF;
    IF v_existing.type IS DISTINCT FROM p_type
       OR v_existing.amount IS DISTINCT FROM p_amount
       OR v_existing.account_id IS DISTINCT FROM p_account_id
       OR v_existing.to_account_id IS DISTINCT FROM v_norm_to_id
       OR v_existing.category IS DISTINCT FROM p_category
       OR v_existing.date IS DISTINCT FROM p_date
       OR v_existing.debt_id IS DISTINCT FROM p_debt_id THEN
      RAISE EXCEPTION 'Konflik idempotency: ID transaksi % sudah ada dengan isi berbeda.', p_id USING ERRCODE = '23505';
    END IF;
    RETURN v_existing;
  END IF;

  -- Compute and apply atomic balance delta
  IF p_type IN ('expense', 'debt_out') THEN
    v_src_delta := -p_amount;
  ELSIF p_type IN ('income', 'debt_in') THEN
    v_src_delta := p_amount;
  ELSIF p_type = 'transfer' THEN
    v_src_delta := -p_amount;
    v_dst_delta := p_amount;
  END IF;

  IF v_src_delta <> 0 THEN
    UPDATE public.accounts
    SET balance = balance + v_src_delta
    WHERE id = p_account_id AND user_id = v_uid;
  END IF;

  IF v_norm_to_id IS NOT NULL AND v_dst_delta <> 0 THEN
    UPDATE public.accounts
    SET balance = balance + v_dst_delta
    WHERE id = v_norm_to_id AND user_id = v_uid;
  END IF;

  RETURN v_inserted;
END;
$$;

-- 6.2 UPDATE TRANSACTION (atomic delta reversal + reapplication)
CREATE OR REPLACE FUNCTION public.rpc_update_transaction(
  p_id UUID,
  p_type TEXT,
  p_amount NUMERIC,
  p_category TEXT,
  p_account_id UUID,
  p_to_account_id UUID DEFAULT NULL,
  p_merchant TEXT DEFAULT '-',
  p_note TEXT DEFAULT '',
  p_icon TEXT DEFAULT '💸',
  p_date DATE DEFAULT CURRENT_DATE,
  p_debt_id UUID DEFAULT NULL
)
RETURNS public.transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_old public.transactions%ROWTYPE;
  v_norm_to_id UUID;
  v_lock_id UUID;
  v_src_name TEXT;
  v_dst_name TEXT;
  v_updated public.transactions%ROWTYPE;
  v_debt_owner UUID;
  v_delta RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login diperlukan.' USING ERRCODE = '42501';
  END IF;

  IF p_type NOT IN ('expense', 'income', 'transfer', 'debt_out', 'debt_in') THEN
    RAISE EXCEPTION 'Tipe transaksi tidak valid: %', p_type USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal transaksi harus lebih dari 0.' USING ERRCODE = '22023';
  END IF;

  IF p_account_id IS NULL THEN
    RAISE EXCEPTION 'Dompet sumber wajib dipilih.' USING ERRCODE = '22023';
  END IF;

  IF p_type = 'transfer' THEN
    v_norm_to_id := p_to_account_id;
    IF v_norm_to_id IS NULL OR v_norm_to_id = p_account_id THEN
      RAISE EXCEPTION 'Dompet tujuan transfer harus berbeda dan wajib dipilih.' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_norm_to_id := NULL;
  END IF;

  SELECT * INTO v_old FROM public.transactions WHERE id = p_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan atau bukan milik Anda.' USING ERRCODE = 'P0002';
  END IF;

  IF v_old.account_id IS NULL OR (v_old.type = 'transfer' AND v_old.to_account_id IS NULL) THEN
    RAISE EXCEPTION 'Transaksi lama ini belum terhubung ke ID dompet yang pasti. Pilih dompetnya terlebih dahulu sebelum mengubah transaksi.' USING ERRCODE = '22023';
  END IF;

  IF p_debt_id IS NOT NULL THEN
    SELECT user_id INTO v_debt_owner FROM public.debts WHERE id = p_debt_id;
    IF v_debt_owner IS NULL OR v_debt_owner <> v_uid THEN
      RAISE EXCEPTION 'Utang/piutang tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Lock all involved accounts (old + new) in sorted UUID order to avoid deadlock
  FOR v_lock_id IN
    SELECT DISTINCT acc_id
    FROM unnest(ARRAY[v_old.account_id, v_old.to_account_id, p_account_id, v_norm_to_id]) AS acc_id
    WHERE acc_id IS NOT NULL
    ORDER BY acc_id ASC
  LOOP
    PERFORM 1 FROM public.accounts WHERE id = v_lock_id AND user_id = v_uid FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Dompet % tidak ditemukan atau bukan milik Anda.', v_lock_id USING ERRCODE = '42501';
    END IF;
  END LOOP;

  SELECT name INTO v_src_name FROM public.accounts WHERE id = p_account_id AND user_id = v_uid;
  IF v_norm_to_id IS NOT NULL THEN
    SELECT name INTO v_dst_name FROM public.accounts WHERE id = v_norm_to_id AND user_id = v_uid;
  END IF;

  -- Aggregate net delta per account_id (reverse old + apply new)
  FOR v_delta IN
    SELECT acc_id, SUM(delta) AS net_delta
    FROM (
      -- Reverse old source
      SELECT v_old.account_id AS acc_id,
        CASE
          WHEN v_old.type IN ('expense', 'debt_out', 'transfer') THEN v_old.amount
          WHEN v_old.type IN ('income', 'debt_in') THEN -v_old.amount
          ELSE 0
        END AS delta
      UNION ALL
      -- Reverse old destination
      SELECT v_old.to_account_id AS acc_id,
        CASE WHEN v_old.type = 'transfer' AND v_old.to_account_id IS NOT NULL THEN -v_old.amount ELSE 0 END AS delta
      UNION ALL
      -- Apply new source
      SELECT p_account_id AS acc_id,
        CASE
          WHEN p_type IN ('expense', 'debt_out', 'transfer') THEN -p_amount
          WHEN p_type IN ('income', 'debt_in') THEN p_amount
          ELSE 0
        END AS delta
      UNION ALL
      -- Apply new destination
      SELECT v_norm_to_id AS acc_id,
        CASE WHEN p_type = 'transfer' AND v_norm_to_id IS NOT NULL THEN p_amount ELSE 0 END AS delta
    ) raw_deltas
    WHERE acc_id IS NOT NULL
    GROUP BY acc_id
    HAVING SUM(delta) <> 0
    ORDER BY acc_id ASC
  LOOP
    UPDATE public.accounts
    SET balance = balance + v_delta.net_delta
    WHERE id = v_delta.acc_id AND user_id = v_uid;
  END LOOP;

  UPDATE public.transactions
  SET
    type = p_type,
    amount = p_amount,
    category = COALESCE(NULLIF(btrim(p_category), ''), category),
    account_id = p_account_id,
    to_account_id = v_norm_to_id,
    account_name = v_src_name,
    to_account_name = v_dst_name,
    merchant = COALESCE(p_merchant, '-'),
    note = COALESCE(p_note, ''),
    icon = COALESCE(p_icon, icon),
    date = COALESCE(p_date, date),
    debt_id = p_debt_id
  WHERE id = p_id AND user_id = v_uid
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 6.3 DELETE TRANSACTION (atomic delta reversal)
CREATE OR REPLACE FUNCTION public.rpc_delete_transaction(
  p_id UUID,
  p_rollback_balance BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_old public.transactions%ROWTYPE;
  v_lock_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login diperlukan.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_old FROM public.transactions WHERE id = p_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    -- Idempotent delete: already deleted for this user
    RETURN jsonb_build_object('deleted', false, 'id', p_id, 'already_absent', true);
  END IF;

  IF p_rollback_balance THEN
    IF v_old.account_id IS NULL OR (v_old.type = 'transfer' AND v_old.to_account_id IS NULL) THEN
      RAISE EXCEPTION 'Transaksi lama ini belum terhubung ke ID dompet yang pasti. Pilih dompetnya terlebih dahulu sebelum menghapus dengan pengembalian saldo.' USING ERRCODE = '22023';
    END IF;

    FOR v_lock_id IN
      SELECT DISTINCT acc_id
      FROM unnest(ARRAY[v_old.account_id, v_old.to_account_id]) AS acc_id
      WHERE acc_id IS NOT NULL
      ORDER BY acc_id ASC
    LOOP
      PERFORM 1 FROM public.accounts WHERE id = v_lock_id AND user_id = v_uid FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Dompet % tidak ditemukan atau bukan milik Anda.', v_lock_id USING ERRCODE = '42501';
      END IF;
    END LOOP;

    IF v_old.type IN ('expense', 'debt_out', 'transfer') THEN
      UPDATE public.accounts SET balance = balance + v_old.amount
      WHERE id = v_old.account_id AND user_id = v_uid;
    ELSIF v_old.type IN ('income', 'debt_in') THEN
      UPDATE public.accounts SET balance = balance - v_old.amount
      WHERE id = v_old.account_id AND user_id = v_uid;
    END IF;

    IF v_old.type = 'transfer' AND v_old.to_account_id IS NOT NULL THEN
      UPDATE public.accounts SET balance = balance - v_old.amount
      WHERE id = v_old.to_account_id AND user_id = v_uid;
    END IF;
  END IF;

  DELETE FROM public.transactions WHERE id = p_id AND user_id = v_uid;

  RETURN jsonb_build_object('deleted', true, 'id', p_id, 'rolled_back', p_rollback_balance);
END;
$$;

-- 6.4 RESOLVE AMBIGUOUS LEGACY TRANSACTION ACCOUNT (link ID without altering balance)
CREATE OR REPLACE FUNCTION public.rpc_resolve_transaction_account(
  p_id UUID,
  p_account_id UUID,
  p_to_account_id UUID DEFAULT NULL
)
RETURNS public.transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_old public.transactions%ROWTYPE;
  v_src_name TEXT;
  v_dst_name TEXT;
  v_norm_to_id UUID;
  v_updated public.transactions%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login diperlukan.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_old FROM public.transactions WHERE id = p_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan atau bukan milik Anda.' USING ERRCODE = 'P0002';
  END IF;

  SELECT name INTO v_src_name FROM public.accounts WHERE id = p_account_id AND user_id = v_uid;
  IF v_src_name IS NULL THEN
    RAISE EXCEPTION 'Dompet sumber tidak valid.' USING ERRCODE = '42501';
  END IF;

  IF v_old.type = 'transfer' THEN
    IF p_to_account_id IS NULL OR p_to_account_id = p_account_id THEN
      RAISE EXCEPTION 'Dompet tujuan transfer wajib berbeda dari dompet sumber.' USING ERRCODE = '22023';
    END IF;
    SELECT name INTO v_dst_name FROM public.accounts WHERE id = p_to_account_id AND user_id = v_uid;
    IF v_dst_name IS NULL THEN
      RAISE EXCEPTION 'Dompet tujuan tidak valid.' USING ERRCODE = '42501';
    END IF;
    v_norm_to_id := p_to_account_id;
  ELSE
    v_norm_to_id := NULL;
    v_dst_name := NULL;
  END IF;

  UPDATE public.transactions
  SET
    account_id = p_account_id,
    to_account_id = v_norm_to_id,
    account_name = v_src_name,
    to_account_name = v_dst_name
  WHERE id = p_id AND user_id = v_uid
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 7. LOCK DOWN FUNCTION PERMISSIONS (authenticated ONLY — never anon/public)
REVOKE EXECUTE ON FUNCTION public.rpc_create_transaction(UUID, TEXT, NUMERIC, TEXT, UUID, UUID, TEXT, TEXT, TEXT, DATE, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_update_transaction(UUID, TEXT, NUMERIC, TEXT, UUID, UUID, TEXT, TEXT, TEXT, DATE, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_delete_transaction(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_resolve_transaction_account(UUID, UUID, UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_create_transaction(UUID, TEXT, NUMERIC, TEXT, UUID, UUID, TEXT, TEXT, TEXT, DATE, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_transaction(UUID, TEXT, NUMERIC, TEXT, UUID, UUID, TEXT, TEXT, TEXT, DATE, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_transaction(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_resolve_transaction_account(UUID, UUID, UUID) TO authenticated;
