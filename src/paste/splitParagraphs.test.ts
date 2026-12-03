import { describe, expect, it } from 'vitest';
import { groupSentences, sentenceJoiner, splitParagraphs, splitRows, translationChunks } from './splitParagraphs';

describe('splitParagraphs', () => {
  it('starts a paragraph at a blank line or a line break after a sentence', () => {
    expect(splitParagraphs('One. Two.\nThree.\n\nFour.')).toEqual(['One. Two.', 'Three.', 'Four.']);
  });

  it('joins lines a PDF wrapped in the middle of a sentence', () => {
    const wrapped =
      'The students in the lab will need to finish the worksheet\nbefore the end of the period on Friday. Bring a pencil.';
    expect(splitParagraphs(wrapped)).toEqual([
      'The students in the lab will need to finish the worksheet before the end of the period on Friday. Bring a pencil.',
    ]);
  });

  it('keeps headings and list items on their own rows', () => {
    expect(
      splitParagraphs('Homework\nRead chapter four and answer the questions at the end\n- Bring a pencil')
    ).toEqual(['Homework', 'Read chapter four and answer the questions at the end', '- Bring a pencil']);
  });

  it('handles Windows line breaks', () => {
    expect(splitParagraphs('First.\r\nSecond.\r\n\r\nThird.')).toEqual(['First.', 'Second.', 'Third.']);
  });
});

describe('splitRows', () => {
  it('makes one row per paragraph', () => {
    expect(splitRows('One. Two.\n\nThree.')).toEqual([
      { text: 'One. Two.', paragraphStart: true },
      { text: 'Three.', paragraphStart: true },
    ]);
  });

  it('cuts a very long paragraph into rows at sentence ends', () => {
    const long = 'This sentence is about fifty characters long, roughly. '.repeat(20);
    const rows = splitRows(long);
    expect(rows.length).toBeGreaterThan(1);
    expect(rows[0].paragraphStart).toBe(true);
    expect(rows.slice(1).every((row) => !row.paragraphStart)).toBe(true);
    expect(rows.every((row) => row.text.length <= 500 && row.text.endsWith('roughly.'))).toBe(true);
  });
});

describe('translationChunks', () => {
  it('sends neighbouring sentences together, up to a limit', () => {
    expect(translationChunks('One. Two. Three.')).toEqual(['One. Two. Three.']);
    const sentence = `${'word '.repeat(30).trim()}.`;
    expect(translationChunks(`${sentence} ${sentence} ${sentence}`)).toHaveLength(2);
  });
});

describe('groupSentences', () => {
  it('keeps a sentence longer than the limit whole', () => {
    expect(groupSentences(['a'.repeat(20), 'b'], 10)).toEqual(['a'.repeat(20), 'b']);
  });
});

it('joins Chinese and Japanese sentences without a space', () => {
  expect(sentenceJoiner('zh')).toBe('');
  expect(sentenceJoiner('ja')).toBe('');
  expect(sentenceJoiner('es')).toBe(' ');
});
