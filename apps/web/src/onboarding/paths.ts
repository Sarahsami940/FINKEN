/**
 * Real addresses for the screens before signing in: /signup, /login and
 * /forgot-password can be opened, shared, refreshed and gone back from.
 * A link someone opened while signed out (such as a Space join link) is
 * remembered, and opened once they are in.
 */
export type AuthStep = 'welcome' | 'register' | 'login' | 'guest' | 'forgot';

export const STEP_PATH: Record<AuthStep, string> = { welcome: '/', guest: '/', register: '/signup', login: '/login', forgot: '/forgot-password' };
const AUTH_PATHS = new Set(['/signup', '/login', '/forgot-password']);

const path = () => window.location.pathname.replace(/\/+$/, '') || '/';

/** The screen an address stands for, or null for any other address. */
export function stepFromPath(): AuthStep | null {
  switch (path()) {
    case '/signup':
      return 'register';
    case '/login':
      return 'login';
    case '/forgot-password':
      return 'forgot';
    default:
      return null;
  }
}

/** What was open when Finken loaded, if it was a page inside Finken; read once. */
const returnTo = (() => {
  const p = path();
  return p === '/' || AUTH_PATHS.has(p) || p.startsWith('/auth/') ? null : `${p}${window.location.search}${window.location.hash}`;
})();

/** Shows a screen's address, so refreshing stays on it and Back returns from it. */
export function showStepAddress(step: AuthStep) {
  const target = STEP_PATH[step];
  if (path() === target) return;
  // Leaving a remembered link for the sign-in screens: it is opened again once signed in.
  window.history.pushState(null, '', target);
}

/** Once signed in, a sign-in address gives way to Home, or to the link that was opened. */
export function leaveSignInAddress() {
  if (AUTH_PATHS.has(path())) window.history.replaceState(null, '', returnTo ?? '/');
}
