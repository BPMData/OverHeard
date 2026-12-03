// Splits pasted text into the rows the Paste text page shows side by side: one row per paragraph,
// so the English and the translation line up the way the handout reads. A very long paragraph is
// cut into rows at sentence ends, so each Play button still starts near where you are reading.
import { splitSentences } from './splitSentences';

/** A paragraph longer than this becomes several rows */
const MAX_ROW_CHARS = 700;
/** Rows cut from a long paragraph stay about this long */
const TARGET_ROW_CHARS = 500;
/** Sentences translate together, up to this many characters, so each keeps its neighbours' context */
const MAX_CHUNK_CHARS = 350;

// A line that ends a sentence (closing quotes allowed), or a short line such as a heading
const ENDS_SENTENCE = /[.!?:;…。！？।۔؟]["'”’»)\]]*\s*$/;
const SHORT_LINE = 45;
const LIST_ITEM = /^\s*(?:[-*•▪◦–]|\d{1,3}[.)]|[a-zA-Z][.)])\s+/;

export interface PasteRow {
  text: string;
  /** First row of a paragraph (false for the second and later rows of a long one) */
  paragraphStart: boolean;
}

/**
 * Paragraphs in order. A blank line always starts a new one. A single line break does too when the
 * line before it ends a sentence or is short (a heading or list item), or the next line is a list
 * item; otherwise the break is a wrapped line from a PDF and the lines join.
 */
export function splitParagraphs(text: string): string[] {
  const paragraphs: string[] = [];
  let current: string[] = [];
  const flush = () => {
    const joined = current.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) paragraphs.push(joined);
    current = [];
  };
  for (const line of text.split(/\r\n|\r|\n/)) {
    if (!line.trim()) {
      flush();
      continue;
    }
    const previous = current[current.length - 1];
    if (
      previous !== undefined &&
      (ENDS_SENTENCE.test(previous) || previous.trim().length < SHORT_LINE || LIST_ITEM.test(line))
    ) {
      flush();
    }
    current.push(line.trim());
  }
  flush();
  return paragraphs;
}

/** Group sentences in order into pieces of at most `max` characters (a longer sentence stays whole). */
export function groupSentences(sentences: string[], max: number, joiner = ' '): string[] {
  const groups: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && current.length + joiner.length + sentence.length > max) {
      groups.push(current);
      current = sentence;
    } else current = current ? `${current}${joiner}${sentence}` : sentence;
  }
  if (current) groups.push(current);
  return groups;
}

export function splitRows(text: string): PasteRow[] {
  return splitParagraphs(text).flatMap((paragraph) => {
    const pieces =
      paragraph.length > MAX_ROW_CHARS
        ? groupSentences(
            splitSentences(paragraph).map((s) => s.text),
            TARGET_ROW_CHARS
          )
        : [paragraph];
    return pieces.map((piece, i) => ({ text: piece, paragraphStart: i === 0 }));
  });
}

/** Pieces of one row to send to the translator together */
export function translationChunks(row: string): string[] {
  return groupSentences(
    splitSentences(row).map((s) => s.text),
    MAX_CHUNK_CHARS
  );
}

/** Pieces of one row to read aloud one at a time, so the first sound comes quickly */
export function speechPieces(row: string): string[] {
  return splitSentences(row).map((s) => s.text);
}

/** Chinese and Japanese put no space between sentences */
export function sentenceJoiner(lang: string): string {
  return lang === 'zh' || lang === 'ja' ? '' : ' ';
}
