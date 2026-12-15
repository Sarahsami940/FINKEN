import { ArrowLeft, ArrowRight, Hand, X } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePwa } from '../../data/pwa';
import { markTourSeen, tourSeen } from '../../data/tourMemory';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Mascot, type MascotPose } from './Mascot';

/**
 * The guided tour: Fink, the mascot, walks a new person through Finken,
 * pointing at one thing at a time. The rest of the screen dims, and what
 * Fink points at shines through. Some steps ask the person to tap the
 * thing themselves; Next does it for them.
 *
 * Each tour runs once per device (and, inside the app, once per person on
 * it). Manage > Take the tour shows it again.
 */
export interface TourStep {
  id: string;
  /** The address the step is on; the tour goes there first. */
  route?: string;
  /** The data-tour name of what Fink points at. Without one, Fink speaks from the middle of the screen. */
  target?: string;
  title: string;
  body: ReactNode;
  pose?: MascotPose;
  /** The person taps what is highlighted to go on. */
  tap?: boolean;
  /** Left out when what it points at is not on this screen (a business Space, a phone, a view-only Space). */
  optional?: boolean;
}

// ── Which tours this device has seen ───────────────────────────────────────

export { markTourSeen, tourSeen };

/** Whether a tour starts by itself: not in automated browsers (the end-to-end tests), which never asked for it. */
export function startsByItself(id: string): boolean {
  return !tourSeen(id) && !(typeof navigator !== 'undefined' && navigator.webdriver);
}

/** Shows the app tour again now (Manage > Take the tour). */
export function replayTour() {
  window.dispatchEvent(new Event('finken:tour'));
}

// ── Finding what a step points at ──────────────────────────────────────────

/** The first element with this data-tour name that is on screen (phones and wide screens have different ones). */
function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
/** The least room between the lit area and the edge of the screen. */
const EDGE = 10;
const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** How long a step waits for what it points at (a page may still be loading). */
const WAIT_MS = 2500;

/**
 * Plays steps in order. `go` changes the address for steps on other pages
 * (inside the app); on the sign-in screens there is nowhere to go.
 */
export function Tour({ steps, onFinish, go, pathname }: { steps: TourStep[]; onFinish: () => void; go?: (to: string) => void; pathname?: string }) {
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [searching, setSearching] = useState(true);
  const card = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  const finish = useCallback(() => onFinish(), [onFinish]);

  const move = useCallback(
    (by: 1 | -1) => {
      setIndex((i) => {
        const next = i + by;
        if (next >= steps.length) {
          queueMicrotask(finish);
          return i;
        }
        return Math.max(0, next);
      });
    },
    [steps.length, finish],
  );

  // Go to the step's page, then look for what it points at.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per step
  useEffect(() => {
    setTarget(null);
    setBox(null);
    setSearching(true);
    if (step.route && go && pathname !== step.route) go(step.route);
    if (!step.target) {
      setSearching(false);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const look = () => {
      const el = findTarget(step.target!);
      if (el) {
        const r = el.getBoundingClientRect();
        // Into view, clear of the header at the top and the tab bar at the bottom. Something tall goes to the top, leaving room for Fink below.
        const behavior = reducedMotion() ? 'auto' : 'smooth';
        if (r.height > window.innerHeight * 0.45) window.scrollBy({ top: r.top - 76, behavior });
        else if (r.top < 72 || r.bottom > window.innerHeight - 96) el.scrollIntoView({ block: 'center', behavior });
        setTarget(el);
        setSearching(false);
        return;
      }
      if (performance.now() - started > WAIT_MS) {
        setSearching(false);
        // Not on this screen: an optional step is skipped, any other is told from the middle.
        if (step.optional) move(1);
        return;
      }
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [index]);

  // Follow it while the page scrolls, resizes or settles.
  useLayoutEffect(() => {
    if (!target) return;
    let frame = 0;
    let prev = '';
    const follow = () => {
      if (!target.isConnected) {
        setBox(null);
        return;
      }
      const r = target.getBoundingClientRect();
      const key = `${Math.round(r.top)},${Math.round(r.left)},${Math.round(r.width)},${Math.round(r.height)}`;
      if (key !== prev) {
        prev = key;
        // Kept inside the screen with a margin, so a full-width card is not lit edge to edge.
        const left = Math.max(EDGE, r.left - PAD);
        const top = Math.max(EDGE, r.top - PAD);
        const right = Math.min(window.innerWidth - EDGE, r.right + PAD);
        const bottom = Math.min(window.innerHeight - EDGE, r.bottom + PAD);
        setBox({ top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) });
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [target]);

  // The page holds still while Fink talks: only the tour moves it.
  useEffect(() => {
    const keys = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown']);
    const stop = (e: Event) => e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if (keys.has(e.key) && !typing && !(e.key === ' ' && e.target instanceof HTMLButtonElement)) e.preventDefault();
    };
    const root = document.documentElement;
    const before = root.style.overscrollBehavior;
    root.style.overscrollBehavior = 'none';
    window.addEventListener('wheel', stop, { passive: false });
    window.addEventListener('touchmove', stop, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      root.style.overscrollBehavior = before;
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // A tap step goes on when the person taps the highlighted thing.
  useEffect(() => {
    if (!target || !step.tap) return;
    const onTap = () => window.setTimeout(() => move(1), 0);
    target.addEventListener('click', onTap);
    return () => target.removeEventListener('click', onTap);
  }, [target, step.tap, move]);

  // Keys: Escape ends the tour, the arrows move through it.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') finish();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') move(-1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The card is focused on each step, so screen readers read it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on each new step
  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, [index, searching]);

  function next() {
    // On a tap step, Next taps it.
    if (step.tap && target) target.click();
    else move(1);
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(360, vw - 32);
  // Something too tall to leave room for the card is lit from its top down only.
  const ROOM = 270;
  const spot = !searching && box ? (box.top + box.height > vh - ROOM && box.top < ROOM && vh - ROOM - box.top >= 96 ? { ...box, height: vh - ROOM - box.top } : box) : null;

  // Where the card goes: under what Fink points at, or over it when there is no room, or at the bottom.
  let place: { top?: number; bottom?: number; left: number; arrow?: { side: 'top' | 'bottom'; x: number } };
  if (spot) {
    const left = Math.min(Math.max(16, spot.left + spot.width / 2 - width / 2), vw - width - 16);
    const arrowX = Math.min(Math.max(24, spot.left + spot.width / 2 - left), width - 24);
    const below = vh - (spot.top + spot.height);
    if (below > 250) place = { top: spot.top + spot.height + 14, left, arrow: { side: 'top', x: arrowX } };
    else if (spot.top > 250) place = { bottom: vh - spot.top + 14, left, arrow: { side: 'bottom', x: arrowX } };
    else place = { bottom: 16, left };
  } else place = { left: (vw - width) / 2 };
  const centred = !spot;
  // Fink faces what it points at.
  const flip = spot ? spot.left + spot.width / 2 < place.left + 40 : false;

  const blocker = 'pointer-events-auto fixed bg-transparent';
  return createPortal(
    <div className="fixed inset-0 z-[70]" style={{ pointerEvents: 'none' }}>
      {/* The dimmed screen, with a hole where Fink points. Taps outside go nowhere. */}
      {spot ? (
        <>
          <div
            aria-hidden
            className={cn('fixed rounded-2xl', step.tap && 'tour-pulse')}
            style={{
              top: spot.top,
              left: spot.left,
              width: spot.width,
              height: spot.height,
              boxShadow: '0 0 0 9999px rgb(12 9 28 / 0.62)',
              outline: '2px solid rgb(255 255 255 / 0.9)',
              transition: reducedMotion() ? undefined : 'top 300ms var(--ease-slide), left 300ms var(--ease-slide), width 300ms var(--ease-slide), height 300ms var(--ease-slide)',
            }}
          />
          <div className={blocker} style={{ top: 0, left: 0, right: 0, height: Math.max(0, spot.top) }} />
          <div className={blocker} style={{ top: spot.top + spot.height, left: 0, right: 0, bottom: 0 }} />
          <div className={blocker} style={{ top: spot.top, left: 0, width: Math.max(0, spot.left), height: spot.height }} />
          <div className={blocker} style={{ top: spot.top, left: spot.left + spot.width, right: 0, height: spot.height }} />
          {/* Only a tap step lets the highlighted thing be used. */}
          {!step.tap && <div className={blocker} style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }} />}
        </>
      ) : (
        <div aria-hidden className="pointer-events-auto fixed inset-0 animate-fade-in" style={{ background: 'rgb(12 9 28 / 0.55)' }} />
      )}

      {!searching && (
        <div
          key={step.id}
          ref={card}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
          aria-describedby="tour-body"
          tabIndex={-1}
          className="pointer-events-auto fixed animate-pop-in rounded-[1.5rem] border border-line bg-popover p-4 shadow-raised outline-none"
          style={{
            width,
            left: place.left,
            // Centred steps sit a little above the middle, where a phone's thumb does not cover them.
            top: centred ? Math.max(16, (vh - 340) / 2) : place.top,
            bottom: centred ? undefined : place.bottom,
          }}
        >
          {place.arrow && (
            <span
              aria-hidden
              className="absolute size-3.5 rotate-45 border-line bg-popover"
              style={{
                left: place.arrow.x - 7,
                ...(place.arrow.side === 'top' ? { top: -7.5, borderLeftWidth: 1, borderTopWidth: 1 } : { bottom: -7.5, borderRightWidth: 1, borderBottomWidth: 1 }),
              }}
            />
          )}
          <button
            type="button"
            onClick={finish}
            aria-label="End the tour"
            className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-sunken hover:text-ink"
          >
            <X className="size-4" />
          </button>

          <div className={cn('flex gap-3', centred && 'flex-col items-center text-center')}>
            <Mascot pose={step.pose ?? (spot ? 'point' : 'wave')} size={centred ? 112 : 64} flip={flip} className={centred ? '-mt-2' : '-ml-1 mt-0.5'} />
            <div className="min-w-0 flex-1 pr-6">
              <h2 id="tour-title" className={cn('font-extrabold tracking-tight text-ink', centred ? 'text-xl' : 'text-[16px]')}>
                {step.title}
              </h2>
              <div id="tour-body" className="mt-1 text-sm leading-relaxed text-ink-2">
                {step.body}
              </div>
              {step.tap && spot && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent-strong">
                  <Hand aria-hidden className="size-3.5" />
                  Tap it to go on
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            {/* How far along: a dot per step would not fit on a phone, so a thin bar. */}
            <div className="min-w-0 flex-1">
              <span className="text-xs font-semibold text-ink-3">
                {index + 1} of {steps.length}
              </span>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-sunken">
                <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
              </div>
            </div>
            {index > 0 && <Button size="sm" variant="ghost" icon={<ArrowLeft className="size-4" />} onClick={() => move(-1)} aria-label="Back" />}
            <Button size="sm" variant="primary" onClick={next}>
              {last ? 'Done' : index === 0 ? "Let's go" : 'Next'}
              {!last && <ArrowRight aria-hidden className="size-4" />}
            </Button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/**
 * A tour that runs by itself the first time its screen is shown on this
 * device, once the offer to install Finken is out of the way.
 */
export function Coach({ id, steps, delay = 600 }: { id: string; steps: TourStep[]; delay?: number }) {
  const { asking } = usePwa();
  const [state, setState] = useState<'waiting' | 'running' | 'done'>(() => (startsByItself(id) ? 'waiting' : 'done'));
  useEffect(() => {
    if (state !== 'waiting' || asking) return;
    const timer = window.setTimeout(() => setState('running'), delay);
    return () => window.clearTimeout(timer);
  }, [state, asking, delay]);
  if (state !== 'running') return null;
  return (
    <Tour
      steps={steps}
      onFinish={() => {
        markTourSeen(id);
        setState('done');
      }}
    />
  );
}
