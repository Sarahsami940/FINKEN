import { formatMoney, formatPercent } from '@finken/domain/format';
import type { spendingByCategory, spendingByType } from '@finken/domain/money';
import { colorOf } from '@finken/domain/palette';
import { Sparkles } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DonutChart } from '../charts/DonutChart';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/Misc';
import { TextLink } from './DashboardParts';

/**
 * The two pictures of where spending went: by category (a donut), and by
 * what it was for (needs, wants and saving). On Insights over any range,
 * and on Home for this month.
 */
type ByCategory = ReturnType<typeof spendingByCategory>;
type ByType = ReturnType<typeof spendingByType>;

interface CardBits extends Omit<ComponentProps<typeof Card>, 'title' | 'children'> {
  subtitle: string;
  action?: ReactNode;
}

export function WhereItWentCard({
  byCategory,
  currency,
  linkFor,
  subtitle,
  action,
  ...rest
}: CardBits & { byCategory: ByCategory; currency: string; linkFor: (categoryId: string | undefined) => string }) {
  const spent = byCategory.filter((c) => c.amount > 0);
  const total = spent.reduce((s, c) => s + c.amount, 0);
  const money = (n: number) => formatMoney(n, currency);
  const segments = spent.slice(0, 6).map((c) => ({ key: c.categoryId ?? 'none', label: `${c.name}: ${money(c.amount)}`, value: c.amount, color: colorOf(c.color).fg }));
  const others = spent.slice(6).reduce((s, c) => s + c.amount, 0);
  if (others > 0) segments.push({ key: 'rest', label: `Everything else: ${money(others)}`, value: others, color: '#c9c5ba' });

  return (
    <Card className="min-w-0" {...rest}>
      <CardHeader title="Where it went" subtitle={subtitle} action={action} />
      {spent.length === 0 ? (
        <EmptyState icon={Sparkles} title="No spending yet" message="Expenses are grouped here by category." className="py-6" />
      ) : (
        <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
          <div className="flex justify-center">
            <DonutChart segments={segments} label="Spending by category">
              <span className="text-xs font-semibold text-ink-3">Spent</span>
              <span className="money text-lg font-extrabold text-ink">{formatMoney(total, currency, { compact: true })}</span>
            </DonutChart>
          </div>
          <ul className="min-w-0 space-y-2.5">
            {spent.slice(0, 7).map((c) => (
              <li key={c.categoryId ?? 'none'}>
                <Link to={linkFor(c.categoryId ?? undefined)} className="flex items-center gap-3 rounded-lg text-sm hover:text-accent">
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(c.color).fg }} />
                  <span className="min-w-0 flex-1 truncate font-semibold text-ink">{c.name}</span>
                  <span className="text-xs text-ink-3">{formatPercent(c.amount / total)}</span>
                  <span className="money font-bold text-ink">{money(c.amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export function SpendTypesCard({ byType, currency, subtitle, action, ...rest }: CardBits & { byType: ByType; currency: string }) {
  const t = byType;
  const parts = [
    { key: 'need', label: 'Needs', amount: t.need, color: 'var(--color-accent)' },
    { key: 'want', label: 'Wants', amount: t.want, color: 'var(--color-warning)' },
    { key: 'saving', label: 'Saving', amount: t.saving, color: 'var(--color-positive)' },
    { key: 'unset', label: 'No type yet', amount: t.unset, color: 'var(--color-line-strong)' },
  ].filter((p) => p.amount > 0);
  return (
    <Card className="min-w-0" {...rest}>
      <CardHeader title="Needs, wants and saving" subtitle={subtitle} action={action ?? <TextLink to="/more/categories">Categories</TextLink>} />
      <div role="img" aria-label={parts.map((p) => `${p.label} ${formatPercent(p.amount / t.total)}`).join(', ')} className="flex h-3 overflow-hidden rounded-full bg-sunken">
        {parts.map((p) => (
          <span key={p.key} className="grow-x h-full" style={{ width: `${(p.amount / t.total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <ul className="mt-4 space-y-2.5">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-3 text-sm">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 truncate font-semibold text-ink">{p.label}</span>
            <span className="text-xs text-ink-3">{formatPercent(p.amount / t.total)}</span>
            <span className="money font-bold text-ink">{formatMoney(p.amount, currency)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-ink-3">
        A common guide is about half on needs, under a third on wants, and a fifth or more saved.
        {t.unset > 0 && ' Give each category a type in Categories to see all your spending here.'}
      </p>
    </Card>
  );
}
