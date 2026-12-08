import {
  MIN_SUMMARY_LINES,
  type SummaryFailureReason,
  type SummaryFailureResponse,
  type SummaryStatusResponse,
  type SummarySuccessResponse,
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

/** Asks the server's AI model for a summary of these English lines; resolves to "- point" lines */
export async function requestSummary(lines: string[]): Promise<string> {
  let response: Response;
  try {
    response = await fetch('/api/summary', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new SummaryError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'failed');
  }
  const data = (await response.json().catch(() => null)) as SummarySuccessResponse | SummaryFailureResponse | null;
  if (response.ok && data?.ok === true && typeof data.english === 'string' && data.english.trim()) {
    return data.english;
  }
  const reason = data && data.ok === false && REASONS.includes(data.reason) ? data.reason : 'failed';
  throw new SummaryError(reason);
}
