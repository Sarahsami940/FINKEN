import { transactionsLink } from '@finken/domain/dashboard';
import { currentHour, formatDay, formatDueLabel, formatFullDate, formatMonth, formatRelativeDay, monthRange, today } from '@finken/domain/dates';
import { formatMoney } from '@finken/domain/format';
import { DEFAULT_SAFE_OPTIONS, safeToSpend } from '@finken/domain/health';
import { accountBalances, inPeriod, ofSpendType, sortByDateDesc, spendingByCategory, spendingByType, summarize } from '@finken/domain/money';
import { budgetStatus } from '@finken/domain/planning';
import type { SpendType } from '@finken/domain/types';
import { daysFrom, expectedEvents } from '@finken/domain/upcoming';
import { ArrowDownLeft, ArrowUpRight, BriefcaseBusiness, ChevronRight, CircleCheck, PiggyBank, Plus, Users } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSharingNote } from '../app/sharing';
import { UsageQuestion } from '../components/beta/Beta';
import { useAddFlow } from '../components/money/AddFlow';
import { ALERT_STYLE } from '../components/money/budgetStyle';
import { TextLink } from '../components/money/DashboardParts';
import { GettingStarted } from '../components/money/GettingStarted';
import { TransactionItem } from '../components/money/parts';
import { SafeBreakdown } from '../components/money/SafeBreakdown';
import { SpendTypesCard, WhereItWentCard } from '../components/money/SpendingCards';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { cn } from '../components/ui/cn';
import { Modal } from '../components/ui/Modal';
import { CountUp, SplitTitle } from '../components/ui/motion';
import { useAppState, useSpaceData } from '../data/hooks';

function greeting(): string {
  const hour = currentHour();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** At most this many things ask for attention on Home; the rest are on their own pages. */
const ATTENTION_LIMIT = 3;
/** Bills and money owed due within this many days count as needing attention. */
const DUE_SOON_DAYS = 3;

interface Attention {
  key: string;
  title: string;
  detail: string;
  amount?: number;
  urgent: boolean;
  icon: ReactNode;
  to: string;
}

/**
 * Home answers three questions, in about one screen:
 * what can I spend, does anything need me, and what happened lately.
 * Charts, budgets, goals and money owed each have their own page, one tap away.
 */
/** Spending by what it was for: the type each expense category has. */
const SPEND_FILTERS: { value: SpendType; label: string }[] = [
  { value: 'need', label: 'Needs' },
  { value: 'want', label: 'Wants' },
  { value: 'saving', label: 'Saving' },
];

export function HomePage() {
  const { user } = useAppState();
  const { space, currency, transactions, categories, accounts, recurring, budgets, goals, goalEntries, people, obligations } = useSpaceData();
  const { openMenu, openDetail, canAdd } = useAddFlow();
  const [spend, setSpend] = useState<SpendType | ''>('');
  const [explaining, setExplaining] = useState(false);
  // A shared Space says so, and who it is shared with or by.
  const sharedNote = useSharingNote(space?.id);
  const now = today();

  const view = useMemo(() => {
    const balances = accountBalances(accounts, transactions).filter((b) => !b.account.archived);
    const soon = expectedEvents({ recurring, obligations, transactions }, daysFrom(now, DUE_SOON_DAYS), now);
    const budgetAlerts = budgets
      .map((b) => budgetStatus(b, transactions, now))
      .filter((s) => s.period && (s.alert === 'exceeded' || s.alert === 'likely' || s.alert === 'approaching'));
    return {
      available: balances.reduce((sum, b) => sum + b.balance, 0),
      accountCount: balances.length,
      spentThisMonth: summarize(transactions, monthRange(now)).spent,
      safe: safeToSpend({ accounts, transactions, recurring, obligations, budgets, goals, goalEntries }, DEFAULT_SAFE_OPTIONS, now),
      soon,
      budgetAlerts,
      recent: sortByDateDesc(transactions).slice(0, 5),
      // This month's spending, by category and by what it was for.
      byCategory: spendingByCategory(inPeriod(transactions, monthRange(now)), categories),
      byType: spendingByType(inPeriod(transactions, monthRange(now)), categories),
    };
  }, [transactions, accounts, recurring, budgets, goals, goalEntries, obligations, categories, now]);

  if (!space) return null;
  const isBusiness = space.type === 'business';
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  // Overdue first, then budgets already over, then what is due in the next few days, then budgets heading over.
  const attention: Attention[] = [
    ...view.soon.filter((e) => e.status === 'overdue').map((e) => dueItem(e, true)),
    ...view.budgetAlerts.filter((s) => s.alert === 'exceeded').map((s) => budgetItem(s)),
    ...view.soon.filter((e) => e.status !== 'overdue').map((e) => dueItem(e, false)),
    ...view.budgetAlerts.filter((s) => s.alert !== 'exceeded').map((s) => budgetItem(s)),
  ];
  const shown = attention.slice(0, ATTENTION_LIMIT);

  function dueItem(e: (typeof view.soon)[number], overdue: boolean): Attention {
    const person = e.personId ? people.find((p) => p.id === e.personId) : undefined;
    const incoming = e.direction === 'in';
    return {
      key: e.key,
      title: person ? `${e.title} · ${person.name}` : e.title,
      detail: `${incoming ? 'To receive' : 'To pay'} · ${overdue ? formatDueLabel(e.date) : e.date === now ? 'Due today' : `Due ${formatDay(e.date)}`}`,
      amount: e.amount,
      urgent: overdue,
      icon: incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />,
      to: overdue ? '/plan/bills?show=overdue' : incoming ? '/plan/bills?show=in' : '/plan/bills?show=out',
    };
  }

  function budgetItem(s: (typeof view.budgetAlerts)[number]): Attention {
    const over = s.remaining < 0;
    return {
      key: `budget:${s.budget.id}`,
      title: `${s.budget.name} budget`,
      detail: over ? `${formatMoney(-s.remaining, currency)} over · ${s.daysLeft} days to go` : `${ALERT_STYLE[s.alert!].label} · ${formatMoney(s.remaining, currency)} left`,
      urgent: over,
      icon: <PiggyBank className="size-4" />,
      to: transactionsLink(s.period!, { type: 'expense', category: s.budget.categoryId }),
    };
  }

  const nothingYet = transactions.length === 0;
  // Recent, narrowed to needs, wants or saving (Personal and Family Spaces).
  const spendTypes = categories.some((c) => c.spendType);
  const recent = spend ? sortByDateDesc(ofSpendType(transactions, categories, spend)).slice(0, 5) : view.recent;

  return (
    <div className="mx-auto max-w-2xl">
      <UsageQuestion className="mb-5" />
      <header className="mb-5">
        <p className="text-sm font-medium text-ink-3">{formatFullDate(now)}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">
          <SplitTitle text={`${greeting()}${user?.name ? `, ${user.name}` : ''}`} />
        </h1>
        {sharedNote && (
          <Link
            to="/more/spaces"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent-strong hover:bg-accent-soft/70"
          >
            <Users aria-hidden className="size-3.5" />
            {sharedNote}
          </Link>
        )}
      </header>

      <div className="rise-group space-y-4">
        <GettingStarted />

        {/* 1. What can I spend? */}
        <section data-tour="home-safe" className="card-hero rounded-card p-5 sm:p-6" aria-labelledby="safe-heading">
          <button type="button" onClick={() => setExplaining(true)} className="-m-2 block w-[calc(100%+1rem)] rounded-control p-2 text-left hover:bg-white/5">
            <span id="safe-heading" className="flex items-center justify-between gap-2 text-sm font-semibold text-white/70">
              Safe to spend until {formatDay(view.safe.until)}
              <span className="flex items-center gap-0.5 text-xs font-semibold text-white/80">
                See how
                <ChevronRight aria-hidden className="size-3.5" />
              </span>
            </span>
            <span className={cn('money mt-1 block text-[34px] font-extrabold leading-tight tracking-tight', view.safe.amount < 0 && 'text-red-300')}>
              <CountUp value={view.safe.amount} format={(n) => formatMoney(n, currency)} />
            </span>
            <span className="mt-1 block text-[13px] leading-relaxed text-white/60">After bills, repayments, budgets and savings. Expected income isn't counted.</span>
          </button>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Link to="/money" className="block rounded-control hover:bg-white/5">
              <span className="block text-xs font-semibold text-white/60">
                You have · {view.accountCount} {view.accountCount === 1 ? 'account' : 'accounts'}
              </span>
              <span className="money block text-lg font-bold">
                <CountUp value={view.available} format={(n) => formatMoney(n, currency)} />
              </span>
            </Link>
            <Link to={transactionsLink(monthRange(now), { type: 'expense' })} className="block rounded-control hover:bg-white/5">
              <span className="block text-xs font-semibold text-white/60">{isBusiness ? 'Expenses' : 'Spent'} this month</span>
              <span className="money block text-lg font-bold">
                <CountUp value={view.spentThisMonth} format={(n) => formatMoney(n, currency)} />
              </span>
            </Link>
          </div>
        </section>

        {/* 2. Does anything need me? */}
        <Card data-tour="home-attention">
          <CardHeader
            title="Needs attention"
            subtitle={attention.length > ATTENTION_LIMIT ? `${attention.length} things; the most urgent first` : undefined}
            action={attention.length > 0 ? <TextLink to="/plan/bills">Bills</TextLink> : undefined}
          />
          {shown.length === 0 ? (
            <p className="flex items-center gap-2.5 text-sm text-ink-2">
              <CircleCheck aria-hidden className="size-5 text-positive" />
              Nothing needs you right now. No bills due in the next {DUE_SOON_DAYS} days, and every budget is on track.
            </p>
          ) : (
            <ul className="-mx-2">
              {shown.map((a) => (
                <li key={a.key}>
                  <Link to={a.to} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-canvas">
                    <span
                      aria-hidden
                      className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', a.urgent ? 'bg-negative-soft text-negative' : 'bg-warning-soft text-warning')}
                    >
                      {a.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                      <span className={cn('block truncate text-xs', a.urgent ? 'font-semibold text-negative' : 'text-ink-3')}>{a.detail}</span>
                    </span>
                    {a.amount !== undefined && <span className="money shrink-0 text-sm font-bold text-ink">{formatMoney(a.amount, currency)}</span>}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Where this month's money went: by category, and by needs, wants and saving. */}
        {view.byCategory.some((c) => c.amount > 0) && (
          <WhereItWentCard
            data-tour="home-where"
            byCategory={view.byCategory}
            currency={currency}
            subtitle={`Spending by category in ${formatMonth(now)}`}
            action={<TextLink to="/insights/overview">Insights</TextLink>}
            linkFor={(category) => transactionsLink(monthRange(now), { type: 'expense', category })}
          />
        )}
        {!isBusiness && view.byType.total > 0 && (
          <SpendTypesCard data-tour="home-types" byType={view.byType} currency={currency} subtitle={`What your spending was for in ${formatMonth(now)}`} />
        )}

        {/* 3. What happened lately? */}
        <Card data-tour="home-recent">
          <CardHeader title="Recent" action={nothingYet ? undefined : <TextLink to={spend ? `/transactions?spend=${spend}` : '/transactions'}>See all</TextLink>} />
          {!nothingYet && spendTypes && (
            <div className="scroll-row -mx-1 mb-2 flex gap-2 px-1" role="radiogroup" aria-label="What it was for">
              {[{ value: '' as const, label: 'All' }, ...SPEND_FILTERS].map((f) => (
                <button
                  key={f.value || 'all'}
                  type="button"
                  role="radio"
                  aria-checked={spend === f.value}
                  onClick={() => setSpend(f.value)}
                  className={cn(
                    'h-8 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors',
                    spend === f.value ? 'border-accent bg-accent text-on-fill' : 'border-line bg-surface text-ink-2 hover:border-line-strong',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
          {nothingYet ? (
            <div className="py-2 text-center">
              <p className="text-sm text-ink-2">Nothing recorded yet. Your first expense takes a few seconds.</p>
              {canAdd && (
                <Button variant="primary" icon={<Plus className="size-4" />} onClick={openMenu} className="mt-3">
                  Add an expense
                </Button>
              )}
            </div>
          ) : (
            <ul className="-mx-2">
              {recent.length === 0 && (
                <li className="px-2 py-4 text-center text-sm text-ink-3">Nothing recorded for {SPEND_FILTERS.find((f) => f.value === spend)?.label.toLowerCase()} yet.</li>
              )}
              {recent.map((t) => (
                <li key={t.id}>
                  <TransactionItem
                    transaction={t}
                    category={categoryById.get(t.categoryId ?? '')}
                    accounts={accounts}
                    currency={currency}
                    trailing={formatRelativeDay(t.date)}
                    onClick={() => openDetail(t.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {isBusiness && (
          <Link to="/business" className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
              <BriefcaseBusiness className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-ink">Business</span>
              <span className="block text-[13px] text-ink-3">Customers, suppliers, profit and loss, cash flow and reports.</span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3" />
          </Link>
        )}
      </div>
      <Modal
        open={explaining}
        onClose={() => setExplaining(false)}
        title="How your money is split"
        description={`From today to ${formatDay(view.safe.until)}, from what you have recorded.`}
      >
        <SafeBreakdown safe={view.safe} currency={currency} />
        {view.safe.expectedIn > 0 && (
          <p className="mt-4 rounded-control bg-canvas px-3.5 py-3 text-[13px] leading-relaxed text-ink-2">
            <span className="money font-bold text-positive">{formatMoney(view.safe.expectedIn, currency)}</span> is expected to come in before {formatDay(view.safe.until)}. It is
            added once it arrives.
          </p>
        )}
        <p className="mt-4 text-xs leading-relaxed text-ink-3">
          Tap a line to see each item. This is an estimate from your records, not your bank balance. To try it without budgets or savings, open Insights.
        </p>
      </Modal>
    </div>
  );
}
