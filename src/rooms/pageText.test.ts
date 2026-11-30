import { describe, expect, it } from 'vitest';
import { TRANSLATED_BY } from '../app/settings';
import {
  ENGLISH_PAGE,
  ENGLISH_TEXT,
  incompleteKeys,
  isPageLanguageOffered,
  PAGE_TRANSLATIONS,
  pageTextFor,
} from './pageText';

describe('student page text', () => {
  it.each(['es', 'pt'] as const)('has every line in %s, with every placeholder kept', (lang) => {
    expect(incompleteKeys(PAGE_TRANSLATIONS[lang])).toEqual([]);
  });

  it('reports lines that are blank or have lost a placeholder', () => {
    expect(incompleteKeys({ ...ENGLISH_TEXT, pause: ' ', room: 'Sala' })).toEqual(['room', 'pause']);
  });

  it('offers Spanish and Portuguese, but never an incomplete or missing translation', () => {
    expect(isPageLanguageOffered('es')).toBe(true);
    expect(isPageLanguageOffered('pt')).toBe(true);
    expect(isPageLanguageOffered('ar')).toBe(false);
    const incomplete = { ...PAGE_TRANSLATIONS, es: { ...PAGE_TRANSLATIONS.es, leaveRoom: undefined } };
    expect(isPageLanguageOffered('es', incomplete)).toBe(false);
  });

  it('falls back to English for a missing line and fills in values', () => {
    const page = pageTextFor('es', { ...PAGE_TRANSLATIONS, es: { room: 'Sala {code}', leaveRoom: ' ' } });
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
