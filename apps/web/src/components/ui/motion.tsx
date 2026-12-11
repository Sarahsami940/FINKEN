import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/**
 * A page title whose letters rise in one after another (600ms, 22ms apart).
 * Longer than 28 characters, the title rises as a whole instead. Screen
 * readers hear the plain title.
 */
export function SplitTitle({ text }: { text: string }) {
  if (text.length > 28 || reduced()) return <span className="page-enter inline-block">{text}</span>;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {[...text].map((ch, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: letters of a fixed string, in order
            key={i}
            aria-hidden
            className="letter"
            style={{ animationDelay: `${i * 22}ms` }}
          >
            {ch}
          </span>
        ))}
      </span>
    </>
  );
}

/**
 * Counts a number up from zero when it first appears (900ms, ease-out quart),
 * then follows later changes straight away, without counting again.
 */
export function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  // Once counted (or with reduced motion), the real number shows in the same render it changes: never a stale frame.
  const [done, setDone] = useState(reduced);
  // The count always heads for the latest value, even if it changes while counting.
  const latest = useRef(target);
  latest.current = target;

  useEffect(() => {
    if (done) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(latest.current * (1 - (1 - t) ** 4)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else setDone(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done, duration]);

  return done ? target : value;
}

/** An amount that counts up when it first appears. `format` turns the number into text. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const shown = useCountUp(value);
  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
