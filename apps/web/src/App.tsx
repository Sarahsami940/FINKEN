import { type ComponentType, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AddFlowProvider } from './components/money/AddFlow';
import { MovedTo } from './components/ui/Hub';
import { ToastProvider } from './components/ui/Toast';
import { account, useProfile } from './data/account';
import { useAppState } from './data/hooks';
import { startReminders } from './data/reminders';
import { store } from './data/store';
import { track } from './data/usage';
import { useLocalSpaces } from './onboarding/MoveData';
import { ConfirmEmailStep, FirstSpaceStep, InviteStep, MoveDataStep, Onboarding, ResetPasswordStep, SignInCallback } from './onboarding/Onboarding';
import { leaveSignInAddress } from './onboarding/paths';
import { HomePage } from './pages/HomePage';
import { MoneyPage } from './pages/MoneyPages';
import { MorePage, SpacesPage } from './pages/MorePages';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';

/** Loads a named page export the first time its route is opened. */
function page<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }));
}
const PlansPage = page(() => import('./pages/PlansPage'), 'PlansPage');
const SearchPage = page(() => import('./pages/SearchPage'), 'SearchPage');
const BusinessPage = page(() => import('./pages/BusinessPage'), 'BusinessPage');
const CategoriesPage = page(() => import('./pages/CategoriesPage'), 'CategoriesPage');
const PersonPage = page(() => import('./pages/OwedPages'), 'PersonPage');
const PlanPage = page(() => import('./pages/Hubs'), 'PlanPage');
const PeopleHub = page(() => import('./pages/Hubs'), 'PeopleHub');
const InsightsHub = page(() => import('./pages/Hubs'), 'InsightsHub');
const ImportPage = page(() => import('./pages/ImportPage'), 'ImportPage');

/** While Finken opens: the same screen index.html shows (styled there), so nothing changes when the app takes over. */
function Loading() {
  return (
    <div className="boot" role="status" aria-label="Loading Finken">
      <div>
        <img src="/icons/icon-192.png" alt="" width={128} height={128} />
        <span />
      </div>
    </div>
  );
}

export function App() {
  const { ready, user, spaces } = useAppState();
  const profile = useProfile();

  const local = useLocalSpaces(account);
  const [moveClosed, setMoveClosed] = useState(false);
  // Decided once on opening: the callback screen tidies the address to / straight away,
  // and must stay (showing any error) until signing in has finished.
  const [backFromProvider, setBackFromProvider] = useState(() => window.location.pathname === '/auth/callback');

  useEffect(() => {
    void store.init().then(() => {
      if (store.getState().user) account?.start();
      startReminders(store.getState);
      track('app:open');
    });
  }, []);

  if (!ready || !local.spaces) return <Loading />;
  // Back from the sign-in provider's page.
  if (account?.provider && backFromProvider) return <SignInCallback account={account} onSignedIn={() => setBackFromProvider(false)} />;
  // Links from Finken's emails: setting a new password, and confirming the address.
  if (account && !account.provider && window.location.pathname === '/auth/reset') return <ResetPasswordStep account={account} />;
  if (account && !account.provider && window.location.pathname === '/auth/verify') return <ConfirmEmailStep account={account} />;
  // Nobody has entered yet: welcome, sign-up, login or guest.
  if (!user) return <Onboarding />;
  // Signed in from /login or /signup: on to Home, or to the link that was opened.
  leaveSignInAddress();
  // The closed beta: signed in, but the invite code comes before anything else.
  if (account && profile?.access === 'invite-needed') return <InviteStep account={account} />;
  // Signed in to an account, with data saved in this browser from before: offer to bring it in.
  if (account && !moveClosed && !account.moveDismissed(user.id) && local.spaces.some((s) => !s.moved)) {
    return (
      <MoveDataStep
        account={account}
        onDone={() => {
          // Either way the question has been answered: anything left can still be moved from Settings.
          account?.dismissMove(user.id);
          setMoveClosed(true);
        }}
      />
    );
  }
  // A new account has no Spaces until its owner picks the first one.
  if (spaces.length === 0) return <FirstSpaceStep />;

  return (
    <BrowserRouter>
      <ToastProvider>
        <AddFlowProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="today" element={<MovedTo to="/insights/today" />} />
              <Route path="search" element={<SearchPage />} />
              <Route path="transactions" element={<TransactionsPage />} />
              <Route path="money" element={<MoneyPage />} />
              <Route path="business" element={<BusinessPage />} />
              {/* Plan: bills, budgets and goals. People: everyone and money owed. Insights: overview and today. */}
              <Route path="plan/bills/regular" element={<MovedTo to="/plan/regular" />} />
              <Route path="plan/*" element={<PlanPage />} />
              <Route path="people/*" element={<PeopleHub />} />
              <Route path="insights/*" element={<InsightsHub />} />
              {/* Where these used to be: links in emails, bookmarks and reminders still land in the right place. */}
              <Route path="money/upcoming" element={<MovedTo to="/plan/bills" />} />
              <Route path="money/recurring" element={<MovedTo to="/plan/regular" />} />
              <Route path="money/budgets" element={<MovedTo to="/plan/budgets" />} />
              <Route path="money/goals" element={<MovedTo to="/plan/goals" />} />
              <Route path="money/people" element={<MovedTo to="/people/everyone" />} />
              <Route path="money/people/:personId" element={<PersonPage />} />
              <Route path="money/receivables" element={<MovedTo to="/people/owed-to-you" />} />
              <Route path="money/payables" element={<MovedTo to="/people/you-owe" />} />
              <Route path="money/loans" element={<MovedTo to="/people/loans" />} />
              <Route path="money/*" element={<Navigate to="/money" replace />} />
              <Route path="more" element={<MorePage />} />
              <Route path="more/spaces" element={<SpacesPage />} />
              <Route path="more/categories" element={<CategoriesPage />} />
              <Route path="more/settings" element={<SettingsPage />} />
              <Route path="more/settings/:section" element={<SettingsPage />} />
              <Route path="more/import" element={<ImportPage />} />
              <Route path="more/plans" element={<PlansPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AddFlowProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
