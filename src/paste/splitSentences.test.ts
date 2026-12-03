import { describe, expect, it } from 'vitest';
import { splitSentences } from './splitSentences';

const texts = (value: string) => splitSentences(value).map((s) => s.text);

describe('splitSentences', () => {
  it('splits English sentences and keeps closing quotes', () => {
    expect(texts('Read page 4. Then answer "why?" Done!')).toEqual(['Read page 4.', 'Then answer "why?"', 'Done!']);
  });

  it('marks paragraph starts and joins wrapped lines', () => {
    expect(splitSentences('First line\ncontinues. Second.\n\nNew paragraph.')).toEqual([
      { text: 'First line continues.', paragraphStart: true },
      { text: 'Second.', paragraphStart: false },
      { text: 'New paragraph.', paragraphStart: true },
    ]);
  });

  it('splits Chinese, Hindi and Urdu punctuation', () => {
    expect(texts('你好。请打开书！')).toEqual(['你好。', '请打开书！']);
    expect(texts('नमस्ते। किताब खोलो।')).toEqual(['नमस्ते।', 'किताब खोलो।']);
    expect(texts('سلام۔ کتاب کھولیں۔')).toEqual(['سلام۔', 'کتاب کھولیں۔']);
  });

  it('cuts very long sentences at a comma', () => {
    const long = `${'word '.repeat(40)}, ${'more '.repeat(60)}`;
    const pieces = texts(long);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.every((p) => p.length <= 300)).toBe(true);
  });

  it('keeps text with no end punctuation', () => {
    expect(texts('  no punctuation here  ')).toEqual(['no punctuation here']);
    expect(texts('   ')).toEqual([]);
  });
});
