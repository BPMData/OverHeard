import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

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
  closeLabel = `Close ${title.toLowerCase()}`,
  children,
  keepMounted = false,
}: PhoneSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open && !keepMounted) return null;
  return (
    <div className={`oh-phone-sheet-layer${open ? ' is-open' : ''}`} hidden={!open}>
      <div className="oh-phone-sheet-backdrop" aria-hidden="true" onClick={onClose} />
      <section className="oh-phone-sheet" role="dialog" aria-modal={open} aria-label={title}>
        <header className="oh-phone-sheet-head">
          <span className="oh-phone-sheet-grip" aria-hidden="true" />
          <h2>{title}</h2>
          <button type="button" className="oh-phone-icon-btn" aria-label={closeLabel} onClick={onClose}>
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
