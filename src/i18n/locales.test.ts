import { describe, expect, it } from 'vitest';
import { ENGLISH_UI } from './en';
import type { UiStrings } from './ui';

// Checks every translation in ./locales against the English table
const LOCALES = import.meta.glob<UiStrings>('./locales/*.ts', { eager: true, import: 'default' });
const english = ENGLISH_UI as Record<string, string>;
const PLURAL_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];

/** The English line a translated key answers to: the key itself, or the .other line of a plural */
function englishFor(key: string): string | undefined {
  if (key in english) return english[key];
  const match = key.match(/^(.*)\.(\w+)$/);
  if (match && PLURAL_FORMS.includes(match[2])) return english[`${match[1]}.other`];
  return undefined;
}

const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
const same = (a: string[], b: string[]) => JSON.stringify(a) === JSON.stringify(b);
const tags = (text: string) => (text.match(/<\/?\d+\/?>/g) ?? []).sort();

describe('UI translations', () => {
  it('has at least one language', () => {
    expect(Object.keys(LOCALES).length).toBeGreaterThan(0);
  });

  for (const [path, strings] of Object.entries(LOCALES)) {
    const lang = path.replace(/^.*\/(.*)\.ts$/, '$1');
    describe(lang, () => {
      it('only has keys from the English table', () => {
        expect(Object.keys(strings).filter((key) => englishFor(key) === undefined)).toEqual([]);
      });

      it('keeps every {placeholder}', () => {
        const wrong = Object.entries(strings).flatMap(([key, text]) => {
          const want = placeholders(englishFor(key) ?? '');
          const got = placeholders(text ?? '');
          // A plural's "one" line may write the number as a word instead of {count}
          const withoutCount = want.filter((p) => p !== '{count}');
          const ok = same(got, want) || (/\.(zero|one|two)$/.test(key) && same(got, withoutCount));
          return ok ? [] : [`${key}: ${text}`];
        });
        expect(wrong).toEqual([]);
      });

      it('keeps every <0> tag', () => {
        const wrong = Object.entries(strings).filter(
          ([key, text]) => JSON.stringify(tags(text ?? '')) !== JSON.stringify(tags(englishFor(key) ?? ''))
        );
        expect(wrong.map(([key, text]) => `${key}: ${text}`)).toEqual([]);
      });

      it('has no blank lines or stray spaces', () => {
        const wrong = Object.entries(strings).filter(([, text]) => !text?.trim() || text !== text.trim());
        expect(wrong.map(([key]) => key)).toEqual([]);
      });
    });
  }
});
