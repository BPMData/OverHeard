import { LANGUAGE_MAP } from './constants';
import type { LanguageCode } from './types';
import { ui } from './i18n/ui';

/**
 * Progress keys used by the on-device download panel:
 * - a language code (`es`, `en`) is the translation pack for translating English into that language
 * - `source>target` (`ur>en`) is the translation pack for another direction (see pairKey)
 * - `speech` is the English speech pack used by the caption modes
 * - `speech:<code>` is the speech pack for one language, used by Conversation mode
 */
const languageName = (code: string): string =>
  code === 'en' ? ui('packProgress.english') : (LANGUAGE_MAP[code as LanguageCode]?.name ?? code);

export function packLabel(key: string): string {
  if (key === 'speech') return ui('packProgress.englishSpeech');
  if (key.startsWith('speech:'))
    return ui('packProgress.languagenameSpeech', { languageName: languageName(key.slice('speech:'.length)) });
  if (key.includes('>')) {
    const [source, target] = key.split('>');
    return ui('packProgress.languagenameLanguagename2Translation', {
      languageName: languageName(source),
      languageName2: languageName(target),
    });
  }
  return ui('packProgress.languagenameTranslation', { languageName: languageName(key) });
}

export const formatElapsed = (ms: number): string => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
