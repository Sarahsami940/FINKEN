/**
 * Picking someone from the phone's contacts (the browser's Contact Picker).
 * The phone shows its own list and asks the person; Finken only ever sees the
 * one contact chosen, and never the whole address book. Available in Chrome
 * on Android; elsewhere the button does not show, and names are typed.
 *
 * WhatsApp's own list is not open to websites or web apps, so people saved
 * only in WhatsApp cannot be picked; anyone in the phone's contacts can.
 */
export interface PickedContact {
  name: string;
  phone: string;
  email: string;
}

interface ContactsManager {
  select(properties: string[], options?: { multiple?: boolean }): Promise<{ name?: string[]; tel?: string[]; email?: string[] }[]>;
}

const manager = (): ContactsManager | null => {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return null;
  const contacts = (navigator as Navigator & { contacts?: ContactsManager }).contacts;
  return contacts && 'ContactsManager' in window ? contacts : null;
};

/** True where this device lets Finken open its contact list. */
export const canPickContacts = () => manager() !== null;

/** Opens the phone's contact list; resolves with the one chosen, or null if none was. */
export async function pickContact(): Promise<PickedContact | null> {
  const contacts = manager();
  if (!contacts) return null;
  try {
    const [picked] = await contacts.select(['name', 'tel', 'email'], { multiple: false });
    if (!picked) return null;
    return {
      name: (picked.name?.[0] ?? '').trim().slice(0, 40),
      phone: (picked.tel?.[0] ?? '')
        .replace(/[^\d+\s-]/g, '')
        .trim()
        .slice(0, 24),
      email: (picked.email?.[0] ?? '').trim().slice(0, 80),
    };
  } catch {
    // Closed without choosing, or the phone said no.
    return null;
  }
}
