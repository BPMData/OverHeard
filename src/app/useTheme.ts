import { useEffect, useState } from 'react';

export const THEME_STORAGE_KEY = 'overheard.theme';

/** Dark is the default, for projector legibility; only a saved light choice changes it. */
export function loadIsDark(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) !== 'light';
  } catch {
    return true;
  }
}

/** index.html starts dark, so every page that offers a light theme must keep <html> and <body> in step. */
export function applyTheme(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark);
  document.body.className = isDark
    ? 'bg-[#090D16] text-[#F8FAFC] antialiased selection:bg-[#5843A5]/35'
    : 'bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-[#5843A5]/20';
}

export function useTheme(pipWindow: Window | null) {
  const [isDark, setIsDark] = useState<boolean>(loadIsDark);

  useEffect(() => {
    applyTheme(isDark);
  }, [isDark, pipWindow]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Storage unavailable; the choice still applies for this visit
    }
  }, [isDark]);

  return { isDark, setIsDark };
}
