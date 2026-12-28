import { cn } from './cn';

/**
 * Finken's logo: the Wing (three feathers that rise like a bar chart) beside
 * the name. Drawn in SVG so it is sharp at any size. The master files and
 * PNG exports live in marketing/brand.
 *
 * tone "brand" follows the theme: deep purple feathers on light, lilac on dark.
 * tone "white" is for purple or photo backgrounds.
 */
type Tone = 'brand' | 'white';

const FEATHERS: Record<Tone, [string, string, string]> = {
  brand: ['fill-[#47309f] dark:fill-[#e4defc]', 'fill-[#6a4ae0] dark:fill-[#ad9fec]', 'fill-[#ad9fec] dark:fill-[#7a62e0]'],
  white: ['fill-white', 'fill-white/70', 'fill-white/45'],
};

export function WingMark({ tone = 'brand', className }: { tone?: Tone; className?: string }) {
  const [top, middle, bottom] = FEATHERS[tone];
  return (
    <svg viewBox="6 12 90 100" aria-hidden className={cn('h-[1.1em] w-auto shrink-0', className)}>
      <g transform="rotate(-24 60 62)">
        <rect x="18" y="30" width="84" height="16" rx="8" className={top} />
        <rect x="18" y="54" width="66" height="16" rx="8" className={middle} />
        <rect x="18" y="78" width="46" height="16" rx="8" className={bottom} />
      </g>
    </svg>
  );
}

/** The mark and the name together: 24px by default, 20px for small headers. */
export function BrandLockup({ tone = 'brand', size = 'md', className }: { tone?: Tone; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-[0.3em] font-wordmark font-semibold tracking-tight',
        size === 'sm' ? 'text-xl' : 'text-[24px]',
        // The name in the top feather's purple; lilac on dark, where deep purple would be too faint.
        tone === 'white' ? 'text-white' : 'text-[#47309f] dark:text-[#e4defc]',
        className,
      )}
    >
      <WingMark tone={tone} />
      <span className="pb-[0.08em]">finken</span>
    </span>
  );
}

/** The maker's website. */
export const NEXOL_URL = 'https://nexol.systems';

/**
 * The quiet maker's line: "Finken by Nexol Systems", for the foot of a page.
 * With `version`, the release follows on a second line.
 */
export function MadeBy({ tone = 'brand', version, className }: { tone?: Tone; version?: string; className?: string }) {
  return (
    <p className={cn('flex flex-col items-center gap-0.5 text-center text-xs', tone === 'white' ? 'text-white/55' : 'text-ink-3', className)}>
      <span className="inline-flex items-center gap-1.5">
        <WingMark tone={tone} className="h-3.5 opacity-80" />
        <span>
          <span className="font-semibold">Finken</span> by{' '}
          <a
            href={NEXOL_URL}
            target="_blank"
            rel="noopener"
            className={cn('font-semibold underline decoration-current/30 underline-offset-2 transition-colors', tone === 'white' ? 'hover:text-white' : 'hover:text-ink')}
          >
            Nexol Systems
          </a>
        </span>
      </span>
      {version && <span className="text-[11px] opacity-80">Version {version}</span>}
    </p>
  );
}
