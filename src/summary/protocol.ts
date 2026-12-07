// Lecture summaries: shared by the server (`server/summary.ts`) and the browser. Erasable TypeScript
// only, because Node runs the server's import graph with type stripping.
import type { LanguageCode } from '../types.ts';

/**
 * A lecture needs at least this many lines before OverHeard offers a summary. Shorter ones are
 * usually a test, a quick question or a false start, and there is little to sum up.
 */
export const MIN_SUMMARY_LINES = 20;
/** The server refuses longer transcripts; a 75-minute class is roughly a third of this. */
export const MAX_SUMMARY_INPUT_CHARS = 200_000;
/** Longest summary the server returns or a file can carry */
export const MAX_SUMMARY_CHARS = 4000;
/** One summary line; the translator takes up to 500 characters at a time */
export const MAX_SUMMARY_LINE_CHARS = 450;

/** A summary of the lecture, written by an AI model. It is never something the teacher said. */
export interface LectureSummary {
  /** English, one point per line, each starting with "- " */
  english: string;
  /** When it was made (ms since 1970) */
  createdAt: number;
  /** How many transcript lines it summed up; a lecture that has changed since shows it as out of date */
  lineCount: number;
  /** The whole summary in each caption language, line by line like `english` */
  translations: Partial<Record<LanguageCode, string>>;
}

export interface SummaryRequestBody {
  /** The transcript's English lines, in order */
  lines: string[];
}

export interface SummarySuccessResponse {
  ok: true;
  english: string;
}

export type SummaryFailureReason =
  | 'not-configured'
  | 'too-short'
  | 'too-long'
  | 'invalid'
  | 'rate-limited'
  | 'daily-limit'
  | 'no-lesson'
  | 'failed';

export interface SummaryFailureResponse {
  ok: false;
  reason: SummaryFailureReason;
}

export interface SummaryStatusResponse {
  available: boolean;
}

/** The summary's points, without the "- " each one starts with */
export function summaryPoints(english: string): string[] {
  return english
    .split('\n')
    .map((line) => line.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
}

/** Lines back into one summary text, one "- " point per line */
export function joinSummaryPoints(points: string[]): string {
  return points.map((point) => `- ${point}`).join('\n');
}

/**
 * Tidies what the model wrote into "- point" lines: no headings, bold, numbering or blank lines.
 * Returns '' when nothing usable is left.
 */
export function cleanSummaryText(raw: string): string {
  const points: string[] = [];
  let total = 0;
  for (const line of raw.replace(/\r/g, '').split('\n')) {
    let text = line
      .trim()
      .replace(/^#+\s*/, '')
      .replace(/^(?:[-•*]|\d+[.)])\s+/, '')
      .replace(/\*\*|__/g, '')
      .trim();
    if (!text || /^summary:?$/i.test(text)) continue;
    if (text.length > MAX_SUMMARY_LINE_CHARS) text = `${text.slice(0, MAX_SUMMARY_LINE_CHARS - 1).trimEnd()}…`;
    total += text.length + 3;
    if (total > MAX_SUMMARY_CHARS) break;
    points.push(text);
  }
  return points.length ? joinSummaryPoints(points) : '';
}
