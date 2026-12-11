import type { Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import {
  DEFAULT_SUMMARY_MODEL,
  NO_LESSON,
  OPENROUTER_URL,
  readSummaryLines,
  summaryOptionsFromEnv,
  type SummaryRouteOptions,
} from './summary.ts';
import { cleanSummaryText, MIN_SUMMARY_LINES, summaryPoints } from '../src/summary/protocol.ts';

let server: Server | undefined;
let close: (() => void) | undefined;

async function start(summary: Partial<SummaryRouteOptions>) {
  const service = createApp({
    trustProxyHops: 1,
    mt: { ipLimitMultiplier: 10, mtPerSession: 3, cloudDailyChars: 0, mtChain: ['gtx'], shortLinkBase: null },
    report: { appVersion: 'test' },
    summary: { model: DEFAULT_SUMMARY_MODEL, dailyLimit: 0, ...summary },
  });
  close = service.close;
  await new Promise<void>((resolve, reject) => {
    server = service.app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  const { port } = server!.address() as { port: number };
  return `http://127.0.0.1:${port}/api/summary`;
}

afterEach(async () => {
  vi.restoreAllMocks();
  close?.();
  if (server) {
    const instance = server;
    server = undefined;
    instance.closeAllConnections();
    await new Promise<void>((resolve) => instance.close(() => resolve()));
  }
});

const LINES = Array.from({ length: MIN_SUMMARY_LINES }, (_, i) => `Line ${i + 1} about photosynthesis.`);

function post(url: string, body: unknown) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

function answer(content: string, finish_reason = 'stop', status = 200) {
  return new Response(JSON.stringify({ choices: [{ finish_reason, message: { content } }] }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('lecture summary route', () => {
  it('reads its settings from the environment and is off without a key', () => {
    expect(summaryOptionsFromEnv({ OPENROUTER_API_KEY: ' ' })).toEqual({
      apiKey: undefined,
      model: DEFAULT_SUMMARY_MODEL,
      dailyLimit: 200,
    });
    expect(summaryOptionsFromEnv({ OPENROUTER_API_KEY: 'k', SUMMARY_MODEL: 'x/y', SUMMARY_DAILY_LIMIT: '5' })).toEqual({
      apiKey: 'k',
      model: 'x/y',
      dailyLimit: 5,
    });
  });

  it('tells the page summaries are off and refuses requests when no key is set', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const url = await start({ fetchImpl });
    expect(await (await fetch(`${url}/status`)).json()).toEqual({ available: false });
    const response = await post(url, { lines: LINES });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, reason: 'not-configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('refuses lectures under the line minimum and malformed bodies without calling the model', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const url = await start({ apiKey: 'key', fetchImpl });
    expect(await (await fetch(`${url}/status`)).json()).toEqual({ available: true });
    const short = await post(url, { lines: [...LINES.slice(1), '   '] });
    expect(short.status).toBe(400);
    expect(await short.json()).toEqual({ ok: false, reason: 'too-short' });
    expect((await post(url, { lines: 'nope' })).status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('asks Haiku with thinking off and no data retention, then tidies the answer', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      answer('Summary:\n\n1. **Plants** make food from light.\n## Key idea\n- It is called photosynthesis.')
    );
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const url = await start({ apiKey: 'key', fetchImpl });
    const response = await post(url, { lines: LINES });
    expect(await response.json()).toEqual({
      ok: true,
      english: '- Plants make food from light.\n- Key idea\n- It is called photosynthesis.',
    });
    const [target, init] = fetchImpl.mock.calls[0]!;
    expect(target).toBe(OPENROUTER_URL);
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer key');
    const body = JSON.parse(String(init!.body));
    expect(body).toMatchObject({
      model: DEFAULT_SUMMARY_MODEL,
      reasoning: { enabled: false },
      provider: { data_collection: 'deny' },
    });
    expect(body.messages[0].content).toMatch(/Christmas|holiday/i);
    expect(body.messages[1].content).toContain('<transcript>\nLine 1 about photosynthesis.');
  });

  it('never logs the transcript or the summary', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => answer('- Secret lesson point.'));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const url = await start({ apiKey: 'key', fetchImpl });
    await post(url, { lines: LINES });
    const logged = log.mock.calls.flat().join(' ');
    expect(logged).toContain('"outcome":"ok"');
    expect(logged).not.toContain('photosynthesis');
    expect(logged).not.toContain('Secret');
  });

  it('reports a transcript with no lesson, a provider error and a cut-off answer', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const replies = [answer(NO_LESSON), answer('', 'stop', 500), answer('- Half a sent', 'length')];
    const fetchImpl = vi.fn<typeof fetch>(async () => replies.shift()!);
    const url = await start({ apiKey: 'key', fetchImpl });
    const noLesson = await post(url, { lines: LINES });
    expect(noLesson.status).toBe(422);
    expect(await noLesson.json()).toEqual({ ok: false, reason: 'no-lesson' });
    expect((await post(url, { lines: LINES })).status).toBe(502);
    expect(await (await post(url, { lines: LINES })).json()).toEqual({ ok: false, reason: 'failed' });
  });

  it('stops at the daily limit', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetchImpl = vi.fn<typeof fetch>(async () => answer('- A point.'));
    const url = await start({ apiKey: 'key', fetchImpl, dailyLimit: 1 });
    expect((await post(url, { lines: LINES })).status).toBe(200);
    const second = await post(url, { lines: LINES });
    expect(second.status).toBe(429);
    expect(await second.json()).toEqual({ ok: false, reason: 'daily-limit' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('summary with cleanup, in the same request', () => {
  const lines = LINES.map((line, i) =>
    i === 3 ? 'bro you are so dumb' : i === 5 ? 'plants get cunt light from the sun' : line
  );

  it('returns the summary and the checked changes from one call', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      answer(
        'CHANGES\n4 drop\n6 fix plants get current light from the sun\n99 drop\nASIDES\n8-11 Weekend plans\nSUMMARY\n- Plants make food from light.'
      )
    );
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const url = await start({ apiKey: 'key', fetchImpl });
    const hints = lines.map((_, i) => (i === 3 ? { volumeDb: -60 } : { volumeDb: -20, confidence: 0.9 }));
    const response = await post(url, { lines, hints, cleanup: true });
    expect(await response.json()).toEqual({
      ok: true,
      english: '- Plants make food from light.',
      cleanup: {
        drops: [4],
        fixes: [{ line: 6, text: 'plants get current light from the sun' }],
        asides: [{ from: 8, to: 11, label: 'Weekend plans' }],
      },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchImpl.mock.calls[0]![1]!.body));
    expect(body.max_tokens).toBeGreaterThan(1200);
    expect(body.messages[0].content).toContain('ASIDES');
    expect(body.messages[1].content).toContain('\n4 (quiet) bro you are so dumb\n');
    expect(body.messages[1].content).toContain('\n5 Line 5 about photosynthesis.\n');
    const logged = log.mock.calls.flat().join(' ');
    expect(logged).toContain('"cleanup":{"drops":1,"fixes":1,"asides":1}');
    expect(logged).not.toContain('dumb');
    expect(logged).not.toContain('Weekend');
  });

  it('still reports a lecture with no lesson', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetchImpl = vi.fn<typeof fetch>(async () => answer(`CHANGES\nNONE\nASIDES\nNONE\nSUMMARY\n${NO_LESSON}`));
    const url = await start({ apiKey: 'key', fetchImpl });
    const response = await post(url, { lines, cleanup: true });
    expect(response.status).toBe(422);
  });

  it('sends older pages the summary prompt and no cleanup', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetchImpl = vi.fn<typeof fetch>(async () => answer('- A point.'));
    const url = await start({ apiKey: 'key', fetchImpl });
    expect(await (await post(url, { lines })).json()).toEqual({ ok: true, english: '- A point.' });
    const body = JSON.parse(String(fetchImpl.mock.calls[0]![1]!.body));
    expect(body.max_tokens).toBe(1200);
    expect(body.messages[0].content).not.toContain('ASIDES');
  });
});

describe('summary text', () => {
  it('counts only lines with words toward the minimum and caps very long transcripts', () => {
    expect(readSummaryLines({ lines: LINES })).toHaveLength(MIN_SUMMARY_LINES);
    expect(readSummaryLines({ lines: [...LINES, 'x'.repeat(200_001)] })).toBe('too-long');
    expect(readSummaryLines(null)).toBe('invalid');
  });

  it('turns model output into "- " points and back', () => {
    expect(cleanSummaryText('   \n**Summary**\n')).toBe('');
    const english = cleanSummaryText('* One.\n2) Two.\n• Three.');
    expect(english).toBe('- One.\n- Two.\n- Three.');
    expect(summaryPoints(english)).toEqual(['One.', 'Two.', 'Three.']);
  });
});
