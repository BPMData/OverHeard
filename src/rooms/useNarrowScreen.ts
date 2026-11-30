import { useSyncExternalStore } from 'react';

// Matches the phone breakpoint in ConversationMode.css
const NARROW_QUERY = '(max-width: 600px)';

const query = () => (typeof window.matchMedia === 'function' ? window.matchMedia(NARROW_QUERY) : null);

function subscribe(onChange: () => void) {
  const media = query();
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
}

/** True on a phone-width screen, where side-by-side caption columns do not fit. */
export const useNarrowScreen = () => useSyncExternalStore(subscribe, () => query()?.matches ?? false);
