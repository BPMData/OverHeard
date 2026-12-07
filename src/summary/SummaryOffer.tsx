import { Sparkles, X } from 'lucide-react';

interface SummaryOfferProps {
  lineCount: number;
  /** A summary exists but lines changed since */
  outOfDate: boolean;
  onMake: () => void;
  onDismiss: () => void;
  /** The phone layout keeps its big mic button at the bottom: sit above it */
  phone: boolean;
}

/** Shown when a long lecture stops (or its room ends): one click asks the AI for a summary */
export function SummaryOffer({ lineCount, outOfDate, onMake, onDismiss, phone }: SummaryOfferProps) {
  return (
    <div
      role="region"
      aria-label="Lecture summary"
      className={`fixed left-1/2 -translate-x-1/2 ${phone ? 'bottom-[calc(env(safe-area-inset-bottom)+9rem)]' : 'bottom-6'} z-[55] w-[calc(100%-2rem)] max-w-md rounded-[4px] border border-[#047857] dark:border-[#34D399] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F8FAFC] shadow-lg px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2`}
    >
      <p className="w-full sm:w-auto sm:flex-1 text-sm leading-snug">
        {outOfDate
          ? `The lecture changed after its summary was made (${lineCount} lines now).`
          : `This lecture has ${lineCount} lines. Add a summary at the top for students?`}
      </p>
      <button
        type="button"
        onClick={onMake}
        className="ml-auto sm:ml-0 shrink-0 inline-flex items-center gap-1.5 rounded-[2px] border border-[#047857] bg-[#059669] text-white px-2.5 py-1.5 text-xs font-semibold hover:bg-[#047857]"
      >
        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
        {outOfDate ? 'Make it again' : 'Make summary'}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="No thanks"
        title="No thanks"
        className="shrink-0 p-1 rounded-[2px] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
