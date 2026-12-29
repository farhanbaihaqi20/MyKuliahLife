import test from 'node:test';
import assert from 'node:assert/strict';

import {
  coalesceOutboxOp,
  enqueueOutboxOp,
  readOutbox,
  removeOutboxOpById,
  reconcileCloudSnapshotWithOutbox
} from '../src/services/syncOutbox.js';
import { fetchAllRows } from '../src/utils/pagination.js';

const createMemoryStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
};

test('outbox coalesces by tx.id: create+create dedupes, create+update merges, create+delete cancels', () => {
  let ops = [];
  const tx = { id: 'tx-100', type: 'expense', amount: 10000, accountId: 'acc-1', category: 'Makan' };
  ops = coalesceOutboxOp(ops, { txId: 'tx-100', opType: 'tx_create', payload: tx });
  ops = coalesceOutboxOp(ops, { txId: 'tx-100', opType: 'tx_create', payload: tx });
  assert.equal(ops.length, 1);
  assert.equal(ops[0].idempotencyKey, 'tx-100');

  ops = coalesceOutboxOp(ops, {
    txId: 'tx-100',
    opType: 'tx_update',
    payload: { ...tx, amount: 15000 }
  });
  assert.equal(ops.length, 1);
  assert.equal(ops[0].opType, 'tx_create');
  assert.equal(ops[0].payload.amount, 15000);

  ops = coalesceOutboxOp(ops, {
    txId: 'tx-100',
    opType: 'tx_delete',
    payload: { rollbackBalance: true }
  });
  assert.equal(ops.length, 0);
});

test('outbox persists to storage and preserves pending local create during focus refresh', () => {
  const storage = createMemoryStorage();
  const pendingTx = {
    id: 'tx-offline-1',
    type: 'expense',
    amount: 20000,
    accountId: 'acc-1',
    accountName: 'BCA',
    category: 'Makan',
    date: '2026-12-29'
  };
  enqueueOutboxOp('user-1', { txId: 'tx-offline-1', opType: 'tx_create', payload: pendingTx }, storage);

  const cloudSnapshot = {
    accounts: [{ id: 'acc-1', name: 'BCA', balance: 100000 }],
    transactions: []
  };

  const { data: reconciled, alreadyAppliedTxIds } = reconcileCloudSnapshotWithOutbox(
    cloudSnapshot,
    readOutbox('user-1', storage)
  );

  assert.equal(alreadyAppliedTxIds.length, 0);
  assert.equal(reconciled.transactions.length, 1);
  assert.equal(reconciled.transactions[0].id, 'tx-offline-1');
  assert.equal(reconciled.transactions[0].syncPending, true);
  assert.equal(reconciled.accounts[0].balance, 80000);
});

test('reconciliation dedupes by tx.id so delta is NEVER applied twice when tx already landed in cloud', () => {
  // Simulate crash between RPC commit and removing item from outbox:
  // Cloud ALREADY has tx-1 AND balance ALREADY reflects -10000 (90000).
  const tx1 = {
    id: 'tx-already-in-cloud',
    type: 'expense',
    amount: 10000,
    accountId: 'acc-1',
    accountName: 'QA Dompet',
    category: 'Makan',
    date: '2026-12-29'
  };

  const cloudSnapshot = {
    accounts: [{ id: 'acc-1', name: 'QA Dompet', balance: 90000 }],
    transactions: [tx1]
  };

  const staleOutbox = [{ idempotencyKey: tx1.id, txId: tx1.id, opType: 'tx_create', payload: tx1 }];
  const { data: reconciled, alreadyAppliedTxIds } = reconcileCloudSnapshotWithOutbox(cloudSnapshot, staleOutbox);

  assert.deepEqual(alreadyAppliedTxIds, [tx1.id]);
  assert.equal(reconciled.transactions.length, 1);
  // Balance MUST stay 90000, NOT 80000!
  assert.equal(reconciled.accounts[0].balance, 90000);

  // Same guarantee for stale tx_update already committed in cloud
  const updateOutbox = [{ idempotencyKey: tx1.id, txId: tx1.id, opType: 'tx_update', payload: tx1 }];
  const recUpdate = reconcileCloudSnapshotWithOutbox(cloudSnapshot, updateOutbox);
  assert.deepEqual(recUpdate.alreadyAppliedTxIds, [tx1.id]);
  assert.equal(recUpdate.data.accounts[0].balance, 90000);

  // Same guarantee for stale tx_delete already deleted in cloud
  const emptyCloud = { accounts: [{ id: 'acc-1', name: 'QA Dompet', balance: 100000 }], transactions: [] };
  const deleteOutbox = [{ idempotencyKey: tx1.id, txId: tx1.id, opType: 'tx_delete', payload: { rollbackBalance: true } }];
  const recDelete = reconcileCloudSnapshotWithOutbox(emptyCloud, deleteOutbox);
  assert.deepEqual(recDelete.alreadyAppliedTxIds, [tx1.id]);
  assert.equal(recDelete.data.accounts[0].balance, 100000);
});

test('fetchAllRows paginates sequentially across >1000 rows without truncation or duplication', async () => {
  const totalRows = 2350;
  const dataset = Array.from({ length: totalRows }, (_, i) => ({ id: `row-${i + 1}`, val: i + 1 }));
  const calls = [];

  const buildQuery = () => ({
    range: async (from, to) => {
      calls.push([from, to]);
      return { data: dataset.slice(from, to + 1), error: null };
    }
  });

  const res = await fetchAllRows(buildQuery, { pageSize: 500 });
  assert.equal(res.error, null);
  assert.equal(res.truncated, false);
  assert.equal(res.data.length, totalRows);
  assert.equal(new Set(res.data.map((r) => r.id)).size, totalRows);
  assert.deepEqual(calls, [
    [0, 499],
    [500, 999],
    [1000, 1499],
    [1500, 1999],
    [2000, 2499]
  ]);
});

test('outbox NEVER cancels an attempted create (attempts > 0) when delete follows', () => {
  const storage = createMemoryStorage();
  const tx = { id: 'tx-lost-resp-del', type: 'expense', amount: 25000, accountId: 'acc-1', category: 'Makan', date: '2026-12-29' };

  // Create was already attempted once (e.g. request reached server, response was lost)
  const q1 = enqueueOutboxOp(
    'user-1',
    { txId: tx.id, opType: 'tx_create', payload: tx, attempts: 1, lastError: 'Timeout' },
    storage
  );
  assert.equal(q1.ops.length, 1);

  // Subsequent delete MUST NOT cancel the attempted create
  const q2 = enqueueOutboxOp(
    'user-1',
    { txId: tx.id, opType: 'tx_delete', payload: { rollbackBalance: true }, previousTx: tx },
    storage
  );
  assert.equal(q2.ops.length, 2);
  assert.equal(q2.ops[0].opType, 'tx_create');
  assert.equal(q2.ops[0].attempts, 1);
  assert.equal(q2.ops[1].opType, 'tx_delete');
  assert.notEqual(q2.ops[0].opId, q2.ops[1].opId);

  // Removing finished tx_create by opId MUST keep tx_delete queued
  const afterCreateRemoved = removeOutboxOpById('user-1', q2.ops[0].opId, storage);
  assert.equal(afterCreateRemoved.ops.length, 1);
  assert.equal(afterCreateRemoved.ops[0].opType, 'tx_delete');

  // Reconciliation when cloud ALREADY has tx: create marked applied by opId, delete reverses balance cleanly
  const cloudWithTx = {
    accounts: [{ id: 'acc-1', name: 'BCA', balance: 75000 }],
    transactions: [tx]
  };
  const recHasTx = reconcileCloudSnapshotWithOutbox(cloudWithTx, q2.ops);
  assert.deepEqual(recHasTx.alreadyAppliedOpIds, [q2.ops[0].opId]);
  assert.equal(recHasTx.data.transactions.length, 0);
  assert.equal(recHasTx.data.accounts[0].balance, 100000);

  // Reconciliation when cloud does NOT have tx yet: create + delete net to 0 delta
  const cloudEmpty = {
    accounts: [{ id: 'acc-1', name: 'BCA', balance: 100000 }],
    transactions: []
  };
  const recEmpty = reconcileCloudSnapshotWithOutbox(cloudEmpty, q2.ops);
  assert.equal(recEmpty.data.transactions.length, 0);
  assert.equal(recEmpty.data.accounts[0].balance, 100000);
});

test('outbox NEVER merges an attempted create (attempts > 0) when update follows', () => {
  const storage = createMemoryStorage();
  const tx = { id: 'tx-lost-resp-upd', type: 'expense', amount: 15000, accountId: 'acc-1', category: 'Makan', date: '2026-12-29' };
  const txUpdated = { ...tx, amount: 30000 };

  // Create was already attempted once without response
  const q1 = enqueueOutboxOp(
    'user-1',
    { txId: tx.id, opType: 'tx_create', payload: tx, attempts: 1, lastError: 'Network error' },
    storage
  );
  assert.equal(q1.ops.length, 1);

  // Subsequent update MUST NOT mutate the attempted create payload
  const q2 = enqueueOutboxOp(
    'user-1',
    { txId: tx.id, opType: 'tx_update', payload: txUpdated, previousTx: tx },
    storage
  );
  assert.equal(q2.ops.length, 2);
  assert.equal(q2.ops[0].opType, 'tx_create');
  assert.equal(q2.ops[0].payload.amount, 15000);
  assert.equal(q2.ops[1].opType, 'tx_update');
  assert.equal(q2.ops[1].payload.amount, 30000);

  // A second unattempted update coalesces ONLY the tail update, leaving attempted create intact
  const txUpdated2 = { ...tx, amount: 40000 };
  const q3 = enqueueOutboxOp(
    'user-1',
    { txId: tx.id, opType: 'tx_update', payload: txUpdated2, previousTx: txUpdated },
    storage
  );
  assert.equal(q3.ops.length, 2);
  assert.equal(q3.ops[0].opType, 'tx_create');
  assert.equal(q3.ops[0].payload.amount, 15000);
  assert.equal(q3.ops[1].opType, 'tx_update');
  assert.equal(q3.ops[1].payload.amount, 40000);

  // Removing finished tx_create by opId MUST keep tx_update queued
  const afterCreateRemoved = removeOutboxOpById('user-1', q3.ops[0].opId, storage);
  assert.equal(afterCreateRemoved.ops.length, 1);
  assert.equal(afterCreateRemoved.ops[0].opType, 'tx_update');
  assert.equal(afterCreateRemoved.ops[0].payload.amount, 40000);

  // Reconciliation when cloud ALREADY committed original tx (amount 15000, balance 85000)
  const cloudWithOrig = {
    accounts: [{ id: 'acc-1', name: 'BCA', balance: 85000 }],
    transactions: [tx]
  };
  const recHasOrig = reconcileCloudSnapshotWithOutbox(cloudWithOrig, q3.ops);
  assert.deepEqual(recHasOrig.alreadyAppliedOpIds, [q3.ops[0].opId]);
  assert.equal(recHasOrig.data.transactions[0].amount, 40000);
  assert.equal(recHasOrig.data.accounts[0].balance, 60000);

  // Reconciliation when cloud does NOT have tx yet: net delta = -40000
  const cloudEmpty = {
    accounts: [{ id: 'acc-1', name: 'BCA', balance: 100000 }],
    transactions: []
  };
  const recEmpty = reconcileCloudSnapshotWithOutbox(cloudEmpty, q3.ops);
  assert.equal(recEmpty.data.transactions.length, 1);
  assert.equal(recEmpty.data.transactions[0].amount, 40000);
  assert.equal(recEmpty.data.accounts[0].balance, 60000);
});
