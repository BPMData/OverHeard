// Splits pasted text into sentences to translate and read one at a time. Works for scripts that
// end sentences with 。！？ (Chinese, Japanese), । (Hindi, Bengali), ۔ (Urdu) and ؟ (Arabic script).
// Over-long sentences are cut at a comma or space, so no single piece takes too long to read.

const MAX_PIECE_CHARS = 300;
const SENTENCE = /[^.!?。！？।۔؟]+(?:[.!?。！？।۔؟]+["'”’»)\]]*|$)/g;

function splitLong(piece: string): string[] {
  const out: string[] = [];
  let rest = piece.trim();
  while (rest.length > MAX_PIECE_CHARS) {
    let cut = -1;
    for (let i = MAX_PIECE_CHARS; i >= MAX_PIECE_CHARS * 0.45; i -= 1) {
      if (/[,;:،，、；]/.test(rest[i])) {
        cut = i + 1;
        break;
      }
    }
    if (cut === -1) cut = rest.lastIndexOf(' ', MAX_PIECE_CHARS);
    if (cut <= 0) cut = MAX_PIECE_CHARS;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** Sentences in order. A blank line starts a new paragraph (`paragraphStart` on its first sentence). */
export function splitSentences(text: string): { text: string; paragraphStart: boolean }[] {
  const result: { text: string; paragraphStart: boolean }[] = [];
  const paragraphs = text
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  for (const paragraph of paragraphs) {
    const sentences = (paragraph.match(SENTENCE) ?? [paragraph]).map((s) => s.trim()).filter(Boolean);
    sentences.flatMap(splitLong).forEach((piece, i) => result.push({ text: piece, paragraphStart: i === 0 }));
  }
  return result;
}
