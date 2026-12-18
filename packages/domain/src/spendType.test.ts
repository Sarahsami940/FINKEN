import { describe, expect, it } from 'vitest';
import { daysIn } from './analytics';
import { defaultCategories, SPEND_TYPES } from './defaults';
import { ofSpendType, spendingByType } from './money';
import type { Category, Transaction } from './types';

const cat = (id: string, spendType?: Category['spendType']): Category => ({
  id,
  spaceId: 's',
  name: id,
  kind: 'expense',
  icon: 'circle',
  color: 'slate',
  subcategories: [],
  spendType,
});
const tx = (id: string, type: Transaction['type'], amount: number, categoryId?: string): Transaction => ({
  id,
  spaceId: 's',
  type,
  amount,
  currency: 'PKR',
  date: '2026-12-01',
  description: '',
  accountId: 'cash',
  categoryId,
  createdAt: '',
  updatedAt: '',
  status: 'confirmed',
});

describe('needs, wants and saving', () => {
  it('splits spending by the type of its category, with refunds taken off and untyped spending kept apart', () => {
    const categories = [cat('food', 'need'), cat('shopping', 'want'), cat('committee', 'saving'), cat('pets')];
    const split = spendingByType(
      [
        tx('1', 'expense', 50_000, 'food'),
        tx('2', 'expense', 20_000, 'shopping'),
        tx('3', 'refund', 5_000, 'shopping'),
        tx('4', 'expense', 30_000, 'committee'),
        tx('5', 'expense', 7_000, 'pets'),
        tx('6', 'expense', 3_000),
        tx('7', 'income', 900_000),
        tx('8', 'transfer', 40_000),
      ],
      categories,
    );
    expect(split).toEqual({ need: 50_000, want: 15_000, saving: 30_000, unset: 10_000, total: 105_000 });
  });

  it('gives built-in categories a type in Personal and Family Spaces, and none in Business', () => {
    const personal = defaultCategories('p', 'personal').filter((c) => c.kind === 'expense');
    expect(personal.every((c) => c.spendType)).toBe(true);
    expect(personal.find((c) => c.name === 'Savings')?.spendType).toBe('saving');
    expect(personal.find((c) => c.name === 'Food')?.spendType).toBe('need');
    expect(personal.find((c) => c.name === 'Shopping')?.spendType).toBe('want');
    expect(
      defaultCategories('f', 'family')
        .filter((c) => c.kind === 'expense')
        .every((c) => c.spendType),
    ).toBe(true);
    expect(defaultCategories('b', 'business').some((c) => c.spendType)).toBe(false);
    expect(
      defaultCategories('p', 'personal')
        .filter((c) => c.kind === 'income')
        .some((c) => c.spendType),
    ).toBe(false);
    expect(SPEND_TYPES.savings).toBe('saving');
  });
});

describe('editing an account by its balance today', () => {
  it('works out the starting point so the account shows exactly the balance typed, whatever is recorded', async () => {
    const { accountBalances, openingForBalance } = await import('./money');
    const account = { id: 'cash', spaceId: 's', name: 'Cash', kind: 'cash' as const, openingBalance: 10_000 };
    const recorded = [tx('a', 'expense', 3_000), tx('b', 'income', 50_000)];
    // Finken shows 57,000; the wallet really holds 40,000.
    expect(accountBalances([account], recorded)[0].balance).toBe(57_000);
    const opening = openingForBalance('cash', 40_000, recorded);
    expect(accountBalances([{ ...account, openingBalance: opening }], recorded)[0].balance).toBe(40_000);
  });
});

describe('filtering by what spending was for', () => {
  it('keeps only expenses in categories of that type', () => {
    const cats = [cat('food', 'need'), cat('fun', 'want'), cat('gold', 'saving'), cat('misc')];
    const list = [tx('a', 'expense', 100, 'food'), tx('b', 'expense', 50, 'fun'), tx('c', 'income', 70, 'food'), tx('d', 'expense', 20, 'misc'), tx('e', 'expense', 30)];
    expect(ofSpendType(list, cats, 'need').map((t) => t.id)).toEqual(['a']);
    expect(ofSpendType(list, cats, 'want').map((t) => t.id)).toEqual(['b']);
    expect(ofSpendType(list, cats, 'saving')).toEqual([]);
  });
});

describe('day by day', () => {
  it('gives every day of the range, empty days included', () => {
    const days = daysIn([{ ...tx('a', 'expense', 100, 'food'), date: '2026-12-02' }], { from: '2026-12-01', to: '2026-12-03' });
    expect(days.map((d) => [d.from, d.spent])).toEqual([
      ['2026-12-01', 0],
      ['2026-12-02', 100],
      ['2026-12-03', 0],
    ]);
  });
});
