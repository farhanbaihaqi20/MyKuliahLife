/**
 * Pure domain helpers for ID-based wallet & transaction ledger operations.
 * Zero React / Supabase dependencies so it can be unit-tested directly with node --test.
 */

export const normalizeAccountName = (name) => String(name || '').trim().toLowerCase();

export const isAccountArchived = (acc) => Boolean(acc && (acc.archivedAt || acc.archived_at));

export const getActiveAccounts = (accounts = []) =>
  (Array.isArray(accounts) ? accounts : []).filter((a) => !isAccountArchived(a));

export const getArchivedAccounts = (accounts = []) =>
  (Array.isArray(accounts) ? accounts : []).filter((a) => isAccountArchived(a));

/**
 * Dropdown helper: excludes ALL archived wallets.
 * When editing an existing record, pass currentAccountId to keep its own archived wallet visible
 * (labeled "(Diarsipkan)") so the record isn't corrupted while preventing new selections.
 */
export const getSelectableAccounts = (accounts = [], currentAccountId = null) => {
  const list = Array.isArray(accounts) ? accounts : [];
  return list.filter((a) => !isAccountArchived(a) || (currentAccountId && String(a.id) === String(currentAccountId)));
};

/**
 * Validate wallet name uniqueness across ALL wallets (INCLUDING archived wallets),
 * case-insensitive and trimmed.
 */
export const validateAccountName = (accounts = [], candidateName, { excludeId = null } = {}) => {
  const trimmed = String(candidateName || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Nama dompet tidak boleh kosong.' };
  }
  const normalized = normalizeAccountName(trimmed);
  const conflict = (Array.isArray(accounts) ? accounts : []).find(
    (a) =>
      (!excludeId || String(a.id) !== String(excludeId)) &&
      normalizeAccountName(a.name) === normalized
  );
  if (conflict) {
    const suffix = isAccountArchived(conflict) ? ' (sedang diarsipkan)' : '';
    return {
      valid: false,
      error: `Nama dompet "${trimmed}" sudah digunakan${suffix}. Gunakan nama yang berbeda.`,
      conflictAccount: conflict
    };
  }
  return { valid: true, normalizedName: trimmed, error: null };
};

export const validateRestoreAccount = (accounts = [], targetAccount) => {
  if (!targetAccount) {
    return { valid: false, error: 'Dompet tidak ditemukan.' };
  }
  return validateAccountName(accounts, targetAccount.name, { excludeId: targetAccount.id });
};

/**
 * Ensure a list of seed accounts (e.g., Onboarding or Guest Migration) has zero duplicate names
 * (case-insensitive, trimmed). Returns { accounts, duplicates }.
 */
export const validateUniqueAccountBatch = (accounts = []) => {
  const seen = new Set();
  const unique = [];
  const duplicates = [];

  for (const acc of Array.isArray(accounts) ? accounts : []) {
    const norm = normalizeAccountName(acc?.name);
    if (!norm) {
      duplicates.push({ account: acc, reason: 'Nama dompet kosong.' });
      continue;
    }
    if (seen.has(norm)) {
      duplicates.push({ account: acc, reason: `Nama dompet "${String(acc.name).trim()}" duplikat.` });
      continue;
    }
    seen.add(norm);
    unique.push(acc);
  }

  return {
    valid: duplicates.length === 0,
    unique,
    duplicates
  };
};

/**
 * Resolve an account strictly by ID first.
 * Fallback by name ONLY when there is EXACTLY 1 matching account (never guess among duplicates).
 */
export const resolveAccountByIdOrName = (accounts = [], accountId = null, accountName = null) => {
  const list = Array.isArray(accounts) ? accounts : [];
  if (accountId) {
    const byId = list.find((a) => String(a.id) === String(accountId));
    if (byId) return { account: byId, ambiguous: false, notFound: false };
    return { account: null, ambiguous: false, notFound: true };
  }
  if (!accountName) {
    return { account: null, ambiguous: false, notFound: true };
  }
  const norm = normalizeAccountName(accountName);
  const matches = list.filter((a) => normalizeAccountName(a.name) === norm);
  if (matches.length === 1) {
    return { account: matches[0], ambiguous: false, notFound: false };
  }
  if (matches.length > 1) {
    return { account: null, ambiguous: true, notFound: false, matches };
  }
  return { account: null, ambiguous: false, notFound: true };
};

/**
 * Display helper: resolves live wallet name from accounts list via accountId so renaming a wallet
 * immediately updates every historical row WITHOUT rewriting transactions.
 */
export const getAccountDisplayName = (
  accounts = [],
  accountId = null,
  fallbackName = '-',
  { includeArchivedTag = true } = {}
) => {
  const list = Array.isArray(accounts) ? accounts : [];
  if (accountId) {
    const found = list.find((a) => String(a.id) === String(accountId));
    if (found) {
      return includeArchivedTag && isAccountArchived(found)
        ? `${found.name} (Diarsipkan)`
        : found.name;
    }
  }
  return fallbackName || '-';
};

export const formatDeletedAccountLabel = (name) => {
  const base = String(name || 'Dompet').trim();
  if (!base) return 'Dompet (Dihapus)';
  return base.endsWith('(Dihapus)') ? base : `${base} (Dihapus)`;
};

export const isSourceAccountDeleted = (tx) =>
  Boolean(tx && (tx.sourceAccountDeleted || tx.source_account_deleted));

export const isToAccountDeleted = (tx) =>
  Boolean(tx && tx.type === 'transfer' && (tx.toAccountDeleted || tx.to_account_deleted));

export const isDetachedAccountTx = (tx) =>
  isSourceAccountDeleted(tx) || isToAccountDeleted(tx);

export const isTransactionAmbiguous = (tx) => {
  if (!tx) return false;
  if (!tx.accountId && !tx.account_id && !isSourceAccountDeleted(tx)) return true;
  if (tx.type === 'transfer' && !tx.toAccountId && !tx.to_account_id && !isToAccountDeleted(tx)) return true;
  return false;
};

export const getAmbiguousTransactions = (transactions = []) =>
  (Array.isArray(transactions) ? transactions : []).filter(isTransactionAmbiguous);

/**
 * Safely backfill accountId / toAccountId in-memory ONLY when name matches exactly 1 account.
 * Ambiguous or unmatched legacy records keep accountId = null and get needsAccountResolution = true.
 */
export const backfillLocalAccountIds = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object') return snapshot;
  const accounts = Array.isArray(snapshot.accounts) ? snapshot.accounts : [];

  const resolveField = (idVal, nameVal) => {
    if (idVal) return { id: idVal, ambiguous: false };
    if (!nameVal) return { id: null, ambiguous: false };
    const r = resolveAccountByIdOrName(accounts, null, nameVal);
    if (r.account) return { id: r.account.id, ambiguous: false };
    return { id: null, ambiguous: true };
  };

  const transactions = (Array.isArray(snapshot.transactions) ? snapshot.transactions : []).map((t) => {
    const rawFromId = t.accountId || t.account_id || null;
    const rawFromName = t.accountName || t.account_name || null;
    const rawToId = t.type === 'transfer' ? (t.toAccountId || t.to_account_id || null) : null;
    const rawToName = t.type === 'transfer' ? (t.toAccountName || t.to_account_name || null) : null;

    const fromDeleted = isSourceAccountDeleted(t);
    const toDeleted = isToAccountDeleted(t);
    const fromRes = fromDeleted ? { id: null, ambiguous: false } : resolveField(rawFromId, rawFromName);
    const toRes =
      t.type === 'transfer'
        ? (toDeleted ? { id: null, ambiguous: false } : resolveField(rawToId, rawToName))
        : { id: null, ambiguous: false };
    const needsResolution =
      (!fromRes.id && !fromDeleted) ||
      (t.type === 'transfer' && !toRes.id && !toDeleted);

    return {
      ...t,
      accountId: fromRes.id,
      toAccountId: toRes.id,
      accountName: rawFromName,
      toAccountName: rawToName,
      needsAccountResolution: needsResolution
    };
  });

  const debts = (Array.isArray(snapshot.debts) ? snapshot.debts : []).map((d) => {
    const res = resolveField(d.accountId || d.account_id || null, d.accountName || d.account_name || null);
    return { ...d, accountId: res.id };
  });

  const bills = (Array.isArray(snapshot.bills) ? snapshot.bills : []).map((b) => {
    const res = resolveField(b.paidAccountId || b.paid_account_id || null, b.paidAccountName || b.paid_account_name || null);
    return { ...b, paidAccountId: res.id };
  });

  const fuelLogs = (Array.isArray(snapshot.fuelLogs) ? snapshot.fuelLogs : []).map((fl) => {
    const res = resolveField(fl.accountId || fl.account_id || null, fl.accountName || fl.account_name || null);
    return { ...fl, accountId: res.id };
  });

  const maintenanceLogs = (Array.isArray(snapshot.maintenanceLogs) ? snapshot.maintenanceLogs : []).map((ml) => {
    const res = resolveField(ml.accountId || ml.account_id || null, ml.accountName || ml.account_name || null);
    return { ...ml, accountId: res.id };
  });

  const doctorVisits = (Array.isArray(snapshot.doctorVisits) ? snapshot.doctorVisits : []).map((v) => {
    const res = resolveField(v.accountId || v.account_id || null, v.accountName || v.account_name || null);
    return { ...v, accountId: res.id };
  });

  const medications = (Array.isArray(snapshot.medications) ? snapshot.medications : []).map((m) => {
    const res = resolveField(m.accountId || m.account_id || null, m.accountName || m.account_name || null);
    return { ...m, accountId: res.id };
  });

  return {
    ...snapshot,
    accounts: accounts.map((a) => ({
      ...a,
      archivedAt: a.archivedAt || a.archived_at || null
    })),
    transactions,
    debts,
    bills,
    fuelLogs,
    maintenanceLogs,
    doctorVisits,
    medications
  };
};

/**
 * Count all records referencing an account strictly by ID.
 */
export const getLinkedRecordsBreakdown = (state, accId) => {
  if (!state || !accId) {
    return { total: 0, transactions: 0, transfers: 0, nonTransferTx: 0, other: 0 };
  }
  const idStr = String(accId);
  const txs = (Array.isArray(state.transactions) ? state.transactions : []).filter(
    (t) => String(t.accountId || '') === idStr || (t.type === 'transfer' && String(t.toAccountId || '') === idStr)
  );
  const transfers = txs.filter((t) => t.type === 'transfer').length;
  const nonTransferTx = txs.length - transfers;
  const debts = (Array.isArray(state.debts) ? state.debts : []).filter((d) => String(d.accountId || '') === idStr).length;
  const bills = (Array.isArray(state.bills) ? state.bills : []).filter((b) => String(b.paidAccountId || '') === idStr).length;
  const fuel = (Array.isArray(state.fuelLogs) ? state.fuelLogs : []).filter((f) => String(f.accountId || '') === idStr).length;
  const maint = (Array.isArray(state.maintenanceLogs) ? state.maintenanceLogs : []).filter((m) => String(m.accountId || '') === idStr).length;
  const visits = (Array.isArray(state.doctorVisits) ? state.doctorVisits : []).filter((v) => String(v.accountId || '') === idStr).length;
  const meds = (Array.isArray(state.medications) ? state.medications : []).filter((m) => String(m.accountId || '') === idStr).length;
  const other = debts + bills + fuel + maint + visits + meds;
  return {
    total: txs.length + other,
    transactions: txs.length,
    transfers,
    nonTransferTx,
    other
  };
};

export const countLinkedRecordsForAccount = (state, accId) =>
  getLinkedRecordsBreakdown(state, accId).total;

/**
 * Compute pure balance deltas for a transaction, STRICTLY keyed by live accountId / toAccountId.
 * Skips any side whose wallet was permanently deleted (prevents fatality logic on delete/edit).
 */
export const computeTransactionDeltas = (tx, multiplier = 1) => {
  if (!tx) return [];
  const amt = Number(tx.amount) || 0;
  if (!amt) return [];
  const fromId = isSourceAccountDeleted(tx) ? null : (tx.accountId || tx.account_id || null);
  const toId =
    tx.type === 'transfer' && !isToAccountDeleted(tx)
      ? (tx.toAccountId || tx.to_account_id || null)
      : null;

  const deltas = [];
  if (tx.type === 'expense' || tx.type === 'debt_out') {
    if (fromId) deltas.push({ accountId: String(fromId), delta: -amt * multiplier });
  } else if (tx.type === 'income' || tx.type === 'debt_in') {
    if (fromId) deltas.push({ accountId: String(fromId), delta: amt * multiplier });
  } else if (tx.type === 'transfer') {
    if (fromId && toId && String(fromId) === String(toId)) return [];
    if (fromId) deltas.push({ accountId: String(fromId), delta: -amt * multiplier });
    if (toId) deltas.push({ accountId: String(toId), delta: amt * multiplier });
  }
  return deltas;
};

export const applyAccountDeltas = (accounts = [], deltas = [], { markUpdated = true } = {}) => {
  const deltaMap = new Map();
  for (const d of deltas) {
    if (!d || !d.accountId || !Number.isFinite(d.delta) || d.delta === 0) continue;
    const key = String(d.accountId);
    deltaMap.set(key, (deltaMap.get(key) || 0) + d.delta);
  }
  if (deltaMap.size === 0) return accounts;

  return (Array.isArray(accounts) ? accounts : []).map((acc) => {
    const key = String(acc.id);
    if (!deltaMap.has(key)) return acc;
    const delta = deltaMap.get(key);
    return {
      ...acc,
      balance: (Number(acc.balance) || 0) + delta,
      ...(markUpdated ? { updated: 'Baru saja' } : {})
    };
  });
};

export const computeAllocationPercentages = ({ bank = 0, ewallet = 0, cash = 0, other = 0 } = {}) => {
  const entries = [
    { key: 'bank', val: Math.max(0, Number(bank) || 0) },
    { key: 'ewallet', val: Math.max(0, Number(ewallet) || 0) },
    { key: 'cash', val: Math.max(0, Number(cash) || 0) },
    { key: 'other', val: Math.max(0, Number(other) || 0) }
  ];
  const total = entries.reduce((s, e) => s + e.val, 0);
  if (total <= 0) {
    return { bank: 0, ewallet: 0, cash: 0, other: 0, total: 0 };
  }

  const raw = entries.map((e) => {
    const exact = (e.val / total) * 100;
    const floored = Math.floor(exact);
    return { key: e.key, val: e.val, pct: e.val > 0 ? floored : 0, rem: e.val > 0 ? exact - floored : -1 };
  });

  const sumPct = raw.reduce((s, e) => s + e.pct, 0);
  let leftover = Math.round(100 - sumPct);

  // Distribute rounding remainder strictly among positive-balance buckets (never onto Rp 0 buckets)
  const sortedPositive = raw
    .filter((e) => e.val > 0)
    .sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : b.val - a.val));

  for (let i = 0; i < leftover && sortedPositive.length > 0; i += 1) {
    sortedPositive[i % sortedPositive.length].pct += 1;
  }

  const out = { bank: 0, ewallet: 0, cash: 0, other: 0, total };
  for (const e of raw) out[e.key] = e.pct;
  return out;
};

export const formatAllocationPctLabel = (pct, amount = 0) => {
  const numPct = Number(pct) || 0;
  const numAmt = Number(amount) || 0;
  if (numAmt > 0 && numPct === 0) return '<1%';
  return `${numPct}%`;
};

export const applyTransactionBalanceChange = (accounts, tx) => {
  if (isTransactionAmbiguous(tx)) {
    throw new Error('Transaksi tidak memiliki ID dompet yang pasti.');
  }
  return applyAccountDeltas(accounts, computeTransactionDeltas(tx, 1));
};

export const revertTransactionBalanceChange = (accounts, tx) => {
  if (isTransactionAmbiguous(tx)) {
    throw new Error('Transaksi lama belum memiliki ID dompet yang pasti. Pilih dompet terlebih dahulu.');
  }
  return applyAccountDeltas(accounts, computeTransactionDeltas(tx, -1));
};

export const editTransactionBalanceChange = (accounts, oldTx, newTx) => {
  if (isTransactionAmbiguous(oldTx)) {
    throw new Error('Transaksi lama belum memiliki ID dompet yang pasti. Pilih dompet terlebih dahulu.');
  }
  if (isTransactionAmbiguous(newTx)) {
    throw new Error('Dompet tujuan pada transaksi hasil edit wajib valid.');
  }
  const combined = [
    ...computeTransactionDeltas(oldTx, -1),
    ...computeTransactionDeltas(newTx, 1)
  ];
  return applyAccountDeltas(accounts, combined);
};

export const txInvolvesAccount = (tx, accountId) => {
  if (!tx || !accountId) return false;
  const idStr = String(accountId);
  const fromId = tx.accountId || tx.account_id || null;
  const toId = tx.type === 'transfer' ? (tx.toAccountId || tx.to_account_id || null) : null;
  return String(fromId || '') === idStr || String(toId || '') === idStr;
};

export const isTransferFromAccount = (tx, accountId) => {
  if (!tx || tx.type !== 'transfer' || !accountId) return false;
  return String(tx.accountId || tx.account_id || '') === String(accountId);
};

export const isTransferToAccount = (tx, accountId) => {
  if (!tx || tx.type !== 'transfer' || !accountId) return false;
  return String(tx.toAccountId || tx.to_account_id || '') === String(accountId);
};

export const createAccountRecord = (accounts, input, id) => {
  const nameCheck = validateAccountName(accounts, input?.name);
  if (!nameCheck.valid) {
    return { success: false, error: nameCheck.error };
  }
  const activeCount = getActiveAccounts(accounts).length;
  const willBePrimary = Boolean(input?.isPrimary) || activeCount === 0;
  const newAccount = {
    id,
    name: nameCheck.normalizedName,
    type: typeof input?.type === 'string' && input.type.trim() ? input.type.trim() : 'bank',
    balance: Number(input?.balance) || 0,
    isPrimary: willBePrimary,
    icon: input?.icon || '💳',
    color: input?.color || '#1665D8',
    accountNumber: input?.accountNumber || '',
    notes: input?.notes || '',
    archivedAt: null,
    updated: 'Baru saja'
  };
  const nextAccounts = [
    ...(Array.isArray(accounts) ? accounts : []).map((a) => (willBePrimary ? { ...a, isPrimary: false } : a)),
    newAccount
  ];
  return { success: true, account: newAccount, accounts: nextAccounts };
};

export const editAccountRecord = (accounts, accId, updatedFields) => {
  const list = Array.isArray(accounts) ? accounts : [];
  const target = list.find((a) => String(a.id) === String(accId));
  if (!target) {
    return { success: false, error: 'Dompet tidak ditemukan.' };
  }
  const nextName = updatedFields?.name !== undefined ? updatedFields.name : target.name;
  const nameCheck = validateAccountName(list, nextName, { excludeId: accId });
  if (!nameCheck.valid) {
    return { success: false, error: nameCheck.error };
  }
  const safeFields = {
    ...updatedFields,
    name: nameCheck.normalizedName
  };
  // Never overwrite wallet type with undefined/null/empty string during partial edits
  if (typeof safeFields.type !== 'string' || !safeFields.type.trim()) {
    delete safeFields.type;
  } else {
    safeFields.type = safeFields.type.trim();
  }
  const nextAccounts = list.map((a) => {
    if (String(a.id) === String(accId)) {
      return { ...a, ...safeFields };
    }
    if (safeFields.isPrimary) {
      return { ...a, isPrimary: false };
    }
    return a;
  });
  return { success: true, accounts: nextAccounts, fields: safeFields };
};

export const archiveAccountRecord = (accounts, accId, nowIso = new Date().toISOString()) => {
  const list = Array.isArray(accounts) ? accounts : [];
  const target = list.find((a) => String(a.id) === String(accId));
  if (!target) return { success: false, error: 'Dompet tidak ditemukan.' };
  if (isAccountArchived(target)) return { success: true, accounts: list, promotedAccountId: null };

  const activeOthers = list.filter((a) => String(a.id) !== String(accId) && !isAccountArchived(a));
  if (activeOthers.length === 0) {
    return {
      success: false,
      error: 'Kamu harus memiliki minimal satu dompet aktif sebelum mengarsipkan dompet ini.'
    };
  }

  let promotedAccountId = null;
  if (target.isPrimary) {
    promotedAccountId = activeOthers[0].id;
  }

  const nextAccounts = list.map((a) => {
    if (String(a.id) === String(accId)) {
      return { ...a, archivedAt: nowIso, isPrimary: false };
    }
    if (promotedAccountId && String(a.id) === String(promotedAccountId)) {
      return { ...a, isPrimary: true };
    }
    return a;
  });

  return { success: true, accounts: nextAccounts, promotedAccountId };
};

export const restoreAccountRecord = (accounts, accId) => {
  const list = Array.isArray(accounts) ? accounts : [];
  const target = list.find((a) => String(a.id) === String(accId));
  if (!target) return { success: false, error: 'Dompet tidak ditemukan.' };

  const conflictCheck = validateRestoreAccount(list, target);
  if (!conflictCheck.valid) {
    return {
      success: false,
      error: `Tidak dapat memulihkan "${target.name}": ${conflictCheck.error}`
    };
  }

  const nextAccounts = list.map((a) =>
    String(a.id) === String(accId) ? { ...a, archivedAt: null } : a
  );
  return { success: true, accounts: nextAccounts };
};

export const deleteAccountWithMode = (state, accId, { mode = 'strict', transferToAccountId = null } = {}) => {
  const list = Array.isArray(state?.accounts) ? state.accounts : [];
  const idStr = String(accId);
  const target = list.find((a) => String(a.id) === idStr);
  if (!target) return { success: false, error: 'Dompet tidak ditemukan.' };

  const normalizedMode = ['strict', 'unlink', 'cascade'].includes(mode) ? mode : 'strict';
  const breakdown = getLinkedRecordsBreakdown(state, accId);

  if (normalizedMode === 'strict' && breakdown.total > 0) {
    return {
      success: false,
      reason: 'has_transactions',
      linkedCount: breakdown.total,
      breakdown,
      error: `Dompet "${target.name}" masih terhubung dengan ${breakdown.total} catatan.`
    };
  }

  const activeOthers = list.filter((a) => String(a.id) !== idStr && !isAccountArchived(a));
  if (!isAccountArchived(target) && activeOthers.length === 0) {
    return {
      success: false,
      reason: 'last_active',
      error: 'Kamu harus memiliki minimal satu dompet aktif.'
    };
  }

  const deletedLabel = formatDeletedAccountLabel(target.name);
  let unlinkedCount = 0;
  let deletedTxCount = 0;

  let nextTransactions = Array.isArray(state?.transactions) ? [...state.transactions] : [];
  if (normalizedMode === 'unlink') {
    nextTransactions = nextTransactions.map((t) => {
      let updated = t;
      if (String(t.accountId || '') === idStr) {
        unlinkedCount += 1;
        updated = {
          ...updated,
          accountId: null,
          sourceAccountDeleted: true,
          accountName: deletedLabel,
          needsAccountResolution: false
        };
      }
      if (t.type === 'transfer' && String(t.toAccountId || '') === idStr) {
        updated = {
          ...updated,
          toAccountId: null,
          toAccountDeleted: true,
          toAccountName: deletedLabel,
          needsAccountResolution: false
        };
      }
      return updated;
    });
  } else if (normalizedMode === 'cascade') {
    const surviving = [];
    for (const t of nextTransactions) {
      const matchFrom = String(t.accountId || '') === idStr;
      const matchTo = t.type === 'transfer' && String(t.toAccountId || '') === idStr;

      if (!matchFrom && !matchTo) {
        surviving.push(t);
        continue;
      }

      if (t.type === 'transfer') {
        const hasOtherLiveSide =
          (matchFrom && t.toAccountId && String(t.toAccountId) !== idStr) ||
          (matchTo && t.accountId && String(t.accountId) !== idStr);
        if (hasOtherLiveSide) {
          // Keep transfer on surviving counter-party wallet WITHOUT modifying its balance
          surviving.push({
            ...t,
            ...(matchFrom ? { accountId: null, sourceAccountDeleted: true, accountName: deletedLabel } : {}),
            ...(matchTo ? { toAccountId: null, toAccountDeleted: true, toAccountName: deletedLabel } : {}),
            needsAccountResolution: false
          });
          continue;
        }
      }

      deletedTxCount += 1;
    }
    nextTransactions = surviving;
  }

  // Preserve linked module records as historical snapshots with detached accountId
  const unlinkGeneric = (arr) =>
    (Array.isArray(arr) ? arr : []).map((item) =>
      String(item.accountId || '') === idStr
        ? { ...item, accountId: null, accountName: item.accountName ? formatDeletedAccountLabel(item.accountName) : deletedLabel }
        : item
    );

  const nextBills = (Array.isArray(state?.bills) ? state.bills : []).map((b) =>
    String(b.paidAccountId || '') === idStr
      ? { ...b, paidAccountId: null, paidAccountName: b.paidAccountName ? formatDeletedAccountLabel(b.paidAccountName) : deletedLabel }
      : b
  );

  let remainingAccounts = list.filter((a) => String(a.id) !== idStr);

  if (transferToAccountId && String(transferToAccountId) !== idStr && Number(target.balance) !== 0) {
    remainingAccounts = remainingAccounts.map((a) =>
      String(a.id) === String(transferToAccountId)
        ? { ...a, balance: (Number(a.balance) || 0) + (Number(target.balance) || 0) }
        : a
    );
  }

  let promotedAccountId = null;
  if (target.isPrimary && activeOthers.length > 0) {
    promotedAccountId = activeOthers[0].id;
  }

  const nextAccounts = remainingAccounts.map((a) =>
    promotedAccountId && String(a.id) === String(promotedAccountId) ? { ...a, isPrimary: true } : a
  );

  return {
    success: true,
    mode: normalizedMode,
    accounts: nextAccounts,
    transactions: nextTransactions,
    debts: unlinkGeneric(state?.debts),
    bills: nextBills,
    fuelLogs: unlinkGeneric(state?.fuelLogs),
    maintenanceLogs: unlinkGeneric(state?.maintenanceLogs),
    doctorVisits: unlinkGeneric(state?.doctorVisits),
    medications: unlinkGeneric(state?.medications),
    promotedAccountId,
    unlinkedCount,
    deletedTxCount
  };
};

export const deleteAccountRecord = (state, accId) =>
  deleteAccountWithMode(state, accId, { mode: 'strict' });
