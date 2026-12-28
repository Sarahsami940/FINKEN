import { Check, MapPin, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from './ui/cn';
import { Input } from './ui/Field';
import { Modal } from './ui/Modal';

/** "Asia/Karachi" → "Karachi, Asia"; "America/Argentina/Buenos_Aires" → "Buenos Aires, America / Argentina". */
function readable(zone: string): string {
  const parts = zone.replace(/_/g, ' ').split('/');
  if (parts.length === 1) return parts[0];
  return `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' / ')}`;
}

/** The zone's offset from UTC right now, such as "GMT+5". */
function offset(zone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? '';
  } catch {
    return '';
  }
}

/**
 * Choosing a time zone: a button showing the current one, which opens a list
 * with a search box. Typing any part of a city, region or offset ("karachi",
 * "london", "gmt+5") narrows it straight away.
 */
export function TimeZonePicker({
  id,
  value,
  options,
  deviceZone,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  deviceZone: string;
  onChange: (zone: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rows = useMemo(() => options.map((zone) => ({ zone, label: readable(zone), offset: offset(zone) })), [options]);
  const words = query.trim().toLowerCase().replace(/_/g, ' ').split(/\s+/).filter(Boolean);
  const shown = words.length
    ? rows.filter((r) => {
        const text = `${r.zone.replace(/_/g, ' ')} ${r.label} ${r.offset}`.toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : rows;

  function choose(zone: string) {
    setOpen(false);
    setQuery('');
    if (zone !== value) onChange(zone);
  }

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 w-full items-center justify-between gap-3 rounded-control border border-line bg-surface px-3.5 text-left text-[15px] text-ink transition-colors hover:border-line-strong"
      >
        <span className="truncate">{readable(value)}</span>
        <span className="shrink-0 text-sm text-ink-3">{offset(value)}</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Time zone">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input
            aria-label="Search time zones"
            placeholder="Search a city, such as Karachi or London"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="!pl-10"
            autoFocus
          />
        </div>
        {!words.length && deviceZone !== value && (
          <button
            type="button"
            onClick={() => choose(deviceZone)}
            className="mt-3 flex w-full items-center gap-2 rounded-control bg-accent-soft px-3.5 py-2.5 text-left text-sm font-semibold text-accent-strong"
          >
            <MapPin aria-hidden className="size-4" />
            Use this device’s: {readable(deviceZone)}
          </button>
        )}
        <ul className="mt-3 max-h-[50dvh] overflow-y-auto" aria-label="Time zones">
          {shown.length === 0 && <li className="px-1 py-6 text-center text-sm text-ink-3">No time zone matches “{query.trim()}”.</li>}
          {shown.map((r) => (
            <li key={r.zone}>
              <button
                type="button"
                onClick={() => choose(r.zone)}
                aria-current={r.zone === value ? 'true' : undefined}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-canvas', r.zone === value && 'bg-canvas font-semibold')}
              >
                <span className="min-w-0 flex-1 truncate text-ink">{r.label}</span>
                <span className="shrink-0 text-xs text-ink-3">{r.offset}</span>
                {r.zone === value && <Check aria-label="Chosen" className="size-4 shrink-0 text-accent" />}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
