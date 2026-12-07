import { Sparkles } from 'lucide-react';
import { ENGLISH_PAGE, type PageText } from './pageText';
import type { AskAiKind } from './askAiMode';

/**
 * The two study buttons on a finished lecture line. `onAsk` must open the tab synchronously:
 * an `await` before `window.open` lets popup blockers stop it.
 */
export function AskAiButtons({
  onAsk,
  page = ENGLISH_PAGE,
  className = '',
}: {
  onAsk: (kind: AskAiKind) => void;
  page?: PageText;
  className?: string;
}) {
  const { t } = page;
  const button = (kind: AskAiKind, label: string, tip: string) => (
    <button type="button" className="ask-ai-btn" title={tip} onClick={() => onAsk(kind)}>
      <Sparkles size={11} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
  return (
    <span className={`ask-ai-actions ${className}`.trim()} data-tour="ask-ai" dir="ltr" lang={page.lang}>
      {button('content', t('askAiContent'), t('askAiContentTip'))}
      {button('language', t('askAiLanguage'), t('askAiLanguageTip'))}
    </span>
  );
}
