import { LANGUAGE_MAP, SUPPORTED_LANGUAGES } from '../constants';
import { setUiLanguage, uiLanguage } from './ui';
import type { UiStrings } from './ui';

/**
 * Which language the teacher page itself is in (menus, buttons, help), separate from the
 * caption languages. English is the default; the choice is kept on this device.
 */
export const UI_LANGUAGE_STORAGE_KEY = 'overheard.uiLanguage';

export interface UiLanguageOption {
  code: string;
  /** The language's name in itself, so anyone can find their own in the list */
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

// One file per language in ./locales, loaded only when chosen (and kept for offline use by the service worker)
const LOADERS = import.meta.glob<UiStrings>('./locales/*.ts', { import: 'default' });

/** English plus every caption language that has a translation file */
export const UI_LANGUAGES: UiLanguageOption[] = [
  { code: 'en', nativeName: 'English', dir: 'ltr' },
  ...SUPPORTED_LANGUAGES.filter(({ code }) => `./locales/${code}.ts` in LOADERS).map(({ code, nativeName, dir }) => ({
    code,
    nativeName,
    dir,
  })),
];

const BY_CODE = new Map(UI_LANGUAGES.map((option) => [option.code, option]));

export function savedUiLanguage(): string {
  try {
    const saved = localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
    if (saved && BY_CODE.has(saved)) return saved;
  } catch {
    // Storage unavailable
  }
  return 'en';
}

export function uiDirection(code = uiLanguage()): 'ltr' | 'rtl' {
  return BY_CODE.get(code)?.dir ?? 'ltr';
}

export async function loadUiStrings(code: string): Promise<UiStrings> {
  if (code === 'en') return {};
  const load = LOADERS[`./locales/${code}.ts`];
  return load ? load() : {};
}

let latest = 0;

/**
 * Switches the teacher page to this language: loads its words, then sets the page's lang and
 * direction. A language whose file can't load stays in English.
 */
export async function chooseUiLanguage(code: string, { save = true }: { save?: boolean } = {}) {
  const option = BY_CODE.get(code) ?? BY_CODE.get('en')!;
  const ticket = ++latest;
  let strings: UiStrings = {};
  try {
    strings = await loadUiStrings(option.code);
  } catch {
    // Offline before the file was saved, or similar: English for now
  }
  // A later choice made while this one loaded wins
  if (ticket !== latest) return;
  setUiLanguage(option.code, strings);
  document.documentElement.lang = option.code;
  document.documentElement.dir = option.dir;
  if (save) {
    try {
      localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, option.code);
    } catch {
      // The choice still applies for this visit
    }
  }
}

// Lets a script on the page (the layout tests) switch the language in place, without saving it
if (typeof window !== 'undefined') {
  window.addEventListener('overheard:ui-language', (event) => {
    const code = (event as CustomEvent<unknown>).detail;
    if (typeof code === 'string') void chooseUiLanguage(code, { save: false });
  });
}

const INTL_CODES: Record<string, string> = { zh: 'zh-Hans' };
const namers = new Map<string, Intl.DisplayNames | null>();

/**
 * A language's name in the page's language: "Spanish" in English, "espagnol" in French.
 * Pass label for a name that stands alone (a heading or button), which starts with a capital.
 */
export function languageName(code: string, { label = false, inLanguage = uiLanguage() } = {}): string {
  const english = code === 'en' ? 'English' : (LANGUAGE_MAP[code as keyof typeof LANGUAGE_MAP]?.name ?? code);
  // English keeps OverHeard's own names ("Dari", "Simplified Chinese")
  if (inLanguage === 'en') return english;
  if (!namers.has(inLanguage)) {
    try {
      namers.set(inLanguage, new Intl.DisplayNames([inLanguage], { type: 'language', fallback: 'none' }));
    } catch {
      namers.set(inLanguage, null);
    }
  }
  let name: string | undefined;
  try {
    name = namers.get(inLanguage)?.of(INTL_CODES[code] ?? code);
  } catch {
    name = undefined;
  }
  // Browsers without that language's names answer in English or not at all
  if (!name || name === code) return english;
  return label ? name.charAt(0).toLocaleUpperCase(inLanguage) + name.slice(1) : name;
}
