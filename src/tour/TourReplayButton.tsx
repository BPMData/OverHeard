import { Compass } from 'lucide-react';
import { requestTourReplay, type TourKind } from './tourStorage';

interface TourReplayButtonProps {
  kind: TourKind;
  /** Close the modal the button sits in; the tour starts once it has closed */
  onBeforeReplay: () => void;
  label?: string;
  hint?: string;
  className?: string;
}

/** "Replay tour", in Settings and the Guide: shows the first-visit tour again from the start. */
export function TourReplayButton({
  kind,
  onBeforeReplay,
  label = 'Replay tour',
  hint = 'A short walk through the main buttons, like on your first visit.',
  className = '',
}: TourReplayButtonProps) {
  return (
    <div className={`oh-tour-replay flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`.trim()}>
      <button
        type="button"
        className="oh-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-semibold border border-[#5843A5] dark:border-[#A78BFA] bg-[#EDE9FE] dark:bg-[#2E2356] text-[#443180] dark:text-[#DDD6FE]"
        onClick={() => {
          onBeforeReplay();
          requestTourReplay(kind, { afterModalClose: true });
        }}
      >
        <Compass className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
      {hint && <span className="text-xs opacity-80">{hint}</span>}
    </div>
  );
}
