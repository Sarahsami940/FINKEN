import { Lightbulb, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAppState } from '../../data/hooks';
import { store } from '../../data/store';
import { cn } from './cn';

/**
 * "Did you know?" (brief §22 and §32): a short tip shown where it helps,
 * once. Instead of a tutorial, people learn Finken while using it. "Got it"
 * hides a tip for good on this device.
 */
export const TIPS = {
  'budget-form': 'A budget works best when you look at your spending during the month, not only at the end. Finken shows how fast it is being used.',
  'budgets-pace': 'Finken watches your spending pace and warns you when a budget is likely to run out before the period ends.',
  'loan-form': 'Finken can remind you before repayments are due.',
  'owed-form': 'When it is due, Finken can help you remind them: it writes the message, and you send it on WhatsApp or as a text.',
  'goal-form': 'A little, often, is the easiest way to reach a goal. Finken shows whether you are on track.',
  'ask-finken': 'You can ask Finken questions about your money, such as "How much did I spend on fuel last month?" or "How much does Ali owe me?"',
} as const;

export type TipId = keyof typeof TIPS;

/** Shown once as a message after the first expense, rather than in place. */
export const FIRST_EXPENSE_TIP = 'first-expense';

export function Tip({ id, action, className }: { id: TipId; action?: ReactNode; className?: string }) {
  const { tipsSeen, user } = useAppState();
  if (!user || tipsSeen.includes(id)) return null;
  return (
    <aside aria-label="Did you know?" className={cn('flex gap-3 rounded-card border border-accent/20 bg-accent-soft px-3.5 py-3 text-sm', className)}>
      <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />
      <div className="min-w-0 flex-1 leading-relaxed text-ink-2">
        <strong className="font-bold text-ink">Did you know?</strong> {TIPS[id]}
        {action && <div className="mt-1.5">{action}</div>}
      </div>
      <button
        type="button"
        onClick={() => store.seeTip(id)}
        aria-label="Got it, hide this tip"
        title="Got it"
        className="-m-1 flex size-7 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-surface hover:text-ink"
      >
        <X aria-hidden className="size-4" />
      </button>
    </aside>
  );
}
