import { foldDelta } from './budget.js';

export const round2 = (n) => Math.round(n * 100) / 100;

export const has = (v) => v !== undefined && v !== null;

export const withAccount = (x, accountId) => {
  const { accountId: _old, ...rest } = x;
  return has(accountId) ? { ...rest, accountId } : rest;
};

export const dropAccount = (d, accountId) => {
  const strip = (x) => (x.accountId === accountId ? withAccount(x, null) : x);
  return {
    ...d,
    accounts: d.accounts.filter((a) => a.id !== accountId),
    transfers: d.transfers.filter((t) => t.fromId !== accountId && t.toId !== accountId),
    expenses: d.expenses.map(strip),
    income: d.income.map(strip),
    subscriptions: d.subscriptions.map(strip),
    goals: d.goals.map((g) => ({ ...g, contributions: g.contributions.map(strip) })),
    debts: d.debts.map((debt) => {
      const payments = Array.isArray(debt.payments) ? debt.payments : [];
      const touched = debt.accountId === accountId || payments.some((p) => p.accountId === accountId);
      return touched ? { ...strip(debt), payments: payments.map(strip) } : debt;
    })
  };
};

export const accountLinks = (d, accountId) => {
  const ids = (rows) => new Set(rows.filter((x) => x.accountId === accountId).map((x) => x.id));
  const payments = d.debts.flatMap((debt) => (Array.isArray(debt.payments) ? debt.payments : []));
  return {
    expenses: ids(d.expenses),
    income: ids(d.income),
    subscriptions: ids(d.subscriptions),
    contributions: ids(d.goals.flatMap((g) => g.contributions)),
    debts: ids(d.debts),
    payments: ids(payments),
    transfers: d.transfers.filter((t) => t.fromId === accountId || t.toId === accountId)
  };
};

export const restoreAccount = (d, account, index, links) => {
  if (d.accounts.some((a) => a.id === account.id)) return d;
  const accounts = [...d.accounts];
  accounts.splice(Math.max(0, Math.min(index, accounts.length)), 0, account);
  const relink = (set) => (x) => (set.has(x.id) && !has(x.accountId) ? { ...x, accountId: account.id } : x);
  const known = (id) => id === null || accounts.some((a) => a.id === id);
  const back = links.transfers.filter(
    (t) => known(t.fromId) && known(t.toId) && !d.transfers.some((x) => x.id === t.id)
  );
  return {
    ...d,
    accounts,
    transfers: [...d.transfers, ...back],
    expenses: d.expenses.map(relink(links.expenses)),
    income: d.income.map(relink(links.income)),
    subscriptions: d.subscriptions.map(relink(links.subscriptions)),
    goals: d.goals.map((g) => ({ ...g, contributions: g.contributions.map(relink(links.contributions)) })),
    debts: d.debts.map((debt) => {
      const payments = Array.isArray(debt.payments) ? debt.payments : [];
      const touched = links.debts.has(debt.id) || payments.some((p) => links.payments.has(p.id));
      return touched ? { ...relink(links.debts)(debt), payments: payments.map(relink(links.payments)) } : debt;
    })
  };
};

export const applyEntryChange = (d, kind, before, after, todayStr, index = 0) => {
  const key = kind === 'income' ? 'income' : 'expenses';
  let list = d[key];
  if (before && after) {
    list = list.map((x) => (x.id === before.id ? after : x));
  } else if (after) {
    if (list.some((x) => x.id === after.id)) return d;
    list = [...list];
    list.splice(Math.max(0, Math.min(index, list.length)), 0, after);
  } else if (before) {
    list = list.filter((x) => x.id !== before.id);
  }
  const delta = foldDelta(d.settings, todayStr, after, kind, d.accounts) - foldDelta(d.settings, todayStr, before, kind, d.accounts);
  return {
    ...d,
    [key]: list,
    settings: delta
      ? { ...d.settings, rolloverBase: round2((Number(d.settings.rolloverBase) || 0) + delta) }
      : d.settings
  };
};

export const syncDebtFromEntry = (d, entry) => {
  if (!has(entry.debtId)) return d;
  const sync = (x) => withAccount({ ...x, amount: entry.amount, date: entry.date }, entry.accountId);
  return {
    ...d,
    debts: d.debts.map((debt) => {
      if (debt.id !== entry.debtId) return debt;
      if (!has(entry.payId)) return sync(debt);
      return { ...debt, payments: (debt.payments || []).map((p) => (p.id === entry.payId ? sync(p) : p)) };
    })
  };
};

export const orderMoneyViews = (views, wide) => {
  const today = views.find((v) => v.id === 'today');
  if (!today) return views;
  const rest = views.filter((v) => v.id !== 'today');
  if (wide) return [today, ...rest];
  const mid = Math.floor(rest.length / 2);
  return [...rest.slice(0, mid), today, ...rest.slice(mid)];
};
