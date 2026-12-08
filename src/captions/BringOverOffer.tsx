import { ArrowDownToLine, X } from 'lucide-react';
import { ui, uiRich } from '../i18n/ui';

interface BringOverOfferProps {
  /** How many caption lines would come over */
  count: number;
  onBringOver: () => void;
  onDismiss: () => void;
  /** The phone layout keeps its big mic button at the bottom: sit above it */
  phone: boolean;
}

/** One-time offer, on switching to Lecture, to copy what was said in Columns or Subtitle view */
export function BringOverOffer({ count, onBringOver, onDismiss, phone }: BringOverOfferProps) {
  const lines = count === 1 ? ui('bringOverOffer.n1Line') : ui('bringOverOffer.countLines', { count });
  return (
    <div
      role="region"
      aria-label={ui('bringOverOffer.bringOverWhatYouSaid')}
      className={`fixed left-1/2 -translate-x-1/2 ${phone ? 'bottom-[calc(env(safe-area-inset-bottom)+9rem)]' : 'bottom-6'} z-[55] w-[calc(100%-2rem)] max-w-md rounded-[4px] border border-[#443180] dark:border-[#6D56C6] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F8FAFC] shadow-lg px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2`}
    >
      <p className="w-full sm:w-auto sm:flex-1 text-sm leading-snug">
        {uiRich('bringOverOffer.youSaidLinesBeforeSwitching', { lines })}
      </p>
      <button
        type="button"
        onClick={onBringOver}
        className="oh-btn-primary ml-auto sm:ml-0 shrink-0 inline-flex items-center gap-1.5 rounded-[2px] border border-[#443180] bg-[#5843A5] dark:bg-[#6D56C6] text-white px-2.5 py-1.5 text-xs font-semibold"
      >
        <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
        {ui('bringOverOffer.bringOverWhatISaid')}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={ui('bringOverOffer.noThanks')}
        title={ui('bringOverOffer.noThanks')}
        className="shrink-0 p-1 rounded-[2px] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
