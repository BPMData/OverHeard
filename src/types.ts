export type LanguageCode =
  | 'es'
  | 'pt'
  | 'ar'
  | 'zh'
  | 'vi'
  | 'ht'
  | 'fr'
  | 'uk'
  | 'ru'
  | 'so'
  | 'prs'
  | 'ps'
  | 'hi'
  | 'bn'
  | 'ur'
  | 'id'
  | 'ja'
  | 'sw'
  | 'tr';

export type ConversationLanguage = LanguageCode | 'en';

export interface LanguageConfig {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export type TranslationStatus = 'translating' | 'done' | 'error';

export interface CaptionSegment {
  id: number;
  timestamp: string;
  english: string;
  translations: Record<string, string>;
  status: TranslationStatus;
  /** The teacher corrected the English after it was spoken */
  edited?: boolean;
  /**
   * The words as said, when the speaker talks another language: `english` is then their
   * translation (empty until it is back), and `translations[heard.lang]` is these words.
   */
  heard?: { lang: LanguageCode; text: string };
}

export type DisplayMode = 'columns' | 'conversation';

/** A line shown in the pop-out caption window: English or one of the selected languages. */
export type PipLine = 'en' | LanguageCode;

/** Pop-out caption arrangement: vertical stack or side-by-side equal columns. */
export type PipLayout = 'stacked' | 'columns';
