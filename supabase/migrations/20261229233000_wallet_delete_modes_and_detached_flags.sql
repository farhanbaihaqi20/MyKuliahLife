-- =========================================================================
-- MIGRATION: Wallet Delete Modes (Unlink / Cascade) & Detached Account Flags
-- MyKuliahLife Student Financial & Academic OS
-- Backward-compatible: adds default-FALSE boolean flags and atomic RPC.
-- Does NOT delete or alter any existing user data.
-- =========================================================================

-- 1. ADD DETACHED ACCOUNT FLAGS TO transactions
-- Distinguishes intentional permanent wallet deletion (source_account_deleted = TRUE)
-- from ambiguous legacy rows (account_id IS NULL AND source_account_deleted = FALSE).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'source_account_deleted'
  ) THEN
    ALTER TABLE public.transactions
      ADD COLUMN source_account_deleted BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'to_account_deleted'
  ) THEN
    ALTER TABLE public.transactions
      ADD COLUMN to_account_deleted BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- 2. UPDATE rpc_delete_transaction TO HANDLE DETACHED WALLETS SAFELY
-- Never throws ambiguous-wallet error or rolls back a deleted wallet side.
-- If a transfer still has one live wallet side, rolls back only the live side.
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
  v_src_live BOOLEAN;
  v_dst_live BOOLEAN;
  v_lock_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login diperlukan.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_old FROM public.transactions WHERE id = p_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('deleted', false, 'id', p_id, 'already_absent', true);
  END IF;

  IF p_rollback_balance THEN
    -- Block ONLY genuinely ambiguous legacy transactions (NULL ID AND NOT deleted)
    IF (v_old.account_id IS NULL AND NOT COALESCE(v_old.source_account_deleted, FALSE))
       OR (v_old.type = 'transfer' AND v_old.to_account_id IS NULL AND NOT COALESCE(v_old.to_account_deleted, FALSE)) THEN
      RAISE EXCEPTION 'Transaksi lama ini belum terhubung ke ID dompet yang pasti. Pilih dompetnya terlebih dahulu sebelum menghapus dengan pengembalian saldo.' USING ERRCODE = '22023';
    END IF;

    v_src_live := v_old.account_id IS NOT NULL AND NOT COALESCE(v_old.source_account_deleted, FALSE);
    v_dst_live := v_old.type = 'transfer' AND v_old.to_account_id IS NOT NULL AND NOT COALESCE(v_old.to_account_deleted, FALSE);

    -- Lock live account rows in deterministic ID order to avoid deadlocks
    FOR v_lock_id IN
      SELECT DISTINCT acc_id
      FROM unnest(ARRAY[
        CASE WHEN v_src_live THEN v_old.account_id ELSE NULL END,
        CASE WHEN v_dst_live THEN v_old.to_account_id ELSE NULL END
      ]) AS acc_id
      WHERE acc_id IS NOT NULL
      ORDER BY acc_id ASC
    LOOP
      PERFORM 1 FROM public.accounts WHERE id = v_lock_id AND user_id = v_uid FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Dompet % tidak ditemukan atau bukan milik Anda.', v_lock_id USING ERRCODE = '42501';
      END IF;
    END LOOP;

    IF v_src_live THEN
      IF v_old.type IN ('expense', 'debt_out', 'transfer') THEN
        UPDATE public.accounts SET balance = balance + v_old.amount
        WHERE id = v_old.account_id AND user_id = v_uid;
      ELSIF v_old.type IN ('income', 'debt_in') THEN
        UPDATE public.accounts SET balance = balance - v_old.amount
        WHERE id = v_old.account_id AND user_id = v_uid;
      END IF;
    END IF;

    IF v_dst_live THEN
      UPDATE public.accounts SET balance = balance - v_old.amount
      WHERE id = v_old.to_account_id AND user_id = v_uid;
    END IF;
  END IF;

  DELETE FROM public.transactions WHERE id = p_id AND user_id = v_uid;

  RETURN jsonb_build_object('deleted', true, 'id', p_id, 'rolled_back', p_rollback_balance);
END;
$$;

-- 3. ATOMIC DELETE ACCOUNT WITH MODE ('strict' | 'unlink' | 'cascade')
-- Single DB transaction: validates ownership, preserves counter-party transfer balances,
-- marks detached transactions cleanly, unlinks linked modules, promotes primary if needed.
CREATE OR REPLACE FUNCTION public.rpc_delete_account_with_mode(
  p_account_id UUID,
  p_mode TEXT DEFAULT 'strict',
  p_transfer_to_account_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_acc public.accounts%ROWTYPE;
  v_mode TEXT := lower(btrim(COALESCE(p_mode, 'strict')));
  v_deleted_label TEXT;
  v_linked_tx INT := 0;
  v_linked_other INT := 0;
  v_active_others INT := 0;
  v_promoted_id UUID := NULL;
  v_unlinked_count INT := 0;
  v_deleted_tx_count INT := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login diperlukan.' USING ERRCODE = '42501';
  END IF;

  IF v_mode NOT IN ('strict', 'unlink', 'cascade') THEN
    RAISE EXCEPTION 'Mode penghapusan dompet tidak valid: %', p_mode USING ERRCODE = '22023';
  END IF;

  -- Lock target account row
  SELECT * INTO v_acc FROM public.accounts WHERE id = p_account_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('deleted', false, 'id', p_account_id, 'already_absent', true);
  END IF;

  -- Check remaining active wallets
  SELECT COUNT(*) INTO v_active_others
  FROM public.accounts
  WHERE user_id = v_uid AND id <> p_account_id AND archived_at IS NULL;

  IF v_acc.archived_at IS NULL AND v_active_others = 0 THEN
    RAISE EXCEPTION 'Kamu harus memiliki minimal satu dompet aktif.' USING ERRCODE = '22023';
  END IF;

  -- Count linked records
  SELECT COUNT(*) INTO v_linked_tx
  FROM public.transactions
  WHERE user_id = v_uid AND (account_id = p_account_id OR (type = 'transfer' AND to_account_id = p_account_id));

  SELECT (
    (SELECT COUNT(*) FROM public.debts WHERE user_id = v_uid AND account_id = p_account_id) +
    (SELECT COUNT(*) FROM public.bills WHERE user_id = v_uid AND paid_account_id = p_account_id) +
    (SELECT COUNT(*) FROM public.fuel_logs WHERE user_id = v_uid AND account_id = p_account_id) +
    (SELECT COUNT(*) FROM public.maintenance_logs WHERE user_id = v_uid AND account_id = p_account_id) +
    (SELECT COUNT(*) FROM public.doctor_visits WHERE user_id = v_uid AND account_id = p_account_id) +
    (SELECT COUNT(*) FROM public.medications WHERE user_id = v_uid AND account_id = p_account_id)
  ) INTO v_linked_other;

  IF v_mode = 'strict' AND (v_linked_tx + v_linked_other) > 0 THEN
    RAISE EXCEPTION 'Dompet masih memiliki % catatan terkait.', (v_linked_tx + v_linked_other) USING ERRCODE = '22023';
  END IF;

  v_deleted_label := CASE
    WHEN right(btrim(v_acc.name), 9) = '(Dihapus)' THEN btrim(v_acc.name)
    ELSE btrim(v_acc.name) || ' (Dihapus)'
  END;

  -- Optionally transfer remaining balance to another active wallet (kept for API symmetry)
  IF p_transfer_to_account_id IS NOT NULL AND p_transfer_to_account_id <> p_account_id AND v_acc.balance <> 0 THEN
    PERFORM 1 FROM public.accounts WHERE id = p_transfer_to_account_id AND user_id = v_uid AND archived_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Dompet tujuan transfer tidak valid atau sedang diarsipkan.' USING ERRCODE = '22023';
    END IF;
    UPDATE public.accounts
    SET balance = balance + v_acc.balance
    WHERE id = p_transfer_to_account_id AND user_id = v_uid;
  END IF;

  IF v_mode = 'unlink' THEN
    UPDATE public.transactions
    SET account_id = NULL,
        source_account_deleted = TRUE,
        account_name = v_deleted_label
    WHERE user_id = v_uid AND account_id = p_account_id;
    GET DIAGNOSTICS v_unlinked_count = ROW_COUNT;

    UPDATE public.transactions
    SET to_account_id = NULL,
        to_account_deleted = TRUE,
        to_account_name = v_deleted_label
    WHERE user_id = v_uid AND type = 'transfer' AND to_account_id = p_account_id;

  ELSIF v_mode = 'cascade' THEN
    -- Keep transfer records intact on the surviving wallet side WITHOUT altering surviving wallet balance
    UPDATE public.transactions
    SET account_id = NULL,
        source_account_deleted = TRUE,
        account_name = v_deleted_label
    WHERE user_id = v_uid
      AND type = 'transfer'
      AND account_id = p_account_id
      AND to_account_id IS NOT NULL
      AND to_account_id <> p_account_id;

    UPDATE public.transactions
    SET to_account_id = NULL,
        to_account_deleted = TRUE,
        to_account_name = v_deleted_label
    WHERE user_id = v_uid
      AND type = 'transfer'
      AND to_account_id = p_account_id
      AND account_id IS NOT NULL
      AND account_id <> p_account_id;

    -- Delete non-transfer transactions (and self-transfers / transfers where both sides are gone)
    DELETE FROM public.transactions
    WHERE user_id = v_uid
      AND (
        (type <> 'transfer' AND account_id = p_account_id)
        OR (type = 'transfer' AND account_id = p_account_id AND (to_account_id IS NULL OR to_account_id = p_account_id))
        OR (type = 'transfer' AND to_account_id = p_account_id AND (account_id IS NULL OR account_id = p_account_id))
      );
    GET DIAGNOSTICS v_deleted_tx_count = ROW_COUNT;
  END IF;

  -- Preserve linked module records as historical snapshots (ON DELETE SET NULL + explicit snapshot name)
  UPDATE public.debts SET account_id = NULL, account_name = COALESCE(NULLIF(btrim(account_name), ''), v_deleted_label)
  WHERE user_id = v_uid AND account_id = p_account_id;

  UPDATE public.bills SET paid_account_id = NULL, paid_account_name = COALESCE(NULLIF(btrim(paid_account_name), ''), v_deleted_label)
  WHERE user_id = v_uid AND paid_account_id = p_account_id;

  UPDATE public.fuel_logs SET account_id = NULL, account_name = COALESCE(NULLIF(btrim(account_name), ''), v_deleted_label)
  WHERE user_id = v_uid AND account_id = p_account_id;

  UPDATE public.maintenance_logs SET account_id = NULL, account_name = COALESCE(NULLIF(btrim(account_name), ''), v_deleted_label)
  WHERE user_id = v_uid AND account_id = p_account_id;

  UPDATE public.doctor_visits SET account_id = NULL, account_name = COALESCE(NULLIF(btrim(account_name), ''), v_deleted_label)
  WHERE user_id = v_uid AND account_id = p_account_id;

  UPDATE public.medications SET account_id = NULL, account_name = COALESCE(NULLIF(btrim(account_name), ''), v_deleted_label)
  WHERE user_id = v_uid AND account_id = p_account_id;

  -- Promote next active account if deleted account was primary
  IF v_acc.is_primary AND v_active_others > 0 THEN
    SELECT id INTO v_promoted_id
    FROM public.accounts
    WHERE user_id = v_uid AND id <> p_account_id AND archived_at IS NULL
    ORDER BY created_at ASC, id ASC
    LIMIT 1;

    IF v_promoted_id IS NOT NULL THEN
      UPDATE public.accounts SET is_primary = TRUE WHERE id = v_promoted_id AND user_id = v_uid;
    END IF;
  END IF;

  DELETE FROM public.accounts WHERE id = p_account_id AND user_id = v_uid;

  RETURN jsonb_build_object(
    'deleted', true,
    'id', p_account_id,
    'mode', v_mode,
    'unlinked_transactions', v_unlinked_count,
    'deleted_transactions', v_deleted_tx_count,
    'promoted_account_id', v_promoted_id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_delete_transaction(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_delete_transaction(UUID, BOOLEAN) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.rpc_delete_account_with_mode(UUID, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_delete_account_with_mode(UUID, TEXT, UUID) TO authenticated;
