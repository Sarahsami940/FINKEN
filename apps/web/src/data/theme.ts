import { useSyncExternalStore } from 'react';

/**
 * Light, dark, or the same as the device. Kept on this device; light unless
 * chosen otherwise (docs/DESIGN SPEC.md). index.html applies it before the
 * first paint, so a dark screen never flashes white.
 */
export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'finken:theme';
const listeners = new Set<() => void>();
const deviceDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

function read(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'dark' || saved === 'system' ? saved : 'light';
  } catch {
    return 'light';
  }
}

let choice: ThemeChoice = typeof window === 'undefined' ? 'light' : read();

function apply() {
  if (typeof document === 'undefined') return;
  const dark = choice === 'dark' || (choice === 'system' && deviceDark());
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B0912' : '#ECEBF2');
}

if (typeof window !== 'undefined') {
  // Following the device: change along with it.
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (choice === 'system') apply();
  });
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
  apply();
  for (const l of listeners) l();
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => choice,
    () => 'light',
  );
}
