import { createContext, type ReactNode, useContext, useRef } from 'react';
import { Navigate, NavLink, useLocation } from 'react-router-dom';
import { cn } from './cn';
import { SplitTitle } from './motion';
import { SliderPill, useSlider } from './slider';

/**
 * One place for related screens, as tabs: Plan (bills, budgets, goals),
 * People (everyone, owed to you, you owe, loans) and Insights (overview,
 * today). Each tab is its own address, so links, Back and refreshing work.
 * A page shown inside a tab drops its own title and back link; the tabs
 * replace them.
 */
const Embedded = createContext(false);

/** True when the page is shown inside a tab, rather than on its own. */
export const useEmbedded = () => useContext(Embedded);

export interface HubTab {
  /** The tab's address, such as /plan/budgets. */
  to: string;
  label: string;
  element: ReactNode;
}

export function Hub({ title, subtitle, tabs }: { title: string; subtitle?: string; tabs: HubTab[] }) {
  const { pathname } = useLocation();
  const track = useRef<HTMLDivElement>(null);
  const { box, animate } = useSlider(track, '[aria-current="page"]', pathname);
  const active = tabs.find((t) => pathname === t.to || pathname.startsWith(`${t.to}/`));
  if (!active) return <Navigate to={`${tabs[0].to}${window.location.search}`} replace />;
  return (
    <div>
      <header className="mb-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">
          <SplitTitle text={title} />
        </h1>
        {subtitle && <p className="mt-1 text-[15px] text-ink-3">{subtitle}</p>}
      </header>
      <nav aria-label={title} className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div ref={track} className="relative inline-flex min-w-max gap-1 rounded-full bg-sunken p-1">
          <SliderPill box={box} animate={animate} className="btn-primary rounded-full shadow-[0_4px_12px_-4px_rgb(76_43_196/0.55)]" />
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              replace
              className={({ isActive }) =>
                cn(
                  'relative z-10 flex h-9 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors duration-200',
                  isActive ? 'text-white' : 'text-ink-2 hover:text-ink',
                )
              }
            >
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <Embedded.Provider value={true}>{active.element}</Embedded.Provider>
    </div>
  );
}

/** Sends an old address to its new place, keeping anything after ? (such as ?show=overdue). */
export function MovedTo({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}
