/**
 * Which guided tours this device has seen (components/tour). The installed
 * app keeps its own record, apart from the browser's: on Android the two
 * share storage, and seeing the tour in the browser must not skip it in a
 * freshly installed app. Installing Finken again wipes the app's record, so
 * every fresh install gets the tour. (On iPhone an app added to the Home
 * Screen starts with empty storage anyway.)
 */
const PREFIX = 'finken:tour:';
const APP = ':installed';

const inApp = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
const key = (id: string) => PREFIX + id + (inApp() ? APP : '');

export function tourSeen(id: string): boolean {
  try {
    return localStorage.getItem(key(id)) === '1';
  } catch {
    // Without storage it would show every time: better not at all.
    return true;
  }
}

export function markTourSeen(id: string) {
  try {
    localStorage.setItem(key(id), '1');
  } catch {
    // Nothing to do.
  }
}

/** Finken has just been installed: the app's tours start again from the beginning. */
export function forgetAppTours() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX) && k.endsWith(APP)) localStorage.removeItem(k);
  } catch {
    // Nothing to do.
  }
}
