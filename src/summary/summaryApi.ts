import {
  MIN_SUMMARY_LINES,
  type SummaryFailureReason,
  type SummaryFailureResponse,
  type SummaryLineHint,
  type SummaryStatusResponse,
  type SummarySuccessResponse,
  type TranscriptCleanup,
} from './protocol';
import { ui } from '../i18n/ui';

let status: Promise<boolean> | null = null;

/** Whether this server can write summaries (it has an AI key). Asked once per page load. */
export function summariesAvailable(): Promise<boolean> {
  status ??= fetch('/api/summary/status', { cache: 'no-store' })
    .then((response) => (response.ok ? (response.json() as Promise<SummaryStatusResponse>) : null))
    .then((data) => data?.available === true)
    .catch(() => {
      // Ask again next time: the page may just have been offline
      status = null;
      return false;
    });
  return status;
}

/** Tests only */
export function resetSummaryStatus() {
  status = null;
}

const REASONS: readonly SummaryFailureReason[] = [
  'not-configured',
  'too-short',
  'too-long',
  'invalid',
  'rate-limited',
  'daily-limit',
  'no-lesson',
  'failed',
];

const message = (reason: SummaryFailureReason): string =>
  ({
    'not-configured': ui('summaryApi.notConfigured'),
    'too-short': ui('summaryApi.tooShort', { lines: MIN_SUMMARY_LINES }),
    'too-long': ui('summaryApi.tooLong'),
    invalid: ui('summaryApi.invalid'),
    'rate-limited': ui('summaryApi.rateLimited'),
    'daily-limit': ui('summaryApi.dailyLimit'),
    'no-lesson': ui('summaryApi.noLesson'),
    failed: ui('summaryApi.failed'),
  })[reason];

export class SummaryError extends Error {
  readonly reason: SummaryFailureReason | 'offline';
  constructor(reason: SummaryFailureReason | 'offline') {
    super(reason === 'offline' ? ui('summaryApi.offline') : message(reason));
    this.reason = reason;
  }
}

export interface SummaryResult {
  /** "- point" lines */
  english: string;
  /** The transcript tidy-up, when it was asked for and the server sent one */
  cleanup?: TranscriptCleanup;
}

/**
 * Asks the server's AI model for a summary of these English lines. With `cleanup`, the same
 * request also returns which lines to drop, fix or fold away as asides.
 */
export async function requestSummary(
  lines: string[],
  options: { cleanup?: boolean; hints?: (SummaryLineHint | null)[] } = {}
): Promise<SummaryResult> {
  let response: Response;
  try {
    response = await fetch('/api/summary', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lines,
        ...(options.cleanup ? { cleanup: true } : {}),
        ...(options.cleanup && options.hints ? { hints: options.hints } : {}),
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new SummaryError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'failed');
  }
  const data = (await response.json().catch(() => null)) as SummarySuccessResponse | SummaryFailureResponse | null;
  if (response.ok && data?.ok === true && typeof data.english === 'string' && data.english.trim()) {
    const cleanup = options.cleanup ? readCleanup(data.cleanup, lines.length) : undefined;
    return cleanup ? { english: data.english, cleanup } : { english: data.english };
  }
  const reason = data && data.ok === false && REASONS.includes(data.reason) ? data.reason : 'failed';
  throw new SummaryError(reason);
}

/** The server's cleanup, keeping only well-formed changes for lines that exist */
function readCleanup(value: unknown, lineCount: number): TranscriptCleanup | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const input = value as Record<string, unknown>;
  const line = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= lineCount;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const record = (v: unknown): Record<string, unknown> =>
    v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  return {
    drops: list(input.drops).filter(line),
    fixes: list(input.fixes)
      .map(record)
      .filter((fix) => line(fix.line) && typeof fix.text === 'string' && fix.text.trim())
      .map((fix) => ({ line: fix.line as number, text: (fix.text as string).trim() })),
    asides: list(input.asides)
      .map(record)
      .filter(
        (a) => line(a.from) && line(a.to) && (a.to as number) >= (a.from as number) && typeof a.label === 'string'
      )
      .map((a) => ({ from: a.from as number, to: a.to as number, label: (a.label as string).trim() }))
      .filter((a) => a.label),
  };
}
