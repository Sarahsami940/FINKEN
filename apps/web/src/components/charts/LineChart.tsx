import { formatMoney } from '@finken/domain/format';
import { useState } from 'react';
import { cn } from '../ui/cn';

export interface LinePoint {
  /** Under the chart: a day ("5") or a month ("Dec"). Empty to leave a gap. */
  label: string;
  /** Left out on phones when there is no room for every label (every other day of a long month). */
  minor?: boolean;
  /** Read out and shown on hover: "5 December" or "December 2026". */
  title: string;
  income: number;
  spent: number;
}

interface LineChartProps {
  points: LinePoint[];
  currency: string;
  /** Show income as a second line beside spending. */
  showIncome?: boolean;
  /** Names the horizontal axis: "Day of December", "Month". */
  xTitle: string;
  /** Opens a point's transactions. */
  onSelect?: (index: number) => void;
  className?: string;
}

const W = 600;
const H = 200;

/** A round top for the scale: 1, 2, 2.5 or 5 times a power of ten, at or above `max`. */
function niceMax(max: number): number {
  if (max <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * power >= max) return step * power;
  return 10 * power;
}

/**
 * A smooth line through the points that never overshoots them (monotone
 * cubic), so a quiet day never dips below zero on the chart.
 */
function smoothPath(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (n === 0) return '';
  if (n === 1) return `M${xs[0]},${ys[0]}`;
  const dx = xs.slice(1).map((x, i) => x - xs[i]);
  const slope = ys.slice(1).map((y, i) => (y - ys[i]) / dx[i]);
  const tangent = ys.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    if (slope[i - 1] * slope[i] <= 0) return 0;
    return (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  let d = `M${xs[0].toFixed(1)},${ys[0].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = xs[i] + dx[i] / 3;
    const c1y = ys[i] + (tangent[i] * dx[i]) / 3;
    const c2x = xs[i + 1] - dx[i] / 3;
    const c2y = ys[i + 1] - (tangent[i + 1] * dx[i]) / 3;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${xs[i + 1].toFixed(1)},${ys[i + 1].toFixed(1)}`;
  }
  return d;
}

/**
 * Income and spending as smooth lines over time: days of a month, or months
 * of a longer range. The amount scale is on the left and the dates or months
 * along the bottom. Pointing at (or tapping) a day or month shows its figures;
 * clicking it opens its transactions.
 */
export function LineChart({ points, currency, showIncome = true, xTitle, onSelect, className }: LineChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...points.map((p) => Math.max(p.spent, showIncome ? p.income : 0))));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  // Points sit in the middle of their column, so the lines line up with the labels and the hover areas.
  const xPct = (i: number) => ((i + 0.5) / points.length) * 100;
  const xs = points.map((_, i) => (xPct(i) / 100) * W);
  // A day where refunds outweighed spending comes to less than zero: drawn at zero, and the figure shows the true amount.
  const y = (v: number) => H - (Math.max(0, v) / top) * H;
  const spentLine = smoothPath(
    xs,
    points.map((p) => y(p.spent)),
  );
  const incomeLine = smoothPath(
    xs,
    points.map((p) => y(p.income)),
  );
  const area = points.length ? `${spentLine} L${xs[xs.length - 1].toFixed(1)},${H} L${xs[0].toFixed(1)},${H} Z` : '';
  const shown = active === null ? null : points[active];
  const money = (n: number) => formatMoney(n, currency);
  const symbol = formatMoney(0, currency)
    .replace(/[\d.,\s]+$/, '')
    .trim();

  return (
    <div className={className}>
      <div className="flex pt-5">
        {/* The amount scale: what each line across the chart stands for. */}
        <div aria-hidden className="relative mr-2 w-11 shrink-0">
          <span className="absolute -top-5 left-0 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-ink-3">Amount{symbol ? ` (${symbol})` : ''}</span>
          <div className="relative h-48">
            {ticks.map((t) => (
              <span key={t} className="money absolute right-0 -translate-y-1/2 text-[11px] font-medium text-ink-3" style={{ top: `${100 - (t / top) * 100}%` }}>
                {formatMoney(t, currency, { compact: true }).replace(/^\S+\s/, '')}
              </span>
            ))}
          </div>
        </div>

        <div className="relative min-w-0 flex-1">
          <div className="relative h-48">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
              role="img"
              aria-label={`Income and spending: ${points.map((p) => `${p.title}, ${showIncome ? `income ${money(p.income)}, ` : ''}spent ${money(p.spent)}`).join('; ')}`}
            >
              {ticks.map((t) => (
                <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-line-strong' : 'stroke-line'} strokeWidth={1} vectorEffect="non-scaling-stroke" />
              ))}
              {active !== null && (
                <line x1={xs[active]} x2={xs[active]} y1={0} y2={H} className="stroke-line-strong" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              )}
              <path d={area} className="fill-accent/10" />
              {showIncome && <path d={incomeLine} fill="none" className="stroke-positive" strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
              <path d={spentLine} fill="none" className="stroke-accent" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>

            {/* Dots on the day or month being looked at. Drawn outside the stretched picture, so they stay round. */}
            {shown && active !== null && (
              <>
                {showIncome && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-positive"
                    style={{ left: `${xPct(active)}%`, top: `${(y(shown.income) / H) * 100}%` }}
                  />
                )}
                <span
                  aria-hidden
                  className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent"
                  style={{ left: `${xPct(active)}%`, top: `${(y(shown.spent) / H) * 100}%` }}
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute top-0 z-10 w-max min-w-32 rounded-control border border-line bg-popover px-3 py-2 text-xs shadow-raised"
                  style={xPct(active) > 60 ? { right: `${100 - xPct(active)}%`, marginRight: 10 } : { left: `${xPct(active)}%`, marginLeft: 10 }}
                >
                  <p className="font-bold text-ink">{shown.title}</p>
                  {showIncome && (
                    <p className="money mt-1 flex justify-between gap-4 text-ink-2">
                      <span>Income</span>
                      <span className="font-semibold text-positive">{money(shown.income)}</span>
                    </p>
                  )}
                  <p className="money mt-0.5 flex justify-between gap-4 text-ink-2">
                    <span>Spent</span>
                    <span className="font-semibold text-ink">{money(shown.spent)}</span>
                  </p>
                </div>
              </>
            )}

            {/* One column per day or month: pointing shows its figures; clicking opens its transactions. */}
            <div role="group" aria-label="Days and months in the chart" className="absolute inset-0 flex" onMouseLeave={() => setActive(null)}>
              {points.map((p, i) => (
                <button
                  // biome-ignore lint/suspicious/noArrayIndexKey: points of a fixed range, in order
                  key={i}
                  type="button"
                  aria-label={`${p.title}: ${showIncome ? `income ${money(p.income)}, ` : ''}spent ${money(p.spent)}${onSelect ? '. Show these transactions' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => (onSelect ? onSelect(i) : setActive(i))}
                  className="h-full min-w-0 flex-1 cursor-pointer focus-visible:outline-offset-[-2px]"
                />
              ))}
            </div>
          </div>

          {/* The dates or months, and what they are. */}
          <div aria-hidden className="mt-2 flex">
            {points.map((p, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: points of a fixed range, in order
                key={i}
                className={cn(
                  'min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[10px] font-medium sm:text-[11px]',
                  i === active ? 'text-ink' : 'text-ink-3',
                  p.minor && 'max-sm:invisible',
                )}
              >
                {p.label}
              </span>
            ))}
          </div>
          <p aria-hidden className="mt-1 text-center text-[10px] font-semibold uppercase tracking-wider text-ink-3">
            {xTitle}
          </p>
        </div>
      </div>

      <div aria-hidden className="mt-3 flex gap-4 text-xs font-medium text-ink-3">
        {showIncome && (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-positive" /> Income
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-accent" /> Spent
        </span>
      </div>
    </div>
  );
}
