import { Download, Share } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../data/hooks';
import { installApp, setInstallAsking, usePwa } from '../data/pwa';
import { Mascot } from './tour/Mascot';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/**
 * Until Finken is installed, every time it is opened in the browser: an
 * offer to install it, so it opens from the home screen like any other app.
 * Asked on opening (before signing in, too) and again right after signing
 * in. Not now closes it for this time only. Settings > This device has it too.
 *
 * On a phone it is always offered; on a computer, when the browser says it
 * can install Finken.
 */
const onPhone = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches) && Boolean(window.matchMedia?.('(max-width: 900px)').matches);
const ios = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

export function InstallPrompt() {
  const pwa = usePwa();
  const { ready, user } = useAppState();
  const userId = user?.id ?? null;
  const [open, setOpen] = useState(false);
  // Each reason to ask is used once per opening: arriving, and signing in.
  const asked = useRef(new Set<string>());
  // Who was signed in when Finken opened (once it has loaded); anyone else is someone signing in now.
  const openedAs = useRef<string | null | undefined>(undefined);
  if (ready && openedAs.current === undefined) openedAs.current = userId;

  const offerable = !pwa.installed && (onPhone() || pwa.canInstall);

  useEffect(() => {
    if (!ready) return;
    // Signing in now is a reason to ask again.
    const signedInNow = userId !== null && userId !== openedAs.current;
    const reason = signedInNow ? `signed-in:${userId}` : 'opened';
    if (!offerable || asked.current.has(reason)) return;
    // The tour waits until this is answered.
    setInstallAsking(true);
    // A moment's pause: the page settles first, and Android has time to say it can install.
    let shown = false;
    const timer = window.setTimeout(
      () => {
        shown = true;
        asked.current.add(reason);
        setOpen(true);
      },
      signedInNow ? 700 : 1200,
    );
    return () => {
      window.clearTimeout(timer);
      if (!shown) setInstallAsking(false);
    };
  }, [offerable, ready, userId]);

  function close() {
    setOpen(false);
    setInstallAsking(false);
  }

  async function install() {
    await installApp();
    close();
  }

  const apple = ios();
  return (
    <Modal
      open={open && !pwa.installed}
      onClose={close}
      title="Get the Finken app"
      description="Open Finken from your home screen: full screen, faster, and it keeps working without a connection."
      footer={
        <>
          <Button onClick={close}>Not now</Button>
          {pwa.canInstall && (
            <Button variant="primary" icon={<Download className="size-4" />} onClick={() => void install()}>
              Install
            </Button>
          )}
        </>
      }
    >
      <div className="flex items-center gap-3.5 rounded-control bg-accent-soft p-4 text-sm text-ink">
        <Mascot pose="wave" size={64} />
        <p className="leading-relaxed">
          {pwa.canInstall ? (
            'Tap Install. Finken is added to your home screen in a few seconds, with nothing to download from an app store.'
          ) : apple ? (
            <>
              In Safari, tap <Share aria-label="Share" className="inline size-4 align-text-bottom" /> <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
            </>
          ) : (
            <>
              Open your browser’s menu (<strong>⋮</strong>), then tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </>
          )}
        </p>
      </div>
    </Modal>
  );
}
