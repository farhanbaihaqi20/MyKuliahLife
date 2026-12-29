import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createAccountRecord,
  editAccountRecord,
  archiveAccountRecord,
  restoreAccountRecord,
  deleteAccountRecord,
  deleteAccountWithMode,
  getLinkedRecordsBreakdown,
  isDetachedAccountTx,
  formatAllocationPctLabel,
  validateAccountName,
  validateUniqueAccountBatch,
  getSelectableAccounts,
  getActiveAccounts,
  getAccountDisplayName,
  backfillLocalAccountIds,
  isTransactionAmbiguous,
  applyTransactionBalanceChange,
  revertTransactionBalanceChange,
  editTransactionBalanceChange,
  computeAllocationPercentages
} from '../src/utils/financeLedger.js';

// --- QA Scenario & Duplicate Rejection ---
test('QA scenario: duplicate wallet name is rejected (case-insensitive & trimmed, including archived)', () => {
  const step1 = createAccountRecord([], { name: 'QA Dompet', type: 'cash', balance: 100000 }, 'acc-qa-1');
  assert.equal(step1.success, true);

  const dupExact = createAccountRecord(step1.accounts, { name: 'QA Dompet', type: 'cash', balance: 50000 }, 'acc-qa-2');
  assert.equal(dupExact.success, false);
  assert.match(dupExact.error, /sudah digunakan/i);

  const dupCaseTrim = createAccountRecord(step1.accounts, { name: '  qa dompet  ', type: 'bank', balance: 50000 }, 'acc-qa-3');
  assert.equal(dupCaseTrim.success, false);

  // Add second distinct wallet, archive it, ensure duplicate check STILL blocks its name
  const step2 = createAccountRecord(step1.accounts, { name: 'Tabungan', type: 'bank', balance: 25000 }, 'acc-tab');
  assert.equal(step2.success, true);
  const arch = archiveAccountRecord(step2.accounts, 'acc-tab');
  assert.equal(arch.success, true);

  const dupAgainstArchived = createAccountRecord(arch.accounts, { name: '  tabungan ', type: 'cash', balance: 10000 }, 'acc-tab-2');
  assert.equal(dupAgainstArchived.success, false);
  assert.match(dupAgainstArchived.error, /diarsipkan/i);
});

test('QA scenario: two wallets (even legacy same name) with expense 10000 deducts ONLY target ID -> total 140000', () => {
  // Simulate legacy state that already had two wallets named "QA Dompet" with distinct IDs
  const legacyAccounts = [
    { id: 'acc-1', name: 'QA Dompet', type: 'cash', balance: 100000, isPrimary: true },
    { id: 'acc-2', name: 'QA Dompet', type: 'cash', balance: 50000, isPrimary: false }
  ];

  const tx = {
    id: 'tx-1',
    type: 'expense',
    amount: 10000,
    accountId: 'acc-1',
    accountName: 'QA Dompet'
  };

  const after = applyTransactionBalanceChange(legacyAccounts, tx);
  const a1 = after.find((a) => a.id === 'acc-1');
  const a2 = after.find((a) => a.id === 'acc-2');
  const total = after.reduce((s, a) => s + a.balance, 0);

  assert.equal(a1.balance, 90000);
  assert.equal(a2.balance, 50000);
  assert.equal(total, 140000);
});

test('transfer between two wallets, edit transaction (amount + type + wallet), and delete rollback by ID', () => {
  const accounts = [
    { id: 'acc-a', name: 'BCA', type: 'bank', balance: 200000, isPrimary: true },
    { id: 'acc-b', name: 'GoPay', type: 'ewallet', balance: 50000, isPrimary: false },
    { id: 'acc-c', name: 'Tunai', type: 'cash', balance: 30000, isPrimary: false }
  ];

  // Transfer 40.000 from BCA -> GoPay
  const transferTx = {
    id: 'tx-tr-1',
    type: 'transfer',
    amount: 40000,
    accountId: 'acc-a',
    toAccountId: 'acc-b'
  };
  const afterTransfer = applyTransactionBalanceChange(accounts, transferTx);
  assert.equal(afterTransfer.find((a) => a.id === 'acc-a').balance, 160000);
  assert.equal(afterTransfer.find((a) => a.id === 'acc-b').balance, 90000);
  assert.equal(afterTransfer.find((a) => a.id === 'acc-c').balance, 30000);

  // Edit transfer -> expense 25.000 from Tunai
  const editedTx = {
    id: 'tx-tr-1',
    type: 'expense',
    amount: 25000,
    accountId: 'acc-c',
    toAccountId: null
  };
  const afterEdit = editTransactionBalanceChange(afterTransfer, transferTx, editedTx);
  assert.equal(afterEdit.find((a) => a.id === 'acc-a').balance, 200000);
  assert.equal(afterEdit.find((a) => a.id === 'acc-b').balance, 50000);
  assert.equal(afterEdit.find((a) => a.id === 'acc-c').balance, 5000);

  // Delete edited transaction -> restores Tunai back to 30.000
  const afterDelete = revertTransactionBalanceChange(afterEdit, editedTx);
  assert.equal(afterDelete.find((a) => a.id === 'acc-a').balance, 200000);
  assert.equal(afterDelete.find((a) => a.id === 'acc-b').balance, 50000);
  assert.equal(afterDelete.find((a) => a.id === 'acc-c').balance, 30000);
});

test('rename reflects live via accountId without rewriting transactions; delete with tx blocked', () => {
  const accounts = [
    { id: 'acc-1', name: 'Dompet Lama', type: 'cash', balance: 100000, isPrimary: true },
    { id: 'acc-2', name: 'Bank', type: 'bank', balance: 200000, isPrimary: false }
  ];
  const tx = { id: 'tx-1', type: 'expense', amount: 15000, accountId: 'acc-1', accountName: 'Dompet Lama' };

  const renamed = editAccountRecord(accounts, 'acc-1', { name: 'Dompet Baru' });
  assert.equal(renamed.success, true);
  // Historical tx object stays untouched; display helper returns new name
  assert.equal(tx.accountName, 'Dompet Lama');
  assert.equal(getAccountDisplayName(renamed.accounts, tx.accountId, tx.accountName), 'Dompet Baru');

  // Rename to duplicate name must fail cleanly
  const badRename = editAccountRecord(renamed.accounts, 'acc-1', { name: '  bank ' });
  assert.equal(badRename.success, false);

  // Delete wallet with linked transaction must be rejected with reason='has_transactions'
  const delBlocked = deleteAccountRecord({ accounts: renamed.accounts, transactions: [tx] }, 'acc-1');
  assert.equal(delBlocked.success, false);
  assert.equal(delBlocked.reason, 'has_transactions');
  assert.equal(delBlocked.linkedCount, 1);

  // Delete empty wallet succeeds
  const delClean = deleteAccountRecord({ accounts: renamed.accounts, transactions: [tx] }, 'acc-2');
  assert.equal(delClean.success, true);
  assert.equal(delClean.accounts.length, 1);
});

test('archived wallets keep balance in total, are hidden from dropdowns, and restore rejects conflicts', () => {
  const accounts = [
    { id: 'acc-1', name: 'BCA', type: 'bank', balance: 100000, isPrimary: true },
    { id: 'acc-2', name: 'GoPay', type: 'ewallet', balance: 50000, isPrimary: false }
  ];
  const arch = archiveAccountRecord(accounts, 'acc-2');
  assert.equal(arch.success, true);
  // Total still includes archived wallet balance
  assert.equal(arch.accounts.reduce((s, a) => s + a.balance, 0), 150000);
  // New transaction dropdown excludes archived wallet
  assert.equal(getActiveAccounts(arch.accounts).length, 1);
  assert.equal(getSelectableAccounts(arch.accounts).length, 1);
  // Edit dropdown keeps current archived wallet
  assert.equal(getSelectableAccounts(arch.accounts, 'acc-2').length, 2);

  // Simulate legacy conflict where another wallet shares archived wallet name
  const conflicted = arch.accounts.map((a) => (a.id === 'acc-1' ? { ...a, name: '  gopay ' } : a));
  const restoreBlocked = restoreAccountRecord(conflicted, 'acc-2');
  assert.equal(restoreBlocked.success, false);
  assert.match(restoreBlocked.error, /tidak dapat memulihkan/i);

  // Normal restore succeeds
  const restored = restoreAccountRecord(arch.accounts, 'acc-2');
  assert.equal(restored.success, true);
  assert.equal(getActiveAccounts(restored.accounts).length, 2);
});

test('ambiguous legacy transaction is flagged and blocked from name-based balance rollback', () => {
  const legacyState = {
    accounts: [
      { id: 'acc-1', name: 'QA Dompet', balance: 100000 },
      { id: 'acc-2', name: 'QA Dompet', balance: 50000 },
      { id: 'acc-3', name: 'BCA', balance: 200000 }
    ],
    transactions: [
      { id: 'tx-amb', type: 'expense', amount: 10000, accountName: 'QA Dompet' },
      { id: 'tx-ok', type: 'expense', amount: 20000, accountName: 'BCA' }
    ]
  };

  const hydrated = backfillLocalAccountIds(legacyState);
  const ambTx = hydrated.transactions.find((t) => t.id === 'tx-amb');
  const okTx = hydrated.transactions.find((t) => t.id === 'tx-ok');

  assert.equal(ambTx.accountId, null);
  assert.equal(isTransactionAmbiguous(ambTx), true);
  assert.equal(okTx.accountId, 'acc-3');
  assert.equal(isTransactionAmbiguous(okTx), false);

  assert.throws(() => revertTransactionBalanceChange(hydrated.accounts, ambTx));
});

test('onboarding & guest migration batch validation blocks duplicate wallet names', () => {
  const res = validateUniqueAccountBatch([
    { id: '1', name: 'BCA' },
    { id: '2', name: '  bca ' },
    { id: '3', name: 'GoPay' }
  ]);
  assert.equal(res.valid, false);
  assert.equal(res.duplicates.length, 1);
  assert.equal(res.unique.length, 2);
  assert.equal(validateAccountName(res.unique, 'GoPay').valid, false);
});

test('wallet type stays cash when transactions are added, edited, deleted, and during partial edits', () => {
  const created = createAccountRecord([], { name: 'QA Fase13', type: 'cash', balance: 100000 }, 'acc-qa-13');
  assert.equal(created.success, true);
  assert.equal(created.account.type, 'cash');

  const tx1 = {
    id: 'tx-qa-1',
    type: 'expense',
    amount: 10000,
    accountId: 'acc-qa-13',
    accountName: 'QA Fase13',
    category: 'Makan'
  };

  // Add expense
  const afterAdd = applyTransactionBalanceChange(created.accounts, tx1);
  assert.equal(afterAdd[0].balance, 90000);
  assert.equal(afterAdd[0].type, 'cash');

  // Edit expense amount
  const tx1Edited = { ...tx1, amount: 25000 };
  const afterEditTx = editTransactionBalanceChange(afterAdd, tx1, tx1Edited);
  assert.equal(afterEditTx[0].balance, 75000);
  assert.equal(afterEditTx[0].type, 'cash');

  // Delete expense (rollback balance)
  const afterDeleteTx = revertTransactionBalanceChange(afterEditTx, tx1Edited);
  assert.equal(afterDeleteTx[0].balance, 100000);
  assert.equal(afterDeleteTx[0].type, 'cash');

  // Partial edit omitting/clearing type must NOT wipe cash to undefined/bank
  const afterPartialEdit = editAccountRecord(afterDeleteTx, 'acc-qa-13', {
    name: 'QA Fase13 Renamed',
    type: undefined
  });
  assert.equal(afterPartialEdit.success, true);
  assert.equal(afterPartialEdit.accounts[0].type, 'cash');

  // Archive & restore preserve type
  const withOther = createAccountRecord(afterPartialEdit.accounts, { name: 'BCA', type: 'bank', balance: 50000 }, 'acc-bca');
  const archived = archiveAccountRecord(withOther.accounts, 'acc-qa-13');
  assert.equal(archived.accounts.find((a) => a.id === 'acc-qa-13').type, 'cash');
  const restored = restoreAccountRecord(archived.accounts, 'acc-qa-13');
  assert.equal(restored.accounts.find((a) => a.id === 'acc-qa-13').type, 'cash');
});

test('allocation percentages never leak remainder onto Rp 0 categories', () => {
  // Bank 59%, E-Wallet 0%, Cash 0% (archived cash excluded from active basis)
  const onlyBank = computeAllocationPercentages({ bank: 590000, ewallet: 0, cash: 0, other: 0 });
  assert.equal(onlyBank.bank, 100);
  assert.equal(onlyBank.ewallet, 0);
  assert.equal(onlyBank.cash, 0);
  assert.equal(onlyBank.other, 0);

  // Even thirds with cash = 0 must sum to 100 with cash strictly 0%
  const split = computeAllocationPercentages({ bank: 100000, ewallet: 100000, cash: 0, other: 100000 });
  assert.equal(split.cash, 0);
  assert.equal(split.bank + split.ewallet + split.other, 100);

  // All zero
  const empty = computeAllocationPercentages({ bank: 0, ewallet: 0, cash: 0, other: 0 });
  assert.deepEqual(empty, { bank: 0, ewallet: 0, cash: 0, other: 0, total: 0 });

  // Tiny positive balance rounding to 0% displays as "<1%", while Rp 0 stays "0%"
  assert.equal(formatAllocationPctLabel(0, 2000), '<1%');
  assert.equal(formatAllocationPctLabel(0, 0), '0%');
  assert.equal(formatAllocationPctLabel(49, 981000), '49%');
});

test('deleteAccountWithMode unlink keeps history detached without fatality logic or ambiguous flag', () => {
  const state = {
    accounts: [
      { id: 'acc-krom', name: 'KromBank', type: 'bank', balance: 100000, isPrimary: true },
      { id: 'acc-sea', name: 'SeaBank', type: 'bank', balance: 500000, isPrimary: false }
    ],
    transactions: [
      { id: 'tx-exp', type: 'expense', amount: 15000, accountId: 'acc-krom', accountName: 'KromBank', category: 'Makan' },
      { id: 'tx-tr', type: 'transfer', amount: 25000, accountId: 'acc-krom', toAccountId: 'acc-sea', accountName: 'KromBank', toAccountName: 'SeaBank' }
    ],
    bills: [{ id: 'bill-1', paidAccountId: 'acc-krom', paidAccountName: 'KromBank' }],
    debts: [],
    fuelLogs: [],
    maintenanceLogs: [],
    doctorVisits: [],
    medications: []
  };

  assert.deepEqual(getLinkedRecordsBreakdown(state, 'acc-krom'), {
    total: 3,
    transactions: 2,
    transfers: 1,
    nonTransferTx: 1,
    other: 1
  });

  const res = deleteAccountWithMode(state, 'acc-krom', { mode: 'unlink' });
  assert.equal(res.success, true);
  assert.equal(res.accounts.length, 1);
  assert.equal(res.accounts[0].id, 'acc-sea');
  assert.equal(res.accounts[0].isPrimary, true);
  assert.equal(res.accounts[0].balance, 500000);

  // Deleted wallet name can now be reused!
  assert.equal(validateAccountName(res.accounts, 'KromBank').valid, true);

  // Detached expense is NOT flagged ambiguous and deleting it does NOT mutate SeaBank balance or throw
  const detachedExp = res.transactions.find((t) => t.id === 'tx-exp');
  assert.equal(detachedExp.accountId, null);
  assert.equal(detachedExp.sourceAccountDeleted, true);
  assert.equal(detachedExp.accountName, 'KromBank (Dihapus)');
  assert.equal(isDetachedAccountTx(detachedExp), true);
  assert.equal(isTransactionAmbiguous(detachedExp), false);

  const afterDelExp = revertTransactionBalanceChange(res.accounts, detachedExp);
  assert.equal(afterDelExp[0].balance, 500000);

  // Deleting detached transfer reverses ONLY live side (SeaBank -25000), never throws for deleted KromBank
  const detachedTr = res.transactions.find((t) => t.id === 'tx-tr');
  assert.equal(detachedTr.accountId, null);
  assert.equal(detachedTr.sourceAccountDeleted, true);
  assert.equal(detachedTr.toAccountId, 'acc-sea');
  assert.equal(isTransactionAmbiguous(detachedTr), false);
  const afterDelTr = revertTransactionBalanceChange(res.accounts, detachedTr);
  assert.equal(afterDelTr[0].balance, 475000);

  // Linked bill snapshot preserved with detached ID
  assert.equal(res.bills[0].paidAccountId, null);
  assert.equal(res.bills[0].paidAccountName, 'KromBank (Dihapus)');

  // Genuine legacy ambiguous row (accountId null & sourceAccountDeleted false) remains ambiguous
  assert.equal(isTransactionAmbiguous({ id: 'tx-legacy', type: 'expense', amount: 5000, accountId: null }), true);
});

test('deleteAccountWithMode cascade deletes single tx and preserves transfer on surviving wallet', () => {
  const state = {
    accounts: [
      { id: 'acc-krom', name: 'KromBank', type: 'bank', balance: 100000, isPrimary: false },
      { id: 'acc-sea', name: 'SeaBank', type: 'bank', balance: 500000, isPrimary: true }
    ],
    transactions: [
      { id: 'tx-exp', type: 'expense', amount: 15000, accountId: 'acc-krom', accountName: 'KromBank' },
      { id: 'tx-tr', type: 'transfer', amount: 25000, accountId: 'acc-krom', toAccountId: 'acc-sea', accountName: 'KromBank', toAccountName: 'SeaBank' }
    ],
    bills: [],
    debts: [],
    fuelLogs: [],
    maintenanceLogs: [],
    doctorVisits: [],
    medications: []
  };

  const res = deleteAccountWithMode(state, 'acc-krom', { mode: 'cascade' });
  assert.equal(res.success, true);
  assert.equal(res.deletedTxCount, 1);
  assert.equal(res.transactions.length, 1);
  assert.equal(res.transactions[0].id, 'tx-tr');
  assert.equal(res.transactions[0].accountId, null);
  assert.equal(res.transactions[0].sourceAccountDeleted, true);
  assert.equal(res.transactions[0].toAccountId, 'acc-sea');
  // Surviving wallet balance MUST stay untouched!
  assert.equal(res.accounts[0].balance, 500000);
});
