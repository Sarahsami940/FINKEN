import { Download, Share, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { installApp, usePwa } from '../data/pwa';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/**
 * On a phone, the first time Finken is opened in the browser: an offer to
 * install it, so it opens from the home screen like any other app. Asked
 * once per device; Settings > This device has it afterwards.
 */
const KEY = 'finken:install-asked';

const onPhone = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches) && Boolean(window.matchMedia?.('(max-width: 900px)').matches);
const ios = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

function askedBefore(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

function remember() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Without storage it may be offered again next time; no harm.
  }
}

export function InstallPrompt() {
  const pwa = usePwa();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pwa.installed || !onPhone() || askedBefore()) return;
    // A moment's pause: the page settles first, and Android has time to say it can install.
    const timer = window.setTimeout(() => setOpen(true), 1500);
    return () => window.clearTimeout(timer);
  }, [pwa.installed]);

  function close() {
    remember();
    setOpen(false);
  }

  async function install() {
    remember();
    await installApp();
    setOpen(false);
  }

  const apple = ios();
  return (
    <Modal
      open={open && !pwa.installed}
      onClose={close}
      title="Get the Finken app"
      description="Open Finken from your home screen, full screen and faster, like any other app. It keeps working without a connection."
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
      <div className="flex items-start gap-3.5 rounded-control bg-accent-soft p-4 text-sm text-ink">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-fill">
          <Smartphone className="size-5" />
        </span>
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
