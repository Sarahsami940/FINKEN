/**
 * Everything in the person's Spaces as one Excel workbook, a sheet per kind
 * of record, with plain column names, so it can be read, filtered and added
 * up without Finken. Built on the device from what it already holds.
 */
import { monthRange, today } from '@finken/domain/dates';
import { accountBalances, DIRECTION, obligationPosition, summarize, transactionLabel } from '@finken/domain/money';
import { budgetPeriod, budgetSpent, frequencyLabel, goalStatus } from '@finken/domain/planning';
import type { Cell } from '@finken/domain/reports';
import type { ObligationKind } from '@finken/domain/types';
import { type TableSheet, tablesToXlsx } from '@finken/domain/xlsx';
import type { AppState } from './store';

const SPEND_TYPE = { need: 'Need', want: 'Want', saving: 'Saving' } as const;
const OWED_KIND: Record<ObligationKind, string> = {
  receivable: 'They owe you',
  payable: 'You owe them',
  lent: 'You lent',
  borrowed: 'You borrowed',
};
const BUDGET_REPEATS = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year', custom: 'Once (set dates)' } as const;
const yes = (b: boolean | undefined) => (b ? 'Yes' : 'No');

export function workbookSheets(state: AppState, anchor = today()): TableSheet[] {
  const spaceIds = new Set(state.spaces.map((s) => s.id));
  const own = <T extends { spaceId: string }>(items: T[]) => items.filter((i) => spaceIds.has(i.spaceId));
  const spaceName = new Map(state.spaces.map((s) => [s.id, s.name]));
  const currency = new Map(state.spaces.map((s) => [s.id, s.currency]));
  const accounts = own(state.accounts);
  const categories = own(state.categories);
  const transactions = own(state.transactions);
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const category = new Map(categories.map((c) => [c.id, c]));
  const subName = (categoryId?: string, subId?: string) => category.get(categoryId ?? '')?.subcategories.find((s) => s.id === subId)?.name ?? '';
  const person = new Map(own(state.people).map((p) => [p.id, p.name]));
  const obligation = new Map(own(state.obligations).map((o) => [o.id, o]));
  const goalName = new Map(own(state.goals).map((g) => [g.id, g.name]));
  const month = monthRange(anchor);
  const sp = (id: string) => spaceName.get(id) ?? '';
  const cur = (id: string) => currency.get(id) ?? '';

  const summary: TableSheet = {
    name: 'Summary',
    columns: ['Space', 'Kind', 'Currency', 'Money in accounts', 'Income this month', 'Spent this month', 'Set aside for goals', 'Transactions', 'Status'],
    money: [3, 4, 5, 6],
    rows: state.spaces.map((s) => {
      const inSpace = transactions.filter((t) => t.spaceId === s.id);
      const month_ = summarize(inSpace, month);
      const balance = accountBalances(
        accounts.filter((a) => a.spaceId === s.id && !a.archived),
        inSpace,
      ).reduce((sum, b) => sum + b.balance, 0);
      const saved = own(state.goals)
        .filter((g) => g.spaceId === s.id)
        .reduce((sum, g) => sum + goalStatus(g, state.goalEntries, anchor).saved, 0);
      return [
        s.name,
        s.type[0].toUpperCase() + s.type.slice(1),
        s.currency,
        balance,
        month_.income,
        month_.spent,
        saved,
        inSpace.length,
        s.status === 'active' ? 'Active' : 'Archived',
      ];
    }),
  };

  const sorted = [...transactions].sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)));
  const transactionSheet: TableSheet = {
    name: 'Transactions',
    columns: [
      'Date',
      'Space',
      'Type',
      'Description',
      'Category',
      'Subcategory',
      'Need, want or saving',
      'Account',
      'To account',
      'Person',
      'Money in',
      'Money out',
      'Moved between accounts',
      'Currency',
      'Notes',
    ],
    money: [10, 11, 12],
    rows: sorted.map((t) => {
      const c = category.get(t.categoryId ?? '');
      const dir = DIRECTION[t.type];
      const label = transactionLabel(t, accounts, t.obligationId ? obligation.get(t.obligationId) : undefined);
      return [
        t.date,
        sp(t.spaceId),
        label,
        t.description,
        c?.name ?? '',
        subName(t.categoryId, t.subcategoryId),
        c?.kind === 'expense' && c.spendType ? SPEND_TYPE[c.spendType] : '',
        accountName.get(t.accountId) ?? '',
        accountName.get(t.toAccountId ?? '') ?? (t.otherSpaceId ? sp(t.otherSpaceId) : ''),
        person.get(t.personId ?? '') ?? '',
        dir > 0 ? t.amount : '',
        dir < 0 ? t.amount : '',
        dir === 0 ? t.amount : '',
        t.currency,
        t.notes ?? '',
      ];
    }),
  };

  const balances = accountBalances(accounts, transactions);
  const accountSheet: TableSheet = {
    name: 'Accounts',
    columns: ['Space', 'Account', 'Kind', 'Opening balance', 'Balance now', 'Currency', 'Archived'],
    money: [3, 4],
    rows: balances.map(({ account: a, balance }) => [sp(a.spaceId), a.name, a.kind[0].toUpperCase() + a.kind.slice(1), a.openingBalance, balance, cur(a.spaceId), yes(a.archived)]),
  };

  const categorySheet: TableSheet = {
    name: 'Categories',
    columns: ['Space', 'For', 'Category', 'Subcategories', 'Need, want or saving', 'Notes'],
    rows: categories.map((c) => [
      sp(c.spaceId),
      c.kind === 'expense' ? 'Spending' : 'Income',
      c.name,
      c.subcategories.map((s) => s.name).join(', '),
      c.kind === 'expense' && c.spendType ? SPEND_TYPE[c.spendType] : '',
      c.notes ?? '',
    ]),
  };

  const budgetSheet: TableSheet = {
    name: 'Budgets',
    columns: ['Space', 'Budget', 'Covers', 'Repeats', 'Limit', 'Spent this period', 'Left', 'Period from', 'Period to', 'Started', 'Ends', 'Currency'],
    money: [4, 5, 6],
    rows: own(state.budgets).map((b) => {
      const period = budgetPeriod(b, anchor);
      const spent = period ? budgetSpent(b, transactions, period) : '';
      const covers = b.categoryId ? [category.get(b.categoryId)?.name ?? '', subName(b.categoryId, b.subcategoryId)].filter(Boolean).join(' › ') : 'All spending';
      return [
        sp(b.spaceId),
        b.name,
        covers,
        BUDGET_REPEATS[b.frequency],
        b.amount,
        spent,
        typeof spent === 'number' ? b.amount - spent : '',
        period?.from ?? '',
        period?.to ?? '',
        b.startDate,
        b.endDate ?? '',
        cur(b.spaceId),
      ] as Cell[];
    }),
  };

  const goalSheet: TableSheet = {
    name: 'Goals',
    columns: ['Space', 'Goal', 'Target', 'Saved', 'Still needed', 'Progress %', 'Target date', 'Needed each month', 'Linked category', 'Currency', 'Description'],
    money: [2, 3, 4, 7],
    rows: own(state.goals).map((g) => {
      const s = goalStatus(g, state.goalEntries, anchor);
      return [
        sp(g.spaceId),
        g.name,
        g.targetAmount,
        s.saved,
        s.remaining,
        Math.round(s.progress * 100),
        g.targetDate ?? '',
        s.monthlyNeeded ?? '',
        category.get(g.categoryId ?? '')?.name ?? '',
        cur(g.spaceId),
        g.description,
      ];
    }),
  };

  const goalMoney: TableSheet = {
    name: 'Goal money',
    columns: ['Date', 'Space', 'Goal', 'Added', 'Taken out', 'Note', 'Currency'],
    money: [3, 4],
    rows: own(state.goalEntries)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [e.date, sp(e.spaceId), goalName.get(e.goalId) ?? '', e.amount > 0 ? e.amount : '', e.amount < 0 ? -e.amount : '', e.note ?? '', cur(e.spaceId)]),
  };

  const STATUS = { active: 'Active', paused: 'Paused', cancelled: 'Stopped', ended: 'Ended' } as const;
  const regular: TableSheet = {
    name: 'Regular payments',
    columns: ['Space', 'Name', 'Direction', 'Amount', 'Repeats', 'Next due', 'Started', 'Ends', 'Status', 'Category', 'Account', 'Currency'],
    money: [3],
    rows: own(state.recurring).map((r) => [
      sp(r.spaceId),
      r.name,
      r.type === 'income' ? 'Money in' : 'Payment',
      r.amount,
      frequencyLabel(r),
      r.status === 'active' ? r.nextDueDate : '',
      r.startDate,
      r.endDate ?? '',
      STATUS[r.status],
      category.get(r.categoryId ?? '')?.name ?? '',
      accountName.get(r.accountId) ?? '',
      cur(r.spaceId),
    ]),
  };

  const owed: TableSheet = {
    name: 'Money owed',
    columns: ['Space', 'Person', 'What', 'Kind', 'Amount', 'Settled', 'Outstanding', 'Started', 'Due', 'Status', 'Currency', 'Notes'],
    money: [4, 5, 6],
    rows: own(state.obligations).map((o) => {
      const p = obligationPosition(o, transactions, anchor);
      const status = p.state === 'cancelled' ? 'Written off' : p.state === 'settled' ? 'Settled' : p.overdue ? 'Overdue' : 'Open';
      return [
        sp(o.spaceId),
        person.get(o.personId) ?? '',
        o.title,
        OWED_KIND[o.kind],
        o.amount,
        p.settled,
        p.outstanding,
        o.date,
        o.dueDate ?? '',
        status,
        o.currency,
        o.notes ?? '',
      ];
    }),
  };

  return [summary, transactionSheet, accountSheet, budgetSheet, goalSheet, goalMoney, regular, owed, categorySheet];
}

/** Builds the workbook and saves it to the device's downloads. */
export function downloadExcel(state: AppState) {
  const bytes = tablesToXlsx(workbookSheets(state));
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `finken-data-${today()}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
