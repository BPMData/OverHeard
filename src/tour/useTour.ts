import { useCallback, useEffect, useState } from 'react';
import { markTourSeen, onTourReplay, shouldAutoStartTour, type TourKind } from './tourStorage';

/** Long enough for the page to settle (banners, fonts) before the tour measures it */
export const TOUR_START_DELAY_MS = 700;

interface UseTourOptions {
  /** Defaults to shouldAutoStartTour(kind): the first visit on this browser, outside tests */
  autoStart?: boolean;
  delayMs?: number;
}

/**
 * Whether the guided tour is showing. It starts by itself once (and is marked seen as soon as it
 * starts, so leaving halfway doesn't bring it back), and again whenever a Replay tour button asks.
 */
export function useTour(kind: TourKind, { autoStart, delayMs = TOUR_START_DELAY_MS }: UseTourOptions = {}) {
  const [open, setOpen] = useState(false);
  // A new run each time, so a replay starts again from the first step
  const [run, setRun] = useState(0);
  const [startsByItself] = useState(() => autoStart ?? shouldAutoStartTour(kind));

  const start = useCallback(() => {
    markTourSeen(kind);
    setRun((n) => n + 1);
    setOpen(true);
  }, [kind]);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!startsByItself) return;
    const timer = window.setTimeout(start, delayMs);
    return () => window.clearTimeout(timer);
  }, [startsByItself, start, delayMs]);

  useEffect(() => onTourReplay(kind, start), [kind, start]);

  return { open, run, start, close };
}
