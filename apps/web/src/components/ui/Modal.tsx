import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton } from './Button';
import { cn } from './cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md';
}

/** Open dialogs, newest last. Only the top one answers Escape and keeps Tab inside it. */
const openDialogs: HTMLElement[] = [];

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Dialog that is a centred panel on desktop and a bottom sheet on mobile. */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Closing plays a short exit (140ms) before the dialog leaves the page.
  const [shown, setShown] = useState(open);
  const [leaving, setLeaving] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reacts to open changing only
  useEffect(() => {
    if (open) {
      setShown(true);
      setLeaving(false);
      return;
    }
    if (!shown) return;
    // Without motion, leave at once.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(false);
      return;
    }
    setLeaving(true);
    const done = window.setTimeout(() => {
      setShown(false);
      setLeaving(false);
    }, 140);
    return () => window.clearTimeout(done);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Focus the first field so the user can start typing immediately.
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current;
    first?.focus();

    const self = panel.current;
    if (self) openDialogs.push(self);
    const onKey = (e: KeyboardEvent) => {
      // A dialog opened on top of this one (such as New category over Add) handles the keys instead.
      if (openDialogs[openDialogs.length - 1] !== self) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      const at = self ? openDialogs.lastIndexOf(self) : -1;
      if (at >= 0) openDialogs.splice(at, 1);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open && !shown) return null;

  return createPortal(
    // While it fades out, a closing dialog can no longer be reached, read or clicked.
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" inert={leaving} aria-hidden={leaving || undefined}>
      <div
        className={cn('absolute inset-0 bg-black/40 backdrop-blur-[2px]', leaving ? 'opacity-0 transition-opacity duration-150' : 'animate-fade-in')}
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92dvh] w-full flex-col rounded-t-sheet border border-line bg-popover shadow-overlay outline-none sm:rounded-card',
          leaving ? 'animate-dialog-out' : 'animate-sheet-in sm:animate-dialog-in',
          size === 'sm' ? 'sm:max-w-sm' : 'sm:max-w-lg',
        )}
      >
        <header className="flex items-start justify-between gap-4 px-5 pb-1 pt-5 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-ink">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-ink-3">{description}</p>}
          </div>
          <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1">
            <X className="size-5" />
          </IconButton>
        </header>
        <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 pt-4 sm:px-6', footer ? 'pb-4' : 'pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5')}>{children}</div>
        {footer && <footer className="border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, destructive, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button block onClick={onCancel}>
            Cancel
          </Button>
          <Button block variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-[15px] leading-relaxed text-ink-2">{message}</p>
    </Modal>
  );
}
