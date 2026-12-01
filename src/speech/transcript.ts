// Chrome's speech service sometimes leaks its sentence-boundary token into a result, so a
// caption ends in a literal "</S>" that then gets translated too. Remove only that exact
// token (and "<s>", its opening twin), never anything else that looks like a tag.
const BETWEEN_WORDS = /\s*<\/?s>(?=\S)/gi;
const ANYWHERE = /\s*<\/?s>/gi;

/** Speech-recognition text with any leaked "<s>" or "</s>" token removed. */
export function cleanTranscript(text: string): string {
  if (!/<\/?s>/i.test(text)) return text;
  const cleaned = text.replace(BETWEEN_WORDS, ' ').replace(ANYWHERE, '');
  return cleaned.trim() ? cleaned : '';
}
