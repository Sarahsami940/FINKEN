/**
 * One-tap repeats (brief §7, Intelligent Capture): "If someone repeatedly
 * records Rs. 500 → Lunch → Food, Finken can suggest: Lunch — Rs. 500?"
 *
 * Learned only from the person's own records in one Space: the same
 * description, amount, category and type, recorded at least three times in
 * the last 45 days (so monthly bills are not suggested). Things already recorded today, and regular payments that
 * Coming up handles, are left out.
 */
import { addDays, today } from './dates';
import type { ID, ISODate, Transaction } from './types';

export interface RepeatSuggestion {
  /** Stable for the same pattern, so a screen can key on it. */
  key: string;
  type: 'expense' | 'income';
  description: string;
  amount: number;
  categoryId?: ID;
  subcategoryId?: ID;
  /** The account used the last time. */
  accountId: ID;
  times: number;
  lastDate: ISODate;
}

const MIN_TIMES = 3;
const WINDOW_DAYS = 45;

const normalise = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

export function repeatSuggestions(transactions: Transaction[], anchor: ISODate = today(), limit = 3): RepeatSuggestion[] {
  const from = addDays(anchor, -WINDOW_DAYS);
  const groups = new Map<string, { items: Transaction[]; today: boolean }>();
  for (const t of transactions) {
    if ((t.type !== 'expense' && t.type !== 'income') || t.recurringId || t.obligationId || !t.description.trim()) continue;
    if (t.date < from || t.date > anchor) continue;
    const key = [t.type, normalise(t.description), t.amount, t.categoryId ?? '', t.subcategoryId ?? ''].join('|');
    const group = groups.get(key) ?? { items: [], today: false };
    group.items.push(t);
    if (t.date === anchor) group.today = true;
    groups.set(key, group);
  }
  const out: RepeatSuggestion[] = [];
  for (const [key, { items, today: doneToday }] of groups) {
    if (items.length < MIN_TIMES || doneToday) continue;
    const last = items.reduce((a, b) => (b.date > a.date || (b.date === a.date && b.createdAt > a.createdAt) ? b : a));
    out.push({
      key,
      type: last.type as 'expense' | 'income',
      description: last.description.trim(),
      amount: last.amount,
      categoryId: last.categoryId,
      subcategoryId: last.subcategoryId,
      accountId: last.accountId,
      times: items.length,
      lastDate: last.date,
    });
  }
  return out.sort((a, b) => b.times - a.times || b.lastDate.localeCompare(a.lastDate) || a.key.localeCompare(b.key)).slice(0, limit);
}
