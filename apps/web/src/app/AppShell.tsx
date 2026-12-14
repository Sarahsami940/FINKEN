import { BriefcaseBusiness, Eye, Info, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FeedbackButton } from '../components/beta/Beta';
import { useAddFlow } from '../components/money/AddFlow';
import { NoticedButton } from '../components/money/Noticed';
import { AppTour } from '../components/tour/AppTour';
import { cn } from '../components/ui/cn';
import { useSlider } from '../components/ui/slider';
import { stopTrying, tryingFinken } from '../data/account';
import { useAppState } from '../data/hooks';
import { applyUpdate, usePwa } from '../data/pwa';
import { store } from '../data/store';
import { useScreenUsage } from '../data/usage';
import { CreateAccountDialog } from '../pages/SettingsPage';
import { PRIMARY_NAV, SIDEBAR_NAV } from './nav';
import { SpaceSwitcher } from './SpaceSwitcher';

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link to="/" aria-label="Finken home" className={cn('inline-flex items-baseline font-wordmark text-[24px] font-semibold tracking-tight text-ink', className)}>
      finken<span className="text-accent">.</span>
    </Link>
  );
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    // Shorter screens: smaller rows, so the sidebar never scrolls (docs/DESIGN SPEC.md, layout).
    'relative flex h-10 [@media(max-height:760px)]:h-8 [@media(max-height:640px)]:h-7 items-center gap-3 rounded-full px-3.5 text-sm font-semibold transition-colors',
    isActive ? 'bg-accent-soft text-accent-strong' : 'text-ink-2 hover:bg-sunken hover:text-ink',
  );

function Sidebar() {
  const { pathname } = useLocation();
  const rail = useRef<HTMLElement>(null);
  const { box: railBox, animate: railAnimate } = useSlider(rail, 'a[aria-current="page"]', pathname);
  const { openMenu } = useAddFlow();
  const { spaces, activeSpaceId } = useAppState();
  const viewOnly = !store.canEdit(activeSpaceId);
  const isBusiness = spaces.find((sp) => sp.id === activeSpaceId)?.type === 'business';

  return (
    <aside className="glass-blur fixed inset-y-3 left-3 z-30 hidden w-60 flex-col rounded-sheet border px-4 py-5 [@media(max-height:760px)]:py-3 shadow-card lg:flex">
      <Wordmark className="px-2" />

      <div data-tour="spaces" className="mt-6 [@media(max-height:760px)]:mt-3">
        <SpaceSwitcher variant="sidebar" />
      </div>

      {!viewOnly && (
        <button
          type="button"
          data-tour="add"
          onClick={openMenu}
          className="mt-4 [@media(max-height:760px)]:mt-3 flex h-11 [@media(max-height:760px)]:h-9 items-center justify-center gap-2 press btn-primary rounded-full text-sm font-bold text-white transition-[background-color,transform] active:scale-[0.98]"
        >
          <Plus aria-hidden className="size-[18px]" strokeWidth={2.5} />
          Add
        </button>
      )}

      <nav ref={rail} aria-label="Main" className="relative mt-6 [@media(max-height:760px)]:mt-3 flex-1 space-y-1 [@media(max-height:760px)]:space-y-0.5 overflow-y-auto">
        {/* The bar beside the active item slides to the new one (450ms). */}
        {railBox && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 z-10 w-1 rounded-full bg-accent"
            style={{
              height: railBox.h - 16,
              transform: `translateY(${railBox.y + 8}px)`,
              transition: railAnimate ? 'transform 450ms var(--ease-slide), height 450ms var(--ease-slide)' : 'none',
            }}
          />
        )}
        {SIDEBAR_NAV.map((item) => (
          <div key={item.to} className="space-y-1">
            {/* A business Space has its own reports, just above Insights. */}
            {item.to === '/insights' && isBusiness && (
              <NavLink to="/business" className={linkClass}>
                <BriefcaseBusiness aria-hidden className="size-[18px]" />
                Business
              </NavLink>
            )}
            <NavLink to={item.to} end={item.end} data-tour={`nav-${item.label.toLowerCase()}`} className={linkClass}>
              <item.icon aria-hidden className="size-[18px]" />
              {item.label}
            </NavLink>
          </div>
        ))}
      </nav>

      <FeedbackButton variant="ghost" className="mt-2 justify-start [@media(max-height:760px)]:h-8" />
    </aside>
  );
}

/** Top right, on every screen: Ask Finken, what Finken noticed, and settings and profile. */
function TopActions() {
  const { user } = useAppState();
  const initial = user ? (user.name.trim() || (user.isGuest ? 'Guest' : (user.email ?? 'Y'))).charAt(0).toUpperCase() : '';
  return (
    <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
      <NavLink
        to="/search"
        data-tour="ask"
        className={({ isActive }) =>
          cn(
            'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-bold transition-colors sm:h-10 sm:px-3.5 sm:text-sm',
            isActive ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink',
          )
        }
      >
        <Sparkles aria-hidden className="hidden size-4 text-accent min-[400px]:block" />
        <span className="whitespace-nowrap">Ask Finken</span>
        <kbd aria-hidden className="ml-1 hidden rounded border border-line px-1.5 text-[11px] font-semibold text-ink-3 lg:inline">
          /
        </kbd>
      </NavLink>
      <span data-tour="noticed" className="flex shrink-0">
        <NoticedButton />
      </span>
      {user && (
        <Link
          to="/more/settings"
          data-tour="profile"
          aria-label="Settings and profile"
          title="Settings and profile"
          className="flex size-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-sunken"
        >
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent-strong">
            {initial}
          </span>
        </Link>
      )}
    </div>
  );
}

function MobileHeader() {
  return (
    <header className="glass-blur sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b px-3 sm:px-4 lg:hidden">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <Wordmark className="text-xl" />
        <span data-tour="spaces" className="flex min-w-0">
          <SpaceSwitcher variant="compact" />
        </span>
      </div>
      <TopActions />
    </header>
  );
}

/** "/" opens search from anywhere, unless the user is typing. */
function useSearchShortcut() {
  const navigate = useNavigate();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      navigate('/search');
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}

function PageLoading() {
  return (
    // Appears only after 150ms, so a page that opens quickly never flashes it.
    <div role="status" aria-label="Loading" className="loader-delay flex justify-center py-24">
      <span className="size-7 animate-spin rounded-full border-[3px] border-accent/20 border-t-accent" />
    </div>
  );
}

function BottomNav() {
  const { openMenu } = useAddFlow();
  const { activeSpaceId } = useAppState();
  const viewOnly = !store.canEdit(activeSpaceId);
  return (
    <>
      {!viewOnly && (
        <button
          type="button"
          aria-label="Add"
          data-tour="add"
          onClick={openMenu}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex size-14 items-center justify-center press btn-primary rounded-full text-white lg:hidden"
        >
          <Plus aria-hidden className="size-6" strokeWidth={2.5} />
        </button>
      )}
      <nav aria-label="Main" className="glass-strong safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-glass-edge lg:hidden">
        <ul className="mx-auto flex h-16 max-w-lg items-stretch">
          {PRIMARY_NAV.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                data-tour={`nav-${item.label.toLowerCase()}`}
                className={({ isActive }) =>
                  cn('flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors', isActive ? 'text-accent' : 'text-ink-3')
                }
              >
                <item.icon aria-hidden className="size-5" />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function StorageNotice() {
  const { error, persistent } = useAppState();
  const message = error ?? (persistent ? null : 'This browser cannot save data, so changes will be lost when you close the tab.');
  if (!message) return null;
  return (
    <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-control bg-warning-soft px-4 py-3 text-sm font-semibold text-warning">
      {message}
      {error && (
        <button type="button" aria-label="Dismiss" onClick={() => store.dismissError()} className="flex size-7 shrink-0 items-center justify-center rounded-lg hover:bg-warning/10">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** A new version of Finken has downloaded: it starts when the person says so. */
function UpdateNotice() {
  const { updateReady } = usePwa();
  if (!updateReady) return null;
  return (
    <div role="status" className="mb-5 flex items-center gap-3 rounded-card border border-accent/30 bg-accent-soft/50 px-4 py-3.5">
      <RefreshCw aria-hidden className="size-[18px] shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-sm text-ink-2">
        <strong className="font-bold text-ink">A new version of Finken is ready.</strong> Everything you have saved stays as it is.
      </p>
      <button type="button" onClick={applyUpdate} className="shrink-0 rounded-full bg-ink px-3.5 py-2 text-sm font-bold text-on-fill hover:bg-ink/88">
        Reload
      </button>
    </div>
  );
}

/** In a Space shared with them to view only, says so wherever they are. */
function ViewOnlyNotice() {
  const { spaces, activeSpaceId, roles } = useAppState();
  const role = roles[activeSpaceId ?? ''];
  if (role !== 'viewer' && role !== 'accountant') return null;
  const space = spaces.find((s) => s.id === activeSpaceId);
  if (role === 'accountant') {
    return (
      <div role="status" className="mb-5 flex items-start gap-3 rounded-card border border-accent/30 bg-accent-soft px-4 py-3.5">
        <Eye aria-hidden className="mt-0.5 size-[18px] shrink-0 text-accent-strong" />
        <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink-2">
          <strong className="font-bold text-ink">You are the accountant for {space?.name ?? 'this Space'}.</strong> You can review every record and report, and fix the category or
          note of a transaction. Amounts and new records stay with its owner and editors.
        </p>
      </div>
    );
  }
  return (
    <div role="status" className="mb-5 flex items-start gap-3 rounded-card border border-warning/30 bg-warning-soft px-4 py-3.5">
      <Eye aria-hidden className="mt-0.5 size-[18px] shrink-0 text-warning" />
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink-2">
        <strong className="font-bold text-ink">You can view {space?.name ?? 'this Space'}.</strong> Its records and reports are all here, but changes are made by its owner and the
        people they let edit.
      </p>
    </div>
  );
}

/** Tells guests, once, where their data lives and how to keep it. */
function GuestNotice() {
  const { user, guestNoticeDismissed } = useAppState();
  const [creating, setCreating] = useState(false);
  if (!user?.isGuest) return null;
  return (
    <>
      {!guestNoticeDismissed && (
        <div className="mb-5 flex items-start gap-3 rounded-card border border-line bg-surface px-4 py-3.5 shadow-card sm:items-center">
          <Info aria-hidden className="mt-0.5 size-[18px] shrink-0 text-accent sm:mt-0" />
          <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink-2">
            {tryingFinken ? (
              <>
                <strong className="font-bold text-ink">You are trying Finken with sample data.</strong>{' '}
                <button type="button" onClick={() => stopTrying('register')} className="font-bold text-accent hover:text-accent-strong">
                  Create your Finken account
                </button>{' '}
                to save and sync your data. What you add here can come with you.
              </>
            ) : (
              <>
                <strong className="font-bold text-ink">You are trying Finken as a guest.</strong> Everything you add is saved only in this browser.{' '}
                <button type="button" onClick={() => setCreating(true)} className="font-bold text-accent hover:text-accent-strong">
                  Create an account
                </button>{' '}
                to keep it under your own login.
              </>
            )}
          </p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => store.dismissGuestNotice()}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-sunken hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      <CreateAccountDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  useSearchShortcut();
  useScreenUsage();
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll to the top on every route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  // Entrances play while a section has just arrived, then stop, so later changes do not animate (spec: page-motion).
  const section = pathname.split('/')[1] ?? '';
  const [arriving, setArriving] = useState(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: replays on a change of section only
  useEffect(() => {
    setArriving(true);
    const done = window.setTimeout(() => setArriving(false), 1600);
    return () => window.clearTimeout(done);
  }, [section]);

  return (
    <div className="min-h-dvh">
      <Sidebar />
      <MobileHeader />
      <main data-motion={arriving ? 'on' : 'off'} className="px-4 pb-32 pt-6 sm:px-6 lg:ml-[16.5rem] lg:px-10 lg:pb-16 lg:pt-10">
        <div className="mx-auto max-w-6xl">
          <div className="-mt-4 mb-4 hidden justify-end lg:flex">
            <TopActions />
          </div>
          <UpdateNotice />
          <ViewOnlyNotice />
          <StorageNotice />
          <GuestNotice />
          <Suspense fallback={<PageLoading />}>
            {/* Keyed by section, so moving between tabs inside Plan or People slides rather than reloads. */}
            <div key={section} className="page-enter">
              <Outlet />
            </div>
          </Suspense>
        </div>
      </main>
      <BottomNav />
      <AppTour />
    </div>
  );
}
