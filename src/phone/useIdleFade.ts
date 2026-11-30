import { useCallback, useEffect, useRef, useState } from 'react';

/** How long the screen stays still before the controls fade while captions run */
export const FADE_AFTER_MS = 4000;

/**
 * While `running`, controls fade after a few quiet seconds so the captions have the screen.
 * Any touch brings them back. Returns whether they are faded, and a handler that wakes them.
 */
export function useIdleFade(running: boolean, afterMs = FADE_AFTER_MS) {
  const [faded, setFaded] = useState(false);
  const timer = useRef<number | null>(null);
  const wake = useCallback(() => {
    setFaded(false);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = running ? window.setTimeout(() => setFaded(true), afterMs) : null;
  }, [running, afterMs]);
  useEffect(() => {
    wake();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [wake]);
  return { faded, wake };
}
