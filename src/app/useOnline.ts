import { useSyncExternalStore } from 'react';
import { ui } from '../i18n/ui';

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};

/** False only when the browser knows it has no network. Features that need the server grey out. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine !== false,
    () => true
  );
}

/** Tooltip on a control that needs the internet */
export const offlineTitle = () => ui('useOnline.needsInternet');
