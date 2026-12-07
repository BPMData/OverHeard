import { describe, expect, it } from 'vitest';
import type { LectureEntry } from '../conversation/lectureState';
import { AI_MODE_MAX_URL_LENGTH, aiModeInstruction, aiModeUrlForLine, buildAiModeUrl, cleanForUrl } from './askAiMode';

const line = (n: number, english: string): LectureEntry => ({
  id: `l${n}`,
  timestamp: 1_000_000 + n * 5_000,
  english,
  translations: {},
  failedLangs: {},
});

const query = (url: string) => new URL(url).searchParams.get('q') ?? '';
/** Lines named "Line n ..." that made it into the link */
const linesIn = (url: string) => [...query(url).matchAll(/Line (\d+) /g)].map((m) => Number(m[1]));

describe('Ask AI Mode links', () => {
  it('opens Google AI Mode with the tutor prompt and the marked line, spaces as +', () => {
    const url = aiModeUrlForLine([line(1, 'Photosynthesis makes sugar from light.')], 'l1', 'content');
    expect(url).toMatch(/^https:\/\/www\.google\.com\/search\?udm=50&q=You\+are\+a\+helpful\+high\+school\+tutor/);
    expect(url).not.toContain('%20');
    expect(query(url!)).toBe(
      `${aiModeInstruction('content')} Excerpt: ">>> Photosynthesis makes sugar from light. <<<"`
    );
  });

  it('says in both prompts that the question is about the marked line', () => {
    for (const kind of ['content', 'language'] as const) {
      expect(aiModeInstruction(kind)).toMatch(/about the line between >>> and <<<.*the rest .* context/);
    }
  });

  it('sets the answer language by link level, keeping the prompt in English', () => {
    for (const kind of ['content', 'language'] as const) {
      // -esl1: questions and explanations in the home language
      expect(aiModeInstruction(kind, 'pt', 'full')).toContain(
        'My home language is Portuguese. Ask your questions and explain in Portuguese; the excerpt stays in English.'
      );
      // -esl2: simple English, home-language help when stuck
      expect(aiModeInstruction(kind, 'pt', 'listen-english')).toContain(
        'Ask your questions in simple English, and help me in Portuguese if I get stuck.'
      );
      // -esl3, or no home language: English only
      for (const english of [aiModeInstruction(kind, 'pt', 'english-only'), aiModeInstruction(kind, 'en')]) {
        expect(english).toContain('explain in English only');
        expect(english).not.toContain('home language');
      }
    }
  });

  it('passes the link level through to the link', () => {
    const url = aiModeUrlForLine([line(1, 'Hi.')], 'l1', 'language', 'es', 'listen-english')!;
    expect(query(url)).toContain('help me in Spanish if I get stuck');
  });

  it('sends every line when the whole lecture fits, in order, with the clicked one marked', () => {
    const entries = Array.from({ length: 6 }, (_, i) => line(i, `Line ${i} said.`));
    const url = aiModeUrlForLine(entries, 'l4', 'content')!;
    expect(query(url)).toMatch(
      /Excerpt: "Line 0 said\. Line 1 said\. Line 2 said\. Line 3 said\. >>> Line 4 said\. <<< Line 5 said\."$/
    );
  });

  it('fills the link close to 2,000 characters, about two lines before for each one after', () => {
    const entries = Array.from({ length: 60 }, (_, i) => line(i, `Line ${i} ${'word '.repeat(8).trim()}.`));
    const url = aiModeUrlForLine(entries, 'l30', 'language', 'es')!;
    expect(url.length).toBeLessThanOrEqual(AI_MODE_MAX_URL_LENGTH);
    // Not one more line would have fit
    expect(url.length).toBeGreaterThan(AI_MODE_MAX_URL_LENGTH - 60);
    const sent = linesIn(url);
    // One unbroken run that holds the clicked line
    expect(sent).toEqual(Array.from({ length: sent.length }, (_, i) => sent[0] + i));
    expect(sent).toContain(30);
    const before = 30 - sent[0];
    const after = sent[sent.length - 1] - 30;
    expect(before).toBeGreaterThan(after);
    expect(Math.abs(before - 2 * after)).toBeLessThanOrEqual(2);
    expect(query(url)).toContain('>>> Line 30 word');
  });

  it('keeps filling from the other side when one side runs out', () => {
    const entries = Array.from({ length: 60 }, (_, i) => line(i, `Line ${i} ${'word '.repeat(8).trim()}.`));
    // Near the start: only two lines before, so the rest of the room goes to lines after
    const early = linesIn(aiModeUrlForLine(entries, 'l2', 'content')!);
    expect(early[0]).toBe(0);
    expect(early[early.length - 1]).toBeGreaterThan(15);
    // The newest line: everything comes from before
    const latest = aiModeUrlForLine(entries, 'l59', 'content')!;
    expect(linesIn(latest).at(-1)).toBe(59);
    expect(latest.length).toBeGreaterThan(AI_MODE_MAX_URL_LENGTH - 60);
  });

  it('turns curly punctuation into plain ASCII and keeps the excerpt quote closed', () => {
    expect(cleanForUrl('“Don’t”  —  wait…\n"now"')).toBe("'Don't' - wait... 'now'");
    const url = aiModeUrlForLine([line(1, 'She said “stop” — then left…')], 'l1', 'content')!;
    expect(url).not.toMatch(/%E2%80/);
    expect(query(url)).toMatch(/Excerpt: ">>> She said 'stop' - then left\.\.\. <<<"$/);
  });

  it('cuts one very long line at a word, with ..., and keeps its marks', () => {
    const long = Array.from({ length: 600 }, (_, i) => `word${i}`).join(' ');
    const url = buildAiModeUrl(aiModeInstruction('content'), ['Short before.', long, 'Short after.'], 1);
    expect(url.length).toBeLessThanOrEqual(AI_MODE_MAX_URL_LENGTH);
    expect(url.length).toBeGreaterThan(AI_MODE_MAX_URL_LENGTH - 20);
    expect(query(url)).toMatch(/Excerpt: ">>> word0 word1 .* word\d+\.\.\. <<<"$/);
  });

  it('keeps every link within the limit, even for non-Latin text', () => {
    const entries = Array.from({ length: 30 }, (_, i) => line(i, 'Привет мир, это урок. '.repeat(8)));
    for (const kind of ['content', 'language'] as const) {
      expect(aiModeUrlForLine(entries, 'l15', kind, 'ru')!.length).toBeLessThanOrEqual(AI_MODE_MAX_URL_LENGTH);
    }
  });

  it('skips blank lines and returns null for a line that is gone', () => {
    const url = aiModeUrlForLine([line(0, 'Hi.'), line(1, '   '), line(2, 'Bye.')], 'l2', 'content')!;
    expect(query(url)).toMatch(/Excerpt: "Hi\. >>> Bye\. <<<"$/);
    expect(aiModeUrlForLine([line(1, 'Hi.')], 'missing', 'content')).toBeNull();
  });
});
