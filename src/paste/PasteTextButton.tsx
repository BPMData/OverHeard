// The gold Paste text button that opens the Paste text page. It sits just before the gold Pop out
// button on the teacher and student pages, so both "take this somewhere else" tools look alike.
import { ClipboardPaste } from 'lucide-react';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import './paste.css';

const OPEN_EVENT = 'overheard:open-paste-page';

/** Opens the teacher's Paste text page from anywhere (App listens; see usePastePageRequests). */
export function openPastePage() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onPastePageRequest(open: () => void): () => void {
  window.addEventListener(OPEN_EVENT, open);
  return () => window.removeEventListener(OPEN_EVENT, open);
}

interface PasteTextButtonProps {
  onClick: () => void;
  page?: PageText;
  className?: string;
  /** Classes on the label, e.g. to hide it where the toolbar is tight (the icon always shows) */
  labelClassName?: string;
  iconSize?: number;
  /** The guided tour finds the button by this */
  tourId?: string;
}

export function PasteTextButton({
  onClick,
  page = ENGLISH_PAGE,
  className = '',
  labelClassName,
  iconSize = 14,
  tourId = 'paste',
}: PasteTextButtonProps) {
  return (
    <button
      type="button"
      className={`oh-paste-btn ${className}`.trim()}
      onClick={onClick}
      data-tour={tourId}
      aria-label={page.t('pasteText')}
      title={page.t('pasteTextTip')}
    >
      <ClipboardPaste size={iconSize} aria-hidden="true" />
      {labelClassName !== 'hidden' && <span className={labelClassName}>{page.t('pasteText')}</span>}
    </button>
  );
}
