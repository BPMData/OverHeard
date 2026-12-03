// Copies a whole box of text with one click and says "Copied" for a moment.
import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy } from 'lucide-react';
import type { PageText } from '../rooms/pageText';

/** Clipboard API first; the old select-and-copy for browsers or frames that block it */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the older way
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

interface CopyTextButtonProps {
  text: string;
  /** The language name, for the tooltip and screen readers */
  language: string;
  page: PageText;
  disabled?: boolean;
}

export function CopyTextButton({ text, language, page, disabled }: CopyTextButtonProps) {
  const { t } = page;
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const label = t('pasteCopyTip', { language });
  return (
    <>
      {state === 'failed' && (
        <span className="paste-copy-failed" role="alert">
          {t('pasteCopyFailed')}
        </span>
      )}
      <button
        type="button"
        className={`paste-copy${state === 'copied' ? ' is-copied' : ''}`}
        disabled={disabled || !text.trim()}
        aria-label={label}
        title={label}
        onClick={async () => {
          const ok = await copyText(text);
          setState(ok ? 'copied' : 'failed');
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setState('idle'), ok ? 1800 : 6000);
        }}
      >
        {state === 'copied' ? <Check size={15} aria-hidden="true" /> : <ClipboardCopy size={15} aria-hidden="true" />}
        <span aria-live="polite">{state === 'copied' ? t('pasteCopied') : t('pasteCopy')}</span>
      </button>
    </>
  );
}
