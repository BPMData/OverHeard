import { describe, expect, it } from 'vitest';
import type { LectureEntry } from '../conversation/lectureState';
import {
  AI_MODE_MAX_URL_LENGTH,
  aiModeInstruction,
  aiModeUrlForLine,
  buildAiModeUrl,
  cleanForUrl,
  contextAround,
} from './askAiMode';

const line = (n: number, english: string, timestamp = 1_000_000 + n * 5_000): LectureEntry => ({
  id: `l${n}`,
  timestamp,
  english,
  translations: {},
  failedLangs: {},
});

const query = (url: string) => new URL(url).searchParams.get('q') ?? '';

describe('Ask AI Mode links', () => {
  it('opens Google AI Mode with the tutor prompt and the line, spaces as +', () => {
    const url = aiModeUrlForLine([line(1, 'Photosynthesis makes sugar from light.')], 'l1', 'content');
    expect(url).toMatch(/^https:\/\/www\.google\.com\/search\?udm=50&q=You\+are\+a\+helpful\+high\+school\+tutor/);
    expect(url).not.toContain('%20');
    expect(query(url!)).toBe(`${aiModeInstruction('content')} Excerpt: "Photosynthesis makes sugar from light."`);
  });

  it('names the home language in the Language prompt, and leaves it out for English', () => {
    expect(aiModeInstruction('language', 'pt')).toContain('(my home language is Portuguese)');
    expect(aiModeInstruction('language', 'en')).not.toContain('home language');
    expect(aiModeInstruction('language')).not.toContain('home language');
    expect(aiModeInstruction('content', 'pt')).not.toContain('home language');
  });

  it('sends the lines within 15 seconds either side of the clicked one', () => {
    // 5 seconds apart: lines 3 to 7 are within 15 s of line 5
    const entries = Array.from({ length: 10 }, (_, i) => line(i, `Line ${i}.`));
    expect(contextAround(entries, 5)).toEqual({
      lines: ['Line 2.', 'Line 3.', 'Line 4.', 'Line 5.', 'Line 6.', 'Line 7.', 'Line 8.'],
      clicked: 3,
    });
    // A long pause before the next line keeps it out
    const paused = [line(0, 'Before.'), line(1, 'Clicked.'), line(2, 'Much later.', 1_000_000 + 60_000)];
    expect(contextAround(paused, 1).lines).toEqual(['Before.', 'Clicked.']);
  });

  it('falls back to three lines each side when the line has no time', () => {
    const entries = Array.from({ length: 10 }, (_, i) => line(i, `Line ${i}.`, i === 5 ? Number.NaN : 0));
    expect(contextAround(entries, 5)).toEqual({
      lines: ['Line 2.', 'Line 3.', 'Line 4.', 'Line 5.', 'Line 6.', 'Line 7.', 'Line 8.'],
      clicked: 3,
    });
  });

  it('turns curly punctuation into plain ASCII and keeps the excerpt quote closed', () => {
    expect(cleanForUrl('“Don’t”  —  wait…\n"now"')).toBe("'Don't' - wait... 'now'");
    const url = aiModeUrlForLine([line(1, 'She said “stop” — then left…')], 'l1', 'content')!;
    expect(url).not.toMatch(/%E2%80/);
    expect(query(url)).toMatch(/Excerpt: "She said 'stop' - then left\.\.\."$/);
  });

  it('drops the lines farthest from the clicked one until the link fits in 2,000 characters', () => {
    const words = (n: number) => `Line ${n} ${'word '.repeat(60).trim()}.`;
    const entries = Array.from({ length: 7 }, (_, i) => line(i, words(i), 1_000_000 + i * 1_000));
    const url = aiModeUrlForLine(entries, 'l2', 'language', 'es')!;
    expect(url.length).toBeLessThanOrEqual(AI_MODE_MAX_URL_LENGTH);
    const excerpt = query(url);
    expect(excerpt).toContain('Line 2 ');
    // The clicked line stays; the far end goes before its near neighbours
    expect(excerpt).not.toContain('Line 6 ');
    expect(excerpt).toContain('Line 1 ');
    expect(excerpt).toContain('Line 3 ');
  });

  it('cuts one very long line at a word, with ..., to fit', () => {
    const long = Array.from({ length: 600 }, (_, i) => `word${i}`).join(' ');
    const url = buildAiModeUrl(aiModeInstruction('content'), ['Short before.', long, 'Short after.'], 1);
    expect(url.length).toBeLessThanOrEqual(AI_MODE_MAX_URL_LENGTH);
    expect(url.length).toBeGreaterThan(AI_MODE_MAX_URL_LENGTH - 20);
    expect(query(url)).toMatch(/Excerpt: "word0 word1 .* word\d+\.\.\."$/);
  });

  it('keeps every link within the limit, even for non-Latin text', () => {
    const entries = Array.from({ length: 30 }, (_, i) => line(i, 'Привет мир, это урок. '.repeat(8), 1_000_000 + i));
    for (const kind of ['content', 'language'] as const) {
      expect(aiModeUrlForLine(entries, 'l15', kind, 'ru')!.length).toBeLessThanOrEqual(AI_MODE_MAX_URL_LENGTH);
    }
  });

  it('returns null for a line that is gone', () => {
    expect(aiModeUrlForLine([line(1, 'Hi.')], 'missing', 'content')).toBeNull();
  });
});
