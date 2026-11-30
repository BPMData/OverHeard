import { describe, expect, it } from 'vitest';
import { guessDeviceLanguage } from './studentPrefs';

describe('guessDeviceLanguage', () => {
  it('picks the first room language the phone is set to', () => {
    expect(guessDeviceLanguage(['pt-BR', 'en-US'])).toBe('pt');
    expect(guessDeviceLanguage(['es-419'])).toBe('es');
    expect(guessDeviceLanguage(['fa-AF'])).toBe('prs');
  });
  it('makes no guess when English comes first or nothing matches', () => {
    expect(guessDeviceLanguage(['en-US', 'es'])).toBeNull();
    expect(guessDeviceLanguage(['xx'])).toBeNull();
    expect(guessDeviceLanguage([])).toBeNull();
  });
});
