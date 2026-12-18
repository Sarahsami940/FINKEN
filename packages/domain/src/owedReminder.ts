/**
 * Reminding someone who owes you (brief §21: "Ali owes you Rs. 8,000.
 * Remind Ali"). Finken writes a polite message from the records and opens
 * WhatsApp or the phone's messages app with it filled in. Nothing is sent
 * by Finken: the person presses send themselves, in their own app.
 */
import { diffDays, parseISODate } from './dates';
import { formatMoney } from './format';
import { type ObligationPosition, owedToYouKind } from './money';
import type { ISODate, Person } from './types';

const LOCALE = 'en-GB';

function dayMonth(iso: ISODate): string {
  return parseISODate(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' });
}

/** What this person still owes you, oldest due first: only money owed to you that is still open. */
export function owedByThem(personId: string, positions: ObligationPosition[]): ObligationPosition[] {
  return positions
    .filter((p) => p.obligation.personId === personId && p.state === 'open' && p.outstanding > 0 && owedToYouKind(p.obligation.kind))
    .sort((a, b) => (a.nextDue ?? '9999').localeCompare(b.nextDue ?? '9999'));
}

export interface ReminderOptions {
  currency: string;
  today: ISODate;
  /** Who the message is from: the person's own name, or the business's name. */
  from?: string;
  /** A business writes to a customer more formally. */
  business?: boolean;
}

function dueText(p: ObligationPosition, today: ISODate): string {
  if (!p.nextDue) return '';
  const days = diffDays(today, p.nextDue);
  if (days < 0) return ` (it was due on ${dayMonth(p.nextDue)})`;
  if (days === 0) return ' (due today)';
  return ` (due on ${dayMonth(p.nextDue)})`;
}

/** A short, polite reminder, from the records. Null when they owe nothing. */
export function reminderMessage(person: Pick<Person, 'id' | 'name'>, positions: ObligationPosition[], opts: ReminderOptions): string | null {
  const owed = owedByThem(person.id, positions);
  if (!owed.length) return null;
  const money = (n: number) => formatMoney(n, opts.currency);
  const total = owed.reduce((s, p) => s + p.outstanding, 0);
  const late = owed.some((p) => p.overdue);
  const name = person.name.trim();
  const greeting = opts.business ? `Dear ${name},` : `Hi ${name.split(/\s+/)[0]},`;
  const sign = opts.from?.trim() ? `\n\n${opts.business ? '' : '— '}${opts.from.trim()}` : '';
  const thanks = opts.business ? 'Thank you for your business.' : 'Thank you!';

  let body: string;
  if (owed.length === 1) {
    const p = owed[0];
    body = opts.business
      ? `This is a reminder that ${money(total)} is ${late ? 'now overdue' : 'outstanding'} for ${p.obligation.title}${dueText(p, opts.today)}.`
      : `Just a friendly reminder about the ${money(total)} for ${p.obligation.title}${dueText(p, opts.today)}.`;
  } else {
    const lines = owed.map((p) => `• ${p.obligation.title}: ${money(p.outstanding)}${dueText(p, opts.today)}`).join('\n');
    body = opts.business
      ? `This is a reminder that ${money(total)} is outstanding${late ? ', some of it overdue' : ''}:\n${lines}`
      : `Just a friendly reminder about the ${money(total)} still to be settled:\n${lines}`;
  }
  return `${greeting}\n\n${body}\n\n${thanks}${sign}`;
}

/**
 * A phone number as WhatsApp and text messages want it: country code and
 * digits only. A Pakistani number written the local way (0300 1234567)
 * gets the 92 code. Null when it is too short to be a phone number.
 */
export function internationalNumber(phone: string | undefined, countryCode = '92'): string | null {
  if (!phone) return null;
  let digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = countryCode + digits.slice(1);
  digits = digits.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** Opens WhatsApp with the message ready. Without a number, WhatsApp asks who to send it to. */
export function whatsappLink(message: string, phone?: string): string {
  const number = internationalNumber(phone);
  return `https://wa.me/${number ?? ''}?text=${encodeURIComponent(message)}`;
}

/** Opens the phone's messages app with the message ready. */
export function textMessageLink(message: string, phone?: string): string {
  const number = internationalNumber(phone);
  return `sms:${number ? `+${number}` : ''}?body=${encodeURIComponent(message)}`;
}
