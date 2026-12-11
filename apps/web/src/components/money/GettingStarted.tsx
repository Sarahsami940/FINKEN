import { Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { tryingFinken } from '../../data/account';
import { useAppState, useSpaceData } from '../../data/hooks';
import { store } from '../../data/store';
import { cn } from '../ui/cn';
import { useAddFlow } from './AddFlow';

/** Kept with the "seen" tips on this device. */
export const BALANCES_CHECKED = 'checklist:balances';
const HIDDEN = 'checklist:hidden';

/**
 * Three first steps for a new account, instead of a tour: each one ticks
 * itself off when it is done, and the list goes away once all three are.
 * Not shown in the demo, which starts with everything already in place.
 */
export function GettingStarted() {
  const { user, tipsSeen } = useAppState();
  const { transactions, accounts, budgets } = useSpaceData();
  const { openMenu, canAdd } = useAddFlow();
  if (!user || user.isGuest || tryingFinken || !canAdd || tipsSeen.includes(HIDDEN)) return null;

  const steps = [
    {
      key: 'add',
      label: "Add today's spending",
      hint: 'Amount, category, Save. A few seconds each.',
      done: transactions.length > 0,
      action: (
        <button type="button" onClick={openMenu} className="font-bold text-accent-strong hover:underline">
          Add
        </button>
      ),
    },
    {
      key: 'balances',
      label: 'Check your account balances',
      hint: 'Tell Finken what your bank, cash and wallet hold today.',
      done: tipsSeen.includes(BALANCES_CHECKED) || accounts.some((a) => a.openingBalance !== 0),
      action: (
        <Link to="/money" className="font-bold text-accent-strong hover:underline">
          Accounts
        </Link>
      ),
    },
    {
      key: 'budget',
      label: 'Set one budget',
      hint: 'A monthly limit for the category you spend most on.',
      done: budgets.length > 0,
      action: (
        <Link to="/plan/budgets" className="font-bold text-accent-strong hover:underline">
          Budgets
        </Link>
      ),
    },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  return (
    <section aria-labelledby="getting-started" className="rounded-card border border-accent/25 bg-accent-soft p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="getting-started" className="text-[15px] font-bold text-ink">
            Getting started
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {done} of {steps.length} done
          </p>
        </div>
        <button
          type="button"
          onClick={() => store.seeTip(HIDDEN)}
          aria-label="Hide Getting started"
          className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-surface hover:text-ink"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <ol className="mt-3 space-y-2.5">
        {steps.map((s) => (
          <li key={s.key} className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn(
                'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border',
                s.done ? 'border-positive bg-positive text-on-fill' : 'border-accent/40 bg-surface',
              )}
            >
              {s.done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block text-sm font-semibold', s.done ? 'text-ink-3 line-through' : 'text-ink')}>
                {s.label}
                <span className="sr-only">{s.done ? ' (done)' : ''}</span>
              </span>
              {!s.done && <span className="block text-[13px] text-ink-2">{s.hint}</span>}
            </span>
            {!s.done && <span className="shrink-0 text-sm">{s.action}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
