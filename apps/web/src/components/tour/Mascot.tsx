import { cn } from '../ui/cn';

/**
 * Fink, Finken's mascot: a small round finch ("Fink" is German for finch).
 * Drawn in SVG so it is sharp at any size and needs nothing to download.
 * It bobs, blinks and moves its wings; with reduced motion it stands still.
 */
export type MascotPose = 'idle' | 'wave' | 'point' | 'cheer' | 'think';

const BODY = '#6a4ae0';
const DARK = '#47309f';
const BELLY = '#f3efff';
const BEAK = '#ffb020';
const CHEEK = '#ff8fb1';

/** Each wing hangs from its shoulder; the angle swings it (0 is straight down). */
const WINGS: Record<MascotPose, { left: number; right: number; wave?: boolean }> = {
  idle: { left: 18, right: -18 },
  wave: { left: 18, right: -135, wave: true },
  point: { left: 18, right: -92 },
  cheer: { left: 140, right: -140, wave: true },
  think: { left: 18, right: -160 },
};

export function Mascot({ pose = 'idle', size = 72, flip = false, className }: { pose?: MascotPose; size?: number; flip?: boolean; className?: string }) {
  const wings = WINGS[pose];
  // Eyes look towards whatever Fink is pointing at, or up when thinking.
  const look = pose === 'point' ? { x: 2.5, y: 0 } : pose === 'think' ? { x: 1.5, y: -2.5 } : { x: 0, y: 0 };
  return (
    <svg
      viewBox="0 0 120 124"
      width={size}
      height={size}
      aria-hidden
      className={cn('mascot shrink-0 overflow-visible', className)}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <ellipse cx="60" cy="118" rx="26" ry="4" fill="rgb(20 14 50 / 0.14)" />
      <g className="mascot-bob">
        {/* Tail */}
        <path d="M30 84 L8 98 L14 90 L6 86 L28 74 Z" fill={DARK} />
        {/* Left wing, behind the body */}
        <g transform="translate(30 66)">
          <g className={cn('mascot-wing', wings.wave && pose === 'cheer' && 'mascot-wave-left')} style={{ ['--a' as string]: `${wings.left}deg` }}>
            <ellipse cx="0" cy="15" rx="9" ry="16" fill={DARK} />
          </g>
        </g>
        {/* Body and belly */}
        <ellipse cx="60" cy="68" rx="36" ry="38" fill={BODY} />
        <ellipse cx="63" cy="82" rx="23" ry="21" fill={BELLY} />
        {/* Tuft */}
        <path d="M53 33 C49 20 58 14 61 25 C63 15 73 17 68 33 Z" fill={DARK} />
        {/* Cheeks */}
        <circle cx="41" cy="72" r="5.5" fill={CHEEK} opacity="0.55" />
        <circle cx="83" cy="72" r="5.5" fill={CHEEK} opacity="0.55" />
        {/* Eyes */}
        <g className="mascot-blink">
          <circle cx="47" cy="59" r="7.5" fill="#fff" />
          <circle cx="75" cy="59" r="7.5" fill="#fff" />
          <circle cx={47 + look.x} cy={59 + look.y} r="4.6" fill="#17122b" />
          <circle cx={75 + look.x} cy={59 + look.y} r="4.6" fill="#17122b" />
          <circle cx={48.6 + look.x} cy={57.2 + look.y} r="1.6" fill="#fff" />
          <circle cx={76.6 + look.x} cy={57.2 + look.y} r="1.6" fill="#fff" />
        </g>
        {/* Beak */}
        <path d="M54 67 Q61 62 68 67 Q61 77 54 67 Z" fill={BEAK} />
        <path d="M55.5 67.5 Q61 69.5 66.5 67.5" stroke="#d98a00" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        {/* Right wing, in front */}
        <g transform="translate(90 66)">
          <g className={cn('mascot-wing', wings.wave && 'mascot-wave')} style={{ ['--a' as string]: `${wings.right}deg` }}>
            <ellipse cx="0" cy="15" rx="9" ry="16" fill={DARK} />
          </g>
        </g>
        {/* Feet */}
        <path d="M52 104 v7 M48 111 h8 M70 104 v7 M66 111 h8" stroke={BEAK} strokeWidth="3" strokeLinecap="round" />
        {pose === 'cheer' && (
          <g fill={BEAK} className="mascot-sparkle">
            <path d="M14 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" />
            <path d="M104 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
            <path d="M108 52 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 Z" />
          </g>
        )}
        {pose === 'think' && (
          <g fill="currentColor" className="text-accent">
            <circle cx="98" cy="30" r="3" opacity="0.5" />
            <circle cx="106" cy="18" r="4.5" opacity="0.7" />
          </g>
        )}
      </g>
    </svg>
  );
}
