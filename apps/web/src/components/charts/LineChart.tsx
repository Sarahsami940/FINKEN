import { formatMoney } from '@finken/domain/format';
import { cn } from '../ui/cn';

export interface LinePoint {
  /** Under the chart: a day ("5") or a month ("Dec"). Empty to leave a gap. */
  label: string;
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
  /** Opens a point's transactions. */
  onSelect?: (index: number) => void;
  className?: string;
}

const W = 600;
const H = 180;
const PAD = 8;

function path(values: number[], max: number): string {
  const step = values.length > 1 ? (W - PAD * 2) / (values.length - 1) : 0;
  return values
    .map((v, i) => {
      const x = values.length > 1 ? PAD + i * step : W / 2;
      const y = H - PAD - (v / max) * (H - PAD * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/**
 * Income and spending as lines over time: days of a month, or months of a
 * longer range. Each point can be opened, to see what is behind it.
 */
export function LineChart({ points, currency, showIncome = true, onSelect, className }: LineChartProps) {
  const max = Math.max(1, ...points.map((p) => Math.max(p.spent, showIncome ? p.income : 0)));
  const spent = points.map((p) => p.spent);
  const income = points.map((p) => p.income);
  const area = `${path(spent, max)} L${W - PAD},${H - PAD} L${PAD},${H - PAD} Z`;
  const summary = points.map((p) => `${p.title}: ${showIncome ? `income ${formatMoney(p.income, currency)}, ` : ''}spent ${formatMoney(p.spent, currency)}`).join('; ');

  return (
    <div className={className}>
      <div className="relative h-48">
        <span aria-hidden className="money absolute left-0 top-0 text-[11px] font-medium text-ink-3">
          {formatMoney(max, currency, { compact: true })}
        </span>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 top-5 h-[calc(100%-1.25rem)] w-full overflow-visible"
          role="img"
          aria-label={onSelect ? 'Income and spending over time' : summary}
        >
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          <line x1={0} x2={W} y1={H - PAD} y2={H - PAD} className="stroke-line-strong" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={area} className="fill-accent/10" />
          {showIncome && <path d={path(income, max)} fill="none" className="stroke-positive" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
          <path d={path(spent, max)} fill="none" className="stroke-accent" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {onSelect && (
          // One invisible column per point: hover shows its figures, a tap opens its transactions.
          <div role="group" aria-label="Income and spending over time" className="absolute inset-x-0 bottom-0 top-5 flex">
            {points.map((p, i) => (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: points of a fixed range, in order
                key={i}
                type="button"
                title={`${p.title}\n${showIncome ? `Income ${formatMoney(p.income, currency)}\n` : ''}Spent ${formatMoney(p.spent, currency)}`}
                aria-label={`${p.title}: ${showIncome ? `income ${formatMoney(p.income, currency)}, ` : ''}spent ${formatMoney(p.spent, currency)}. Show these transactions`}
                onClick={() => onSelect(i)}
                className="h-full min-w-0 flex-1 rounded-md transition-colors hover:bg-accent/5"
              />
            ))}
          </div>
        )}
      </div>
      <div aria-hidden className="mt-2 flex">
        {points.map((p, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: points of a fixed range, in order
            key={i}
            className={cn('min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[11px] font-medium text-ink-3', i === points.length - 1 && 'text-ink')}
          >
            {p.label}
          </span>
        ))}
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
