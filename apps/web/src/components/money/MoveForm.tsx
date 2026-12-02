import { today } from '@finken/domain/dates';
import { formatMoney, moneyToInput, parseMoney } from '@finken/domain/format';
import type { ID, Transaction } from '@finken/domain/types';
import { type FormEvent, useState } from 'react';
import { useAppState } from '../../data/hooks';
import { store } from '../../data/store';
import { Field, Input, Select } from '../ui/Field';
import { useToast } from '../ui/Toast';
import { useRequestId } from '../ui/useRequestId';
import { AmountInput, FormShell } from './OwedForms';

/**
 * Move between Spaces (brief §5, Money Movement): money from an account in
 * one Space to an account in another, such as paying yourself from Business
 * into Personal. Each Space records its half; neither is spending or income.
 */
export function MoveForm({ onClose, edit }: { onClose: () => void /** Either half of a move to change. */; edit?: Transaction }) {
  const state = useAppState();
  const toast = useToast();
  const [requestId, nextRequest] = useRequestId();
  const pair = edit ? store.movePair(edit.id) : null;

  const editable = state.spaces.filter((s) => s.status === 'active' && store.canEdit(s.id));
  const [fromSpaceId, setFromSpaceId] = useState<ID>(pair?.out.spaceId ?? state.activeSpaceId ?? editable[0]?.id ?? '');
  const targets = store.moveTargets(fromSpaceId);
  const [toSpaceChoice, setToSpaceId] = useState<ID>(pair?.in.spaceId ?? '');
  const toSpaceId = targets.some((s) => s.id === toSpaceChoice) ? toSpaceChoice : (targets.find((s) => s.type === 'personal')?.id ?? targets[0]?.id ?? '');

  const accountsIn = (spaceId: ID) => state.accounts.filter((a) => a.spaceId === spaceId && !a.archived);
  const fromAccounts = accountsIn(fromSpaceId);
  const toAccounts = accountsIn(toSpaceId);
  const [fromChoice, setFromAccountId] = useState<ID>(pair?.out.accountId ?? '');
  const [toChoice, setToAccountId] = useState<ID>(pair?.in.accountId ?? '');
  const fromAccount = fromAccounts.find((a) => a.id === fromChoice) ?? fromAccounts[0];
  const toAccount = toAccounts.find((a) => a.id === toChoice) ?? toAccounts[0];

  const [amount, setAmount] = useState(pair ? moneyToInput(pair.out.amount) : '');
  const [date, setDate] = useState(pair?.out.date ?? today());
  const [description, setDescription] = useState(pair?.out.description ?? '');
  const [error, setError] = useState<string | null>(null);

  const from = state.spaces.find((s) => s.id === fromSpaceId);
  const to = state.spaces.find((s) => s.id === toSpaceId);
  const currency = from?.currency ?? 'PKR';

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseMoney(amount);
    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (!to) return setError('Choose which Space the money goes to.');
    if (!fromAccount || !toAccount) return setError('Choose an account on each side.');
    const input = { fromSpaceId, fromAccountId: fromAccount.id, toSpaceId, toAccountId: toAccount.id, amount: value, date, description };
    const result = pair ? store.updateMove(pair.out.id, input) : store.moveBetweenSpaces(input, requestId);
    if (!result.ok) return setError(result.error);
    nextRequest();
    toast(pair ? 'Move updated' : `${formatMoney(value, currency)} moved to ${to.name}`);
    onClose();
  }

  if (edit && !pair) {
    // The other half is in a Space this person cannot see, or that was deleted.
    return (
      <FormShell
        title="Move between Spaces"
        formId="move-form"
        submitLabel="Close"
        error={null}
        onClose={onClose}
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        <p className="text-sm leading-relaxed text-ink-2">
          The other side of this move is in a Space you cannot open, or one that was deleted, so it can only be changed by someone who can open both Spaces.
        </p>
      </FormShell>
    );
  }

  return (
    <FormShell
      title={pair ? 'Change this move' : 'Move between Spaces'}
      formId="move-form"
      submitLabel={pair ? 'Save changes' : 'Move money'}
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <AmountInput
        value={amount}
        currency={currency}
        onChange={(v) => {
          setAmount(v);
          setError(null);
        }}
      />
      {targets.length === 0 ? (
        <p role="status" className="rounded-control bg-canvas px-3.5 py-3 text-sm leading-relaxed text-ink-2">
          To move money out of {from?.name ?? 'this Space'}, you need another active Space in {currency} that you can change. Create one from Spaces.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="From Space">
          {(id) => (
            <Select
              id={id}
              value={fromSpaceId}
              onChange={(e) => {
                setFromSpaceId(e.target.value);
                setFromAccountId('');
                setError(null);
              }}
            >
              {editable.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="From account">
          {(id) => (
            <Select id={id} value={fromAccount?.id ?? ''} onChange={(e) => setFromAccountId(e.target.value)}>
              {fromAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="To Space">
          {(id) => (
            <Select
              id={id}
              value={toSpaceId}
              disabled={targets.length === 0}
              onChange={(e) => {
                setToSpaceId(e.target.value);
                setToAccountId('');
                setError(null);
              }}
            >
              {targets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="To account">
          {(id) => (
            <Select id={id} value={toAccount?.id ?? ''} disabled={targets.length === 0} onChange={(e) => setToAccountId(e.target.value)}>
              {toAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Date">{(id) => <Input id={id} type="date" value={date} max="9999-12-31" onChange={(e) => setDate(e.target.value)} />}</Field>
      <Field label="Description">
        {(id) => <Input id={id} value={description} maxLength={80} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Paying myself" />}
      </Field>
      {from && to && (
        <p className="rounded-control bg-canvas px-3.5 py-3 text-sm leading-relaxed text-ink-2">
          {from.name} and {to.name} each record their side. This is not counted as spending in {from.name} or as income in {to.name}.
        </p>
      )}
    </FormShell>
  );
}
