import { useLocation, useNavigate } from 'react-router-dom';
import { Hub } from '../components/ui/Hub';
import { Segmented } from '../components/ui/Misc';
import { InsightsPage } from './InsightsPage';
import { ObligationsPage, PeoplePage } from './OwedPages';
import { BudgetsPage, GoalsPage, RecurringPage } from './PlanningPages';
import { TodayPage } from './TodayPage';
import { UpcomingPage } from './UpcomingPage';

/** Bills: what is coming up, and the regular payments behind it, in one tab. */
function BillsTab() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const regular = pathname.startsWith('/plan/bills/regular');
  return (
    <div>
      <Segmented
        label="Bills"
        value={regular ? 'regular' : 'coming'}
        onChange={(v) => navigate(v === 'regular' ? '/plan/bills/regular' : '/plan/bills', { replace: true })}
        options={[
          { value: 'coming', label: 'Coming up' },
          { value: 'regular', label: 'Regular payments' },
        ]}
        className="mb-5"
      />
      {regular ? <RecurringPage /> : <UpcomingPage />}
    </div>
  );
}

/** Plan: bills, budgets and goals. Replaces Money's Upcoming, Recurring, Budgets and Goals. */
export function PlanPage() {
  return (
    <Hub
      title="Plan"
      subtitle="Bills on the way, spending limits, and what you are saving for"
      tabs={[
        { to: '/plan/bills', label: 'Bills', element: <BillsTab /> },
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

/** Insights: the overview and Money Health, and today on its own. Replaces the separate Today page. */
export function InsightsHub() {
  return (
    <Hub
      title="Insights"
      tabs={[
        { to: '/insights/overview', label: 'Overview', element: <InsightsPage /> },
        { to: '/insights/today', label: 'Today', element: <TodayPage /> },
      ]}
    />
  );
}
