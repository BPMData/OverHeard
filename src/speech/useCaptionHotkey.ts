import { useEffect } from 'react';
import type { DisplayMode } from '../types';

export function useCaptionHotkey(displayMode: DisplayMode, toggleListening: () => void) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        displayMode === 'conversation' ||
        e.code !== 'Space' ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      ) {
        return;
      }
      if (
        e.target instanceof Element &&
        e.target.closest('button, a[href], summary, input, textarea, select, [contenteditable], [tabindex]')
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      e.preventDefault();
      if (!e.repeat) toggleListening();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [displayMode, toggleListening]);
}
