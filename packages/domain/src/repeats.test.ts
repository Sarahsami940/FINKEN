import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { repeatSuggestions } from './repeats';
import { buildSeed } from './seed';
import type { Transaction } from './types';

const TODAY = '2026-12-02';
let n = 0;
function tx(daysAgo: number, description: string, amount: number, extra: Partial<Transaction> = {}): Transaction {
  const date = addDays(TODAY, -daysAgo);
  return {
    id: `t${n++}`,
    spaceId: 's',
    type: 'expense',
    amount,
    currency: 'PKR',
    categoryId: 'food',
    date,
    description,
    accountId: 'wallet',
    createdAt: `${date}T09:00:00Z`,
    updatedAt: '',
    status: 'confirmed',
    ...extra,
  };
}

describe('one-tap repeats', () => {
  it('suggests what is recorded again and again, as it was last time', () => {
    const list = [tx(3, 'Lunch', 50000), tx(9, ' lunch ', 50000), tx(15, 'Lunch', 50000, { accountId: 'cash' }), tx(2, 'Lunch', 50000, { accountId: 'bank' })];
    expect(repeatSuggestions(list, TODAY)).toEqual([
      expect.objectContaining({ description: 'Lunch', amount: 50000, categoryId: 'food', accountId: 'bank', times: 4, type: 'expense' }),
    ]);
  });

  it('needs three times in the last 45 days, the same amount and category', () => {
    expect(repeatSuggestions([tx(3, 'Lunch', 50000), tx(9, 'Lunch', 50000)], TODAY)).toEqual([]);
    expect(repeatSuggestions([tx(3, 'Lunch', 50000), tx(9, 'Lunch', 50000), tx(60, 'Lunch', 50000)], TODAY)).toEqual([]);
    expect(repeatSuggestions([tx(3, 'Lunch', 50000), tx(9, 'Lunch', 60000), tx(12, 'Lunch', 50000)], TODAY)).toEqual([]);
    expect(repeatSuggestions([tx(3, 'Lunch', 50000), tx(9, 'Lunch', 50000), tx(12, 'Lunch', 50000, { categoryId: 'other' })], TODAY)).toEqual([]);
  });

  it('leaves out what is already recorded today, regular payments and money owed', () => {
    const three = (extra: Partial<Transaction>) => [tx(3, 'Tea', 10000, extra), tx(6, 'Tea', 10000, extra), tx(9, 'Tea', 10000, extra)];
    expect(repeatSuggestions([...three({}), tx(0, 'Tea', 10000)], TODAY)).toEqual([]);
    expect(repeatSuggestions(three({ recurringId: 'r' }), TODAY)).toEqual([]);
    expect(repeatSuggestions(three({ obligationId: 'o' }), TODAY)).toEqual([]);
    expect(repeatSuggestions(three({ type: 'transfer' }), TODAY)).toEqual([]);
  });

  it('finds the office lunch in the demo, and no monthly bills', () => {
    const seed = buildSeed('u', TODAY);
    const personal = seed.transactions.filter((t) => t.spaceId === seed.spaceIdByType.personal);
    const found = repeatSuggestions(personal, TODAY).map((r) => r.description);
    expect(found).toContain('Office lunch');
    expect(found).not.toContain('House rent');
  });
});
