import { test } from 'node:test';
import assert from 'node:assert/strict';
import { has, round2, withAccount, dropAccount, accountLinks, restoreAccount, applyEntryChange, syncDebtFromEntry } from '../src/logic.js';

const settings = {
  dailyBudget: 10,
  dailyRolloverStartDate: '2026-11-01',
  dailyBudgetSince: '2026-10-01',
  rolloverBase: 0,
  monthStartDay: 1,
  resetCarryMonthly: false
};

const state = (over = {}) => ({
  settings,
  expenses: [],
  income: [],
  subscriptions: [],
  goals: [],
  debts: [],
  accounts: [
    { id: 'a1', type: 'bank', name: 'Bank' },
    { id: 'a2', type: 'ewallet', name: 'Wallet' }
  ],
  transfers: [],
  ...over
});

test('helpers strip and round the way the sheets expect', () => {
  assert.equal(round2(1.005 + 0.005), 1.01);
  assert.equal(has(0), true);
  assert.equal(has(undefined), false);
  assert.deepEqual(withAccount({ id: 1, accountId: 'a1' }, null), { id: 1 });
  assert.deepEqual(withAccount({ id: 1 }, 'a2'), { id: 1, accountId: 'a2' });
});

test('adding an expense before the window start lowers the base by its amount', () => {
  const entry = { id: 1, date: '2026-10-05', amount: 5, category: 'Food' };
  const next = applyEntryChange(state(), 'expense', null, entry, '2026-11-10');
  assert.equal(next.expenses.length, 1);
  assert.equal(next.settings.rolloverBase, -5);
});

test('editing and deleting an entry move the base back out', () => {
  const before = { id: 1, date: '2026-10-05', amount: 5, category: 'Food' };
  const added = applyEntryChange(state(), 'expense', null, before, '2026-11-10');
  const after = { ...before, amount: 8 };
  const edited = applyEntryChange(added, 'expense', before, after, '2026-11-10');
  assert.equal(edited.settings.rolloverBase, -8);
  const removed = applyEntryChange(edited, 'expense', after, null, '2026-11-10');
  assert.equal(removed.expenses.length, 0);
  assert.equal(removed.settings.rolloverBase, 0);
});

test('account entries follow the today scope and entries outside the window leave the base alone', () => {
  const account = { id: 2, date: '2026-10-05', amount: 5, category: 'Food', accountId: 'a1' };
  const old = { id: 3, date: '2026-09-15', amount: 5, category: 'Food' };
  assert.equal(applyEntryChange(state(), 'expense', null, account, '2026-11-10').settings.rolloverBase, -5);
  assert.equal(applyEntryChange(state(), 'expense', null, old, '2026-11-10').settings.rolloverBase, 0);
});

test('a custom cash-only scope leaves account entries out of the base', () => {
  const cashOnly = { ...settings, todaySources: 'custom', todayCash: true, todayAccountIds: [] };
  const account = { id: 2, date: '2026-10-05', amount: 5, category: 'Food', accountId: 'a1' };
  assert.equal(applyEntryChange(state({ settings: cashOnly }), 'expense', null, account, '2026-11-10').settings.rolloverBase, 0);
});

test('an entry already in the list is not added twice', () => {
  const entry = { id: 1, date: '2026-10-05', amount: 5, category: 'Food' };
  const once = applyEntryChange(state(), 'expense', null, entry, '2026-11-10');
  assert.equal(applyEntryChange(once, 'expense', null, entry, '2026-11-10'), once);
});

test('dropping an account makes its entries cash and restore relinks them', () => {
  const d = state({
    expenses: [{ id: 1, accountId: 'a1', amount: 5, date: '2026-11-05' }],
    income: [{ id: 2, accountId: 'a1', amount: 50, date: '2026-11-05' }],
    transfers: [{ id: 't1', fromId: null, toId: 'a1', amount: 20, date: '2026-11-05' }],
    goals: [{ id: 'g1', contributions: [{ id: 'c1', accountId: 'a1', amount: 5, date: '2026-11-05' }] }],
    debts: [{ id: 'd1', person: 'Sam', payments: [{ id: 'p1', accountId: 'a1', amount: 5, date: '2026-11-05' }] }]
  });
  const links = accountLinks(d, 'a1');
  const cut = dropAccount(d, 'a1');
  assert.equal(cut.accounts.length, 1);
  assert.equal(cut.transfers.length, 0);
  assert.equal(cut.expenses[0].accountId, undefined);
  assert.equal(cut.debts[0].payments[0].accountId, undefined);

  const back = restoreAccount(cut, d.accounts[0], 0, links);
  assert.equal(back.accounts.length, 2);
  assert.equal(back.expenses[0].accountId, 'a1');
  assert.equal(back.income[0].accountId, 'a1');
  assert.equal(back.goals[0].contributions[0].accountId, 'a1');
  assert.equal(back.debts[0].payments[0].accountId, 'a1');
  assert.equal(back.transfers.length, 1);
});

test('restoring an account that is already there changes nothing', () => {
  const d = state();
  assert.equal(restoreAccount(d, d.accounts[0], 0, accountLinks(d, 'a1')), d);
});

test('a loan entry edit syncs amount, date and account onto the loan', () => {
  const d = state({ debts: [{ id: 'd1', person: 'Sam', amount: 100, date: '2026-11-01' }], expenses: [] });
  const next = syncDebtFromEntry(d, { id: 1, debtId: 'd1', amount: 120, date: '2026-11-06', accountId: 'a1' });
  assert.equal(next.debts[0].amount, 120);
  assert.equal(next.debts[0].date, '2026-11-06');
  assert.equal(next.debts[0].accountId, 'a1');
});

test('a loan payment edit syncs onto its payment row', () => {
  const d = state({ debts: [{ id: 'd1', person: 'Sam', amount: 100, payments: [{ id: 'p1', amount: 10, date: '2026-11-02' }] }] });
  const next = syncDebtFromEntry(d, { id: 1, debtId: 'd1', payId: 'p1', amount: 25, date: '2026-11-04' });
  assert.equal(next.debts[0].amount, 100);
  assert.equal(next.debts[0].payments[0].amount, 25);
  assert.equal(next.debts[0].payments[0].date, '2026-11-04');
});

test('an entry without a debt id leaves the state untouched', () => {
  const d = state();
  assert.equal(syncDebtFromEntry(d, { id: 1, amount: 5, date: '2026-11-05' }), d);
});
