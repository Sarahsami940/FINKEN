import { formatDay } from '@finken/domain/dates';
import { formatMoney } from '@finken/domain/format';
import type { SafeLine, SafeLineKey, SafeToSpend, SafeToSpendOptions } from '@finken/domain/health';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../ui/cn';

/** One colour per kind of money kept back, used in the bar and beside each section. */
const TONE: Record<Exclude<SafeLineKey, 'available'>, string> = {
  bills: '#e0793a',
  owed: '#c0352b',
  budgets: '#3b82c4',
  goals: '#8b5cf6',
  savings: '#d9a520',
};
const LEFT_TONE = 'var(--color-positive)';

/** Short names for the bar's key. */
const SHORT: Record<Exclude<SafeLineKey, 'available'>, string> = {
  bills: 'Bills',
  owed: 'Owed',
  budgets: 'Budgets',
  goals: 'Goals',
  savings: 'Savings',
};

/**
 * Safe to spend, taken apart: what you have, where each part of it is
 * already spoken for, item by item, and what is left.
 */
export function SafeBreakdown({
  safe,
  currency,
  onToggle,
}: {
  safe: SafeToSpend;
  currency: string;
  /** When given, lines that depend on a choice get a switch. */
  onToggle?: (option: keyof SafeToSpendOptions, on: boolean) => void;
}) {
  const money = (n: number) => (n < 0 ? `−${formatMoney(-n, currency)}` : formatMoney(n, currency));
  const available = safe.lines.find((l) => l.key === 'available')!;
  const kept = safe.lines.filter((l) => l.key !== 'available');
  const counted = kept.filter((l) => l.included && l.amount > 0);
  const left = Math.max(0, safe.amount);
  const whole = Math.max(1, counted.reduce((s, l) => s + l.amount, 0) + left);
  const negative = safe.amount < 0;

  return (
    <div className="space-y-5">
      {/* Where the money you have is going, in one bar. */}
      <div>
        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-sunken" role="img" aria-label="How your money is split">
          {counted.map((l) => (
            <span key={l.key} style={{ width: `${(l.amount / whole) * 100}%`, background: TONE[l.key as keyof typeof TONE] }} />
          ))}
          {left > 0 && <span style={{ width: `${(left / whole) * 100}%`, background: LEFT_TONE }} />}
        </div>
        <ul className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-ink-2">
          {counted.map((l) => (
            <li key={l.key} className="flex items-center gap-1.5">
              <Dot color={TONE[l.key as keyof typeof TONE]} />
              {SHORT[l.key as keyof typeof SHORT]} {Math.round((l.amount / whole) * 100)}%
            </li>
          ))}
          {left > 0 && (
            <li className="flex items-center gap-1.5">
              <Dot color={LEFT_TONE} />
              Safe to spend {Math.round((left / whole) * 100)}%
            </li>
          )}
        </ul>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line">
        <Section line={available} money={money} sign="" color="var(--color-ink)" heading="You have" />
        <p className="border-t border-line bg-canvas px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-3">Kept back for</p>
        {kept.map((l) => (
          <Section
            key={l.key}
            line={l}
            money={money}
            sign="−"
            color={TONE[l.key as keyof typeof TONE]}
            onToggle={l.optional && onToggle ? (on) => onToggle(l.optional!, on) : undefined}
          />
        ))}
        <div className={cn('flex items-center justify-between gap-3 border-t-2 border-line px-4 py-3.5', negative ? 'bg-negative-soft' : 'bg-positive-soft')}>
          <span className="flex items-center gap-2.5">
            <Dot color={negative ? 'var(--color-negative)' : LEFT_TONE} />
            <span>
              <span className="block text-sm font-bold text-ink">{negative ? 'Short by' : 'Left: safe to spend'}</span>
              <span className="block text-xs text-ink-2">
                {negative
                  ? `What is spoken for is more than you have, until ${formatDay(safe.until)}.`
                  : `About ${formatMoney(safe.perDay, currency)} a day for ${safe.days} ${safe.days === 1 ? 'day' : 'days'}, until ${formatDay(safe.until)}.`}
              </span>
            </span>
          </span>
          <span className={cn('money shrink-0 text-base font-extrabold', negative ? 'text-negative' : 'text-positive')}>{money(safe.amount)}</span>
        </div>
      </div>
    </div>
  );
}

function Section({
  line,
  money,
  sign,
  color,
  heading,
  onToggle,
}: {
  line: SafeLine;
  money: (n: number) => string;
  sign: string;
  color: string;
  heading?: string;
  onToggle?: (on: boolean) => void;
}) {
  const off = !line.included;
  const hasItems = line.items.length > 0;
  return (
    <details className={cn('group border-t border-line first:border-t-0', off && 'opacity-55')}>
      <summary className={cn('flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden')}>
        <span className="mt-1.5">
          <Dot color={color} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{heading ?? line.label}</span>
          <span className="mt-0.5 block text-xs text-ink-3">
            {hasItems ? `${line.items.length} ${line.items.length === 1 ? 'item' : 'items'}` : 'Nothing this month'}
            {off ? ' · not kept back' : ''}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className={cn('money text-sm font-bold', sign && line.included && line.amount > 0 ? 'text-ink' : sign ? 'text-ink-3' : 'text-ink')}>
            {sign && line.amount > 0 ? `${sign}${money(line.amount)}` : money(line.amount)}
          </span>
          <ChevronDown aria-hidden className="size-4 text-ink-3 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="px-4 pb-3.5 pl-9">
        <p className="mb-2.5 text-xs leading-relaxed text-ink-3">{line.explanation}</p>
        {hasItems && (
          <ul className="divide-y divide-line rounded-xl bg-canvas">
            {line.items.map((item) => {
              const body = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{item.label}</span>
                    {item.detail && <span className="block truncate text-xs text-ink-3">{item.detail}</span>}
                  </span>
                  <span className="money shrink-0 text-[13px] font-semibold text-ink-2">{money(item.amount)}</span>
                </>
              );
              return (
                <li key={item.key}>
                  {item.to ? (
                    <Link to={item.to} className="flex items-center gap-3 px-3 py-2.5 hover:bg-sunken">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-3 py-2.5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {onToggle && (
          <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-2">
            <input type="checkbox" checked={line.included} onChange={(e) => onToggle(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
            Keep this back
          </label>
        )}
      </div>
    </details>
  );
}

function Dot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color }} />;
}
