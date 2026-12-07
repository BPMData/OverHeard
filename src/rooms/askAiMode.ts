import { LANGUAGE_MAP } from '../constants';
import type { LectureEntry } from '../conversation/lectureState';
import type { ConversationLanguage } from '../types';

/**
 * "Ask AI" study buttons: open Google Search's AI Mode (`udm=50`) in a new tab with a tutor prompt
 * and the lecture lines around the one clicked. Nothing is sent to OverHeard's server and no AI
 * API is called; the student's own browser asks Google.
 *
 * `udm=50` is not a documented Google parameter. Someone without AI Mode (some school Google
 * accounts, under-18 accounts) lands on ordinary search results for the same text.
 */
export type AskAiKind = 'content' | 'language';

export const AI_MODE_BASE_URL = 'https://www.google.com/search';
/** Browsers and link handlers start cutting URLs a little past 2,000 characters */
export const AI_MODE_MAX_URL_LENGTH = 2000;
/** Lines spoken within this long before or after the clicked line are sent with it */
export const AI_MODE_WINDOW_MS = 15_000;
/** Lines each side to send instead when a line has no usable time */
export const AI_MODE_FALLBACK_LINES = 3;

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

/** The tutor instruction, which ends just before the quoted excerpt */
export function aiModeInstruction(kind: AskAiKind, homeLanguage?: ConversationLanguage): string {
  if (kind === 'content') {
    return (
      'You are a helpful high school tutor. Read this excerpt from my class lecture and ask me 3 short ' +
      'check-for-understanding questions about the main ideas and concepts. Wait for my answers before explaining.'
    );
  }
  const language = homeLanguage && homeLanguage !== 'en' ? LANGUAGE_MAP[homeLanguage]?.name : undefined;
  return (
    'You are an ESL language coach. Read this excerpt from my class lecture and ask me 3 short questions about ' +
    `key vocabulary, idioms, or sentence structure used here${language ? ` (my home language is ${language})` : ''}. ` +
    'Wait for my answers before explaining.'
  );
}

/**
 * The finalized lines around `index`: everything spoken within 15 seconds either side, or three
 * lines either side when the clicked line has no time. Returns their English and where the
 * clicked line sits among them.
 */
export function contextAround(entries: LectureEntry[], index: number): { lines: string[]; clicked: number } {
  const at = entries[index].timestamp;
  let first = index;
  let last = index;
  if (Number.isFinite(at)) {
    const near = (entry: LectureEntry) =>
      Number.isFinite(entry.timestamp) && Math.abs(entry.timestamp - at) <= AI_MODE_WINDOW_MS;
    while (first > 0 && near(entries[first - 1])) first--;
    while (last < entries.length - 1 && near(entries[last + 1])) last++;
  } else {
    first = Math.max(0, index - AI_MODE_FALLBACK_LINES);
    last = Math.min(entries.length - 1, index + AI_MODE_FALLBACK_LINES);
  }
  const lines: string[] = [];
  let clicked = 0;
  for (let i = first; i <= last; i++) {
    const text = cleanForUrl(entries[i].english);
    if (i === index) clicked = lines.length;
    if (text || i === index) lines.push(text);
  }
  return { lines, clicked };
}

function urlFor(instruction: string, excerpt: string): string {
  const url = new URL(AI_MODE_BASE_URL);
  url.searchParams.set('udm', '50');
  // URLSearchParams writes spaces as `+`, the shortest form
  url.searchParams.set('q', `${instruction} Excerpt: "${excerpt}"`);
  return url.toString();
}

/**
 * The AI Mode link, at most `maxLength` characters. When the lines don't fit, the line farthest
 * from the clicked one goes first; if the clicked line alone is too long, its end is cut at a word.
 */
export function buildAiModeUrl(
  instruction: string,
  lines: string[],
  clicked: number,
  maxLength = AI_MODE_MAX_URL_LENGTH
): string {
  const prompt = cleanForUrl(instruction);
  let first = 0;
  let last = lines.length - 1;
  while (first < last) {
    const url = urlFor(prompt, lines.slice(first, last + 1).join(' '));
    if (url.length <= maxLength) return url;
    if (clicked - first >= last - clicked) first++;
    else last--;
  }
  const line = lines[clicked] ?? '';
  const whole = urlFor(prompt, line);
  if (whole.length <= maxLength) return whole;
  // Longest start of the line that still fits, found by halving
  const cut = (length: number) => {
    const start = line.slice(0, length);
    const space = start.lastIndexOf(' ');
    return `${(space > 0 ? start.slice(0, space) : start).trimEnd()}...`;
  };
  let low = 0;
  let high = line.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (urlFor(prompt, cut(mid)).length <= maxLength) low = mid;
    else high = mid - 1;
  }
  return urlFor(prompt, cut(low));
}

/** The AI Mode link for one finalized lecture line, or null if the line is gone */
export function aiModeUrlForLine(
  entries: LectureEntry[],
  entryId: string,
  kind: AskAiKind,
  homeLanguage?: ConversationLanguage
): string | null {
  const index = entries.findIndex((entry) => entry.id === entryId);
  if (index < 0) return null;
  const { lines, clicked } = contextAround(entries, index);
  return buildAiModeUrl(aiModeInstruction(kind, homeLanguage), lines, clicked);
}

/**
 * Opens the link in a new tab. Call it straight from the click handler, before any `await`, or
 * Chromebook and phone popup blockers stop the tab.
 */
export function openAiMode(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}
