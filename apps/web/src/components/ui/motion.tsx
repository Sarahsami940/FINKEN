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
  const [value, setValue] = useState(() => (reduced() ? target : 0));
  const counted = useRef(false);

  useEffect(() => {
    if (counted.current || reduced()) {
      setValue(target);
      return;
    }
    counted.current = true;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 4;
      setValue(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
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
