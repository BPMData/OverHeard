import { LANGUAGE_MAP } from '../constants';
import type { LectureEntry } from '../conversation/lectureState';
import type { ConversationLanguage, LanguageCode } from '../types';
import type { StreamLine } from './CaptionStream';

// Phone caption colors: the line you read is white, what was said underneath is quieter
export const MAIN_CAPTION_COLOR = '#FFFFFF';
export const SUB_CAPTION_COLOR = '#94A3B8';

export const LIVE_LINE_ID = 'live';

interface Options {
  /** The language read big; `en` shows English alone */
  language: ConversationLanguage;
  /** Show the English under each translated line */
  showEnglish: boolean;
  onTap?: (entryId: string) => void;
  tapLabel?: string;
  /**
   * With English read big: put the words as said under a line spoken in another language (the
   * teacher's phone, so the speaker's own words stay in view)
   */
  showHeard?: boolean;
}

const part = (text: string, lang: ConversationLanguage, color: string) => ({
  text,
  lang,
  dir: lang === 'en' ? ('ltr' as const) : LANGUAGE_MAP[lang as LanguageCode].dir,
  color,
});

/** Lecture lines as phone captions: the reader's language big, English small beneath it */
export function lectureStreamLines(
  entries: LectureEntry[],
  { language, showEnglish, onTap, tapLabel, showHeard = false }: Options
) {
  return entries.map((entry): StreamLine => {
    const english = part(entry.english, 'en', language === 'en' ? MAIN_CAPTION_COLOR : SUB_CAPTION_COLOR);
    if (language === 'en')
      return {
        id: entry.id,
        main: english,
        sub: showHeard && entry.heard ? part(entry.heard.text, entry.heard.lang, SUB_CAPTION_COLOR) : null,
        onTap: onTap && (() => onTap(entry.id)),
        tapLabel,
      };
    const translated = entry.translations[language];
    return {
      id: entry.id,
      main: translated ? part(translated, language, MAIN_CAPTION_COLOR) : null,
      pending: translated ? undefined : entry.failedLangs[language] ? 'error' : 'translating',
      sub: showEnglish ? english : null,
      onTap: onTap && (() => onTap(entry.id)),
      tapLabel,
    };
  });
}

/**
 * The words still being spoken, with their live translation when there is one. `heard`: the words
 * as said when the speaker talks another language (`interim` is then their live English).
 */
export function liveStreamLine(
  interim: string,
  liveTranslation: string | undefined,
  {
    language,
    showEnglish,
    heard,
  }: Pick<Options, 'language' | 'showEnglish'> & { heard?: { lang: LanguageCode; text: string } }
): StreamLine | null {
  if (heard?.text.trim() && language === 'en') {
    return {
      id: LIVE_LINE_ID,
      main: interim.trim() ? part(interim, 'en', MAIN_CAPTION_COLOR) : null,
      pending: interim.trim() ? undefined : 'translating',
      sub: part(heard.text, heard.lang, SUB_CAPTION_COLOR),
    };
  }
  if (!interim.trim() && !(heard?.text.trim() && liveTranslation)) return null;
  const english = part(interim, 'en', language === 'en' ? MAIN_CAPTION_COLOR : SUB_CAPTION_COLOR);
  if (language === 'en') return { id: LIVE_LINE_ID, main: english };
  return {
    id: LIVE_LINE_ID,
    main: liveTranslation ? part(liveTranslation, language, MAIN_CAPTION_COLOR) : null,
    pending: liveTranslation ? undefined : 'translating',
    sub: showEnglish && interim.trim() ? english : null,
  };
}
