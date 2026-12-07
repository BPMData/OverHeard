import {
  MIN_SUMMARY_LINES,
  type SummaryFailureReason,
  type SummaryFailureResponse,
  type SummaryStatusResponse,
  type SummarySuccessResponse,
} from './protocol';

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

const MESSAGES: Record<SummaryFailureReason, string> = {
  'not-configured': 'Summaries aren’t set up on this OverHeard server yet.',
  'too-short': `A summary needs a lecture of at least ${MIN_SUMMARY_LINES} lines.`,
  'too-long': 'This lecture is too long to summarize in one go.',
  invalid: 'Couldn’t make the summary: the server didn’t accept the transcript.',
  'rate-limited': 'Too many summaries were asked for in the last few minutes. Try again in a minute.',
  'daily-limit': 'OverHeard has made all the summaries it can today. Try again tomorrow.',
  'no-lesson': 'The AI didn’t find a lesson to summarize in this transcript.',
  failed: 'Couldn’t make the summary just now. Try again in a moment.',
};

export class SummaryError extends Error {
  readonly reason: SummaryFailureReason | 'offline';
  constructor(reason: SummaryFailureReason | 'offline') {
    super(reason === 'offline' ? 'You’re offline. Summaries need the internet.' : MESSAGES[reason]);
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
  const reason = data && data.ok === false && data.reason in MESSAGES ? data.reason : 'failed';
  throw new SummaryError(reason);
}
