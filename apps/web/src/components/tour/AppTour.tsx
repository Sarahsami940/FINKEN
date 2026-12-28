import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppState } from '../../data/hooks';
import { usePwa } from '../../data/pwa';
import { markTourSeen, startsByItself, Tour, type TourStep } from './Tour';

/**
 * The tour of the app itself: the first thing a person sees after signing
 * in on a new device. Fink visits every page and points at what can be done
 * there. Steps whose target is not on this screen (a business Space has no
 * needs and wants; a view-only Space has no Add) are skipped.
 */
const STEPS: TourStep[] = [
  {
    id: 'hello',
    route: '/',
    pose: 'wave',
    title: "Hi, I'm Fink!",
    body: "I'm Finken's little finch. Let me show you around: every page, and what you can do on it. It takes about a minute, and you can stop any time.",
  },
  {
    id: 'safe',
    route: '/',
    target: 'home-safe',
    title: 'Safe to spend',
    body: 'What you can spend until the end of the month, after bills, repayments, budgets and savings. Tap the amount any time to see how it is worked out.',
  },
  {
    id: 'attention',
    route: '/',
    target: 'home-attention',
    title: 'Needs attention',
    body: 'Overdue payments, bills due in the next few days, and budgets about to go over. When this says all clear, you can relax.',
  },
  {
    id: 'where',
    route: '/',
    target: 'home-where',
    optional: true,
    title: 'Where it went',
    body: "This month's spending by category. Tap a category to see every expense in it.",
  },
  {
    id: 'types',
    route: '/',
    target: 'home-types',
    optional: true,
    title: 'Needs, wants and saving',
    body: 'What your spending was for. A good guide: about half on needs, under a third on wants, and a fifth or more saved.',
  },
  {
    id: 'recent',
    route: '/',
    target: 'home-recent',
    title: 'Recent',
    body: 'Your latest records. Filter them by needs, wants or saving, and tap one to change or delete it.',
  },
  {
    id: 'add',
    target: 'add',
    optional: true,
    pose: 'cheer',
    title: 'Add anything',
    body: 'Tap + to record an expense or income, move money between your accounts, or note money a person owes you. It takes a few seconds.',
  },
  {
    id: 'ask',
    target: 'ask',
    title: 'Ask Finken',
    body: 'Ask in your own words, such as "food this month" or "what does Ali owe me?". Answers come only from what you have recorded.',
  },
  {
    id: 'noticed',
    target: 'noticed',
    optional: true,
    pose: 'think',
    title: 'What Finken noticed',
    body: 'The lightbulb has tips: spending that is unusual for you, budgets heading over, and bills to plan for.',
  },
  {
    id: 'spaces',
    target: 'spaces',
    title: 'Your Spaces',
    body: 'Keep personal, family and business money apart. Switch between them here; each has its own accounts, categories and plans.',
  },
  {
    id: 'to-activity',
    target: 'nav-activity',
    tap: true,
    title: 'Activity',
    body: 'Everything you have recorded lives here. Tap Activity to have a look.',
  },
  {
    id: 'activity',
    route: '/transactions',
    target: 'activity-filters',
    title: 'Find any record',
    body: 'Search by description, note or amount, and narrow it down by type, dates, category or account. Tap a record to change it.',
  },
  {
    id: 'to-ken',
    target: 'nav-ken',
    tap: true,
    title: 'Ken: your plan',
    body: 'Bills on the way, spending limits, and what you are saving for. Tap Ken.',
  },
  {
    id: 'bills',
    route: '/plan/bills',
    target: 'tab-/plan/bills',
    title: 'Bills',
    body: 'What is due and overdue, both ways. Mark a bill paid and Finken records the payment for you.',
  },
  {
    id: 'regular',
    target: 'tab-/plan/regular',
    tap: true,
    title: 'Regular payments',
    body: 'Rent, salary, subscriptions: add them once and Finken expects them every time. Tap Regular.',
  },
  {
    id: 'budgets',
    target: 'tab-/plan/budgets',
    tap: true,
    title: 'Budgets',
    body: 'Set a limit for a category, or for all your spending, weekly, monthly or yearly. Finken warns you before you go over. Tap Budgets.',
  },
  {
    id: 'goals',
    target: 'tab-/plan/goals',
    tap: true,
    title: 'Goals',
    body: 'Saving for something? Give it a target and a date, and Finken works out how much to put aside each month. Tap Goals.',
  },
  {
    id: 'people',
    route: '/people/everyone',
    target: 'tab-/people/everyone',
    title: 'People',
    body: 'Who owes you, who you owe, and loans, with reminders you can send. Everyone you deal with is in one list.',
  },
  {
    id: 'insights',
    route: '/insights/overview',
    target: 'tab-/insights/overview',
    pose: 'think',
    title: 'Insights',
    body: 'Charts over any dates: daily spending, categories, trends and budgets, plus your Money Health score. Today shows just today.',
  },
  {
    id: 'to-manage',
    target: 'nav-manage',
    tap: true,
    title: 'Manage',
    body: 'The rest of Finken is one tap away. Tap Manage.',
  },
  {
    id: 'manage',
    route: '/more',
    target: 'manage-grid',
    title: 'Everything else',
    body: 'Your accounts and their balances, Spaces, categories, importing a bank statement, and plans.',
  },
  {
    id: 'profile',
    target: 'profile',
    title: 'Settings and profile',
    body: 'Your name, currency, reminders and security. Take this tour again any time from Manage.',
  },
  {
    id: 'done',
    route: '/',
    pose: 'cheer',
    title: "You're all set!",
    body: 'Start with your first expense: tap + and it is saved in seconds. Happy saving!',
  },
];

/** Starts the app tour the first time this person opens Finken on this device, and again on request. */
export function AppTour() {
  const { user } = useAppState();
  const { asking } = usePwa();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const id = `app:${user?.id ?? 'guest'}`;
  const [state, setState] = useState<'waiting' | 'running' | 'done'>(() => (startsByItself(id) ? 'waiting' : 'done'));

  // Manage > Take the tour.
  useEffect(() => {
    const replay = () => setState('running');
    window.addEventListener('finken:tour', replay);
    return () => window.removeEventListener('finken:tour', replay);
  }, []);

  // First thing after signing in, once the offer to install the app has been answered.
  useEffect(() => {
    if (state !== 'waiting' || asking) return;
    const timer = window.setTimeout(() => setState('running'), 900);
    return () => window.clearTimeout(timer);
  }, [state, asking]);

  if (state !== 'running') return null;
  return (
    <Tour
      steps={STEPS}
      go={(to) => {
        if (window.location.pathname !== to) navigate(to);
      }}
      pathname={pathname}
      onFinish={() => {
        markTourSeen(id);
        setState('done');
      }}
    />
  );
}
