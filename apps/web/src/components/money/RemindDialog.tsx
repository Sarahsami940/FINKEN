import { today } from '@finken/domain/dates';
import { formatMoney } from '@finken/domain/format';
import { obligationPosition } from '@finken/domain/money';
import { internationalNumber, owedByThem, reminderMessage, textMessageLink, whatsappLink } from '@finken/domain/owedReminder';
import type { Person } from '@finken/domain/types';
import { Copy, MessageCircle, MessageSquareText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppState } from '../../data/hooks';
import { store } from '../../data/store';
import { track } from '../../data/usage';
import { Button } from '../ui/Button';
import { Field, Input, Textarea } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

/**
 * Remind someone who owes you (brief §21). Finken writes the message from
 * the records; WhatsApp or the messages app opens with it ready, and the
 * person sends it themselves. Finken itself sends nothing.
 */
export function RemindDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const state = useAppState();
  const toast = useToast();
  const space = state.spaces.find((s) => s.id === person.spaceId);
  const currency = space?.currency ?? 'PKR';
  const business = space?.type === 'business';
  const positions = useMemo(
    () => state.obligations.filter((o) => o.spaceId === person.spaceId && o.personId === person.id).map((o) => obligationPosition(o, state.transactions)),
    [state.obligations, state.transactions, person],
  );
  const owed = owedByThem(person.id, positions);
  const total = owed.reduce((s, p) => s + p.outstanding, 0);
  const from = business ? space?.name : state.user?.isGuest ? undefined : state.user?.name;

  const [message, setMessage] = useState(() => reminderMessage(person, positions, { currency, today: today(), from, business }) ?? '');
  const [phone, setPhone] = useState(person.phone ?? '');
  const number = internationalNumber(phone);
  const phoneProblem = phone.trim() && !number ? 'That does not look like a phone number. Include the country code, or start with 0 for Pakistan.' : null;

  /** Keeps a new number on the person, so the next reminder has it. */
  function keepNumber() {
    if (!number || phone.trim() === (person.phone ?? '') || !store.canEdit(person.spaceId)) return;
    const { name, email, notes, role } = person;
    store.updatePerson(person.id, { name, phone: phone.trim(), email, notes, role });
  }

  function open(link: string, how: string) {
    keepNumber();
    track('remind:sent');
    if (link.startsWith('https:')) window.open(link, '_blank', 'noopener');
    else window.location.href = link;
    toast(`${how} opened with your message. Press send there.`);
    onClose();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      toast('Message copied');
    } catch {
      toast('Finken could not copy. Select the message and copy it yourself.', { tone: 'error' });
    }
  }

  return (
    <Modal open onClose={onClose} title={`Remind ${person.name}`} description={total > 0 ? `${person.name} owes you ${formatMoney(total, currency)}.` : undefined}>
      {owed.length === 0 ? (
        <p className="text-sm leading-relaxed text-ink-2">{person.name} does not owe you anything right now.</p>
      ) : (
        <div className="space-y-4">
          <Field label="Their phone number" hint={phoneProblem ?? 'For WhatsApp or a text. Leave it empty to choose them in WhatsApp.'}>
            {(id) => (
              <Input id={id} type="tel" inputMode="tel" autoComplete="off" value={phone} maxLength={20} placeholder="0300 1234567" onChange={(e) => setPhone(e.target.value)} />
            )}
          </Field>
          <Field label="Message">{(id) => <Textarea id={id} value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} className="min-h-40" />}</Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="primary"
              icon={<MessageCircle className="size-4" />}
              disabled={!message.trim() || Boolean(phoneProblem)}
              onClick={() => open(whatsappLink(message, phone), 'WhatsApp')}
            >
              Open WhatsApp
            </Button>
            <Button icon={<MessageSquareText className="size-4" />} disabled={!message.trim() || !number} onClick={() => open(textMessageLink(message, phone), 'Messages')}>
              Send a text
            </Button>
          </div>
          <Button block variant="ghost" icon={<Copy className="size-4" />} disabled={!message.trim()} onClick={copy}>
            Copy message
          </Button>
          <p className="text-xs leading-relaxed text-ink-3">
            Finken does not send anything. WhatsApp or your messages app opens with this message ready, and you press send. A text needs their number.
          </p>
        </div>
      )}
    </Modal>
  );
}
