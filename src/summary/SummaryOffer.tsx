import { Cloud, Sparkles, X } from 'lucide-react';
import { ui } from '../i18n/ui';

interface SummaryOfferProps {
  lineCount: number;
  /** Clicking makes (or remakes) the summary */
  wantsSummary: boolean;
  /** Clicking opens the Google Drive save window */
  wantsSave: boolean;
  /** It was summarized or saved before and has more lines now */
  changed: boolean;
  onAccept: () => void;
  onDismiss: () => void;
  /** The phone layout keeps its big mic button at the bottom: sit above it */
  phone: boolean;
}

function offerText(lineCount: number, wantsSummary: boolean, wantsSave: boolean, changed: boolean) {
  const start = changed
    ? ui('summaryOffer.theLectureChangedLinecountLines', { lineCount })
    : ui('summaryOffer.thisLectureHasLinecountLines', { lineCount });
  if (wantsSummary && wantsSave)
    return ui('summaryOffer.startValueToGoogleDrive', {
      start,
      value: changed ? 'Update the summary and save it' : 'Add a summary at the top and save it',
    });
  if (wantsSummary)
    return `${start} ${changed ? ui('summaryOffer.makeItsSummaryAgain') : ui('summaryOffer.addASummaryAtThe')}`;
  return ui('summaryOffer.startSaveItToGoogle', { start });
}

function buttonText(wantsSummary: boolean, wantsSave: boolean, changed: boolean) {
  if (wantsSummary && wantsSave)
    return changed ? ui('summaryOffer.updateAndSave') : ui('summaryOffer.summarizeAndSave');
  if (wantsSummary) return changed ? ui('summaryOffer.makeItAgain') : ui('summaryOffer.makeSummary');
  return ui('summaryOffer.saveToDrive');
}

/**
 * The one end-of-lecture offer, shown when a long lecture stops (or its room ends). One click
 * writes the summary into the lecture and then opens the Google Drive save window.
 */
export function SummaryOffer({
  lineCount,
  wantsSummary,
  wantsSave,
  changed,
  onAccept,
  onDismiss,
  phone,
}: SummaryOfferProps) {
  const Icon = wantsSummary ? Sparkles : Cloud;
  return (
    <div
      role="region"
      aria-label={ui('summaryOffer.endOfLecture')}
      className={`fixed left-1/2 -translate-x-1/2 ${phone ? 'bottom-[calc(env(safe-area-inset-bottom)+9rem)]' : 'bottom-6'} z-[55] w-[calc(100%-2rem)] max-w-md rounded-[4px] border border-[#047857] dark:border-[#34D399] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F8FAFC] shadow-lg px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2`}
    >
      <p className="w-full sm:w-auto sm:flex-1 text-sm leading-snug">
        {offerText(lineCount, wantsSummary, wantsSave, changed)}
      </p>
      <button
        type="button"
        onClick={onAccept}
        className="ml-auto sm:ml-0 shrink-0 inline-flex items-center gap-1.5 rounded-[2px] border border-[#047857] bg-[#059669] text-white px-2.5 py-1.5 text-xs font-semibold hover:bg-[#047857]"
      >
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        {buttonText(wantsSummary, wantsSave, changed)}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={ui('summaryOffer.noThanks')}
        title={ui('summaryOffer.noThanks')}
        className="shrink-0 p-1 rounded-[2px] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
