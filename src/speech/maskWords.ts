import { BLOCKED_WORDS } from './blockedWords';

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Longest first, so "motherfucker" wins over any shorter entry at the same spot. A word counts
// only when no letter or digit touches it on either side, so a trailing "'s" is caught too.
const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}])(${[...new Set(BLOCKED_WORDS.map((w) => w.toLowerCase()))]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join('|')})(?![\\p{L}\\p{N}])`,
  'giu'
);

/** "fucking" → "f******": the first letter stays, so a reader can tell a word was there. */
function mask(word: string): string {
  const letters = [...word];
  return letters[0] + '*'.repeat(letters.length - 1);
}

/** Spoken text with every blocked word masked (see blockedWords.ts). */
export function maskBlockedWords(text: string): string {
  return text ? text.replace(PATTERN, mask) : text;
}

/**
 * Text for a read-aloud voice: masked words are left out, so a voice never reads "f star star
 * star". Translators usually carry "f***" through unchanged.
 */
export function withoutMaskedWords(text: string): string {
  if (!text.includes('**')) return text;
  return text
    .replace(/[\p{L}\p{N}]?\*{2,}(?:['’]s)?/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trim();
}
