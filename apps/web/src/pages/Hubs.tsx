import { Hub } from '../components/ui/Hub';
import { InsightsPage } from './InsightsPage';
import { ObligationsPage, PeoplePage } from './OwedPages';
import { BudgetsPage, GoalsPage, RecurringPage } from './PlanningPages';
import { TodayPage } from './TodayPage';
import { UpcomingPage } from './UpcomingPage';

/** Plan: bills, regular payments, budgets and goals. Replaces Money's Upcoming, Recurring, Budgets and Goals. */
export function PlanPage() {
  return (
    <Hub
      title="Plan"
      subtitle="Bills on the way, spending limits, and what you are saving for"
      tabs={[
        // One row of tabs: bills coming up, and the regular payments behind them, side by side.
        { to: '/plan/bills', label: 'Bills', element: <UpcomingPage /> },
        { to: '/plan/regular', label: 'Regular', element: <RecurringPage /> },
        { to: '/plan/budgets', label: 'Budgets', element: <BudgetsPage /> },
        { to: '/plan/goals', label: 'Goals', element: <GoalsPage /> },
      ]}
    />
  );
}

/** People: everyone, and money owed both ways, in one place. Replaces People, To receive, To pay and Loans. */
export function PeopleHub() {
  return (
    <Hub
      title="People"
      subtitle="Who owes you, who you owe, and loans"
      tabs={[
        { to: '/people/everyone', label: 'Everyone', element: <PeoplePage /> },
        { to: '/people/owed-to-you', label: 'Owed to you', element: <ObligationsPage key="receivables" section="receivables" /> },
        { to: '/people/you-owe', label: 'You owe', element: <ObligationsPage key="payables" section="payables" /> },
        { to: '/people/loans', label: 'Loans', element: <ObligationsPage key="loans" section="loans" /> },
      ]}
    />
  );
}

/** Insights: the overview, analytics, what Finken noticed, and today, in one row of tabs. Replaces the separate Today page. */
export function InsightsHub() {
  return (
    <Hub
      title="Insights"
      tabs={[
        { to: '/insights/overview', label: 'Overview', element: <InsightsPage view="overview" /> },
        { to: '/insights/analytics', label: 'Analytics', element: <InsightsPage view="analytics" /> },
        { to: '/insights/noticed', label: 'Noticed', element: <InsightsPage view="feed" /> },
        { to: '/insights/today', label: 'Today', element: <TodayPage /> },
      ]}
    />
  );
}
