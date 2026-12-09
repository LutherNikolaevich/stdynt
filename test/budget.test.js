import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBudget, foldDelta, cashOnlyBaseFix, suggestDaily, dueBillingDates } from '../src/budget.js';
import { sanitizeData } from '../src/sanitize.js';

const todayStr = '2026-11-23';
const settings = { dailyBudget: 100, dailyRolloverStartDate: '2026-11-20', dailyBudgetSince: '2026-11-01', rolloverBase: 0 };
const accounts = [
  { id: 'bank', type: 'bank' },
  { id: 'wallet', type: 'ewallet' }
];
const run = (expenses = [], income = []) => computeBudget({ settings, expenses, income, todayStr, accounts });

test('cash, bank and e-wallet entries count today by default', () => {
  const b = run(
    [
      { amount: 30, date: todayStr },
      { amount: 20, date: todayStr, accountId: 'bank' },
      { amount: 10, date: todayStr, accountId: 'wallet' }
    ],
    [{ amount: 50, date: todayStr, accountId: 'bank' }]
  );
  assert.equal(b.spentToday, 60);
  assert.equal(b.earnedToday, 50);
  assert.equal(b.availableToday, 100 + 300 - 60 + 50);
});

test('cash entries today do', () => {
  const b = run([{ amount: 30, date: todayStr }], [{ amount: 5, date: todayStr, accountId: null }]);
  assert.equal(b.spentToday, 30);
  assert.equal(b.availableToday, 100 + 300 - 30 + 5);
});

test('an unknown account counts as cash', () => {
  const b = computeBudget({
    settings,
    accounts,
    expenses: [{ amount: 12, date: todayStr, accountId: 'gone' }],
    income: [],
    todayStr
  });
  assert.equal(b.spentToday, 12);
});

test('a custom cash-only scope leaves account entries out', () => {
  const b = computeBudget({
    settings: { ...settings, todaySources: 'custom', todayCash: true, todayAccountIds: [] },
    accounts,
    expenses: [
      { amount: 30, date: todayStr },
      { amount: 20, date: todayStr, accountId: 'bank' },
      { amount: 10, date: todayStr, accountId: 'wallet' }
    ],
    income: [{ amount: 50, date: todayStr, accountId: 'wallet' }],
    todayStr
  });
  assert.equal(b.spentToday, 30);
  assert.equal(b.earnedToday, 0);
});

test('a custom scope counts only the picked bank account', () => {
  const b = computeBudget({
    settings: { ...settings, todaySources: 'custom', todayCash: false, todayAccountIds: ['bank'] },
    accounts,
    expenses: [
      { amount: 7, date: todayStr },
      { amount: 20, date: todayStr, accountId: 'bank' },
      { amount: 10, date: todayStr, accountId: 'wallet' }
    ],
    income: [{ amount: 5, date: todayStr }, { amount: 50, date: todayStr, accountId: 'wallet' }],
    todayStr
  });
  assert.equal(b.spentToday, 20);
  assert.equal(b.earnedToday, 0);
});

test('a custom bank and e-wallet scope leaves cash entries out', () => {
  const b = computeBudget({
    settings: { ...settings, todaySources: 'custom', todayCash: false, todayAccountIds: ['bank', 'wallet'] },
    accounts,
    expenses: [
      { amount: 7, date: todayStr },
      { amount: 20, date: todayStr, accountId: 'bank' },
      { amount: 10, date: todayStr, accountId: 'wallet' }
    ],
    income: [{ amount: 5, date: todayStr }, { amount: 50, date: todayStr, accountId: 'wallet' }],
    todayStr
  });
  assert.equal(b.spentToday, 30);
  assert.equal(b.earnedToday, 50);
});

test('an unknown account follows the cash rule under custom', () => {
  const counted = computeBudget({
    settings: { ...settings, todaySources: 'custom', todayCash: true, todayAccountIds: [] },
    accounts,
    expenses: [{ amount: 12, date: todayStr, accountId: 'gone' }],
    income: [],
    todayStr
  });
  assert.equal(counted.spentToday, 12);
  const skipped = computeBudget({
    settings: { ...settings, todaySources: 'custom', todayCash: false, todayAccountIds: [] },
    accounts,
    expenses: [{ amount: 12, date: todayStr, accountId: 'gone' }],
    income: [],
    todayStr
  });
  assert.equal(skipped.spentToday, 0);
});

test('account entries in the carry window are left out under custom cash-only', () => {
  const b = computeBudget({
    settings: { ...settings, todaySources: 'custom', todayCash: true, todayAccountIds: [] },
    accounts,
    expenses: [{ amount: 40, date: '2026-11-21', accountId: 'bank' }, { amount: 10, date: '2026-11-21' }],
    income: [],
    todayStr
  });
  assert.equal(b.rolloverCarryover, 300 - 10);
  assert.equal(b.dayRows.find((r) => r.date === '2026-11-21').expenses.length, 1);
});

test('foldDelta follows the today scope', () => {
  const cash = { amount: 20, date: '2026-11-10' };
  const bank = { amount: 20, date: '2026-11-10', accountId: 'bank' };
  assert.equal(foldDelta(settings, todayStr, bank, 'expense', accounts), -20);
  assert.equal(foldDelta(settings, todayStr, cash, 'expense', accounts), -20);
  const cashOnly = { ...settings, todaySources: 'custom', todayCash: true, todayAccountIds: [] };
  assert.equal(foldDelta(cashOnly, todayStr, bank, 'expense', accounts), 0);
  assert.equal(foldDelta(cashOnly, todayStr, cash, 'expense', accounts), -20);
  const picked = { ...settings, todaySources: 'custom', todayCash: false, todayAccountIds: ['bank'] };
  assert.equal(foldDelta(picked, todayStr, bank, 'expense', accounts), -20);
  assert.equal(foldDelta(picked, todayStr, cash, 'expense', accounts), 0);
});

test('cashOnlyBaseFix gives back account entries baked into the base', () => {
  const expenses = [
    { amount: 20, date: '2026-11-10', accountId: 'bank' },
    { amount: 7, date: '2026-11-10' },
    { amount: 9, date: '2026-10-01', accountId: 'bank' }
  ];
  const income = [{ amount: 5, date: '2026-11-12', accountId: 'bank' }];
  assert.equal(cashOnlyBaseFix(settings, expenses, income, todayStr), 15);
});

test('sanitize runs the fix once', () => {
  const opts = { todayStr, currencies: ['$'], defaultCategory: 'Other', defaultSettings: { currency: '$', alertThreshold: 80 } };
  const raw = {
    settings: { ...settings, rolloverBase: 50 },
    accounts: [{ id: 'bank', name: 'Bank', type: 'bank', balance: 0 }],
    expenses: [{ id: 1, amount: 20, date: '2026-11-10', category: 'Other', accountId: 'bank' }]
  };
  const once = sanitizeData(raw, opts);
  assert.equal(once.settings.rolloverBase, 70);
  assert.equal(once.settings.cashOnlyCarry, true);
  const twice = sanitizeData({ ...raw, settings: once.settings, expenses: once.expenses, accounts: once.accounts }, opts);
  assert.equal(twice.settings.rolloverBase, 70);
});

test('sanitize defaults and migrates the today sources', () => {
  const opts = { todayStr, currencies: ['$'], defaultCategory: 'Other', defaultSettings: { currency: '$', alertThreshold: 80 } };
  const bank = { id: 'bank', name: 'Bank', type: 'bank', balance: 0 };
  const wallet = { id: 7, name: 'Wallet', type: 'ewallet', balance: 0 };
  const old = sanitizeData({ settings: {} }, opts).settings;
  assert.equal(old.todaySources, 'all');
  assert.equal(old.todayCash, true);
  assert.deepEqual(old.todayAccountIds, []);
  const custom = sanitizeData(
    {
      settings: { todaySources: 'custom', todayCash: false, todayAccountIds: [7, '7', 'gone', 'bank'] },
      accounts: [bank, wallet]
    },
    opts
  ).settings;
  assert.equal(custom.todaySources, 'custom');
  assert.equal(custom.todayCash, false);
  assert.deepEqual(custom.todayAccountIds, ['bank', 7]);
  const looseCash = sanitizeData({ settings: { todayCash: 'yes' } }, opts).settings;
  assert.equal(looseCash.todayCash, true);
  const migrated = sanitizeData(
    { settings: { todaySources: 'custom', todaySourceTypes: ['cash', 'ewallet'] }, accounts: [bank, wallet] },
    opts
  ).settings;
  assert.equal(migrated.todayCash, true);
  assert.deepEqual(migrated.todayAccountIds, [7]);
  const migratedBank = sanitizeData(
    { settings: { todaySources: 'custom', todaySourceTypes: ['bank'] }, accounts: [bank, wallet] },
    opts
  ).settings;
  assert.equal(migratedBank.todayCash, false);
  assert.deepEqual(migratedBank.todayAccountIds, ['bank']);
  assert.equal(sanitizeData({ settings: { todaySources: 'nope' } }, opts).settings.todaySources, 'all');
});

test('monthly cash totals ignore accounts and use cash-side transfers', async () => {
  const { computeMonthlyCash } = await import('../src/budget.js');
  assert.equal(typeof computeMonthlyCash, 'function');
  const period = { start: '2026-11-01', end: '2026-12-01' };
  const totals = computeMonthlyCash({
    expenses: [
      { amount: 30, date: todayStr },
      { amount: 40, date: todayStr, accountId: 'bank' },
      { amount: 60, date: todayStr, accountId: 'wallet' },
      { amount: 999, date: '2026-10-31' }
    ],
    income: [{ amount: 5, date: todayStr }, { amount: 50, date: todayStr, accountId: 'bank' }],
    subscriptions: [{ id: 'cash-sub', cost: 20 }, { id: 'bank-sub', cost: 80, accountId: 'bank' }],
    transfers: [
      { amount: 10, date: todayStr, fromId: null, toId: 'bank' },
      { amount: 25, date: todayStr, fromId: 'bank', toId: null },
      { amount: 100, date: todayStr, fromId: 'bank', toId: 'wallet' },
      { amount: 7, date: '2026-10-31', fromId: 'bank', toId: null }
    ],
    period
  });
  assert.deepEqual(totals, { spent: 30, earned: 5, moved: 15, pending: 20 });
  const committed = totals.spent + totals.pending;
  const available = 500 + totals.earned + totals.moved;
  assert.equal(committed, 50);
  assert.equal(available, 520);
  assert.equal(available - committed, 470);
});

test('monthly pending subscriptions use cash payments only', async () => {
  const { computeMonthlyCash } = await import('../src/budget.js');
  assert.equal(typeof computeMonthlyCash, 'function');
  const period = { start: '2026-11-01', end: '2026-12-01' };
  const totals = computeMonthlyCash({
    expenses: [
      { amount: 40, date: todayStr, accountId: 'bank', subId: 'a' },
      { amount: 10, date: todayStr, subId: 'b' }
    ],
    income: [],
    subscriptions: [
      { id: 'a', cost: 20 },
      { id: 'b', cost: 10 },
      { id: 'c', cost: 30, existing: true, since: '2026-11-20', billingDay: 15 },
      { id: 'd', cost: 50, accountId: 'bank' }
    ],
    period
  });
  assert.deepEqual(totals, { spent: 10, earned: 0, moved: 0, pending: 20 });
});

test('cash<->account transfers leave today and carry unchanged', () => {
  const b = computeBudget({
    settings, expenses: [], income: [], todayStr,
    transfers: [
      { fromId: null, toId: 'bank', amount: 20, date: todayStr },
      { fromId: 'bank', toId: null, amount: 15, date: '2026-11-21' }
    ]
  });
  assert.equal(b.availableToday, 100 + 300);
  assert.equal(b.spentToday, 0);
  assert.equal(b.earnedToday, 0);
  assert.deepEqual(b.dayRows.map((r) => r.carried), [300, 200, 100]);
  assert.ok(b.dayRows.every((r) => !('moved' in r)));
});

test('suggestDaily spreads an allowance over the days left, in whole money', () => {
  assert.equal(suggestDaily(600, 30), 20);
  assert.equal(suggestDaily(100, 3), 33.33);
  assert.equal(suggestDaily(1000, 3, true), 333);
  assert.equal(suggestDaily(0, 30), 0);
  assert.equal(suggestDaily(600, 0), 0);
  assert.equal(suggestDaily(-10, 3), 0);
});

test('a subscription logs only the billing days after its last one', () => {
  const sub = { since: '2026-01-05', billingDay: 5, lastLogged: '2026-10-05' };
  assert.deepEqual(dueBillingDates(sub, '2026-11-12'), ['2026-11-05']);
  assert.deepEqual(dueBillingDates({ ...sub, lastLogged: '2026-11-05' }, '2026-11-12'), []);
});

test('changing the billing day to a later one keeps the coming bill', () => {
  const sub = { since: '2026-01-05', billingDay: 25, lastLogged: '2026-11-05' };
  assert.deepEqual(dueBillingDates(sub, '2026-11-12'), []);
  assert.deepEqual(dueBillingDates(sub, '2026-11-25'), ['2026-11-25']);
});

test('an old carry window still yields a carried total but a bounded history list', () => {
  const settings = { dailyBudget: 10, dailyRolloverStartDate: '2020-01-01', rolloverBase: 0, monthStartDay: 1 };
  const budget = computeBudget({ settings, expenses: [], income: [], todayStr: '2026-11-10' });
  const days = Math.round((Date.parse('2026-11-10') - Date.parse('2020-01-01')) / 86400000);
  assert.equal(budget.rolloverCarryover, days * 10);
  assert.equal(budget.dayRows.length, 60);
  assert.equal(budget.dayRows[0].date, '2026-11-09');
});
