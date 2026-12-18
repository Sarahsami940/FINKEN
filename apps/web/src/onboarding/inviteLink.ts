/**
 * The link in an invitation email ends with #invite=FNK-…. The part after #
 * never reaches the server or its logs. Finken keeps the code on this device
 * until the person reaches "Enter your invite code", which may come after
 * signing up and confirming their email, possibly in another tab.
 */
const KEY = 'finken:invite';

/** Called once on start: takes the code out of the address so it is not left in the history. */
export function takeInviteFromLink(): void {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const code = params.get('invite');
  if (!code) return;
  try {
    localStorage.setItem(KEY, code.slice(0, 40));
  } catch {
    // Without storage the person types the code from the email.
  }
  params.delete('invite');
  const rest = params.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${rest ? `#${rest}` : ''}`);
}

export function savedInvite(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function forgetInvite(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept.
  }
}
