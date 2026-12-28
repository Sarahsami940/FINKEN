import { today } from '@finken/domain/dates';
import { buildInsights, INSIGHT_SECTIONS, type Insight, type InsightSection } from '@finken/domain/insights';
import { Lightbulb } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSpaceData } from '../../data/hooks';
import { cn } from '../ui/cn';
import { EmptyState } from '../ui/Misc';
import { Modal } from '../ui/Modal';
import { TextLink } from './DashboardParts';

/**
 * What Finken noticed in the records: a lightbulb at the top of the app,
 * beside Ask Finken, with how many things are worth a look. It opens the
 * full list, by topic.
 */
const TONE: Record<Insight['tone'], string> = {
  neutral: 'bg-accent-soft text-accent-strong',
  positive: 'bg-positive-soft text-positive',
  attention: 'bg-warning-soft text-warning',
};

function useInsights(): Insight[] {
  const { currency, transactions, categories, recurring, budgets, obligations, people, accounts, goals, goalEntries } = useSpaceData();
  const now = today();
  return useMemo(
    () => buildInsights({ transactions, categories, recurring, budgets, obligations, people, accounts, goals, goalEntries, currency, anchor: now }),
    [transactions, categories, recurring, budgets, obligations, people, accounts, goals, goalEntries, currency, now],
  );
}

export function NoticedButton({ className }: { className?: string }) {
  const insights = useInsights();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  // Following a suggestion goes to another screen: the list steps aside.
  // biome-ignore lint/correctness/useExhaustiveDependencies: closes on a change of screen only
  useEffect(() => setOpen(false), [pathname]);

  const count = insights.length;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={count > 0 ? `Finken noticed ${count} ${count === 1 ? 'thing' : 'things'}` : 'Finken noticed'}
        className={cn('relative flex size-10 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-sunken hover:text-ink', className)}
      >
        <Lightbulb aria-hidden className="size-5" />
        {count > 0 && (
          <span aria-hidden className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-fill">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Finken noticed" description="Based only on what you have recorded in this Space.">
        <NoticedList insights={insights} />
      </Modal>
    </>
  );
}

function NoticedList({ insights }: { insights: Insight[] }) {
  const [section, setSection] = useState<InsightSection | 'all'>('all');
  const present = INSIGHT_SECTIONS.filter((s) => insights.some((i) => i.section === s.value));
  const shown = section === 'all' ? insights : insights.filter((i) => i.section === section);

  if (insights.length === 0) {
    return (
      <EmptyState
        icon={Lightbulb}
        title="Nothing to point out yet"
        message="Finken only shares what your records support. Keep recording income and spending, and things worth a look will appear here."
        className="py-6"
      />
    );
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Insight topic">
        {[{ value: 'all' as const, label: `All (${insights.length})` }, ...present.map((s) => ({ value: s.value, label: s.label }))].map((s) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={section === s.value}
            onClick={() => setSection(s.value)}
            className={cn(
              'h-8 rounded-full border px-3.5 text-[13px] font-semibold transition-colors',
              section === s.value ? 'border-accent bg-accent text-on-fill' : 'border-line bg-surface text-ink-2 hover:border-line-strong',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
      <ul className="space-y-3">
        {shown.map((insight) => (
          <li key={insight.id} className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-start gap-3.5">
              <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', TONE[insight.tone])}>
                <Lightbulb className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-3">{INSIGHT_SECTIONS.find((s) => s.value === insight.section)?.label}</p>
                <p className="mt-0.5 text-[15px] font-bold text-ink">{insight.title}</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-2">{insight.detail}</p>
            {insight.why && (
              <p className="mt-2 text-sm leading-relaxed text-ink-2">
                <span className="font-semibold text-ink">Why it matters: </span>
                {insight.why}
              </p>
            )}
            {insight.facts && insight.facts.length > 0 && (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-control bg-canvas px-3.5 py-3 text-[13px]">
                {insight.facts.map((f) => (
                  <div key={f.label} className="min-w-0">
                    <dt className="truncate text-ink-3">{f.label}</dt>
                    <dd className="money truncate font-bold text-ink">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {insight.action && (
              <div className="pt-3">
                <TextLink to={insight.action.to}>{insight.action.label}</TextLink>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
