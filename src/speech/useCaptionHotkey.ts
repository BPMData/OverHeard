import { useEffect } from 'react';
import type { DisplayMode } from '../types';

// Fields where Space types a character. They always keep the key.
const TEXT_ENTRY = 'textarea, select, [contenteditable]:not([contenteditable="false"])';
const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);
// Controls that Space would press. They keep the key only when the keyboard put focus there.
const CONTROLS = 'button, a[href], summary, input, [role="button"], [tabindex]';

function isTextEntry(el: Element): boolean {
  if (el.closest(TEXT_ENTRY)) return true;
  const input = el.closest('input');
  return !!input && !NON_TEXT_INPUT_TYPES.has(input.type);
}

/**
 * Space starts and stops the mic. A control that the keyboard (Tab, Escape out of a sheet, a
 * script) focused still gets Space, so keyboard users can press it. A control that only has focus
 * because it was clicked or tapped gives Space to the mic instead, because a click leaves focus on
 * the button and Space would otherwise press it a second time.
 */
export function useCaptionHotkey(displayMode: DisplayMode, toggleListening: () => void) {
  useEffect(() => {
    let lastPointerDown = -Infinity;
    let pointerFocused: Element | null = null;
    let swallowKeyUp = false;

    const handlePointerDown = (e: Event) => {
      lastPointerDown = e.timeStamp;
    };
    // A key press after the click means the next focus change (Tab, say) is the keyboard's.
    const handleAnyKeyDown = () => {
      lastPointerDown = -Infinity;
    };
    // Focus that lands just after a click or tap, with no key pressed since, came from the pointer.
    // Anything else counts as keyboard focus, including focus a script moves after a key press.
    const handleFocusIn = (e: FocusEvent) => {
      const recentPointer = e.timeStamp - lastPointerDown < 1000;
      pointerFocused = recentPointer && e.target instanceof Element ? e.target : null;
    };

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
      if (e.target instanceof Element) {
        if (isTextEntry(e.target)) return;
        const control = e.target.closest(CONTROLS);
        if (control && !(pointerFocused && control.contains(pointerFocused))) return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      // Stops the clicked button from also firing on keyup.
      e.preventDefault();
      swallowKeyUp = true;
      if (!e.repeat) toggleListening();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !swallowKeyUp) return;
      swallowKeyUp = false;
      e.preventDefault();
    };

    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('focusin', handleFocusIn, true);
    window.addEventListener('keydown', handleAnyKeyDown, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('focusin', handleFocusIn, true);
      window.removeEventListener('keydown', handleAnyKeyDown, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [displayMode, toggleListening]);
}
