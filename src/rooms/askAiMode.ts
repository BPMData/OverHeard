import { LANGUAGE_MAP } from '../constants';
import type { LectureEntry } from '../conversation/lectureState';
import type { ConversationLanguage } from '../types';
import type { StudentLimit } from './protocol';

/**
 * "Ask AI" study buttons: open Google Search's AI Mode (`udm=50`) in a new tab with a tutor prompt
 * and as much of the lecture around the clicked line as the link can carry, that line marked. Nothing is sent to OverHeard's server and no AI
 * API is called; the student's own browser asks Google.
 *
 * `udm=50` is not a documented Google parameter. Someone without AI Mode (some school Google
 * accounts, under-18 accounts) lands on ordinary search results for the same text.
 */
export type AskAiKind = 'content' | 'language';

export const AI_MODE_BASE_URL = 'https://www.google.com/search';
/** Browsers and link handlers start cutting URLs a little past 2,000 characters */
export const AI_MODE_MAX_URL_LENGTH = 2000;
/** For every line after the clicked one, this many before it: what led up to a line explains it best */
export const AI_MODE_BEFORE_PER_AFTER = 2;
/** Marks the clicked line inside the excerpt */
export const MARK_START = '>>>';
export const MARK_END = '<<<';

/**
 * Plain ASCII punctuation and single spaces. A curly quote or dash costs 9 characters once
 * percent-encoded; double quotes inside the excerpt would end its quotation early.
 */
export function cleanForUrl(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”"]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .trim();
}

const MARKED =
  `My question is about the line between ${MARK_START} and ${MARK_END}; ` +
  'the rest of the excerpt is what was said around it, for context.';

/**
 * Which language AI Mode should answer in, following the teacher's link level:
 * - `full` (-esl1): questions and explanations in the student's home language
 * - `listen-english` (-esl2): simple English, with home-language help when they're stuck
 * - `english-only` (-esl3), or no home language: English only
 * The excerpt always stays in English, as it was said.
 */
export function answerLanguageNote(limit: StudentLimit, homeLanguage?: ConversationLanguage): string {
  const language = homeLanguage && homeLanguage !== 'en' ? LANGUAGE_MAP[homeLanguage]?.name : undefined;
  if (!language || limit === 'english-only') return 'Ask your questions and explain in English only.';
  if (limit === 'listen-english') {
    return `My home language is ${language}. Ask your questions in simple English, and help me in ${language} if I get stuck.`;
  }
  return `My home language is ${language}. Ask your questions and explain in ${language}; the excerpt stays in English.`;
}

/** The tutor instruction, which comes just before the excerpt */
export function aiModeInstruction(
  kind: AskAiKind,
  homeLanguage?: ConversationLanguage,
  limit: StudentLimit = 'full'
): string {
  const task =
    kind === 'content'
      ? 'You are a helpful high school tutor. Read this excerpt from my class lecture. ' +
        `${MARKED} Ask me 3 short check-for-understanding questions about the main ideas and concepts in that ` +
        'line, using the context to help.'
      : 'You are an ESL language coach. Read this excerpt from my class lecture. ' +
        `${MARKED} Ask me 3 short questions about key vocabulary, idioms, or sentence structure used in that line.`;
  return `${task} ${answerLanguageNote(limit, homeLanguage)} Wait for my answers before explaining.`;
}

function urlFor(instruction: string, excerpt: string): string {
  const url = new URL(AI_MODE_BASE_URL);
  url.searchParams.set('udm', '50');
  // URLSearchParams writes spaces as `+`, the shortest form
  url.searchParams.set('q', `${instruction} Excerpt: "${excerpt}"`);
  return url.toString();
}

const excerptOf = (lines: string[], first: number, last: number, clicked: number, clickedText = lines[clicked]) =>
  [
    ...lines.slice(first, clicked),
    `${MARK_START} ${clickedText} ${MARK_END}`,
    ...lines.slice(clicked + 1, last + 1),
  ].join(' ');

/**
 * The AI Mode link, at most `maxLength` characters, with as much of the lecture around the clicked
 * line as fits. Lines are added outward one at a time, two before the clicked line for every one
 * after it; when the next line on one side doesn't fit, that side stops and the other keeps going.
 * If the clicked line alone is too long, its end is cut at a word.
 */
export function buildAiModeUrl(
  instruction: string,
  lines: string[],
  clicked: number,
  maxLength = AI_MODE_MAX_URL_LENGTH
): string {
  const prompt = cleanForUrl(instruction);
  const fits = (first: number, last: number) =>
    urlFor(prompt, excerptOf(lines, first, last, clicked)).length <= maxLength;
  if (fits(clicked, clicked)) {
    let first = clicked;
    let last = clicked;
    let before = first > 0;
    let after = last < lines.length - 1;
    for (let turn = 0; before || after; turn++) {
      const wantBefore = turn % (AI_MODE_BEFORE_PER_AFTER + 1) !== AI_MODE_BEFORE_PER_AFTER;
      if ((wantBefore && before) || !after) {
        if (fits(first - 1, last)) first--;
        else before = false;
        if (first === 0) before = false;
      } else {
        if (fits(first, last + 1)) last++;
        else after = false;
        if (last === lines.length - 1) after = false;
      }
    }
    return urlFor(prompt, excerptOf(lines, first, last, clicked));
  }
  const line = lines[clicked] ?? '';
  // Longest start of the line that still fits, found by halving
  const cut = (length: number) => {
    const start = line.slice(0, length);
    const space = start.lastIndexOf(' ');
    return `${(space > 0 ? start.slice(0, space) : start).trimEnd()}...`;
  };
  const withCut = (length: number) => urlFor(prompt, excerptOf(lines, clicked, clicked, clicked, cut(length)));
  let low = 0;
  let high = line.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (withCut(mid).length <= maxLength) low = mid;
    else high = mid - 1;
  }
  return withCut(low);
}

/** The AI Mode link for one finished lecture line, or null if the line is gone */
export function aiModeUrlForLine(
  entries: LectureEntry[],
  entryId: string,
  kind: AskAiKind,
  homeLanguage?: ConversationLanguage,
  limit: StudentLimit = 'full'
): string | null {
  const index = entries.findIndex((entry) => entry.id === entryId);
  if (index < 0) return null;
  // Blank lines add nothing; the clicked one stays even if blank
  const lines: string[] = [];
  let clicked = 0;
  entries.forEach((entry, i) => {
    const text = cleanForUrl(entry.english);
    if (i === index) clicked = lines.length;
    if (text || i === index) lines.push(text);
  });
  return buildAiModeUrl(aiModeInstruction(kind, homeLanguage, limit), lines, clicked);
}

/**
 * Opens the link in a new tab. Call it straight from the click handler, before any `await`, or
 * Chromebook and phone popup blockers stop the tab.
 */
export function openAiMode(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}
