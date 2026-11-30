import { describe, expect, it } from 'vitest';
import { TRANSLATED_BY } from '../app/settings';
import {
  ENGLISH_PAGE,
  ENGLISH_TEXT,
  incompleteKeys,
  isPageLanguageOffered,
  PAGE_TRANSLATIONS,
  pageTextFor,
  type PageTranslations,
} from './pageText';

const withSpanish = (change: Partial<PageTranslations['es']>): PageTranslations => ({
  ...PAGE_TRANSLATIONS,
  es: { ...PAGE_TRANSLATIONS.es, ...change },
});

describe('student page text', () => {
  it.each(['es', 'pt'] as const)('has every line in %s, with every placeholder kept', (lang) => {
    expect(incompleteKeys(PAGE_TRANSLATIONS[lang].strings)).toEqual([]);
  });

  it('reports lines that are blank or have lost a placeholder', () => {
    expect(incompleteKeys({ ...ENGLISH_TEXT, pause: ' ', room: 'Sala' })).toEqual(['room', 'pause']);
  });

  it('offers a language only when it is complete and a fluent speaker has reviewed it', () => {
    const production = { showDrafts: false };
    const unreviewed = withSpanish({ reviewedByFluentSpeaker: false });
    const reviewed = withSpanish({ reviewedByFluentSpeaker: true });
    const incomplete = withSpanish({
      reviewedByFluentSpeaker: true,
      strings: { ...PAGE_TRANSLATIONS.es.strings, leaveRoom: undefined },
    });
    expect(isPageLanguageOffered('es', { ...production, translations: unreviewed })).toBe(false);
    expect(isPageLanguageOffered('es', { ...production, translations: reviewed })).toBe(true);
    expect(isPageLanguageOffered('es', { ...production, translations: incomplete })).toBe(false);
    expect(isPageLanguageOffered('es', { showDrafts: true, translations: incomplete })).toBe(false);
    expect(isPageLanguageOffered('es', { showDrafts: true, translations: unreviewed })).toBe(true);
    // Not translated, even on the development server
    expect(isPageLanguageOffered('ar', { showDrafts: true })).toBe(false);
  });

  it('falls back to English for a missing line and fills in values', () => {
    const page = pageTextFor('es', withSpanish({ strings: { room: 'Sala {code}', leaveRoom: ' ' } }));
    expect(page.t('room', { code: 'murphy-p3' })).toBe('Sala murphy-p3');
    expect(page.t('leaveRoom')).toBe('Leave room');
    expect(page.languageName('pt')).toBe('Português');
    expect(ENGLISH_PAGE.languageName('pt')).toBe('Portuguese');
  });

  it('describes each translator in the same English words as the teacher page', () => {
    const { t } = ENGLISH_PAGE;
    expect([t('byThisDevice'), t('byThisDeviceTip')]).toEqual([
      TRANSLATED_BY['on-device'].label,
      TRANSLATED_BY['on-device'].title,
    ]);
    expect([t('byGoogleFree'), t('byGoogleFreeTip')]).toEqual([TRANSLATED_BY.gtx.label, TRANSLATED_BY.gtx.title]);
    expect([t('byGoogleCloud'), t('byGoogleCloudTip')]).toEqual([
      TRANSLATED_BY['google-cloud'].label,
      TRANSLATED_BY['google-cloud'].title,
    ]);
  });
});
