import { useRef, type TouchEvent } from 'react';

const distance = (touches: TouchEvent['touches']) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

/**
 * Two-finger pinch on the captions changes the text size, like zooming a photo. One finger
 * still scrolls. The caller clamps the size.
 */
export function usePinchFontSize(fontSize: number, setFontSize: (size: number) => void) {
  const start = useRef<{ distance: number; size: number } | null>(null);
  return {
    onTouchStart: (event: TouchEvent) => {
      if (event.touches.length === 2) start.current = { distance: distance(event.touches), size: fontSize };
    },
    onTouchMove: (event: TouchEvent) => {
      if (event.touches.length !== 2 || !start.current || start.current.distance < 10) return;
      const next = Math.round(start.current.size * (distance(event.touches) / start.current.distance));
      if (next !== fontSize) setFontSize(next);
    },
    onTouchEnd: (event: TouchEvent) => {
      if (event.touches.length < 2) start.current = null;
    },
  };
}
