import test from 'node:test';
import assert from 'node:assert/strict';

import {
  coalesceOutboxOp,
  enqueueOutboxOp,
  readOutbox,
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
