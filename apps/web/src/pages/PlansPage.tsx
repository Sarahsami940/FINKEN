import { EVERY_PLAN, FEATURE_TEXT, PLAN_INFO, PLANS, type Plan } from '@finken/domain/plans';
import { Check, Info } from 'lucide-react';
import { useState } from 'react';
import { FeedbackDialog } from '../components/beta/Beta';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { cn } from '../components/ui/cn';
import { Badge, PageHeader } from '../components/ui/Misc';
import { usePlan } from '../data/plan';
import { BackLink } from './MoneyPages';

/**
 * Finken Free, Plus and Business (brief §35 to §37). What each adds, the
 * person's own plan, and how to change it. Prices come later, from market
 * testing; until payments are connected, Finken changes a plan on request.
 */
export function PlansPage() {
  const { plan, plansOn, hasAccount } = usePlan();
  const [asking, setAsking] = useState<Plan | null>(null);

  return (
    <div>
      <BackLink to="/more">Manage</BackLink>
      <PageHeader title="Plans" subtitle="Finken Free is genuinely useful on its own. Plus and Business add more as you need it." />

      <div role="status" className="mb-5 flex items-start gap-3 rounded-card border border-accent/20 bg-accent-soft px-4 py-3.5 text-sm leading-relaxed text-ink-2">
        <Info aria-hidden className="mt-0.5 size-[18px] shrink-0 text-accent-strong" />
        <p className="min-w-0 flex-1">
          {!hasAccount ? (
            <>
              <strong className="font-bold text-ink">Everything is included here.</strong> Plans come with a Finken account; Finken kept in this browser includes every feature.
            </>
          ) : plansOn ? (
            <>
              <strong className="font-bold text-ink">You are on {PLAN_INFO[plan].name}.</strong> Payments in the app are not switched on yet. To change your plan, ask Finken and we
              will change it for you.
            </>
          ) : (
            <>
              <strong className="font-bold text-ink">During the beta, everything is included.</strong> These are the plans Finken will have. Nothing is charged, and nothing you add
              now will be taken away.
            </>
          )}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        {PLANS.map((p, i) => {
          const info = PLAN_INFO[p];
          const current = hasAccount && plansOn && p === plan;
          return (
            <Card key={p} className={cn('flex flex-col', current && 'border-ink')}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold tracking-tight text-ink">{info.name}</h2>
                {current && <Badge tone="accent">Your plan</Badge>}
              </div>
              <p className="mt-1 text-sm text-ink-2">{info.purpose}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {i > 0 && <li className="font-semibold text-ink">Everything in {PLAN_INFO[PLANS[i - 1]].name}, and:</li>}
                {(p === 'free' ? EVERY_PLAN : info.adds.map((f) => FEATURE_TEXT[f])).map((line) => (
                  <li key={line} className="flex items-start gap-2 text-ink-2">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
                    {line}
                  </li>
                ))}
              </ul>
              {hasAccount && plansOn && p !== plan && (
                <Button className="mt-5" onClick={() => setAsking(p)}>
                  Ask for {info.name}
                </Button>
              )}
            </Card>
          );
        })}
      </div>
      {asking && <FeedbackDialog open onClose={() => setAsking(null)} initialMessage={`Please move me to ${PLAN_INFO[asking].name}.`} />}
    </div>
  );
}
