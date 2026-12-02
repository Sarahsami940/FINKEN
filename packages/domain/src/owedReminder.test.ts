import { describe, expect, it } from 'vitest';
import { obligationPosition } from './money';
import { internationalNumber, owedByThem, reminderMessage, textMessageLink, whatsappLink } from './owedReminder';
import type { Obligation, Transaction } from './types';

const TODAY = '2026-12-02';
let n = 0;
function owe(kind: Obligation['kind'], amount: number, title: string, extra: Partial<Obligation> = {}): Obligation {
  return { id: `o${n++}`, spaceId: 's', kind, personId: 'ali', title, amount, currency: 'PKR', date: '2026-11-01', status: 'open', createdAt: '', updatedAt: '', ...extra };
}
const paid = (o: Obligation, amount: number): Transaction => ({
  id: `t${n++}`,
  spaceId: 's',
  type: 'income',
  amount,
  currency: 'PKR',
  date: '2026-11-20',
  description: '',
  accountId: 'bank',
  obligationId: o.id,
  createdAt: '',
  updatedAt: '',
  status: 'confirmed',
});
const ali = { id: 'ali', name: 'Ali Khan' };

describe('reminding someone who owes you', () => {
  const tickets = owe('receivable', 800000, 'Concert tickets', { dueDate: '2026-12-10' });
  const dinner = owe('receivable', 400000, 'Dinner share', { dueDate: '2026-11-25' });
  const mine = owe('payable', 100000, 'Book I borrowed money for');
  const settled = owe('receivable', 50000, 'Taxi');
  const tx = [paid(dinner, 100000), paid(settled, 50000)];
  const positions = [tickets, dinner, mine, settled].map((o) => obligationPosition(o, tx, TODAY));

  it('counts only what is still owed to you, oldest due first', () => {
    expect(owedByThem('ali', positions).map((p) => [p.obligation.title, p.outstanding])).toEqual([
      ['Dinner share', 300000],
      ['Concert tickets', 800000],
    ]);
  });

  it('writes one friendly line for one amount, from the records', () => {
    const one = [obligationPosition(tickets, [], TODAY)];
    expect(reminderMessage(ali, one, { currency: 'PKR', today: TODAY, from: 'Sara' })).toBe(
      'Hi Ali,\n\nJust a friendly reminder about the Rs. 8,000 for Concert tickets (due on 10 December).\n\nThank you!\n\n— Sara',
    );
  });

  it('lists several amounts, and says when one was due', () => {
    const text = reminderMessage(ali, positions, { currency: 'PKR', today: TODAY })!;
    expect(text).toContain('the Rs. 11,000 still to be settled');
    expect(text).toContain('• Dinner share: Rs. 3,000 (it was due on 25 November)');
    expect(text).toContain('• Concert tickets: Rs. 8,000 (due on 10 December)');
    expect(text).not.toContain('Book');
    expect(text).not.toContain('Taxi');
  });

  it('writes to a customer more formally, from the business', () => {
    const late = [obligationPosition(dinner, tx, TODAY)];
    const text = reminderMessage({ id: 'ali', name: 'Al-Noor Traders' }, late, { currency: 'PKR', today: TODAY, from: 'Karachi Print Studio', business: true });
    expect(text).toBe(
      'Dear Al-Noor Traders,\n\nThis is a reminder that Rs. 3,000 is now overdue for Dinner share (it was due on 25 November).\n\nThank you for your business.\n\nKarachi Print Studio',
    );
  });

  it('has nothing to say when nothing is owed', () => {
    expect(reminderMessage({ id: 'bilal', name: 'Bilal' }, positions, { currency: 'PKR', today: TODAY })).toBeNull();
  });
});

describe('phone numbers and links', () => {
  it('reads Pakistani and international numbers', () => {
    expect(internationalNumber('0300 1234567')).toBe('923001234567');
    expect(internationalNumber('+92 300-1234567')).toBe('923001234567');
    expect(internationalNumber('0044 20 7946 0958')).toBe('442079460958');
    expect(internationalNumber('12')).toBeNull();
    expect(internationalNumber('')).toBeNull();
  });

  it('opens WhatsApp or messages with the text filled in', () => {
    expect(whatsappLink('Hi Ali & co', '0300 1234567')).toBe('https://wa.me/923001234567?text=Hi%20Ali%20%26%20co');
    // Without a number, WhatsApp asks who to send it to.
    expect(whatsappLink('Hi')).toBe('https://wa.me/?text=Hi');
    expect(textMessageLink('Hi Ali', '03001234567')).toBe('sms:+923001234567?body=Hi%20Ali');
  });
});
