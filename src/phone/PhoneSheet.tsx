import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ui } from '../i18n/ui';

interface PhoneSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Accessible name for ✕; English by default */
  closeLabel?: string;
  children: ReactNode;
  /** Keep the contents mounted while closed (room controls and timers live inside) */
  keepMounted?: boolean;
}

/** The one settings sheet on a phone: slides up from the bottom, closes on the backdrop or ✕. */
export function PhoneSheet({
  open,
  onClose,
  title,
  closeLabel = ui('phoneSheet.closeTitle', { title: title.toLowerCase() }),
  children,
  keepMounted = false,
}: PhoneSheetProps) {
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const opener = document.activeElement;
    closeButtonRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.key !== 'Escape' && event.key !== 'Tab')) return;
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs[dialogs.length - 1] !== panel) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      const controls = Array.from(
        panel.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex]')
      ).filter((element) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
      const active = document.activeElement;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!panel.contains(active) || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const active = document.activeElement;
      if (opener instanceof HTMLElement && opener.isConnected && (panel.contains(active) || active === document.body)) {
        opener.focus();
      }
    };
  }, [open]);
  if (!open && !keepMounted) return null;
  return (
    <div className={`oh-phone-sheet-layer${open ? ' is-open' : ''}`} hidden={!open}>
      <div className="oh-phone-sheet-backdrop" aria-hidden="true" onClick={onClose} />
      <section ref={panelRef} className="oh-phone-sheet" role="dialog" aria-modal={open} aria-label={title}>
        <header className="oh-phone-sheet-head">
          <span className="oh-phone-sheet-grip" aria-hidden="true" />
          <h2>{title}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="oh-phone-icon-btn"
            aria-label={closeLabel}
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="oh-phone-sheet-body">{children}</div>
      </section>
    </div>
  );
}

/** A labeled group inside the sheet */
export function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="oh-phone-sheet-section" role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className="oh-phone-sheet-row">{children}</div>
    </div>
  );
}
