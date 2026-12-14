import { SPACE_TYPE_META } from '@finken/domain/defaults';
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney } from '@finken/domain/format';
import type { SpaceType } from '@finken/domain/types';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Mascot } from '../components/tour/Mascot';
import { Coach, type TourStep } from '../components/tour/Tour';
import { Button } from '../components/ui/Button';
import { cn } from '../components/ui/cn';
import { Field, Input, Select } from '../components/ui/Field';
import { iconFor } from '../components/ui/icons';
import { type Account, account, startTrying, stopTrying, takeStartStep, tryingFinken } from '../data/account';
import { useAppState } from '../data/hooks';
import { leaveFinken } from '../data/session';
import { store } from '../data/store';
import { AccountLoginForm, AccountRegisterForm, ForgotPasswordForm, ResetPasswordForm, useEmailConfirmation } from './AccountForms';
import { LoginForm, PrototypeNotice, RegisterForm } from './AuthForms';
import { forgetInvite, savedInvite } from './inviteLink';
import { MoveData } from './MoveData';
import { type AuthStep, showStepAddress, stepFromPath } from './paths';

function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-wordmark text-[24px] font-semibold tracking-tight text-ink', className)}>
      finken<span className="text-accent">.</span>
    </span>
  );
}

/** Fink's tip on a sign-in screen: shown the first time the screen opens on this device. */
type CoachTip = Pick<TourStep, 'id' | 'title' | 'body' | 'pose'>;

const WELCOME_TOUR: TourStep[] = [
  {
    id: 'hello',
    pose: 'wave',
    title: "Hi, I'm Fink!",
    body: "I'm Finken's little finch, and I'll be your guide. Finken keeps your income, spending and bills in one calm place. Let me show you how to get in.",
  },
  { id: 'start', target: 'start', title: 'New here?', body: 'Tap Get Started to create your free account. It takes under a minute.' },
  { id: 'login', target: 'login', title: 'Already have an account?', body: 'Log in, and everything you recorded on your other devices is here too.' },
  { id: 'try', target: 'try', optional: true, title: 'Just looking?', body: 'Try Finken with sample data. No account needed.' },
];

const TIPS = {
  register: {
    id: 'register',
    title: 'Create your account',
    body: 'Your name, your email and a password. A few unrelated words make a strong password that is easy to remember.',
  },
  login: {
    id: 'login',
    title: 'Welcome back!',
    body: 'Log in with your email and password. If you have forgotten it, tap “Forgot your password?” and we will email you a link.',
  },
  firstSpace: {
    id: 'first-space',
    pose: 'cheer',
    title: 'Your first Space',
    body: 'A Space keeps one part of your money together: just you, your family, or a business. Pick one and its currency; you can add more later.',
  },
} satisfies Record<string, CoachTip>;

/** The five questions Finken exists to answer (from the product vision). */
const QUESTIONS = ['Where is my money?', 'Where is it going?', "What's coming up?", 'What can I afford?', 'What should I do next?'];

/** A glimpse of Home on the welcome screen: what Finken shows you, with made-up figures. */
function WelcomePreview() {
  const parts = [
    { label: 'Needs', share: 52, color: 'bg-brand-400' },
    { label: 'Wants', share: 28, color: 'bg-amber-300' },
    { label: 'Saving', share: 20, color: 'bg-emerald-300' },
  ];
  return (
    <div aria-hidden className="float-soft mx-auto mt-5 w-full max-w-[300px] rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 [@media(max-height:640px)]:hidden">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold text-white/60">Safe to spend</span>
        <span className="text-xs font-semibold text-white/60">This month</span>
      </div>
      <p className="money mt-0.5 text-2xl font-extrabold tracking-tight">{formatMoney(2_450_000)}</p>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/10">
        {parts.map((p) => (
          <span key={p.label} className={p.color} style={{ width: `${p.share}%` }} />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] font-semibold text-white/60">
        {parts.map((p) => (
          <span key={p.label}>
            {p.label} {p.share}%
          </span>
        ))}
      </div>
    </div>
  );
}

/** Finken's five questions, one at a time. With reduced motion they stay still, all in a row of dots. */
function QuestionTicker() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setI((n) => (n + 1) % QUESTIONS.length), 2600);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-ink-3">Finken helps you answer</p>
      <p key={i} className="question-in mt-1.5 text-[22px] font-extrabold leading-tight tracking-tight text-ink" aria-live="polite">
        {QUESTIONS[i]}
      </p>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {QUESTIONS.map((q, n) => (
          <span key={q} className={cn('h-1.5 rounded-full transition-all duration-300', n === i ? 'w-5 bg-accent' : 'w-1.5 bg-line-strong')} />
        ))}
      </div>
    </div>
  );
}

function Welcome({ onStart, onTry, onLogin }: { onStart: () => void; onTry?: () => void; onLogin: () => void }) {
  const questions = (big: boolean) => (
    <ul className={big ? 'mt-6 space-y-5' : 'mt-4 space-y-2.5'}>
      {QUESTIONS.map((question, i) => (
        <li key={question} className={cn('flex items-baseline', big ? 'gap-5' : 'gap-3.5')}>
          <span className="money w-4 shrink-0 text-sm font-semibold text-white/40">{i + 1}</span>
          <span className={cn('font-bold leading-tight tracking-tight', big ? 'text-[28px]' : 'text-[19px]')}>{question}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <Coach id="welcome" steps={WELCOME_TOUR} />
      {/*
        Phones: one screen, nothing to scroll. The purple top, with Fink and a glimpse of Home;
        a sheet below it asks Finken's questions one after another, above the three ways in.
      */}
      <div className="flex h-dvh flex-col overflow-hidden bg-canvas lg:hidden">
        <div className="card-hero flex min-h-0 flex-1 flex-col px-6 pb-12 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <span className="font-wordmark text-[24px] font-semibold tracking-tight text-white">
            finken<span className="text-brand-400">.</span>
          </span>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
            <div className="relative">
              <Mascot pose="wave" size={116} className="[@media(max-height:680px)]:size-20" />
              <span className="absolute -right-16 top-1 rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-[13px] font-bold text-brand-800 shadow-lg">Hi, I'm Fink!</span>
            </div>
            <h1 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-tight">Your money, made simple.</h1>
            <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-white/65">Income, spending and bills, in one calm place.</p>
          </div>
          <WelcomePreview />
        </div>
        <div className="relative -mt-7 rounded-t-[2rem] bg-popover px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 shadow-[0_-12px_30px_-18px_rgb(20_14_50/0.35)]">
          <QuestionTicker />
          <div className="mt-5 grid gap-2.5">
            <Button data-tour="start" variant="primary" size="lg" block onClick={onStart}>
              Get Started
            </Button>
            <div className={cn('grid gap-2.5', onTry && 'grid-cols-2')}>
              <Button data-tour="login" size="lg" block onClick={onLogin}>
                Log in
              </Button>
              {onTry && (
                <Button data-tour="try" size="lg" block onClick={onTry}>
                  Try Finken
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Wider screens: the welcome beside the card. */}
      <div className="hidden min-h-dvh grid-cols-2 lg:grid">
        <div className="flex flex-col px-16 py-10">
          <Wordmark />
          <div className="flex flex-1 flex-col justify-center py-12">
            <h1 className="max-w-md text-[56px] font-extrabold leading-[1.05] tracking-tight text-ink">Your Money, Made Simple.</h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-2">
              Finken keeps your income, spending and upcoming payments in one calm place — for yourself, your family or your business — and helps you see what to do next.
            </p>
            <div className="mt-8 grid max-w-md gap-3">
              <Button data-tour="start" variant="primary" size="lg" block onClick={onStart}>
                Get Started
              </Button>
              <div className={cn('grid gap-3', onTry && 'grid-cols-2')}>
                <Button data-tour="login" size="lg" block onClick={onLogin}>
                  Log in
                </Button>
                {onTry && (
                  <Button data-tour="try" size="lg" block onClick={onTry}>
                    Try Finken
                  </Button>
                )}
              </div>
            </div>
            {onTry && <p className="mt-4 max-w-md text-sm text-ink-3">Try Finken opens a demo with sample data. No account needed — everything stays in this browser.</p>}
          </div>
        </div>
        <div className="p-4">
          <div className="card-hero flex h-full flex-col justify-center rounded-[2rem] px-14">
            <p className="text-sm font-semibold text-white/60">Finken helps you answer</p>
            {questions(true)}
            <p className="mt-10 max-w-sm text-[15px] leading-relaxed text-white/60">Simple on the surface. Intelligent underneath.</p>
          </div>
        </div>
      </div>
    </>
  );
}

/** Centred single-column frame shared by the sign-up, login and Space steps. */
function Frame({ onBack, backLabel = 'Back', coach, children }: { onBack?: () => void; backLabel?: string; coach?: CoachTip; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      {coach && <Coach id={coach.id} steps={[{ target: 'heading', ...coach }]} />}
      <div className="flex h-10 items-center justify-between">
        <Wordmark />
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-3 hover:text-ink">
            {backLabel === 'Back' && <ArrowLeft aria-hidden className="size-4" />}
            {backLabel}
          </button>
        )}
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
    </div>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header data-tour="heading" className="mb-7">
      <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{subtitle}</p>
    </header>
  );
}

const SwitchLink = ({ prompt, label, onClick }: { prompt: string; label: string; onClick: () => void }) => (
  <p className="mt-5 text-center text-sm text-ink-2">
    {prompt}{' '}
    <button type="button" onClick={onClick} className="font-bold text-accent hover:text-accent-strong">
      {label}
    </button>
  </p>
);

const CHOICES: SpaceType[] = ['personal', 'business', 'family'];

function SpaceChoice({ value, onChange }: { value: SpaceType; onChange: (type: SpaceType) => void }) {
  return (
    <div role="radiogroup" aria-label="What would you like to manage?" className="space-y-2.5">
      {CHOICES.map((type) => {
        const meta = SPACE_TYPE_META[type];
        const Icon = iconFor(meta.icon);
        const active = type === value;
        return (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(type)}
            className={cn(
              'flex w-full items-center gap-4 rounded-card border bg-surface p-4 text-left transition-colors',
              active ? 'border-accent ring-3 ring-accent/12' : 'border-line hover:border-line-strong',
            )}
          >
            <span aria-hidden className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', active ? 'bg-accent text-on-fill' : 'bg-sunken text-ink-2')}>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-ink">{meta.label}</span>
              <span className="block text-[13px] text-ink-3">{meta.description}</span>
            </span>
            <span
              aria-hidden
              className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border', active ? 'border-accent bg-accent text-on-fill' : 'border-line-strong')}
            >
              {active && <Check className="size-3.5" strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Guest path: pick which demo Space to open first. */
function GuestSpaceStep({ onBack }: { onBack: () => void }) {
  const [type, setType] = useState<SpaceType>('personal');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enter() {
    setBusy(true);
    const result = await store.enterGuest(type);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
    }
  }

  return (
    <Frame onBack={onBack}>
      <Heading title="What would you like to manage?" subtitle="Pick where to start. The demo includes all three, and you can switch any time." />
      <SpaceChoice value={type} onChange={setType} />
      {error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-negative">
          {error}
        </p>
      )}
      <Button variant="primary" size="lg" block disabled={busy} onClick={enter} className="mt-6">
        {busy ? 'Opening…' : 'Open the demo'}
        {!busy && <ArrowRight aria-hidden className="size-4" />}
      </Button>
      <p className="mt-4 text-center text-[13px] leading-relaxed text-ink-3">You will be using Finken as a guest. Anything you add is saved only in this browser.</p>
    </Frame>
  );
}

/** Account path: a signed-in user with no Spaces yet creates their first one. */
export function FirstSpaceStep() {
  const { user } = useAppState();
  const [type, setType] = useState<SpaceType>('personal');
  const [name, setName] = useState<string | null>(null);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [error, setError] = useState<string | null>(null);
  const meta = SPACE_TYPE_META[type];
  // The name follows the chosen type until the user types their own.
  const shownName = name ?? meta.label;

  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = shownName.trim();
    if (!trimmed) return setError('Give this Space a name.');
    const space = store.createSpace({ name: trimmed, type, icon: meta.icon, description: '', currency });
    if (space) store.setActiveSpace(space.id);
    else setError('Your session has ended. Please log in again.');
  }

  return (
    <Frame onBack={() => void leaveFinken()} backLabel="Log out" coach={TIPS.firstSpace}>
      <Heading
        title={user?.name ? `Welcome, ${user.name.split(' ')[0]}` : 'Welcome'}
        subtitle="What would you like to manage first? This becomes your first Space — you can add more later."
      />
      <form onSubmit={submit} noValidate>
        <SpaceChoice value={type} onChange={setType} />
        <div className="mt-5 grid grid-cols-5 gap-3">
          <Field label="Space name" error={error} className="col-span-3">
            {(id) => (
              <Input
                id={id}
                value={shownName}
                maxLength={32}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
              />
            )}
          </Field>
          <Field label="Currency" className="col-span-2">
            {(id) => (
              <Select id={id} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {Object.entries(CURRENCIES).map(([code, meta]) => (
                  <option key={code} value={code}>
                    {code} — {meta.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Button type="submit" variant="primary" size="lg" block className="mt-6">
          Start using Finken
        </Button>
      </form>
    </Frame>
  );
}

type Step = AuthStep;

/** With a sign-in provider: Finken's own page only explains, and the provider's page does the rest. */
function ProviderSignIn({ account, signUp, onBack }: { account: Account; signUp: boolean; onBack: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    setError(null);
    const failed = await account.startSignIn({ signUp });
    // On success the browser is already on its way to the provider.
    if (failed) {
      setError(failed.error);
      setBusy(false);
    }
  }

  return (
    <Frame onBack={onBack}>
      <Heading
        title={signUp ? 'Create your Finken account' : 'Sign in to Finken'}
        subtitle="You sign in on our secure sign-in page, then come straight back. Your records are kept in your account, so they are on every device you use, and still work offline."
      />
      {error && (
        <p role="alert" className="mb-4 rounded-control bg-negative-soft px-3.5 py-2.5 text-sm font-semibold text-negative">
          {error}
        </p>
      )}
      <Button variant="primary" size="lg" block disabled={busy} onClick={() => void go()}>
        {busy ? 'Opening the sign-in page…' : signUp ? 'Continue to create your account' : 'Continue to sign in'}
      </Button>
      <p className="mt-5 text-center text-sm text-ink-3">Finken never sees your password.</p>
    </Frame>
  );
}

/** Back from the provider's page at /auth/callback: finishes signing in, then opens Finken. */
export function SignInCallback({ account, onSignedIn }: { account: Account; onSignedIn: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Once only: the code in the address works a single time.
    if (started.current) return;
    started.current = true;
    void (async () => {
      const done = await account.finishSignIn(window.location.href);
      window.history.replaceState(null, '', '/');
      const result = done.ok ? await store.signInWithProvider() : done;
      if (!result.ok) return setError(result.error);
      account.start();
      onSignedIn();
    })();
  }, [account, onSignedIn]);

  return (
    <Frame>
      {error ? (
        <>
          <Heading title="Signing in did not finish" subtitle={error} />
          <Button variant="primary" size="lg" block onClick={() => void account.startSignIn()}>
            Try again
          </Button>
        </>
      ) : (
        <p role="status" className="text-center text-[15px] font-semibold text-ink-2">
          Signing you in…
        </p>
      )}
    </Frame>
  );
}

/** Opened from the "set a new password" email. */
export function ResetPasswordStep({ account }: { account: Account }) {
  return (
    <Frame onBack={() => window.location.assign('/')} backLabel="Cancel">
      <Heading title="Choose a new password" subtitle="Setting it signs you out of every other device, in case someone else had your old one." />
      {/* Signed in now: open Finken fresh, as this account. */}
      <ResetPasswordForm account={account} onDone={() => window.location.replace('/')} />
    </Frame>
  );
}

/** Opened from the "confirm your email" link. */
export function ConfirmEmailStep({ account }: { account: Account }) {
  const { done, error } = useEmailConfirmation(account);
  return (
    <Frame>
      <Heading
        title={!done ? 'Confirming your email…' : error ? 'That link did not work' : 'Your email is confirmed'}
        subtitle={!done ? 'One moment.' : (error ?? 'Thank you. You can carry on using Finken.')}
      />
      {done && (
        <Button variant="primary" size="lg" block onClick={() => window.location.assign('/')}>
          Open Finken
        </Button>
      )}
    </Frame>
  );
}

/** Signed in while the beta is invite-only: the invite code comes first. */
export function InviteStep({ account }: { account: Account }) {
  const { user } = useAppState();
  // Filled in when the person came from the link in their invitation email.
  const [code, setCode] = useState(savedInvite);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  async function emailMeACode() {
    setSending(true);
    setError(null);
    const result = await account.emailInviteCode();
    setSending(false);
    if (result.ok) setSent(result.sentTo);
    else setError(result.error);
  }

  // Accounts made before codes were emailed on sign-up: send theirs now, once, without a click.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void account.emailInviteCode(true).then((result) => {
      if (result.ok && result.sent) setSent(result.sentTo);
    });
  }, [account]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const joined = await account.joinBeta(code);
    setBusy(false);
    if (joined.ok) forgetInvite();
    else setError(joined.error);
  }

  return (
    <Frame onBack={() => void leaveFinken()} backLabel="Sign out">
      <Heading
        title="Enter your invite code"
        subtitle={`Finken is in a closed beta. We emailed your invite code${user?.email ? ` to ${user.email}` : ''}. Enter it here, or open the link in that email.`}
      />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Invite code" hint="It looks like FNK-7KQM-2XHD. Capitals and dashes do not matter.">
          {(id) => (
            <Input
              id={id}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
            />
          )}
        </Field>
        {error && (
          <p role="alert" className="rounded-control bg-negative-soft px-3.5 py-2.5 text-sm font-semibold text-negative">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" block disabled={busy || !code.trim()}>
          {busy ? 'Checking…' : 'Join the beta'}
        </Button>
      </form>
      <div className="mt-4 text-center">
        {sent ? (
          <p role="status" className="text-sm font-semibold text-positive">
            Sent. Look for “Your invitation to Finken” at {sent}, and check spam too.
          </p>
        ) : (
          <Button variant="ghost" onClick={() => void emailMeACode()} disabled={sending}>
            {sending ? 'Sending…' : 'No email? Email me a code'}
          </Button>
        )}
      </div>
      <p className="mt-6 rounded-control bg-sunken px-3.5 py-3 text-[13px] leading-relaxed text-ink-2">
        Signed in{user?.email ? ` as ${user.email}` : ''}. Not you?{' '}
        <button type="button" onClick={() => void leaveFinken()} className="font-semibold text-accent-strong underline underline-offset-2">
          Sign out
        </button>
        . Your account is kept, and you can download or delete it at any time.
      </p>
    </Frame>
  );
}

/** Straight after signing in: offer to bring in what this browser saved before accounts. */
export function MoveDataStep({ account, onDone }: { account: Account; onDone: (choice: 'moved' | 'later') => void }) {
  const { user } = useAppState();
  return (
    <Frame>
      <Heading
        title="Bring your data into your account"
        subtitle="Finken found Spaces saved in this browser before you signed in. Choose which to move into your account, so they are on all your devices."
      />
      <MoveData account={account} email={user?.email} onDone={onDone} />
    </Frame>
  );
}

/** Everything a visitor sees before they are inside Finken. */
/** Where onboarding opens after moving between the demo and the account; read once per page load. */
const START_STEP = takeStartStep();

export function Onboarding() {
  const [step, setStepOnly] = useState<Step>(() => START_STEP ?? stepFromPath() ?? 'welcome');
  // Each screen has its own address (/signup, /login, /forgot-password): refreshing stays, Back goes back.
  const setStep = useCallback((next: Step) => {
    showStepAddress(next);
    setStepOnly(next);
  }, []);
  useEffect(() => {
    const onBack = () => setStepOnly(stepFromPath() ?? 'welcome');
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  const [busy, setBusy] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  if (account) {
    if (step === 'welcome') return <Welcome onStart={() => setStep('register')} onTry={startTrying} onLogin={() => setStep('login')} />;
    if (account.provider) return <ProviderSignIn account={account} signUp={step === 'register'} onBack={() => setStep('welcome')} />;
    // Finken's own sign-in.
    if (step === 'register') {
      return (
        <Frame onBack={() => setStep('welcome')} coach={TIPS.register}>
          <Heading title="Create your Finken account" subtitle="Your records are kept in your account, so they are on every device you sign in on, and still work offline." />
          <AccountRegisterForm account={account} onLogin={() => setStep('login')} />
        </Frame>
      );
    }
    if (step === 'forgot') {
      return (
        <Frame onBack={() => setStep('login')}>
          <Heading title="Set a new password" subtitle="Enter your account’s email, and we will send you a link to choose a new password." />
          <ForgotPasswordForm account={account} initialEmail={forgotEmail} onBack={() => setStep('login')} />
        </Frame>
      );
    }
    return (
      <Frame onBack={() => setStep('welcome')} coach={TIPS.login}>
        <Heading title="Welcome back" subtitle="Log in to your Finken account." />
        <AccountLoginForm
          account={account}
          onRegister={() => setStep('register')}
          onForgot={(email) => {
            setForgotEmail(email);
            setStep('forgot');
          }}
        />
      </Frame>
    );
  }

  // Trying the demo of Finken with accounts: signing up and logging in are the real account's.
  if (tryingFinken && step !== 'guest') {
    return <Welcome onStart={() => stopTrying('register')} onTry={() => setStep('guest')} onLogin={() => stopTrying('login')} />;
  }
  if (step === 'welcome') {
    return <Welcome onStart={() => setStep('register')} onTry={() => setStep('guest')} onLogin={() => setStep('login')} />;
  }
  if (step === 'guest') return <GuestSpaceStep onBack={() => setStep('welcome')} />;

  if (step === 'register') {
    return (
      <Frame onBack={() => setStep('welcome')} coach={TIPS.register}>
        <Heading title="Create your account" subtitle="An account keeps your Spaces separate from the demo and from anyone else using this browser." />
        <RegisterForm formId="register-form" onSubmit={(input) => store.register(input)} onBusyChange={setBusy} />
        <Button type="submit" form="register-form" variant="primary" size="lg" block disabled={busy} className="mt-6">
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
        <SwitchLink prompt="Already have an account?" label="Log in" onClick={() => setStep('login')} />
        <div className="mt-6">
          <PrototypeNotice />
        </div>
      </Frame>
    );
  }

  return (
    <Frame onBack={() => setStep('welcome')} coach={TIPS.login}>
      <Heading title="Welcome back" subtitle="Log in to the account you created in this browser." />
      <LoginForm formId="login-form" onSubmit={(email, password) => store.login(email, password)} onBusyChange={setBusy} />
      <Button type="submit" form="login-form" variant="primary" size="lg" block disabled={busy} className="mt-6">
        {busy ? 'Logging in…' : 'Log in'}
      </Button>
      <SwitchLink prompt="New to Finken?" label="Create an account" onClick={() => setStep('register')} />
      <div className="mt-6">
        <PrototypeNotice />
      </div>
    </Frame>
  );
}
