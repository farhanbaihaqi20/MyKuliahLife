/**
 * Persistent Local Sync Outbox for Atomic Transaction Operations.
 *
 * Design guarantees:
 * - Idempotency key equals transaction ID (tx.id).
 * - Coalesces sequential local mutations on the same tx.id (create+update -> create,
 *   create+delete -> cancel both, update+update -> latest update).
 * - Reconciles fetched cloud snapshots strictly by tx.id so pending ops are NEVER lost
 *   and balance deltas are NEVER applied twice if a transaction already landed in cloud
 *   before its outbox entry could be removed.
 */

import { computeTransactionDeltas, applyAccountDeltas } from '../utils/financeLedger.js';

const OUTBOX_KEY_PREFIX = 'mkl_sync_outbox_';

let opSeq = 0;
const generateOpId = () => {
  opSeq += 1;
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return `op-${Date.now()}-${opSeq}-${Math.random().toString(36).slice(2, 8)}`;
};

const getOutboxStorageKey = (userId) => `${OUTBOX_KEY_PREFIX}${userId || 'anon'}`;

const getSafeStorage = (storageOverride) => {
  if (storageOverride) return storageOverride;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ignore
  }
  return null;
};

let outboxStorageErrorListener = null;
export const registerOutboxStorageErrorListener = (fn) => {
  outboxStorageErrorListener = typeof fn === 'function' ? fn : null;
};

export const readOutbox = (userId, storageOverride = null) => {
  const storage = getSafeStorage(storageOverride);
  if (!storage || !userId) return [];
  try {
    const raw = storage.getItem(getOutboxStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const writeOutbox = (userId, ops, storageOverride = null) => {
  const storage = getSafeStorage(storageOverride);
  if (!storage || !userId) return { ok: false, error: 'Storage tidak tersedia.' };
  try {
    if (!Array.isArray(ops) || ops.length === 0) {
      storage.removeItem(getOutboxStorageKey(userId));
    } else {
      storage.setItem(getOutboxStorageKey(userId), JSON.stringify(ops));
    }
    return { ok: true };
  } catch (e) {
    const isQuota = Boolean(
      e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014)
    );
    const errorMsg = isQuota
      ? 'Penyimpanan perangkat penuh. Antrean sinkronisasi cloud gagal disimpan secara lokal.'
      : 'Gagal menyimpan antrean sinkronisasi lokal.';
    if (outboxStorageErrorListener) {
      try {
        outboxStorageErrorListener({ isQuota, message: errorMsg, rawError: e });
      } catch {
        // ignore
      }
    }
    return { ok: false, isQuota, error: errorMsg };
  }
};

export const clearOutbox = (userId, storageOverride = null) => {
  return writeOutbox(userId, [], storageOverride);
};

/**
 * Pure coalescing enqueue helper (dedupes by transaction ID).
 *
 * CRITICAL safety guarantee:
 * - An existing entry with attempts > 0 MAY already have committed on the server
 *   with a lost response. It is NEVER merged or cancelled by a subsequent update/delete;
 *   instead, the new op is appended behind it as a separate FIFO entry with its own opId.
 */
export const coalesceOutboxOp = (existingOps = [], newOp) => {
  const list = Array.isArray(existingOps) ? [...existingOps] : [];
  if (!newOp || !newOp.txId || !newOp.opType) return list;

  const txIdStr = String(newOp.txId);
  let idx = -1;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (String(list[i].txId) === txIdStr) {
      idx = i;
      break;
    }
  }

  const createEntry = (op) => ({
    opId: op.opId || generateOpId(),
    idempotencyKey: txIdStr,
    txId: txIdStr,
    opType: op.opType,
    payload: op.payload,
    previousTx: op.previousTx || null,
    createdAt: op.createdAt || new Date().toISOString(),
    attempts: op.attempts || 0,
    lastError: op.lastError || null
  });

  if (idx === -1) {
    list.push(createEntry(newOp));
    return list;
  }

  const prev = list[idx];

  // create + create => idempotent dedupe (keep existing create with same idempotencyKey)
  if (prev.opType === 'tx_create' && newOp.opType === 'tx_create') {
    list[idx] = {
      ...prev,
      lastError: newOp.lastError || prev.lastError
    };
    return list;
  }

  // If the previous op was ALREADY attempted (attempts > 0), it may have landed in cloud
  // without a response reaching the client. NEVER merge or cancel it — append in FIFO order!
  if ((Number(prev.attempts) || 0) > 0) {
    list.push(createEntry(newOp));
    return list;
  }

  // create (never sent) + update => single create with updated payload
  if (prev.opType === 'tx_create' && newOp.opType === 'tx_update') {
    list[idx] = {
      ...prev,
      payload: { ...(prev.payload || {}), ...(newOp.payload || {}) },
      lastError: newOp.lastError || prev.lastError
    };
    return list;
  }

  // create (never sent) + delete => never sent to cloud, drop both cleanly
  if (prev.opType === 'tx_create' && newOp.opType === 'tx_delete') {
    list.splice(idx, 1);
    return list;
  }

  // update (never sent) + update => keep original previousTx, merge latest payload
  if (prev.opType === 'tx_update' && newOp.opType === 'tx_update') {
    list[idx] = {
      ...prev,
      payload: { ...(prev.payload || {}), ...(newOp.payload || {}) },
      lastError: newOp.lastError || prev.lastError
    };
    return list;
  }

  // update (never sent) + delete => delete with original previousTx
  if (prev.opType === 'tx_update' && newOp.opType === 'tx_delete') {
    list[idx] = {
      ...prev,
      opType: 'tx_delete',
      payload: newOp.payload,
      lastError: newOp.lastError || prev.lastError
    };
    return list;
  }

  // resolve (never sent) + resolve => keep latest target account IDs
  if (prev.opType === 'tx_resolve' && newOp.opType === 'tx_resolve') {
    list[idx] = {
      ...prev,
      payload: { ...(prev.payload || {}), ...(newOp.payload || {}) },
      lastError: newOp.lastError || prev.lastError
    };
    return list;
  }

  // default: append safely if different opType, otherwise replace unattempted entry
  if (prev.opType !== newOp.opType) {
    list.push(createEntry(newOp));
    return list;
  }

  list[idx] = {
    ...prev,
    opType: newOp.opType,
    payload: newOp.payload,
    previousTx: newOp.previousTx || prev.previousTx,
    lastError: newOp.lastError || null
  };
  return list;
};

export const enqueueOutboxOp = (userId, op, storageOverride = null) => {
  const current = readOutbox(userId, storageOverride);
  const next = coalesceOutboxOp(current, op);
  const res = writeOutbox(userId, next, storageOverride);
  return { ...res, ops: next };
};

export const removeOutboxOpById = (userId, opId, storageOverride = null) => {
  const opIdStr = String(opId || '');
  const current = readOutbox(userId, storageOverride);
  const next = current.filter((item) => String(item.opId || '') !== opIdStr);
  const res = writeOutbox(userId, next, storageOverride);
  return { ...res, ops: next };
};

export const removeOutboxOp = (userId, txId, storageOverride = null, opTypeFilter = null) => {
  const txIdStr = String(txId);
  const current = readOutbox(userId, storageOverride);
  const next = current.filter((item) => {
    if (String(item.txId) !== txIdStr) return true;
    if (opTypeFilter && item.opType !== opTypeFilter) return true;
    return false;
  });
  const res = writeOutbox(userId, next, storageOverride);
  return { ...res, ops: next };
};

export const recordOutboxAttemptById = (userId, opId, errorMsg, storageOverride = null) => {
  const opIdStr = String(opId || '');
  const current = readOutbox(userId, storageOverride);
  const next = current.map((item) =>
    String(item.opId || '') === opIdStr
      ? { ...item, attempts: (Number(item.attempts) || 0) + 1, lastError: errorMsg || null }
      : item
  );
  const res = writeOutbox(userId, next, storageOverride);
  return { ...res, ops: next };
};

export const recordOutboxAttempt = (userId, txId, errorMsg, storageOverride = null, opTypeFilter = null) => {
  const txIdStr = String(txId);
  const current = readOutbox(userId, storageOverride);
  const next = current.map((item) => {
    if (String(item.txId) !== txIdStr) return item;
    if (opTypeFilter && item.opType !== opTypeFilter) return item;
    return { ...item, attempts: (Number(item.attempts) || 0) + 1, lastError: errorMsg || null };
  });
  const res = writeOutbox(userId, next, storageOverride);
  return { ...res, ops: next };
};

const txMatchesPayload = (cloudTx, targetTx) => {
  if (!cloudTx || !targetTx) return false;
  return (
    cloudTx.type === targetTx.type &&
    Number(cloudTx.amount) === Number(targetTx.amount) &&
    String(cloudTx.accountId || '') === String(targetTx.accountId || '') &&
    String(cloudTx.toAccountId || '') === String(targetTx.toAccountId || '') &&
    String(cloudTx.date || '') === String(targetTx.date || '') &&
    String(cloudTx.category || '') === String(targetTx.category || '') &&
    String(cloudTx.debtId || '') === String(targetTx.debtId || '')
  );
};

/**
 * Overlay pending outbox operations on top of a freshly fetched cloud snapshot.
 * Strictly deduplicates by tx.id so deltas are NEVER double-applied if the transaction
 * already committed in cloud before the outbox item was deleted.
 *
 * Returns { data: reconciledSnapshot, alreadyAppliedTxIds: string[], alreadyAppliedOpIds: string[] }.
 */
export const reconcileCloudSnapshotWithOutbox = (cloudData, pendingOps = []) => {
  if (!cloudData || typeof cloudData !== 'object') {
    return { data: cloudData, alreadyAppliedTxIds: [], alreadyAppliedOpIds: [] };
  }
  const ops = Array.isArray(pendingOps) ? pendingOps : [];
  if (ops.length === 0) {
    return { data: cloudData, alreadyAppliedTxIds: [], alreadyAppliedOpIds: [] };
  }

  let transactions = Array.isArray(cloudData.transactions) ? [...cloudData.transactions] : [];
  let accounts = Array.isArray(cloudData.accounts) ? [...cloudData.accounts] : [];
  const deltasToApply = [];
  const alreadyAppliedTxIds = [];
  const alreadyAppliedOpIds = [];

  const markApplied = (op, txIdStr) => {
    alreadyAppliedTxIds.push(txIdStr);
    if (op.opId) alreadyAppliedOpIds.push(String(op.opId));
  };

  for (const op of ops) {
    const txIdStr = String(op.txId || '');
    if (!txIdStr) continue;

    const existingIdx = transactions.findIndex((t) => String(t.id) === txIdStr);
    const cloudTx = existingIdx >= 0 ? transactions[existingIdx] : null;

    if (op.opType === 'tx_create') {
      if (cloudTx) {
        // Already committed in cloud! Do NOT re-add or re-apply balance delta.
        markApplied(op, txIdStr);
      } else if (op.payload) {
        transactions.unshift({ ...op.payload, syncPending: true });
        deltasToApply.push(...computeTransactionDeltas(op.payload, 1));
      }
    } else if (op.opType === 'tx_update') {
      if (!cloudTx) {
        // Transaction no longer exists in cloud; skip blindly mutating balance.
        continue;
      }
      if (txMatchesPayload(cloudTx, op.payload)) {
        // Update already committed in cloud! Do NOT re-apply balance delta.
        markApplied(op, txIdStr);
      } else {
        deltasToApply.push(...computeTransactionDeltas(cloudTx, -1));
        deltasToApply.push(...computeTransactionDeltas(op.payload, 1));
        transactions[existingIdx] = { ...cloudTx, ...op.payload, syncPending: true };
      }
    } else if (op.opType === 'tx_delete') {
      if (!cloudTx) {
        // Already deleted in cloud! Do NOT reverse balance delta again.
        markApplied(op, txIdStr);
      } else {
        if (op.payload?.rollbackBalance !== false) {
          deltasToApply.push(...computeTransactionDeltas(cloudTx, -1));
        }
        transactions = transactions.filter((t) => String(t.id) !== txIdStr);
      }
    } else if (op.opType === 'tx_resolve') {
      if (cloudTx) {
        const alreadyLinked =
          String(cloudTx.accountId || '') === String(op.payload?.accountId || '') &&
          String(cloudTx.toAccountId || '') === String(op.payload?.toAccountId || '');
        if (alreadyLinked) {
          markApplied(op, txIdStr);
        } else {
          transactions[existingIdx] = {
            ...cloudTx,
            accountId: op.payload?.accountId || cloudTx.accountId,
            toAccountId: op.payload?.toAccountId || null,
            needsAccountResolution: false,
            syncPending: true
          };
        }
      }
    }
  }

  if (deltasToApply.length > 0) {
    accounts = applyAccountDeltas(accounts, deltasToApply, { markUpdated: false });
  }

  return {
    data: {
      ...cloudData,
      accounts,
      transactions
    },
    alreadyAppliedTxIds,
    alreadyAppliedOpIds
  };
};
