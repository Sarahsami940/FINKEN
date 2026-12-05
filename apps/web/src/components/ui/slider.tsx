import { type CSSProperties, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from './cn';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The highlight that slides to the chosen tab (docs/DESIGN SPEC.md, motion).
 * Measures the active item inside `track` and follows it as the choice, or
 * the layout, changes. It does not animate on first show, and not at all
 * when the person prefers reduced motion.
 */
export function useSlider(track: RefObject<HTMLElement | null>, activeSelector: string, key: unknown) {
  const [box, setBox] = useState<Box | null>(null);
  const [animate, setAnimate] = useState(false);
  const shown = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: key is what changes the active item
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const active = el.querySelector<HTMLElement>(activeSelector);
      setBox(active ? { x: active.offsetLeft, y: active.offsetTop, w: active.offsetWidth, h: active.offsetHeight } : null);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [track, activeSelector, key]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of choice turns sliding on
  useEffect(() => {
    if (!shown.current) {
      shown.current = true;
      return;
    }
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setAnimate(true);
  }, [key]);

  return { box, animate };
}

/** The sliding pill itself. Place it first inside a `relative` track; items need `relative z-10`. */
export function SliderPill({ box, animate, className, duration = 300 }: { box: Box | null; animate: boolean; className?: string; duration?: number }) {
  if (!box) return null;
  const style: CSSProperties = {
    width: box.w,
    height: box.h,
    transform: `translate(${box.x}px, ${box.y}px)`,
    transition: animate ? `transform ${duration}ms var(--ease-slide), width ${duration}ms var(--ease-slide), height ${duration}ms var(--ease-slide)` : 'none',
  };
  return <span aria-hidden className={cn('pointer-events-none absolute left-0 top-0', className)} style={style} />;
}
