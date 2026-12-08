// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { ui } from './ui';
import { chooseUiLanguage, languageName, savedUiLanguage, UI_LANGUAGE_STORAGE_KEY, UI_LANGUAGES } from './uiLanguage';

afterEach(async () => {
  await chooseUiLanguage('en');
  localStorage.clear();
});

describe('page language', () => {
  it('starts in English', () => {
    expect(savedUiLanguage()).toBe('en');
    expect(UI_LANGUAGES[0].code).toBe('en');
  });

  it('switches the words, the page direction, and remembers the choice', async () => {
    await chooseUiLanguage('es');
    expect(ui('voiceSettingsModal.settings')).toBe('Ajustes');
    expect(document.documentElement.lang).toBe('es');
    expect(document.documentElement.dir).toBe('ltr');
    expect(localStorage.getItem(UI_LANGUAGE_STORAGE_KEY)).toBe('es');
    expect(savedUiLanguage()).toBe('es');
  });

  it('falls back to English for a language it does not offer', async () => {
    await chooseUiLanguage('xx');
    expect(ui('voiceSettingsModal.settings')).toBe('Settings');
    expect(document.documentElement.lang).toBe('en');
  });

  it('keeps the last choice when two loads race', async () => {
    const first = chooseUiLanguage('es');
    const second = chooseUiLanguage('en');
    await Promise.all([first, second]);
    expect(ui('voiceSettingsModal.settings')).toBe('Settings');
  });

  it('names languages in the page language', () => {
    expect(languageName('es', { inLanguage: 'en' })).toBe('Spanish');
    expect(languageName('prs', { inLanguage: 'en' })).toBe('Dari');
    expect(languageName('zh', { inLanguage: 'en' })).toBe('Simplified Chinese');
    expect(languageName('es', { inLanguage: 'es' })).toBe('español');
    expect(languageName('es', { inLanguage: 'es', label: true })).toBe('Español');
  });
});
