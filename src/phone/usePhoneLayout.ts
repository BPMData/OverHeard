import { useEffect, useState } from 'react';

// The captions-first phone layout applies to a phone held upright (under 640px wide) or on
// its side (under 500px tall and under 1024px wide). Tablets and computers keep the full layout.
export const PHONE_MEDIA_QUERY = '(max-width: 639px), (max-height: 499px) and (max-width: 1023px)';

/** Saved choice: `full` keeps the tablet/computer layout on this phone, `auto` uses the phone one */
export const PHONE_LAYOUT_STORAGE_KEY = 'overheard.phoneLayout';
export type PhoneLayoutChoice = 'auto' | 'full';

const listeners = new Set<() => void>();

export function loadPhoneLayoutChoice(): PhoneLayoutChoice {
  try {
    // ?layout=full or ?layout=phone in the address wins, for testing and for sharing a link
    const param = new URLSearchParams(window.location.search).get('layout');
    if (param === 'full') return 'full';
    if (param === 'phone') return 'auto';
    return localStorage.getItem(PHONE_LAYOUT_STORAGE_KEY) === 'full' ? 'full' : 'auto';
  } catch {
    return 'auto';
  }
}

export function savePhoneLayoutChoice(choice: PhoneLayoutChoice): void {
  try {
    if (choice === 'full') localStorage.setItem(PHONE_LAYOUT_STORAGE_KEY, 'full');
    else localStorage.removeItem(PHONE_LAYOUT_STORAGE_KEY);
  } catch {
    /* Storage unavailable: the choice lasts for this page load only. */
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has('layout')) {
    url.searchParams.delete('layout');
    window.history.replaceState(window.history.state, '', url.toString());
  }
  listeners.forEach((listener) => listener());
}

function forcedPhone(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('layout') === 'phone';
  } catch {
    return false;
  }
}

/** True when the screen itself is phone-sized, whatever layout was chosen */
export function isPhoneSized(): boolean {
  if (forcedPhone()) return true;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(PHONE_MEDIA_QUERY).matches;
}

/** True when this screen is phone-sized and the phone layout hasn't been turned off. */
export function isPhoneLayout(): boolean {
  return isPhoneSized() && loadPhoneLayoutChoice() === 'auto';
}

function readState() {
  return { phoneSized: isPhoneSized(), full: loadPhoneLayoutChoice() === 'full' };
}

/** Whether the screen is phone-sized, and whether the full layout was chosen on it */
export function usePhoneLayoutState() {
  const [state, setState] = useState(readState);
  useEffect(() => {
    const update = () =>
      setState((current) => {
        const next = readState();
        return next.phoneSized === current.phoneSized && next.full === current.full ? current : next;
      });
    listeners.add(update);
    const query = typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_MEDIA_QUERY) : null;
    query?.addEventListener?.('change', update);
    return () => {
      listeners.delete(update);
      query?.removeEventListener?.('change', update);
    };
  }, []);
  return state;
}

/** True when the captions-first phone layout should show */
export function usePhoneLayout(): boolean {
  const { phoneSized, full } = usePhoneLayoutState();
  return phoneSized && !full;
}
