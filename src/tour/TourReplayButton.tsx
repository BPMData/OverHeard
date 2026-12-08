import { Compass } from 'lucide-react';
import { requestTourReplay, type TourKind } from './tourStorage';
import { ui } from '../i18n/ui';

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
  label = ui('tourReplayButton.replayTour'),
  hint = ui('tourReplayButton.aShortWalkThroughThe'),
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
